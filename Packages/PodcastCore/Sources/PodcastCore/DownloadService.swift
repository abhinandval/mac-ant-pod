import Foundation
import Observation

/// How far a running download is.
public struct DownloadProgress: Equatable, Sendable {
    public var received: Int64
    public var total: Int64?
    /// Nil until the speed is known.
    public var secondsLeft: Double?

    public var fraction: Double? { total.map { $0 > 0 ? min(1, Double(received) / Double($0)) : 0 } }
}

/// Fetches the episodes the listener asked for, a few at a time, into one folder.
@MainActor @Observable
public final class DownloadService {
    typealias Transfer =
        @Sendable (URL, Data?, @escaping @Sendable (TransferProgress) -> Void) async throws -> (URL, URLResponse)

    private static let maxConcurrentDownloads = 2
    /// How often a download whose connection fails is picked up again before the listener hears of it.
    private static let maxRetries = 3

    private struct Running {
        var task: Task<Void, Never>
        /// Where and when the first report came, to measure the speed from.
        var start: (received: Int64, date: Date)?
    }

    /// Only for downloads that are running now. The library remembers where the others stopped.
    public private(set) var progress: [Int64: DownloadProgress] = [:]
    /// Set when the library or the disk refused something, not when one download fails.
    public var errorMessage: String?

    /// Set by the app as the network comes and goes. Nothing starts while it is false.
    public var isOnline = true {
        didSet { if isOnline, !oldValue { startNext() } }
    }

    @ObservationIgnored private let library: Library
    @ObservationIgnored private let folder: URL
    /// Where the system keeps partial files; the sandbox gives the app its own.
    @ObservationIgnored private let temporaryFolder: URL
    @ObservationIgnored private let transfer: Transfer
    @ObservationIgnored private let retryDelay: Duration
    /// Set at launch and cleared at quit; nothing runs outside that time.
    @ObservationIgnored private var isStarted = false
    @ObservationIgnored private var running: [Int64: Running] = [:]

    public convenience init(library: Library, folder: URL) throws {
        try self.init(library: library, folder: folder, temporaryFolder: .temporaryDirectory) {
            try await FileTransfer.download($0, resumeData: $1, progress: $2)
        }
    }

    init(
        library: Library, folder: URL, temporaryFolder: URL, retryDelay: Duration = .seconds(5),
        transfer: @escaping Transfer
    ) throws {
        self.library = library
        self.folder = folder
        self.temporaryFolder = temporaryFolder
        self.retryDelay = retryDelay
        self.transfer = transfer
        try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
        // Every file can be fetched again, so backups needn't hold them.
        var folder = folder
        var values = URLResourceValues()
        values.isExcludedFromBackup = true
        try folder.setResourceValues(values)
    }

    /// How far the episode's download is: live while it runs, or where it stopped.
    public func progress(of episode: EpisodeSummary) -> DownloadProgress {
        // Only running downloads look at `progress`, so its many changes redraw no other rows.
        if episode.downloadState == .downloading, let running = progress[episode.id] { return running }
        return DownloadProgress(received: episode.downloadReceivedBytes ?? 0, total: episode.downloadTotalBytes)
    }

    /// The episode's file, or nil when it has to be streamed.
    public func file(of episode: EpisodeSummary) -> URL? {
        guard episode.isDownloaded, let name = episode.downloadFileName else { return nil }
        let file = folder.appending(path: name)
        return FileManager.default.fileExists(atPath: file.path) ? file : nil
    }

    // MARK: Launching and quitting

    /// Goes on with the downloads of the last launch, and clears files that no download refers to.
    public func start() throws {
        try library.requeueInterruptedDownloads()
        try deleteLeftovers()
        isStarted = true
        startNext()
    }

    /// Stops all transfers and saves where they were, for the next `start`. Quitting should wait for this.
    public func suspend() async {
        isStarted = false
        let tasks = running.values.map(\.task)
        for task in tasks { task.cancel() }
        for task in tasks { await task.value }
        reportingErrors { try library.requeueInterruptedDownloads() }
    }

    private func deleteLeftovers() throws {
        let kept = try library.downloadLeftovers()
        for name in try FileManager.default.contentsOfDirectory(atPath: folder.path)
        where !kept.fileNames.contains(name) {
            try deleteFile(named: name)
        }
        // The system never deletes the partial file of a transfer that was stopped but not resumed. Resume
        // data holds that file's name. Failing here only wastes space, until the next launch tries again.
        for name in (try? FileManager.default.contentsOfDirectory(atPath: temporaryFolder.path)) ?? []
        where name.hasPrefix("CFNetworkDownload_") && !kept.resumeData.contains(where: { $0.contains(Data(name.utf8)) })
        {
            try? FileManager.default.removeItem(at: temporaryFolder.appending(path: name))
        }
    }

    // MARK: Commands

    /// Downloads episodes and queues them. Also resumes paused downloads and tries failed ones again.
    public func download(_ ids: [Int64]) throws {
        try library.requestDownloads(ids)
        startNext()
    }

    public func pause(_ ids: [Int64]) throws {
        try library.pauseDownloads(ids)
        stop(ids)
    }

