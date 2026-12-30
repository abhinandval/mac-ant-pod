import Foundation
import GRDB

/// The local podcast library. Every read and write of saved data goes through here.
public final class Library: Sendable {
    let database: any DatabaseWriter

    public init(path: String) throws {
        var configuration = Configuration()
        configuration.busyMode = .timeout(5)
        database = try DatabasePool(path: path, configuration: configuration)
        try Self.migrator.migrate(database)
    }

    /// An empty library that lives only in memory, for tests and previews.
    public init() throws {
        database = try DatabaseQueue()
        try Self.migrator.migrate(database)
    }

    static var migrator: DatabaseMigrator {
        var migrator = DatabaseMigrator()
        migrator.registerMigration("v1") { db in
            try db.create(table: "podcast") { t in
                t.autoIncrementedPrimaryKey("id")
                t.column("feedURL", .text).notNull().unique()
                t.column("title", .text).notNull()
                t.column("author", .text)
                t.column("summary", .text)
                t.column("artworkURL", .text)
                t.column("websiteURL", .text)
                t.column("etag", .text)
                t.column("lastModified", .text)
                t.column("lastRefreshedAt", .datetime)
                t.column("lastError", .text)
                t.column("subscribedAt", .datetime).notNull()
            }
            try db.create(table: "episode") { t in
                t.autoIncrementedPrimaryKey("id")
                t.column("podcastId", .integer).notNull().references("podcast", onDelete: .cascade)
                t.column("identity", .text).notNull()
                t.column("title", .text).notNull()
                t.column("audioURL", .text).notNull()
                t.column("notesHTML", .text)
                t.column("publishedAt", .datetime).notNull()
                t.column("duration", .double)
                t.column("position", .double).notNull().defaults(to: 0)
                t.column("lastPlayedAt", .datetime)
                t.column("playedAt", .datetime)
                t.uniqueKey(["podcastId", "identity"])
            }
            try db.create(index: "episode_published", on: "episode", columns: ["publishedAt"])
            try db.create(index: "episode_podcast_published", on: "episode", columns: ["podcastId", "publishedAt"])
            // Deliberately not linked to other tables: an unsubscribe must outlive its podcast.
            try db.create(table: "change") { t in
                t.autoIncrementedPrimaryKey("id")
                t.column("kind", .text).notNull()
                t.column("feedURL", .text).notNull()
                t.column("episodeIdentity", .text)
                t.column("position", .double)
                t.column("duration", .double)
                t.column("changedAt", .datetime).notNull()
            }
        }
        migrator.registerMigration("v2 inbox and queue") { db in
            try db.alter(table: "episode") { t in
                t.add(column: "isInInbox", .boolean).notNull().defaults(to: false)
                t.add(column: "queuePosition", .integer)
            }
            // Partial, so they hold only the few episodes being triaged.
            try db.execute(
                sql: """
                    CREATE INDEX episode_inbox ON episode (publishedAt) WHERE isInInbox;
                    CREATE INDEX episode_queue ON episode (queuePosition) WHERE queuePosition IS NOT NULL;
                    """)
        }
        migrator.registerMigration("v3 favorites") { db in
            try db.alter(table: "episode") { t in t.add(column: "favoritedAt", .datetime) }
            try db.execute(
                sql: "CREATE INDEX episode_favorites ON episode (favoritedAt) WHERE favoritedAt IS NOT NULL")
        }
        migrator.registerMigration("v4 history") { db in
            try db.execute(
                sql: "CREATE INDEX episode_history ON episode (lastPlayedAt) WHERE lastPlayedAt IS NOT NULL")
        }
        migrator.registerMigration("v5 in progress") { db in
            // Few episodes are in progress, so without this a filtered list reads the whole library.
            try db.execute(
                sql: "CREATE INDEX episode_in_progress ON episode (publishedAt) WHERE position > 0 AND playedAt IS NULL"
            )
        }
        migrator.registerMigration("v6 episode links") { db in
            try db.alter(table: "episode") { t in t.add(column: "webURL", .text) }
            // Otherwise an unchanged feed would answer "not modified", and its episodes would never
            // get their links.
            try db.execute(sql: "UPDATE podcast SET etag = NULL, lastModified = NULL")
        }
        migrator.registerMigration("v7 downloads") { db in
            // Apart from the episode, because few episodes have one and it changes far more often.
            try db.create(table: "download") { t in
                // Also the order in which downloads were asked for.
                t.autoIncrementedPrimaryKey("id")
                t.column("episodeId", .integer).notNull().unique().references("episode", onDelete: .cascade)
                t.column("state", .text).notNull()
                t.column("fileName", .text)
                t.column("receivedBytes", .integer)
                t.column("totalBytes", .integer)
                t.column("resumeData", .blob)
                t.column("error", .text)
                t.column("errorDetail", .text)
                t.column("finishedAt", .datetime)
            }
        }
        return migrator
    }

