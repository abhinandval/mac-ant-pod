import Foundation
import Synchronization

/// How much of a file has arrived. `total` is nil when the server doesn't say.
public struct TransferProgress: Equatable, Sendable {
    public var received: Int64
    public var total: Int64?
}

/// A transfer that ended early, with what the next one needs to go on from the same place.
struct TransferStopped: Error {
    var cause: any Error
    var resumeData: Data?
}

/// Downloads one file to a temporary place, which the caller then owns.
enum FileTransfer {
    /// Cancelling the surrounding task stops the transfer and throws `TransferStopped`.
    @Sendable static func download(
        _ url: URL, resumeData: Data?, progress: @escaping @Sendable (TransferProgress) -> Void
    ) async throws -> (URL, URLResponse) {
        let configuration = URLSessionConfiguration.default
        configuration.requestCachePolicy = .reloadIgnoringLocalCacheData
        // Episodes are kept as files, so caching them too would only take up the disk twice.
        configuration.urlCache = nil
        configuration.httpAdditionalHeaders = ["User-Agent": "MacAntPod"]

        let delegate = TransferDelegate(progress: progress)
        let session = URLSession(configuration: configuration, delegate: delegate, delegateQueue: nil)
        // A session keeps its delegate alive until it is invalidated.
        defer { session.finishTasksAndInvalidate() }
        let task = resumeData.map { session.downloadTask(withResumeData: $0) } ?? session.downloadTask(with: url)
        return try await withTaskCancellationHandler {
            try await withCheckedThrowingContinuation {
                delegate.deliver(to: $0)
                task.resume()
            }
        } onCancel: {
            task.cancel { delegate.end(.failure(TransferStopped(cause: CancellationError(), resumeData: $0))) }
        }
    }
}

private final class TransferDelegate: NSObject, URLSessionDownloadDelegate {
    private typealias Outcome = Result<(URL, URLResponse), any Error>

    private struct State {
        var continuation: CheckedContinuation<(URL, URLResponse), any Error>?
        var outcome: Outcome?
        var file: Result<URL, any Error>?
        var lastReport: ContinuousClock.Instant?
    }

    /// Often enough to look alive, without redrawing the list for every packet.
    private static let reportInterval: Duration = .milliseconds(250)

    private let state = Mutex(State())
    private let progress: @Sendable (TransferProgress) -> Void

    init(progress: @escaping @Sendable (TransferProgress) -> Void) { self.progress = progress }

    /// The transfer can be cancelled before anyone waits for it, so an outcome is kept until then.
    func deliver(to continuation: CheckedContinuation<(URL, URLResponse), any Error>) {
        let outcome = state.withLock { state in
            if state.outcome == nil { state.continuation = continuation }
            return state.outcome
        }
        if let outcome { continuation.resume(with: outcome) }
    }

    /// Only the first outcome counts: cancelling reports twice.
    func end(_ outcome: Result<(URL, URLResponse), any Error>) {
        let continuation = state.withLock { state in
            guard state.outcome == nil else { return nil as CheckedContinuation<(URL, URLResponse), any Error>? }
            state.outcome = outcome
            defer { state.continuation = nil }
            return state.continuation
        }
        continuation?.resume(with: outcome)
    }

    func urlSession(
        _: URLSession, downloadTask _: URLSessionDownloadTask, didWriteData _: Int64, totalBytesWritten: Int64,
        totalBytesExpectedToWrite: Int64
    ) {
        let isDue = state.withLock { state in
            if let last = state.lastReport, .now - last < Self.reportInterval { return false }
            state.lastReport = .now
            return true
        }
        guard isDue else { return }
        progress(
            TransferProgress(
                received: totalBytesWritten, total: totalBytesExpectedToWrite > 0 ? totalBytesExpectedToWrite : nil))
    }

    func urlSession(_: URLSession, downloadTask _: URLSessionDownloadTask, didFinishDownloadingTo location: URL) {
        // The system deletes the file when this method returns.
        let file = Result {
            // Named like the system's partial files, so the next launch clears it if the app quits right now.
            let kept = FileManager.default.temporaryDirectory
                .appending(path: "CFNetworkDownload_\(UUID().uuidString)")
            try FileManager.default.moveItem(at: location, to: kept)
            return kept
        }
        state.withLock { $0.file = file }
    }

    func urlSession(_: URLSession, task: URLSessionTask, didCompleteWithError error: (any Error)?) {
        if let error = error as? URLError {
            // `cancel(byProducingResumeData:)` reports cancellation itself, with the data to go on.
            guard error.code != .cancelled else { return }
            return end(.failure(TransferStopped(cause: error, resumeData: error.downloadTaskResumeData)))
        }
        if let error { return end(.failure(error)) }
        guard let file = state.withLock({ $0.file }), let response = task.response else {
            return end(.failure(URLError(.badServerResponse)))
        }
        end(file.map { ($0, response) })
    }
}
