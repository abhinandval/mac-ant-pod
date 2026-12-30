import Foundation
import Testing

@testable import PodcastCore

/// Stands in for the network: a transfer waits until the test ends it, or its task is cancelled.
actor FakeTransfers {
    struct Transfer {
        var continuation: CheckedContinuation<(URL, URLResponse), any Error>
        var progress: @Sendable (TransferProgress) -> Void
    }
    private(set) var running: [String: Transfer] = [:]
    /// The names of all files asked for, and the data each request went on from.
    private(set) var started: [(name: String, resumeData: Data?)] = []

    func run(_ url: URL, _ resumeData: Data?, _ progress: @escaping @Sendable (TransferProgress) -> Void) async throws
        -> (URL, URLResponse)
    {
        let name = url.deletingPathExtension().lastPathComponent
        started.append((name, resumeData))
        return try await withTaskCancellationHandler {
            try await withCheckedThrowingContinuation { running[name] = Transfer(continuation: $0, progress: progress) }
        } onCancel: {
            Task {
                await fail(name, TransferStopped(cause: CancellationError(), resumeData: Data("rest of \(name)".utf8)))
            }
        }
    }

    func fail(_ name: String, _ error: any Error) {
        running.removeValue(forKey: name)?.continuation.resume(throwing: error)
    }

    func report(_ name: String, received: Int64, total: Int64?) {
        running[name]?.progress(TransferProgress(received: received, total: total))
    }

    func finish(_ name: String, status: Int = 200, type: String = "audio/mpeg") throws {
        let file = FileManager.default.temporaryDirectory.appending(path: UUID().uuidString)
        try Data("sound".utf8).write(to: file)
        let response = HTTPURLResponse(
            url: URL(string: "https://cdn.example.com/\(name).mp3")!, statusCode: status, httpVersion: nil,
            headerFields: ["Content-Type": type])!
        running.removeValue(forKey: name)?.continuation.resume(returning: (file, response))
    }
}

@MainActor @Suite final class DownloadServiceTests {
    let library: Library
    let transfers = FakeTransfers()
    let folder = FileManager.default.temporaryDirectory.appending(path: UUID().uuidString)
    let temporary = FileManager.default.temporaryDirectory.appending(path: UUID().uuidString)
    let service: DownloadService
    let a: Int64, b: Int64, c: Int64

    init() async throws {
        library = try Library()
        (a, b, c) = try await library.addShow(["A", "B", "C"])
        try FileManager.default.createDirectory(at: temporary, withIntermediateDirectories: true)
        service = try Self.service(library, folder, temporary, transfers)
        try service.start()
    }

    static func service(_ library: Library, _ folder: URL, _ temporary: URL, _ transfers: FakeTransfers) throws
        -> DownloadService
    {
        try DownloadService(
            library: library, folder: folder, temporaryFolder: temporary, retryDelay: .milliseconds(20)
        ) {
            try await transfers.run($0, $1, $2)
        }
    }

    deinit {
        try? FileManager.default.removeItem(at: folder)
        try? FileManager.default.removeItem(at: temporary)
    }

