import Foundation
import Testing

@testable import PodcastCore

@Suite struct TriageTests {
    let library: Library
    let server = FakeServer()
    let service: FeedService
    let url = "https://example.com/feed"

    init() throws {
        library = try Library()
        service = FeedService(library: library) { [server] in try await server.answer($0) }
    }

    func dated(_ name: String, _ date: Date?) -> String {
        let extra = date.map { "<pubDate>\($0.formatted(.iso8601))</pubDate>" } ?? ""
        return item(name, guid: name, extra: extra)
    }

    /// Subscribes to a show with these episodes, listed newest first, and returns their ids by title.
    func subscribe(_ names: String...) async throws -> [String: Int64] {
        let items = names.enumerated().map { dated($1, Date(timeIntervalSince1970: Double(1_000_000 - $0 * 1000))) }
        await server.set(url, .init(body: rss(items.joined())))
        try await service.subscribe(to: url)
        return Dictionary(uniqueKeysWithValues: try await library.episodes().map { ($0.title, $0.id) })
    }

    func titles(_ filter: EpisodeFilter) async throws -> [String] { try await library.episodes(filter).map(\.title) }

    @Test func onlyNewsReachesTheInbox() async throws {
        await server.set(url, .init(body: rss(dated("Old", .now - 1000) + dated("Undated", nil))))
        try await service.subscribe(to: url)
        #expect(try await titles(.inbox).isEmpty)

        let items = [
            dated("New", .now + 60), dated("Undated2", nil), dated("Unearthed", .now - 5000), dated("Old", .now - 1000),
        ]
        await server.set(url, .init(body: rss(items.joined())))
        try await service.refreshAll()
        #expect(Set(try await titles(.inbox)) == ["New", "Undated2"])
    }

    @Test func dismissedEpisodesStayUnplayedAndDoNotReturn() async throws {
        await server.set(url, .init(body: rss(dated("A", nil))))
        try await service.subscribe(to: url)
        await server.set(url, .init(body: rss(dated("A", nil) + dated("New", nil))))
        try await service.refreshAll()
        let new = try #require(try await library.episodes(.inbox).first)

        try library.setInInbox(false, [new.id])
        try await service.refreshAll()
        #expect(try await titles(.inbox).isEmpty)
        #expect(try library.episode(id: new.id)?.isPlayed == false)

        try library.setInInbox(true, [new.id])
        #expect(try await titles(.inbox) == ["New"])
    }

    @Test func queueingKeepsOrderAndEmptiesTheInbox() async throws {
        let ids = try await subscribe("A", "B", "C", "D")
        let (a, b, c, d) = (ids["A", default: 0], ids["B", default: 0], ids["C", default: 0], ids["D", default: 0])
        try library.setInInbox(true, [a, b])

        try library.enqueue([b, a], at: .back)
        #expect(try await titles(.queue) == ["B", "A"])
        #expect(try await titles(.inbox).isEmpty)
        try library.enqueue([c], at: .after(b))
        #expect(try await titles(.queue) == ["B", "C", "A"])
        try library.enqueue([d], at: .after(nil))
        #expect(try await titles(.queue) == ["D", "B", "C", "A"])
        try library.enqueue([a], at: .after(d))
        #expect(try await titles(.queue) == ["D", "A", "B", "C"])
        try library.dequeue([a, c])
        #expect(try await titles(.queue) == ["D", "B"])
        // An order read before C was queued again must not drop C.
        try library.enqueue([c], at: .back)
        try library.reorderQueue([b, d, a])
        #expect(try await titles(.queue) == ["B", "D", "C"])
    }

    @Test func finishingPlaysTheNextQueuedEpisode() async throws {
        let ids = try await subscribe("A", "B", "C")
        let (a, b, c) = (ids["A", default: 0], ids["B", default: 0], ids["C", default: 0])
        try library.enqueue([a, b, c], at: .back)
        #expect(try library.finish(episodeID: b)?.title == "C")
        #expect(try library.episode(id: b)?.isPlayed == true)
        #expect(try await titles(.queue) == ["A", "C"])
        #expect(try library.finish(episodeID: c) == nil)
        // Finishing something outside the queue moves on to the queue.
        #expect(try library.finish(episodeID: b)?.title == "A")
    }

    @Test func markingPlayedLeavesInboxAndQueue() async throws {
        let ids = try await subscribe("A", "B")
        let (a, b) = (ids["A", default: 0], ids["B", default: 0])
        try library.enqueue([a], at: .back)
        try library.setInInbox(true, [b])
        try library.setPlayed(true, [a, b])
        #expect(try await titles(.queue).isEmpty)
        #expect(try await titles(.inbox).isEmpty)
        try library.setPlayed(false, [a])
        #expect(try library.episode(id: a)?.isPlayed == false)
    }

    @Test func countsFollowChanges() async throws {
        let ids = try await subscribe("A", "B", "C")
        try library.setInInbox(true, Array(ids.values))
        try library.enqueue([ids["A", default: 0]], at: .back)
        for try await counts in library.observeTriageCounts() {
            #expect(counts.inbox == 2 && counts.queue == 1)
            break
        }
    }

    @Test func sortsTheQueue() async throws {
        _ = try await subscribe("Ep 10", "Ep 2")
        var episodes = try await library.episodes()
        episodes[0].duration = 50
        #expect(QueueSort.title.sorted(episodes).map(\.title) == ["Ep 2", "Ep 10"])
        #expect(QueueSort.oldestFirst.sorted(episodes).map(\.title) == ["Ep 2", "Ep 10"])
        #expect(QueueSort.shortestFirst.sorted(episodes).map(\.title) == ["Ep 10", "Ep 2"])
        #expect(QueueSort.longestFirst.sorted(episodes).map(\.title) == ["Ep 10", "Ep 2"])
        #expect(QueueSort.podcast.sorted(episodes) == episodes)
    }

    @Test func selectionMovesOnAfterTriage() {
        #expect(TriageRules.selection(afterRemoving: [1], from: [1, 2, 3]) == 2)
        #expect(TriageRules.selection(afterRemoving: [3], from: [1, 2, 3]) == 2)
        #expect(TriageRules.selection(afterRemoving: [2, 3], from: [1, 2, 3]) == 1)
        #expect(TriageRules.selection(afterRemoving: [1, 3], from: [1, 2, 3, 4]) == 4)
        #expect(TriageRules.selection(afterRemoving: [1], from: [1]) == nil)
        #expect(TriageRules.selection(afterRemoving: [9], from: [1]) == nil)
    }

    @Test func movesUpAndDownOnePlace() {
        #expect(TriageRules.movingUp([3], in: [1, 2, 3, 4]) == [1, 3, 2, 4])
        #expect(TriageRules.movingDown([2], in: [1, 2, 3, 4]) == [1, 3, 2, 4])
        // Neighbors keep together, and scattered episodes each move one place.
        #expect(TriageRules.movingUp([2, 3], in: [1, 2, 3, 4]) == [2, 3, 1, 4])
        #expect(TriageRules.movingDown([2, 3], in: [1, 2, 3, 4]) == [1, 4, 2, 3])
        #expect(TriageRules.movingUp([2, 4], in: [1, 2, 3, 4]) == [2, 1, 4, 3])
        // At the edge nothing changes, which also disables the command.
        #expect(TriageRules.movingUp([1, 2], in: [1, 2, 3]) == [1, 2, 3])
        #expect(TriageRules.movingDown([3], in: [1, 2, 3]) == [1, 2, 3])
    }
}
