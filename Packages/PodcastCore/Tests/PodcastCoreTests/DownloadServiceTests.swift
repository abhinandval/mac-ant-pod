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
    let service: DownloadService
    let a: Int64, b: Int64, c: Int64

    init() async throws {
        library = try Library()
        (a, b, c) = try await library.addShow(["A", "B", "C"])
        service = try DownloadService(library: library, folder: folder) { [transfers] in
            try await transfers.run($0, $1, $2)
        }
    }

    deinit { try? FileManager.default.removeItem(at: folder) }

    func state(_ id: Int64) throws -> DownloadState? { try library.episode(id: id)?.downloadState }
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
}