    func state(_ id: Int64) throws -> DownloadState? { try library.episode(id: id)?.downloadState }
    func episode(_ id: Int64) throws -> EpisodeSummary { try #require(try library.episode(id: id)) }
    func files() throws -> [String] { try FileManager.default.contentsOfDirectory(atPath: folder.path).sorted() }

    /// Waits for work that goes on in other tasks.
    func eventually(_ condition: () async throws -> Bool, _ location: SourceLocation = #_sourceLocation) async throws {
        for _ in 0..<400 {
            if try await condition() { return }
            try await Task.sleep(for: .milliseconds(5))
        }
        Issue.record("Timed out", sourceLocation: location)
    }

    @Test func runsTwoAtATimeInOrder() async throws {
        try service.download([b, a, c])
        try await eventually { await transfers.running.count == 2 }
        #expect(try state(b) == .downloading && state(a) == .downloading && state(c) == .waiting)
        try await transfers.finish("B")
        try await eventually { await transfers.running["C"] != nil }
        #expect(try state(b) == .downloaded)
        #expect(try files() == ["\(b).mp3"])
        let episode = try #require(try library.episode(id: b))
        #expect(episode.downloadReceivedBytes == 5)
        #expect(service.file(of: episode)?.lastPathComponent == "\(b).mp3")
    }

    @Test func resumesFromWhereItWasPaused() async throws {
        try service.download([a])
        try await eventually { await transfers.running["A"] != nil }
        await transfers.report("A", received: 30, total: 100)
        try await eventually { service.progress[a]?.fraction == 0.3 }
        try service.pause([a])
        #expect(try state(a) == .paused)
        try await eventually { try library.episode(id: a)?.downloadReceivedBytes == 30 }
        #expect(service.progress[a] == nil)

        try service.download([a])
        try await eventually { await transfers.started.count == 2 }
        #expect(await transfers.started.last?.resumeData == Data("rest of A".utf8))
    }

    @Test func pausingMakesRoomForTheNext() async throws {
        try service.download([a, b, c])
        try await eventually { await transfers.running.count == 2 }
        try service.pause([a])
        try await eventually { await transfers.running["C"] != nil }
        #expect(try state(a) == .paused)
    }

    @Test func failuresSayWhyAndCanBeTriedAgain() async throws {
        try service.download([a, b])
        try await eventually { await transfers.running.count == 2 }
        try await transfers.finish("A", status: 503)
        try await transfers.finish("B", type: "text/html")
        try await eventually { try state(a) == .failed && state(b) == .failed }
        #expect(try library.episode(id: a)?.downloadError == "The server returned an error.")
        #expect(try library.episode(id: a)?.downloadErrorDetail?.contains("HTTP 503") == true)
        #expect(try files().isEmpty)

        try service.download([a])
        #expect(try library.episode(id: a)?.downloadError == nil)
        try await eventually { await transfers.running["A"] != nil }
        try await transfers.finish("A")
        try await eventually { try state(a) == .downloaded }
    }

    @Test func removingCancelsOrDeletes() async throws {
        try service.download([a, b])
        try await eventually { await transfers.running.count == 2 }
        try await transfers.finish("A")
        try await eventually { try state(a) == .downloaded }
        try service.remove([a, b])
        #expect(try state(a) == nil && state(b) == nil)
        #expect(try files().isEmpty)
        try await eventually { await transfers.running.isEmpty }
        // The cancelled transfer must not bring its download back.
        #expect(try state(b) == nil)
    }

    @Test func quittingSavesThePlaceForTheNextLaunch() async throws {
        try service.download([a, b, c])
        try await eventually { await transfers.running.count == 2 }
        try service.pause([b])
        try await eventually { await transfers.running["C"] != nil }
        await service.suspend()
        #expect(await transfers.running.isEmpty)
        #expect(try state(a) == .waiting && state(b) == .paused && state(c) == .waiting)

        let next = try Self.service(library, folder, temporary, transfers)
        try next.start()
        try await eventually { await transfers.running.count == 2 }
        #expect(await transfers.started.suffix(2).map(\.name).sorted() == ["A", "C"])
        #expect(await transfers.started.suffix(2).allSatisfy { $0.resumeData != nil })
        // The listener paused B, so only the listener resumes it.
        #expect(try state(b) == .paused)
    }

    @Test func aCrashLeavesDownloadsWaiting() async throws {
        await service.suspend()
        try library.requestDownloads([a])
        try library.startDownload(a)
        try Self.service(library, folder, temporary, transfers).start()
        try await eventually { await transfers.started.map(\.name) == ["A"] }
    }

    /// The partial file has grown past what the old resume data says, and going on from that data
    /// would put the same part into the file twice.
    @Test func aCrashDuringAResumedDownloadStartsItOver() async throws {
        await service.suspend()
        try library.requestDownloads([a])
        try library.saveDownloadProgress(a, resumeData: Data("old".utf8), received: 1, total: 2)
        let crashed = try Self.service(library, folder, temporary, transfers)
        try crashed.start()
        try await eventually { await transfers.started.last?.resumeData == Data("old".utf8) }

        let next = try Self.service(library, folder, temporary, transfers)
        try next.start()
        try await eventually { await transfers.started.count == 2 }
        #expect(await transfers.started.last?.resumeData == nil)
    }

    @Test func aRetryUsesOldResumeDataOnlyIfNothingArrivedSince() async throws {
        await service.suspend()
        try library.requestDownloads([a])
        try library.saveDownloadProgress(a, resumeData: Data("old".utf8), received: 1, total: 100)
        try service.start()
        let lost = TransferStopped(cause: URLError(.networkConnectionLost), resumeData: nil)
        try await eventually { await transfers.running["A"] != nil }
        await transfers.fail("A", lost)
        try await eventually { await transfers.started.count == 2 }
        #expect(await transfers.started.last?.resumeData == Data("old".utf8))

        await transfers.report("A", received: 50, total: 100)
        try await eventually { service.progress[a]?.received == 50 }
        await transfers.fail("A", lost)
        try await eventually { await transfers.started.count == 3 }
        #expect(await transfers.started.last?.resumeData == nil)
    }

    @Test func launchingClearsFilesNobodyNeeds() async throws {
        await service.suspend()
        try library.requestDownloads([a, b])
        _ = try library.finishDownload(a, fileName: "1.mp3", bytes: 1)
        try library.pauseDownloads([b])
        try library.saveDownloadProgress(
            b, resumeData: Data("… CFNetworkDownload_kept.tmp …".utf8), received: 1, total: 2)
        for name in ["1.mp3", "99.mp3"] { try Data("x".utf8).write(to: folder.appending(path: name)) }
        for name in ["CFNetworkDownload_kept.tmp", "CFNetworkDownload_old.tmp", "other.tmp"] {
            try Data("x".utf8).write(to: temporary.appending(path: name))
        }
        try Self.service(library, folder, temporary, transfers).start()
        #expect(try files() == ["1.mp3"])
        #expect(
            try FileManager.default.contentsOfDirectory(atPath: temporary.path).sorted()
                == ["CFNetworkDownload_kept.tmp", "other.tmp"])
    }

