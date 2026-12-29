import Foundation
import GRDB
import Testing

@testable import PodcastCore

/// A stand-in web server whose answers tests can change.
actor FakeServer {
    struct Reply {
        var status = 200
        var body = Data()
        var headers: [String: String] = [:]
    }
    var replies: [String: Reply] = [:]
    var requests: [URLRequest] = []
    func set(_ url: String, _ reply: Reply?) { replies[url] = reply }
    func answer(_ request: URLRequest) throws -> (Data, URLResponse) {
        requests.append(request)
        guard let url = request.url, let reply = replies[url.absoluteString] else { throw URLError(.cannotFindHost) }
        return (
            reply.body,
            HTTPURLResponse(url: url, statusCode: reply.status, httpVersion: nil, headerFields: reply.headers)!
        )
    }
}

@Suite struct LibraryTests {
    let library: Library
    let server = FakeServer()
    let service: FeedService
    let url = "https://example.com/feed"

    init() throws {
        library = try Library()
        service = FeedService(library: library) { [server] in try await server.answer($0) }
    }

    @Test func subscribeStoresPodcastAndEpisodes() async throws {
        await server.set(
            url, .init(body: rss(item("A", guid: "a", extra: "<description>Hi</description>") + item("B", guid: "b"))))
        let id = try await service.subscribe(to: "example.com/feed")
        #expect(try await library.podcasts().map(\.title) == ["Show"])
        #expect(Set(try await library.episodes(.podcast(id)).map(\.title)) == ["A", "B"])
        #expect(try await library.changes().map(\.kind) == [.subscribe])
        let first = try #require(try await library.episodes().first { $0.title == "A" })
        #expect(try await library.notesHTML(episodeID: first.id) == "Hi")
    }

