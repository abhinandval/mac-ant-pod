import Foundation
import GRDB

public struct Podcast: Codable, Identifiable, Hashable, Sendable, FetchableRecord {
    public var id: Int64
    public var feedURL: URL
    public var title: String
    public var author: String?
    public var summary: String?
    public var artworkURL: URL?
    public var websiteURL: URL?
    public var etag: String?
    public var lastModified: String?
    public var lastRefreshedAt: Date?
    /// Why the most recent refresh failed; nil when it succeeded.
    public var lastError: String?
    public var subscribedAt: Date
}

/// An episode as shown in lists and handed to the player. Show notes are left
/// out because they are large and lists never display them.
public struct EpisodeSummary: Codable, Identifiable, Hashable, Sendable, FetchableRecord {
    public var id: Int64
    public var podcastId: Int64
    public var podcastTitle: String
    public var artworkURL: URL?
    public var title: String
    public var audioURL: URL
    public var publishedAt: Date
    public var duration: Double?
    public var position: Double
    public var lastPlayedAt: Date?
    public var playedAt: Date?

    public var isPlayed: Bool { playedAt != nil }
}

/// One entry in the log that a future sync feature will send to a server.
public struct LibraryChange: Codable, Hashable, Sendable, FetchableRecord {
    public enum Kind: String, Codable, Sendable { case subscribe, unsubscribe, play }
    public var kind: Kind
    public var feedURL: URL
    public var episodeIdentity: String?
    public var position: Double?
    public var duration: Double?
    public var changedAt: Date
}
