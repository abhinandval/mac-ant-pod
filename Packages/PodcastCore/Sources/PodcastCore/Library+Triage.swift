import Foundation
import GRDB

/// Deciding what to hear: the Inbox, the queue and played state.
extension Library {
    public enum QueuePlace: Sendable {
        case back
        /// Directly after this episode, or at the front if it isn't queued.
        case after(Int64?)
    }

    /// Emits how many episodes wait in the Inbox and the queue, then again when that changes.
    public func observeTriageCounts() -> AsyncValueObservation<TriageCounts> {
        ValueObservation.tracking {
            try TriageCounts.fetchOne(
                $0,
                sql: """
                    SELECT (SELECT COUNT(*) FROM episode WHERE isInInbox) AS inbox,
                           (SELECT COUNT(*) FROM episode WHERE queuePosition IS NOT NULL) AS queue
                    """) ?? TriageCounts()
        }
        .removeDuplicates().values(in: database)
    }

    // MARK: Inbox

    /// Takes episodes out of the Inbox, or puts them back. They stay unplayed either way.
    public func setInInbox(_ isInInbox: Bool, _ ids: [Int64]) throws {
        try database.write { db in
            for id in ids {
                try db.execute(sql: "UPDATE episode SET isInInbox = ? WHERE id = ?", arguments: [isInInbox, id])
            }
        }
    }

    // MARK: Queue

    /// Queues episodes in the given order and takes them out of the Inbox.
    /// Episodes that are already queued move to the new place.
    public func enqueue(_ ids: [Int64], at place: QueuePlace) throws {
        try database.write { db in
            var queue = try Self.queuedIDs(db).filter { !ids.contains($0) }
            switch place {
            case .back:
                queue += ids
            case .after(let id):
                let index = id.flatMap(queue.firstIndex).map { $0 + 1 } ?? 0
                queue.insert(contentsOf: ids, at: index)
            }
            try Self.writeQueue(queue, db)
        }
    }

    public func dequeue(_ ids: [Int64]) throws {
        try database.write { try Self.dequeue(ids, $0) }
    }

    /// Puts the queue in the given order. Episodes queued since that order was read go to the end.
    public func reorderQueue(_ ids: [Int64]) throws {
        try database.write { db in
            let queued = try Self.queuedIDs(db)
            let known = ids.filter(Set(queued).contains)
            try Self.writeQueue(known + queued.filter { !Set(known).contains($0) }, db)
        }
    }

    // MARK: Played state

    /// Marking episodes played also takes them out of the Inbox and the queue.
    public func setPlayed(_ isPlayed: Bool, _ ids: [Int64], now: Date = .now) throws {
        try database.write { db in
            for id in ids { try Self.setPlayed(isPlayed, id, now: now, db) }
        }
    }

    /// Marks an episode heard to the end and returns the one queued after it.
    public func finish(episodeID: Int64, now: Date = .now) throws -> EpisodeSummary? {
        try database.write { db in
            let position =
                try Int.fetchOne(db, sql: "SELECT queuePosition FROM episode WHERE id = ?", arguments: [episodeID])
            try Self.setPlayed(true, episodeID, now: now, db)
            // An episode that was taken off the queue while playing is followed by the whole queue.
            return try EpisodeSummary.fetchOne(
                db,
                sql: "\(Self.episodeQuery) WHERE episode.queuePosition > ? ORDER BY episode.queuePosition LIMIT 1",
                arguments: [position ?? -1])
        }
    }

    // MARK: Shared steps

    private static func setPlayed(_ isPlayed: Bool, _ id: Int64, now: Date, _ db: Database) throws {
        try db.execute(
            sql: "UPDATE episode SET playedAt = ?, position = 0 WHERE id = ?", arguments: [isPlayed ? now : nil, id])
        if isPlayed {
            try db.execute(sql: "UPDATE episode SET isInInbox = FALSE WHERE id = ?", arguments: [id])
            try dequeue([id], db)
        }
        try logPlay(episodeID: id, position: isPlayed ? nil : 0, now: now, in: db)
    }

    private static func queuedIDs(_ db: Database) throws -> [Int64] {
        try Int64.fetchAll(
            db, sql: "SELECT id FROM episode WHERE queuePosition IS NOT NULL ORDER BY queuePosition")
    }

    private static func writeQueue(_ ids: [Int64], _ db: Database) throws {
        for (position, id) in ids.enumerated() {
            try db.execute(
                sql: "UPDATE episode SET queuePosition = ?, isInInbox = FALSE WHERE id = ?", arguments: [position, id])
        }
    }

    private static func dequeue(_ ids: [Int64], _ db: Database) throws {
        for id in ids {
            try db.execute(sql: "UPDATE episode SET queuePosition = NULL WHERE id = ?", arguments: [id])
        }
    }
}