    @Test func waitsWhileOffline() async throws {
        service.isOnline = false
        try service.download([a])
        #expect(try state(a) == .waiting)
        service.isOnline = true
        try await eventually { await transfers.running["A"] != nil }

        let lost = TransferStopped(cause: URLError(.networkConnectionLost), resumeData: Data("half".utf8))
        service.isOnline = false
        await transfers.fail("A", lost)
        try await eventually { try state(a) == .waiting }
        service.isOnline = true
        try await eventually { await transfers.running["A"] != nil }
        #expect(await transfers.started.last?.resumeData == Data("half".utf8))
    }

    @Test func picksUpAfterAShortLossAndGivesUpInTheEnd() async throws {
        try service.download([a])
        let lost = TransferStopped(cause: URLError(.networkConnectionLost), resumeData: Data("half".utf8))
        for attempt in 1...4 {
            try await eventually { await transfers.running["A"] != nil }
            #expect(await transfers.started.count == attempt)
            #expect(try state(a) == .downloading)
            await transfers.fail("A", lost)
        }
        try await eventually { try state(a) == .failed }
        #expect(await transfers.started.count == 4)
        // Trying again by hand still goes on from the same place.
        try service.download([a])
        try await eventually { await transfers.started.count == 5 }
        #expect(await transfers.started.last?.resumeData == Data("half".utf8))
    }

