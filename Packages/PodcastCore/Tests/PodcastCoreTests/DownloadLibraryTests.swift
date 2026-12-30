import Foundation
import GRDB
import Testing

@testable import PodcastCore

@Suite struct DownloadLibraryTests {
    let library: Library
    let a: Int64, b: Int64, c: Int64

    init() async throws {
        library = try Library()
        (a, b, c) = try await library.addShow(["A", "B", "C"])
    }

    func titles(_ filter: EpisodeFilter) async throws -> [String] { try await library.episodes(filter).map(\.title) }

    @Test func askingQueuesTheEpisodeAndEmptiesTheInbox() async throws {
        try library.setInInbox(true, [a, b])
        try library.enqueue([c], at: .back)
        try library.requestDownloads([b, c, a])
        // C was queued already, so it keeps its place.
        #expect(try await titles(.queue) == ["C", "B", "A"])
        #expect(try await titles(.inbox).isEmpty)
        #expect(try await titles(.downloads) == ["B", "C", "A"])
    }

    @Test func resumingLeavesTheQueueAlone() async throws {
        try library.requestDownloads([a])
        try library.pauseDownloads([a])
        try library.dequeue([a])
        try library.requestDownloads([a])
        #expect(try library.episode(id: a)?.downloadState == .waiting)
        #expect(try await titles(.queue).isEmpty)
    }

    @Test func finishedDownloadsFollowUnfinishedOnesNewestFirst() async throws {
        try library.requestDownloads([a, b, c])
        #expect(try library.finishDownload(a, fileName: "1.mp3", bytes: 10, now: Date(timeIntervalSince1970: 1)))
        #expect(try library.finishDownload(b, fileName: "2.mp3", bytes: 20, now: Date(timeIntervalSince1970: 2)))
        #expect(try await titles(.downloads) == ["C", "B", "A"])
        // Asking again for a finished download changes nothing.
        try library.requestDownloads([a])
        #expect(try library.episode(id: a)?.isDownloaded == true)
    }

    @Test func totalsFollowChanges() async throws {
        try library.requestDownloads([a, b, c])
        try library.startDownload(b)
        _ = try library.finishDownload(a, fileName: "1.mp3", bytes: 10)
        try library.failDownload(c, error: "No", detail: "No, really")
        for try await totals in library.observeDownloadTotals() {
            #expect(totals.episodes == 3 && totals.downloading == 1 && totals.waiting == 0)
            #expect(totals.failed == 1 && totals.bytes == 10)
            break
        }
    }

    @Test func removingKeepsTheEpisodeQueued() async throws {
        try library.requestDownloads([a, b])
        _ = try library.finishDownload(a, fileName: "1.mp3", bytes: 10)
        #expect(try library.removeDownloads([a, b, c]) == ["1.mp3"])
        #expect(try await titles(.downloads).isEmpty)
        #expect(try await titles(.queue) == ["A", "B"])
        #expect(try library.finishDownload(b, fileName: "2.mp3", bytes: 1) == false)
    }

    @Test func markingPlayedKeepsTheFile() async throws {
        try library.requestDownloads([a])
        _ = try library.finishDownload(a, fileName: "1.mp3", bytes: 10)
        try library.setPlayed(true, [a])
        #expect(try library.episode(id: a)?.downloadFileName == "1.mp3")
    }

    /// Sorting the few downloads is fine; reading every episode to find them is not.
    @Test func theListStartsFromTheDownloads() throws {
        let (sql, arguments) = Library.episodesQuery(.downloads, playState: .all, search: "", limit: 200)
        let plan = try library.database.read { db in
            try Row.fetchAll(db, sql: "EXPLAIN QUERY PLAN \(sql)", arguments: arguments).map { $0["detail"] as String }
        }
        #expect(!plan.contains { $0.hasPrefix("SCAN episode") }, "\(plan)")
    }
}

extension Library {
    /// Subscribes to a show with three episodes and returns their ids in the same order.
    func addShow(_ titles: [String]) async throws -> (Int64, Int64, Int64) {
        let feed = try FeedParser.parse(
            rss(titles.map { item($0, guid: $0) }.joined()), baseURL: URL(string: "https://example.com/feed")!)
        try await subscribe(to: URL(string: "https://example.com/feed")!, feed: feed, validators: FeedValidators())
        let ids = Dictionary(uniqueKeysWithValues: try await episodes().map { ($0.title, $0.id) })
        return (ids[titles[0], default: 0], ids[titles[1], default: 0], ids[titles[2], default: 0])
    }
}