    /// Cancels downloads that are under way and deletes the files of finished ones.
    public func remove(_ ids: [Int64]) throws {
        let files = try library.removeDownloads(ids)
        stop(ids)
        for file in files { try deleteFile(named: file) }
    }

    /// Unsubscribing also forgets the podcast's episodes, so nothing could delete their files afterwards.
    public func unsubscribe(podcastID: Int64) async throws {
        try remove(try library.downloadedEpisodeIDs(podcastID: podcastID))
        try await library.unsubscribe(podcastID: podcastID)
    }

    // MARK: Transfers

    /// The transfers end on their own time and then make room for the next ones.
    private func stop(_ ids: [Int64]) {
        for id in ids { running[id]?.task.cancel() }
    }

    private func startNext() {
        guard isStarted, isOnline else { return }
        reportingErrors {
            while running.count < Self.maxConcurrentDownloads,
                let job = try library.nextDownload(excluding: Set(running.keys))
            {
                try library.startDownload(job.episodeId)
                // Shows the part that is already here until the first report comes.
                progress[job.episodeId] = job.receivedBytes.map {
                    DownloadProgress(received: $0, total: job.totalBytes)
                }
                running[job.episodeId] = Running(task: Task { await run(job) })
            }
        }
    }

    private func run(_ job: Library.DownloadJob) async {
        let id = job.episodeId
        do {
            let (file, response) = try await receive(job)
            try keep(file, response: response, for: job)
        } catch {
            reportingErrors { try settle(id, after: error) }
        }
        progress[id] = nil
        running[id] = nil
        startNext()
    }

    /// Picks the transfer up again when the connection fails for a moment.
    private func receive(_ job: Library.DownloadJob) async throws -> (URL, URLResponse) {
        var resumeData = job.resumeData
        var retries = 0
        while true {
            running[job.episodeId]?.start = nil
            do {
                return try await transfer(job.audioURL, resumeData) { [weak self] report in
                    Task { @MainActor in self?.record(report, for: job.episodeId) }
                }
            } catch var stopped as TransferStopped where DownloadRules.isConnectionLoss(stopped.cause) {
                retries += 1
                // The system may take a moment to notice that the network is gone. A sleep that is
                // cancelled ends at once, and the check below then keeps the resume data.
                try? await Task.sleep(for: retryDelay)
                // A transfer that never got through leaves the partial file as it was, so the data it
                // started with still fits.
                if stopped.resumeData == nil, running[job.episodeId]?.start == nil { stopped.resumeData = resumeData }
                resumeData = stopped.resumeData
                if Task.isCancelled || !isOnline || retries > Self.maxRetries { throw stopped }
            }
        }
    }

    private func record(_ report: TransferProgress, for id: Int64) {
        // A last report can arrive after the transfer has ended.
        guard running[id] != nil else { return }
        let start = running[id]?.start ?? (report.received, .now)
        running[id]?.start = start
        progress[id] = DownloadProgress(
            received: report.received, total: report.total,
            secondsLeft: DownloadRules.secondsLeft(
                received: report.received, total: report.total, since: start.received,
                elapsed: Date.now.timeIntervalSince(start.date)))
    }

    private func keep(_ file: URL, response: URLResponse, for job: Library.DownloadJob) throws {
        // Does nothing once the file has moved.
        defer { try? FileManager.default.removeItem(at: file) }
        try DownloadRules.check(response)
        let name = DownloadRules.fileName(episodeID: job.episodeId, audioURL: job.audioURL, response: response)
        let destination = folder.appending(path: name)
        try deleteFile(named: name)
        try FileManager.default.moveItem(at: file, to: destination)
        let bytes = try destination.resourceValues(forKeys: [.fileSizeKey]).fileSize ?? 0
        if try !library.finishDownload(job.episodeId, fileName: name, bytes: Int64(bytes)) {
            try deleteFile(named: name)
        }
    }

    /// Records why a transfer ended early, and what it needs to go on.
    private func settle(_ id: Int64, after error: any Error) throws {
        let stopped = error as? TransferStopped
        // Without resume data the next transfer starts over, so the listener shouldn't see a part as done.
        let reached = stopped?.resumeData == nil ? nil : progress[id]
        try library.saveDownloadProgress(
            id, resumeData: stopped?.resumeData, received: reached?.received, total: reached?.total)
        // The listener paused or removed it, which the library already knows.
        if Task.isCancelled { return }
        let cause = stopped?.cause ?? error
        if !isOnline, DownloadRules.isConnectionLoss(cause) { return try library.requeueDownload(id) }
        try library.failDownload(
            id, error: cause.localizedDescription,
            detail: (cause as? DownloadError)?.detail ?? cause.localizedDescription)
    }

    // MARK: Helpers

    private func deleteFile(named name: String) throws {
        let file = folder.appending(path: name)
        if FileManager.default.fileExists(atPath: file.path) { try FileManager.default.removeItem(at: file) }
    }

    private func reportingErrors(_ work: () throws -> Void) {
        do { try work() } catch { errorMessage = error.localizedDescription }
    }
}