    /// The system reports a network a few seconds before it can look up servers.
    @Test(arguments: [URLError.Code.cannotFindHost, .dnsLookupFailed, .cannotConnectToHost])
    func triesAgainWhenTheNetworkIsNotReadyYet(_ code: URLError.Code) async throws {
        try service.download([a])
        try await eventually { await transfers.running["A"] != nil }
        await transfers.fail("A", TransferStopped(cause: URLError(code), resumeData: nil))
        try await eventually { await transfers.started.count == 2 }
        #expect(try state(a) == .downloading)
    }

    @Test func unsubscribingStopsTransfersAndDeletesFiles() async throws {
        try service.download([a, b])
        try await eventually { await transfers.running.count == 2 }
        try await transfers.finish("A")
        try await eventually { try state(a) == .downloaded }
        let podcast = try #require(try await library.podcasts().first)
        #expect(try Set(library.downloadedEpisodeIDs(podcastID: podcast.id)) == [a, b])

        try await service.unsubscribe(podcastID: podcast.id)
        #expect(try await library.podcasts().isEmpty)
        #expect(try files().isEmpty)
        try await eventually { await transfers.running.isEmpty }
        #expect(service.errorMessage == nil)
    }

    @Test func aMissingFileIsStreamedInstead() async throws {
        try service.download([a])
        try await eventually { await transfers.running["A"] != nil }
        try await transfers.finish("A")
        try await eventually { try state(a) == .downloaded }
        try FileManager.default.removeItem(at: folder.appending(path: "\(a).mp3"))
        #expect(service.file(of: try #require(try library.episode(id: a))) == nil)
    }

    @Test func namesFilesByTheirKind() throws {
        func name(_ address: String, _ type: String) throws -> String {
            let url = try #require(URL(string: address))
            let response = URLResponse(url: url, mimeType: type, expectedContentLength: 1, textEncodingName: nil)
            return DownloadRules.fileName(episodeID: 7, audioURL: url, response: response)
        }
        #expect(try name("https://example.com/a.m4a?token=1", "application/octet-stream") == "7.m4a")
        #expect(try name("https://example.com/play.php", "audio/mpeg") == "7.mp3")
        #expect(try name("https://example.com/play", "application/octet-stream") == "7.mp3")
    }

    @Test func estimatesTheTimeLeft() {
        #expect(DownloadRules.secondsLeft(received: 30, total: 100, since: 10, elapsed: 4) == 14)
        #expect(DownloadRules.secondsLeft(received: 30, total: 100, since: 10, elapsed: 1) == nil)
        #expect(DownloadRules.secondsLeft(received: 30, total: nil, since: 10, elapsed: 4) == nil)
        #expect(DownloadRules.secondsLeft(received: 10, total: 100, since: 10, elapsed: 4) == nil)
    }

    @Test func offersTheCommandThatFitsTheSelection() {
        #expect(DownloadCommand(for: [nil, .failed, .paused, .downloading]) == .download)
        #expect(DownloadCommand(for: [.downloading, .paused, .failed]) == .retry)
        #expect(DownloadCommand(for: [.downloading, .paused, .waiting]) == .resume)
        #expect(DownloadCommand(for: [.downloaded, .downloading]) == .pause)
        #expect(DownloadCommand(for: [.waiting, .downloaded]) == nil)
        #expect(DownloadCommand(for: []) == nil)
    }

    @Test func progressIsLiveWhileRunningAndRememberedAfter() async throws {
        try service.download([a])
        try await eventually { await transfers.running["A"] != nil }
        await transfers.report("A", received: 40, total: 100)
        try await eventually { service.progress(of: try episode(a)).fraction == 0.4 }
        try service.pause([a])
        try await eventually { try state(a) == .paused && service.progress.isEmpty }
        #expect(service.progress(of: try episode(a)) == DownloadProgress(received: 40, total: 100))
    }
}
