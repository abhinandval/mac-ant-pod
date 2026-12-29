import Foundation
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
}