    @Test func subscribingTwiceReportsExistingPodcast() async throws {
        await server.set(url, .init(body: rss(item("A"))))
        let id = try await service.subscribe(to: url)
        await #expect(throws: FeedError.alreadySubscribed(podcastID: id)) {
            try await service.subscribe(to: "feed://example.com/feed")
        }
        #expect(try await library.podcasts().count == 1)
    }

    @Test func failedSubscribeLeavesNothingBehind() async throws {
        await server.set(url, .init(status: 404))
        await #expect(throws: FeedError.http(404)) { try await service.subscribe(to: url) }
        #expect(try await library.podcasts().isEmpty)
    }

    @Test func refreshKeepsProgressAndRemovedEpisodes() async throws {
        await server.set(url, .init(body: rss(item("A", guid: "a") + item("Old", guid: "old"))))
        try await service.subscribe(to: url)
        let before = try #require(try await library.episodes().first { $0.title == "A" })
        try library.savePosition(episodeID: before.id, position: 42, duration: 100, isStopping: true)

        await server.set(url, .init(body: rss(item("New", guid: "new") + item("Renamed", guid: "a"))))
        try await service.refreshAll()
        let after = try #require(try library.episode(id: before.id))
        #expect(after.title == "Renamed" && after.position == 42 && after.duration == 100)
        #expect(after.publishedAt == before.publishedAt)
        #expect(Set(try await library.episodes().map(\.title)) == ["New", "Renamed", "Old"])
    }

    @Test func oneBrokenFeedDoesNotBlockOthers() async throws {
        for n in 0..<15 {
            await server.set("https://example.com/\(n)", .init(body: rss(item("A"), channel: "<title>S\(n)</title>")))
            try await service.subscribe(to: "https://example.com/\(n)")
        }
        await server.set("https://example.com/0", nil)
        await server.set("https://example.com/1", .init(status: 500))
        for n in 2..<15 { await server.set("https://example.com/\(n)", .init(body: rss(item("A") + item("B")))) }
        try await service.refreshAll()
        let podcasts = try await library.podcasts()
        #expect(podcasts.filter { $0.lastError != nil }.count == 2)
        #expect(try await library.episodes().count == 2 + 13 * 2)

        await server.set("https://example.com/0", .init(body: rss(item("A"))))
        await server.set("https://example.com/1", .init(body: rss(item("A"))))
        try await service.refreshAll()
        #expect(try await library.podcasts().allSatisfy { $0.lastError == nil })
    }

    @Test func unchangedFeedIsNotDownloadedAgain() async throws {
        await server.set(url, .init(body: rss(item("A")), headers: ["ETag": "\"v1\""]))
        try await service.subscribe(to: url)
        await server.set(url, .init(status: 304))
        try await service.refreshAll()
        #expect(await server.requests.last?.value(forHTTPHeaderField: "If-None-Match") == "\"v1\"")
        #expect(try await library.podcasts()[0].lastError == nil)
        #expect(try await library.episodes().count == 1)
    }

    @Test func refreshFollowsTheEpisodeLink() async throws {
        await server.set(url, .init(body: rss(item("A", guid: "a", extra: "<link>https://example.com/a</link>"))))
        try await service.subscribe(to: url)
        #expect(try await library.episodes().map(\.webURL?.absoluteString) == ["https://example.com/a"])

        await server.set(url, .init(body: rss(item("A", guid: "a", extra: "<link>https://example.com/b</link>"))))
        try await service.refreshAll()
        #expect(try await library.episodes().map(\.webURL?.absoluteString) == ["https://example.com/b"])
    }

    @Test func episodesStoredBeforeLinksGetThemAtTheNextRefresh() async throws {
        let folder = FileManager.default.temporaryDirectory.appending(path: UUID().uuidString)
        try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
        defer { try? FileManager.default.removeItem(at: folder) }
        let path = folder.appending(path: "library.sqlite").path
        let old = try DatabaseQueue(path: path)
        try Library.migrator.migrate(old, upTo: "v5 in progress")
        try await old.write { [url] db in
            try db.execute(
                sql: """
                    INSERT INTO podcast (id, feedURL, title, etag, lastModified, subscribedAt)
                    VALUES (1, ?, 'Show', '"v1"', 'yesterday', '2026-01-01 00:00:00.000');
                    INSERT INTO episode (id, podcastId, identity, title, audioURL, publishedAt, position)
                    VALUES (7, 1, 'a', 'A', 'https://cdn.example.com/A.mp3', '2026-01-01 00:00:00.000', 42);
                    """, arguments: [url])
        }
        try old.close()

        let library = try Library(path: path)
        #expect(try library.episode(id: 7)?.webURL == nil)

        await server.set(url, .init(body: rss(item("A", guid: "a", extra: "<link>https://example.com/a</link>"))))
        try await FeedService(library: library) { [server] in try await server.answer($0) }.refreshAll()
        // With the old validators, the server could have answered that nothing changed.
        let request = try #require(await server.requests.last)
        #expect(request.value(forHTTPHeaderField: "If-None-Match") == nil)
        #expect(request.value(forHTTPHeaderField: "If-Modified-Since") == nil)
        let episode = try #require(try library.episode(id: 7))
        #expect(episode.webURL?.absoluteString == "https://example.com/a" && episode.position == 42)
    }

    @Test func brokenCopyIsNotRememberedAsCurrent() async throws {
        await server.set(url, .init(body: rss(item("A")).dropLast(12), headers: ["ETag": "\"bad\""]))
        try await service.subscribe(to: url)
        #expect(try await library.podcasts()[0].etag == nil)
    }

    @Test func playedStateAndResume() async throws {
        await server.set(url, .init(body: rss(item("A", guid: "a"))))
        let podcast = try await service.subscribe(to: url)
        let id = try await library.episodes()[0].id
        #expect(try library.lastPlayedEpisode() == nil)

        try library.savePosition(episodeID: id, position: 5, duration: 60, isStopping: false)
        #expect(try await library.changes().count == 1)
        try library.savePosition(episodeID: id, position: 10, duration: nil, isStopping: true)
        #expect(try library.lastPlayedEpisode()?.position == 10)

        try library.setPlayed(true, [id])
        #expect(try library.lastPlayedEpisode() == nil)
        #expect(try library.episode(id: id)?.isPlayed == true)

        try await library.unsubscribe(podcastID: podcast)
        #expect(try await library.episodes().isEmpty)
        let changes = try await library.changes()
        #expect(changes.map(\.kind) == [.subscribe, .play, .play, .unsubscribe])
        #expect(changes.map(\.position) == [nil, 10, 60, nil])
    }

    @Test func reopeningFromDiskKeepsPosition() async throws {
        let folder = FileManager.default.temporaryDirectory.appending(path: UUID().uuidString)
        try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
        defer { try? FileManager.default.removeItem(at: folder) }
        let path = folder.appending(path: "library.sqlite").path
        let body = rss(item("A"))
        let first = try Library(path: path)
        try await FeedService(library: first) {
            (
                $0.url.map { _ in body }!,
                HTTPURLResponse(url: $0.url!, statusCode: 200, httpVersion: nil, headerFields: nil)!
            )
        }
        .subscribe(to: url)
        try first.savePosition(episodeID: 1, position: 33, duration: 60, isStopping: false)
        #expect(try Library(path: path).lastPlayedEpisode()?.position == 33)
    }

    @Test(arguments: [
        ("example.com/a", "https://example.com/a"), (" http://example.com/a \n", "http://example.com/a"),
        ("feed://example.com/a", "https://example.com/a"), ("feed:https://example.com/a", "https://example.com/a"),
        ("pcast://example.com/a", "https://example.com/a"), ("http://localhost:8080/a", "http://localhost:8080/a"),
    ])
    func normalizesAddresses(_ input: String, _ expected: String) throws {
        #expect(try FeedService.normalize(input).absoluteString == expected)
    }

    @Test(arguments: ["", "hello", "file:///etc/passwd", "ftp://example.com/a", "javascript:alert(1)"])
    func rejectsBadAddresses(_ input: String) {
        #expect(throws: FeedError.invalidURL) { try FeedService.normalize(input) }
    }

    @Test func resumeRules() {
        let now = Date.now
        func resume(_ position: Double, _ ago: Double) -> Double {
            PlaybackRules.resumePosition(position: position, lastPlayedAt: now - ago, duration: 100, now: now)
        }
        #expect(resume(50, 10) == 50)
        #expect(resume(50, 61) == 47)
        #expect(resume(50, 3_601) == 40)
        #expect(resume(50, 90_000) == 30)
        #expect(resume(5, 90_000) == 0)
        #expect(resume(99.5, 10) == 0)
    }
}
