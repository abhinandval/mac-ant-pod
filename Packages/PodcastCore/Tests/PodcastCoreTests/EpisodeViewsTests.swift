import Foundation
import GRDB
import Testing

@testable import PodcastCore

/// Favorites, History and the filters of All Episodes.
@Suite struct EpisodeViewsTests {
    let library: Library
    let server = FakeServer()
    let service: FeedService
    let url = "https://example.com/feed"
    let start = Date(timeIntervalSince1970: 1_000_000)

    init() throws {
        library = try Library()
        service = FeedService(library: library) { [server] in try await server.answer($0) }
    }

    /// Subscribes to a show with these episodes, listed newest first, and returns their ids by title.
    func subscribe(_ names: [String]) async throws -> [String: Int64] {
        let items = names.enumerated().map { index, name in
            let date = start - Double(index * 1000)
            return item(name, guid: name, extra: "<pubDate>\(date.formatted(.iso8601))</pubDate>")
        }
        await server.set(url, .init(body: rss(items.joined())))
        try await service.subscribe(to: url)
        return Dictionary(uniqueKeysWithValues: try await library.episodes().map { ($0.title, $0.id) })
    }

    func titles(_ filter: EpisodeFilter) async throws -> [String] { try await library.episodes(filter).map(\.title) }

    // MARK: Favorites

    @Test func favoritesListTheMostRecentlyStarredFirst() async throws {
        let ids = try await subscribe(["A", "B", "C"])
        let (a, b, c) = (ids["A", default: 0], ids["B", default: 0], ids["C", default: 0])

        try library.setFavorite(true, [c], now: start)
        try library.setFavorite(true, [a], now: start + 60)
        #expect(try await titles(.favorites) == ["A", "C"])
        #expect(try library.episode(id: a)?.isFavorite == true)
        #expect(try library.episode(id: b)?.isFavorite == false)

        // Starring a favorite again keeps its place.
        try library.setFavorite(true, [c, b], now: start + 120)
        #expect(try await titles(.favorites) == ["B", "A", "C"])

        try library.setFavorite(false, [a], now: start + 180)
        #expect(try await titles(.favorites) == ["B", "C"])
        #expect(try library.episode(id: a)?.isFavorite == false)
    }

    @Test func restoringStarsPutsFavoritesBackInOrder() async throws {
        let ids = try await subscribe(["A", "B", "C"])
        let (a, b, c) = (ids["A", default: 0], ids["B", default: 0], ids["C", default: 0])
        try library.setFavorite(true, [a], now: start)
        try library.setFavorite(true, [b], now: start + 60)
        let before = try [a, b, c].map { try #require(try library.episode(id: $0)) }

        try library.setFavorite(false, [a, b])
        try library.setFavorite(true, [c])
        try library.restoreFavorites(Dictionary(uniqueKeysWithValues: before.map { ($0.id, $0.favoritedAt) }))
        #expect(try await titles(.favorites) == ["B", "A"])
    }

    @Test func favoritesOutlastPlayingAndRefreshing() async throws {
        let ids = try await subscribe(["A"])
        let a = ids["A", default: 0]
        try library.setFavorite(true, [a])

        try library.setPlayed(true, [a])
        try library.setPlayed(false, [a])
        try await service.refreshAll()
        #expect(try await titles(.favorites) == ["A"])
    }

    // MARK: History

    @Test func historyHoldsWhatWasHeardMostRecentFirst() async throws {
        let ids = try await subscribe(["A", "B", "C", "D"])
        let (a, b, c, d) = (ids["A", default: 0], ids["B", default: 0], ids["C", default: 0], ids["D", default: 0])

        try library.savePosition(episodeID: a, position: 30, duration: 600, isStopping: true, now: start)
        try library.savePosition(episodeID: b, position: 30, duration: 600, isStopping: true, now: start + 60)
        try library.savePosition(episodeID: c, position: 590, duration: 600, isStopping: false, now: start + 120)
        _ = try library.finish(episodeID: c, now: start + 125)
        // Marked played by hand without listening: not part of the history.
        try library.setPlayed(true, [d], now: start + 180)
        #expect(try await titles(.history) == ["C", "B", "A"])

        // Marking unplayed keeps the history; listening again moves the episode to the top.
        try library.setPlayed(false, [c], now: start + 240)
        try library.savePosition(episodeID: a, position: 60, duration: 600, isStopping: true, now: start + 300)
        #expect(try await titles(.history) == ["A", "C", "B"])
    }

    @Test func historyIsGroupedByDay() throws {
        var calendar = Calendar(identifier: .gregorian)
        calendar.timeZone = try #require(TimeZone(identifier: "UTC"))
        // Wednesday 30 December 2026, 10:00 UTC.
        let now = try Date("2026-12-30T10:00:00Z", strategy: .iso8601)
        let hour = 3600.0
        func episode(_ id: Int64, heardHoursAgo hours: Double) -> EpisodeSummary {
            EpisodeSummary(
                id: id, podcastId: 1, podcastTitle: "Show", title: "\(id)",
                audioURL: URL(filePath: "/\(id).mp3"), publishedAt: now, position: 0,
                lastPlayedAt: now - hours * hour, isInInbox: false)
        }
        let episodes = [
            episode(1, heardHoursAgo: 1), episode(2, heardHoursAgo: 9), episode(3, heardHoursAgo: 11),
            episode(4, heardHoursAgo: 3 * 24), episode(5, heardHoursAgo: 6 * 24 + 9),
            episode(6, heardHoursAgo: 7 * 24 + 9),
        ]

        let days = HistoryRules.days(episodes, now: now, calendar: calendar)
        #expect(days.map { $0.episodes.map(\.id) } == [[1, 2], [3], [4], [5], [6]])
        func day(hoursAgo hours: Double) -> Date { calendar.startOfDay(for: now - hours * hour) }
        // A weekday name is clear for six days; after that it would repeat today's.
        #expect(
            days.map(\.heading) == [
                .today, .yesterday, .weekday(day(hoursAgo: 3 * 24)), .weekday(day(hoursAgo: 6 * 24 + 9)),
                .date(day(hoursAgo: 7 * 24 + 9)),
            ])
    }

