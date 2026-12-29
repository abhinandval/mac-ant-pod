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
    /// The episode's web page, or nil when its feed names none or hasn't been read since links were stored.
    public var webURL: URL?
    public var publishedAt: Date
    public var duration: Double?
    public var position: Double
    public var lastPlayedAt: Date?
    public var playedAt: Date?
    /// New and not yet decided on.
    public var isInInbox: Bool
    /// Order in the queue, or nil when not queued. Gaps between values are normal.
    public var queuePosition: Int?
    /// When the listener starred the episode, or nil when it isn't a favorite.
    public var favoritedAt: Date?

    public var isPlayed: Bool { playedAt != nil }
    public var isQueued: Bool { queuePosition != nil }
    public var isFavorite: Bool { favoritedAt != nil }
}

/// Which episodes a list shows.
public enum EpisodeFilter: Hashable, Sendable {
    case all, inbox, queue, favorites, history
    case podcast(Int64)
}

/// Narrows a list by how far the listener got.
public enum PlayStateFilter: Hashable, Sendable, CaseIterable {
    case all
    /// Not heard to the end, including episodes in progress.
    case unplayed
    case inProgress
}

public struct TriageCounts: Codable, Equatable, Sendable, FetchableRecord {
    public var inbox = 0
    public var queue = 0
    public init() {}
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