    // MARK: Reading

    static let episodeQuery = """
        SELECT episode.id, episode.podcastId, podcast.title AS podcastTitle, podcast.artworkURL,
               episode.title, episode.audioURL, episode.webURL, episode.publishedAt,
               episode.duration, episode.position, episode.lastPlayedAt, episode.playedAt,
               episode.isInInbox, episode.queuePosition, episode.favoritedAt,
               download.state AS downloadState, download.fileName AS downloadFileName,
               download.receivedBytes AS downloadReceivedBytes, download.totalBytes AS downloadTotalBytes,
               download.error AS downloadError, download.errorDetail AS downloadErrorDetail,
               download.finishedAt AS downloadedAt
        FROM episode JOIN podcast ON podcast.id = episode.podcastId
                     LEFT JOIN download ON download.episodeId = episode.id
        """

    private static func fetchPodcasts(_ db: Database) throws -> [Podcast] {
        try Podcast.fetchAll(db, sql: "SELECT * FROM podcast ORDER BY title COLLATE NOCASE, id")
    }

    /// The SQL behind every episode list, kept apart from running it so tests can check its plan.
    static func episodesQuery(_ filter: EpisodeFilter, playState: PlayStateFilter, search: String, limit: Int)
        -> (sql: String, arguments: StatementArguments)
    {
        let newestFirst = "episode.publishedAt DESC, episode.id DESC"
        var conditions: [String] = []
        var arguments: StatementArguments = []
        let order: String
        switch filter {
        case .all:
            order = newestFirst
        case .inbox:
            conditions.append("episode.isInInbox")
            order = newestFirst
        case .queue:
            conditions.append("episode.queuePosition IS NOT NULL")
            order = "episode.queuePosition"
        case .favorites:
            conditions.append("episode.favoritedAt IS NOT NULL")
            order = "episode.favoritedAt DESC, episode.id DESC"
        // Everything listened to, even briefly. Marking an episode played by hand doesn't count.
        case .history:
            conditions.append("episode.lastPlayedAt IS NOT NULL")
            order = "episode.lastPlayedAt DESC, episode.id DESC"
        // Unfinished ones in the order they were asked for, then finished ones, newest first.
        case .downloads:
            conditions.append("download.id IS NOT NULL")
            order = "download.finishedAt IS NOT NULL, download.finishedAt DESC, download.id"
        case .podcast(let id):
            conditions.append("episode.podcastId = ?")
            arguments += [id]
            order = newestFirst
        }
        switch playState {
        case .all: break
        case .unplayed: conditions.append("episode.playedAt IS NULL")
        // Written as the episode_in_progress index states it, so SQLite can use the index.
        case .inProgress: conditions.append("episode.position > 0 AND episode.playedAt IS NULL")
        }
        let words = search.trimmingCharacters(in: .whitespacesAndNewlines)
        if !words.isEmpty {
            // LIKE ignores case for ASCII letters. Escaping keeps % and _ from acting as wildcards.
            conditions.append(#"episode.title LIKE ? ESCAPE '\'"#)
            let escaped = words.replacing(#"\"#, with: #"\\"#).replacing("%", with: #"\%"#)
                .replacing("_", with: #"\_"#)
            arguments += ["%\(escaped)%"]
        }
        let whereClause = conditions.isEmpty ? "" : "WHERE " + conditions.joined(separator: " AND ")
        return ("\(episodeQuery) \(whereClause) ORDER BY \(order) LIMIT ?", arguments + [limit])
    }

    private static func fetchEpisodes(
        _ db: Database, _ filter: EpisodeFilter, playState: PlayStateFilter, search: String, limit: Int
    ) throws -> [EpisodeSummary] {
        let (sql, arguments) = episodesQuery(filter, playState: playState, search: search, limit: limit)
        return try EpisodeSummary.fetchAll(db, sql: sql, arguments: arguments)
    }

    public func podcasts() async throws -> [Podcast] {
        try await database.read { try Self.fetchPodcasts($0) }
    }

    /// Episodes in `filter`, narrowed to `playState` and to titles that contain `search`.
    public func episodes(
        _ filter: EpisodeFilter = .all, playState: PlayStateFilter = .all, titleContaining search: String = "",
        limit: Int = .max
    ) async throws -> [EpisodeSummary] {
        try await database.read {
            try Self.fetchEpisodes($0, filter, playState: playState, search: search, limit: limit)
        }
    }

    public func episode(id: Int64) throws -> EpisodeSummary? {
        try database.read {
            try EpisodeSummary.fetchOne($0, sql: "\(Self.episodeQuery) WHERE episode.id = ?", arguments: [id])
        }
    }

    /// Show notes as the feed sent them; see `ShowNotes` to display them.
    public func notesHTML(episodeID: Int64) async throws -> String? {
        try await database.read {
            try String.fetchOne($0, sql: "SELECT notesHTML FROM episode WHERE id = ?", arguments: [episodeID])
        }
    }

    /// The unfinished episode heard most recently, offered again at launch.
    public func lastPlayedEpisode() throws -> EpisodeSummary? {
        try database.read {
            try EpisodeSummary.fetchOne(
                $0,
                sql: """
                    \(Self.episodeQuery) WHERE episode.lastPlayedAt IS NOT NULL AND episode.playedAt IS NULL
                    ORDER BY episode.lastPlayedAt DESC LIMIT 1
                    """)
        }
    }

    public func changes() async throws -> [LibraryChange] {
        try await database.read { try LibraryChange.fetchAll($0, sql: "SELECT * FROM change ORDER BY id") }
    }

    /// Emits the current podcasts, then again after every change to them.
    public func observePodcasts() -> AsyncValueObservation<[Podcast]> {
        ValueObservation.tracking { try Self.fetchPodcasts($0) }
            .removeDuplicates().values(in: database)
    }

    /// Emits the first episodes that match, then again after every change to them.
    public func observeEpisodes(
        _ filter: EpisodeFilter, playState: PlayStateFilter = .all, titleContaining search: String = "", limit: Int
    ) -> AsyncValueObservation<[EpisodeSummary]> {
        ValueObservation.tracking {
            try Self.fetchEpisodes($0, filter, playState: playState, search: search, limit: limit)
        }
        .removeDuplicates().values(in: database)
    }

    // MARK: Subscriptions

    func podcastID(feedURL: URL) async throws -> Int64? {
        try await database.read {
            try Int64.fetchOne($0, sql: "SELECT id FROM podcast WHERE feedURL = ?", arguments: [feedURL.absoluteString])
        }
    }

    @discardableResult
    func subscribe(to feedURL: URL, feed: ParsedFeed, validators: FeedValidators, now: Date = .now) async throws
        -> Int64
    {
        try await database.write { db in
            if let id = try Int64.fetchOne(
                db, sql: "SELECT id FROM podcast WHERE feedURL = ?", arguments: [feedURL.absoluteString])
            {
                throw FeedError.alreadySubscribed(podcastID: id)
            }
            try db.execute(
                sql: "INSERT INTO podcast (feedURL, title, subscribedAt) VALUES (?, ?, ?)",
                arguments: [feedURL.absoluteString, feed.title, now])
            let id = db.lastInsertedRowID
            try Self.apply(feed, validators: validators, to: id, now: now, in: db)
            try db.execute(
                sql: "INSERT INTO change (kind, feedURL, changedAt) VALUES ('subscribe', ?, ?)",
                arguments: [feedURL.absoluteString, now])
            return id
        }
    }

    /// Subscribes to feeds that haven't been loaded yet. Returns only those that are new.
    func addSubscriptions(_ subscriptions: [OPML.Subscription], now: Date = .now) async throws -> [Podcast] {
        try await database.write { db in
            try subscriptions.compactMap { subscription in
                let address = subscription.feedURL.absoluteString
                try db.execute(
                    sql: "INSERT OR IGNORE INTO podcast (feedURL, title, subscribedAt) VALUES (?, ?, ?)",
                    arguments: [address, subscription.title ?? subscription.feedURL.host() ?? address, now])
                guard db.changesCount > 0 else { return nil }
                let id = db.lastInsertedRowID
                try db.execute(
                    sql: "INSERT INTO change (kind, feedURL, changedAt) VALUES ('subscribe', ?, ?)",
                    arguments: [address, now])
                return try Podcast.fetchOne(db, sql: "SELECT * FROM podcast WHERE id = ?", arguments: [id])
            }
        }
    }

    public func unsubscribe(podcastID: Int64, now: Date = .now) async throws {
        try await database.write { db in
            try db.execute(
                sql: """
                    INSERT INTO change (kind, feedURL, changedAt) SELECT 'unsubscribe', feedURL, ? FROM podcast WHERE id = ?
                    """, arguments: [now, podcastID])
            try db.execute(sql: "DELETE FROM podcast WHERE id = ?", arguments: [podcastID])
        }
    }

    // MARK: Refreshing

    func update(podcastID: Int64, with feed: ParsedFeed, validators: FeedValidators, now: Date = .now) async throws {
        try await database.write { try Self.apply(feed, validators: validators, to: podcastID, now: now, in: $0) }
    }

    /// Records a refresh that brought nothing new: `error` is nil if the feed was unchanged.
    func finishRefresh(podcastID: Int64, error: String?, now: Date = .now) async throws {
        try await database.write {
            try $0.execute(
                sql: "UPDATE podcast SET lastError = ?, lastRefreshedAt = ? WHERE id = ?",
                arguments: [error, now, podcastID])
        }
    }

    private static func apply(
        _ feed: ParsedFeed, validators: FeedValidators, to podcastID: Int64, now: Date, in db: Database
    ) throws {
        try db.execute(
            sql: """
                UPDATE podcast SET title = ?, author = ?, summary = ?, artworkURL = ?, websiteURL = ?,
                    etag = ?, lastModified = ?, lastRefreshedAt = ?, lastError = NULL WHERE id = ?
                """,
            arguments: [
                feed.title, feed.author, feed.summary, feed.artworkURL?.absoluteString,
                feed.websiteURL?.absoluteString, validators.etag, validators.lastModified, now, podcastID,
            ])
        // The podcast may have been unsubscribed while its feed was downloading.
        guard db.changesCount > 0 else { return }

        // Only news goes to the Inbox: never the back catalogue, whether it arrives with the
        // subscription or a feed publishes it later. Undated episodes count as news once the
        // podcast has others to compare with.
        let undatedIsNew = try Bool.fetchOne(
            db, sql: "SELECT EXISTS (SELECT 1 FROM episode WHERE podcastId = ?)", arguments: [podcastID])
        let subscribedAt = try Date.fetchOne(
            db, sql: "SELECT subscribedAt FROM podcast WHERE id = ?", arguments: [podcastID])

        // Episodes that left the feed stay in the library, so listening history survives.
        let upsert = try db.makeStatement(
            sql: """
                INSERT INTO episode
                    (podcastId, identity, title, audioURL, webURL, notesHTML, publishedAt, duration, isInInbox)
                VALUES (:podcast, :identity, :title, :audio, :web, :notes, COALESCE(:published, :now), :duration,
                    COALESCE(:published > :subscribed, :undatedIsNew))
                ON CONFLICT (podcastId, identity) DO UPDATE SET
                    title = excluded.title, audioURL = excluded.audioURL, webURL = excluded.webURL,
                    notesHTML = excluded.notesHTML,
                    publishedAt = COALESCE(:published, publishedAt), duration = COALESCE(excluded.duration, duration)
                """)
        for episode in feed.episodes {
            try upsert.execute(arguments: [
                "podcast": podcastID, "identity": episode.identity, "title": episode.title,
                "audio": episode.audioURL.absoluteString, "web": episode.webURL?.absoluteString,
                "notes": episode.notesHTML,
                "published": episode.publishedAt, "now": now, "duration": episode.duration,
                "subscribed": subscribedAt, "undatedIsNew": undatedIsNew,
            ])
        }
    }

    // MARK: Playback state

    /// Saves how far the listener got. Set `isStopping` when playback pauses or ends,
    /// so the change log gets one entry per listening stretch, not one every few seconds.
    ///
    /// Synchronous so that it completes even while the app is quitting.
    public func savePosition(
        episodeID: Int64, position: Double, duration: Double?, isStopping: Bool, now: Date = .now
    ) throws {
        try database.write { db in
            try db.execute(
                sql: """
                    UPDATE episode SET position = ?, duration = COALESCE(?, duration), lastPlayedAt = ?, playedAt = NULL
                    WHERE id = ?
                    """, arguments: [position, duration, now, episodeID])
            if isStopping { try Self.logPlay(episodeID: episodeID, position: position, now: now, in: db) }
        }
    }

    /// A nil `position` means the episode was heard to the end.
    static func logPlay(episodeID: Int64, position: Double?, now: Date, in db: Database) throws {
        try db.execute(
            sql: """
                INSERT INTO change (kind, feedURL, episodeIdentity, position, duration, changedAt)
                SELECT 'play', podcast.feedURL, episode.identity, COALESCE(?, episode.duration), episode.duration, ?
                FROM episode JOIN podcast ON podcast.id = episode.podcastId WHERE episode.id = ?
                """, arguments: [position, now, episodeID])
    }
}
