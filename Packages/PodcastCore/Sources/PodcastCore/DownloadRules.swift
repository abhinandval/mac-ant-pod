import Foundation
import UniformTypeIdentifiers

public enum DownloadError: LocalizedError, Equatable {
    case http(Int)
    case notAudio

    public var errorDescription: String? {
        switch self {
        case .http(404), .http(410): "The file no longer exists."
        case .http(401), .http(403): "The server refused access."
        case .http: "The server returned an error."
        case .notAudio: "The server sent a web page instead of audio."
        }
    }

    /// The description in full, with what the listener can do about it.
    public var detail: String {
        switch self {
        case .http(404), .http(410):
            "The file no longer exists at the address in the feed. Refreshing the podcast may bring a new one."
        case .http(401), .http(403): "The server refused access to the file. The podcast may be private."
        case .http(let code): "The server returned an error (HTTP \(code)). It often helps to try again later."
        case .notAudio:
            "The server sent a web page instead of audio. Some networks do this until you sign in to them."
        }
    }
}

/// The one thing that moves a selection's downloads forward, or holds them.
public enum DownloadCommand: Equatable, Sendable {
    case download, retry, resume, pause

    /// What needs the listener most comes first. Nil when everything is waiting or finished.
    public init?(for states: [DownloadState?]) {
        if states.contains(nil) {
            self = .download
        } else if states.contains(.failed) {
            self = .retry
        } else if states.contains(.paused) {
            self = .resume
        } else if states.contains(.downloading) {
            self = .pause
        } else {
            return nil
        }
    }
}

enum DownloadRules {
    /// Whether the connection failed, and not the server or the file, so that trying again soon may help.
    static func isConnectionLoss(_ error: any Error) -> Bool {
        guard let code = (error as? URLError)?.code else { return false }
        // For a few seconds after the network returns, servers can't be looked up or reached yet.
        let notReady: [URLError.Code] = [.cannotFindHost, .dnsLookupFailed, .cannotConnectToHost]
        return ([.notConnectedToInternet, .networkConnectionLost, .dataNotAllowed, .timedOut] + notReady).contains(code)
    }

    /// How long the rest takes at the speed so far; nil until the speed says something.
    static func secondsLeft(received: Int64, total: Int64?, since start: Int64, elapsed: Double) -> Double? {
        guard let total, elapsed >= 2, received > start else { return nil }
        return Double(max(0, total - received)) * elapsed / Double(received - start)
    }

    static func check(_ response: URLResponse) throws {
        if let status = (response as? HTTPURLResponse)?.statusCode, !(200..<300).contains(status) {
            throw DownloadError.http(status)
        }
        if response.mimeType == "text/html" { throw DownloadError.notAudio }
    }

    /// Playback goes by the file's extension, so this looks for one that names a kind of audio or video.
    static func fileName(episodeID: Int64, audioURL: URL, response: URLResponse) -> String {
        let types = [
            UTType(filenameExtension: audioURL.pathExtension), response.mimeType.flatMap { UTType(mimeType: $0) },
        ]
        let type = types.compactMap { $0 }.first { $0.conforms(to: .audiovisualContent) } ?? .mp3
        return "\(episodeID).\(type.preferredFilenameExtension ?? "mp3")"
    }
}