    // MARK: Filters and search

    @Test func listsNarrowToUnplayedOrInProgress() async throws {
        let ids = try await subscribe(["A", "B", "C", "D"])
        try library.savePosition(episodeID: ids["B", default: 0], position: 30, duration: 600, isStopping: true)
        try library.setPlayed(true, [ids["C", default: 0]])

        func titles(_ playState: PlayStateFilter) async throws -> [String] {
            try await library.episodes(.all, playState: playState).map(\.title)
        }
        #expect(try await titles(.all) == ["A", "B", "C", "D"])
        #expect(try await titles(.unplayed) == ["A", "B", "D"])
        #expect(try await titles(.inProgress) == ["B"])
    }

    @Test func searchMatchesTitlesWithoutRegardToCase() async throws {
        let ids = try await subscribe(["Ocean Sounds", "Deep ocean", "100% Pure", "100 Pure", "a_b", "axb"])
        func titles(_ search: String, in filter: EpisodeFilter = .all) async throws -> [String] {
            try await library.episodes(filter, titleContaining: search).map(\.title)
        }
        #expect(try await titles("OCEAN") == ["Ocean Sounds", "Deep ocean"])
        #expect(try await titles("  ocean ") == ["Ocean Sounds", "Deep ocean"])
        // Wildcard characters match only themselves.
        #expect(try await titles("100%") == ["100% Pure"])
        #expect(try await titles("a_b") == ["a_b"])
        #expect(try await titles("").count == 6)

        try library.setFavorite(true, [ids["Deep ocean", default: 0], ids["axb", default: 0]])
        #expect(try await titles("ocean", in: .favorites) == ["Deep ocean"])
    }

    /// The PRD asks for 50,000 episodes to stay responsive, so lists must not read or sort every episode.
    @Test(arguments: [
        (EpisodeFilter.all, PlayStateFilter.all), (.all, .inProgress), (.inbox, .all), (.queue, .all),
        (.favorites, .all), (.history, .all), (.podcast(1), .all),
    ])
    func listsUseAnIndex(_ filter: EpisodeFilter, _ playState: PlayStateFilter) throws {
        let (sql, arguments) = Library.episodesQuery(filter, playState: playState, search: "", limit: 200)
        let plan = try library.database.read { db in
            try Row.fetchAll(db, sql: "EXPLAIN QUERY PLAN \(sql)", arguments: arguments).map { $0["detail"] as String }
        }
        // Walking an index in order is fine: it stops at the limit. Reading the table, or sorting it, is not.
        #expect(!plan.contains { $0 == "SCAN episode" || $0.contains("TEMP B-TREE") }, "\(plan)")
    }
}
