import Foundation
import GRDB

/// Which episodes the listener wants on this Mac, and how far each file has come.
extension Library {
    /// What a transfer needs to start, or to go on from where it stopped.
    struct DownloadJob: Decodable, Sendable, FetchableRecord {
        var episodeId: Int64
        var audioURL: URL
        var resumeData: Data?
        var receivedBytes: Int64?
        var totalBytes: Int64?
    }

    /// Emits the totals over all downloads, then again when they change.
    public func observeDownloadTotals() -> AsyncValueObservation<DownloadTotals> {
        ValueObservation.tracking {
            try DownloadTotals.fetchOne(
                $0,
                sql: """
                    SELECT COUNT(*) AS episodes,
                           COUNT(*) FILTER (WHERE state = 'downloading') AS downloading,
                           COUNT(*) FILTER (WHERE state = 'waiting') AS waiting,
                           COUNT(*) FILTER (WHERE state = 'failed') AS failed,
                           COALESCE(SUM(receivedBytes) FILTER (WHERE state = 'downloaded'), 0) AS bytes
                    FROM download
                    """) ?? DownloadTotals()
        }
        .removeDuplicates().values(in: database)
    }

    /// The podcast's episodes with a download, whatever its state.
    public func downloadedEpisodeIDs(podcastID: Int64) throws -> [Int64] {
        try database.read {
            try Int64.fetchAll(
                $0,
                sql: """
                    SELECT download.episodeId FROM download JOIN episode ON episode.id = download.episodeId
                    WHERE episode.podcastId = ?
                    """, arguments: [podcastID])
        }
    }

    /// Asks for episodes to be downloaded, in the given order, and queues those that aren't queued yet.
    /// Paused and failed downloads wait for their turn again; finished ones stay as they are.
    func requestDownloads(_ ids: [Int64]) throws {
        try database.write { db in
            var added: [Int64] = []
            for id in ids {
                try db.execute(
                    sql: """
                        INSERT OR IGNORE INTO download (episodeId, state) SELECT id, 'waiting' FROM episode WHERE id = ?
                        """, arguments: [id])
                if db.changesCount > 0 { added.append(id) }
                try db.execute(
                    sql: """
                        UPDATE download SET state = 'waiting', error = NULL, errorDetail = NULL
                        WHERE episodeId = ? AND state IN ('paused', 'failed')
                        """, arguments: [id])
            }
            let queued = Set(try Self.queuedIDs(db))
            try Self.writeQueue(try Self.queuedIDs(db) + added.filter { !queued.contains($0) }, db)
        }
    }

    /// The waiting download that was asked for first, leaving out `excluded`.
    func nextDownload(excluding excluded: Set<Int64>) throws -> DownloadJob? {
        try database.read { db in
            try DownloadJob.fetchAll(
                db,
                sql: """
                    SELECT download.episodeId, episode.audioURL, download.resumeData,
                           download.receivedBytes, download.totalBytes
                    FROM download JOIN episode ON episode.id = download.episodeId
                    WHERE download.state = 'waiting' ORDER BY download.id
                    """
            )
            .first { !excluded.contains($0.episodeId) }
        }
    }

    /// Resume data counts once. The partial file grows from here on, so after a crash the data would no
    /// longer fit it, and the system would silently put the same part into the file twice.
    func startDownload(_ id: Int64) throws {
        try setDownload(
            id, "state = 'downloading', resumeData = NULL, receivedBytes = NULL, totalBytes = NULL")
    }

    /// Puts a download back in its place among the waiting, unless the listener has paused or removed it.
    func requeueDownload(_ id: Int64) throws {
        try database.write {
            try $0.execute(
                sql: "UPDATE download SET state = 'waiting' WHERE episodeId = ? AND state = 'downloading'",
                arguments: [id])
        }
    }

    /// No transfer survives a quit or a crash, so whatever was running waits again.
    func requeueInterruptedDownloads() throws {
        try database.write { try $0.execute(sql: "UPDATE download SET state = 'waiting' WHERE state = 'downloading'") }
    }

    /// What must stay on disk: the finished files, and the partial files that resume data refers to.
    func downloadLeftovers() throws -> (fileNames: Set<String>, resumeData: [Data]) {
        try database.read { db in
            (
                try String.fetchSet(db, sql: "SELECT fileName FROM download WHERE fileName IS NOT NULL"),
                try Data.fetchAll(db, sql: "SELECT resumeData FROM download WHERE resumeData IS NOT NULL")
            )
        }
    }

    func pauseDownloads(_ ids: [Int64]) throws {
        try database.write { db in
            for id in ids {
                try db.execute(
                    sql:
                        "UPDATE download SET state = 'paused' WHERE episodeId = ? AND state IN ('waiting', 'downloading')",
                    arguments: [id])
            }
        }
    }

    /// Keeps what a stopped transfer needs to go on, whatever state the listener has put it in since.
    func saveDownloadProgress(_ id: Int64, resumeData: Data?, received: Int64?, total: Int64?) throws {
        try setDownload(id, "resumeData = ?, receivedBytes = ?, totalBytes = ?", [resumeData, received, total])
    }

    func failDownload(_ id: Int64, error: String, detail: String) throws {
        try setDownload(id, "state = 'failed', error = ?, errorDetail = ?", [error, detail])
    }

    /// Returns false when the download was removed in the meantime, so its file isn't wanted.
    func finishDownload(_ id: Int64, fileName: String, bytes: Int64, now: Date = .now) throws -> Bool {
        try setDownload(
            id,
            """
            state = 'downloaded', fileName = ?, receivedBytes = ?, totalBytes = ?, finishedAt = ?,
            resumeData = NULL, error = NULL, errorDetail = NULL
            """, [fileName, bytes, bytes, now])
    }

    /// Forgets downloads and returns the names of their files. The episodes keep their place in the queue.
    func removeDownloads(_ ids: [Int64]) throws -> [String] {
        try database.write { db in
            try ids.compactMap { id in
                try String.fetchOne(
                    db, sql: "DELETE FROM download WHERE episodeId = ? RETURNING fileName", arguments: [id])
            }
        }
    }

    @discardableResult
    private func setDownload(_ id: Int64, _ assignments: String, _ values: StatementArguments = []) throws -> Bool {
        try database.write { db in
            try db.execute(
                sql: "UPDATE download SET \(assignments) WHERE episodeId = ?", arguments: values + [id])
            return db.changesCount > 0
        }
    }
}
