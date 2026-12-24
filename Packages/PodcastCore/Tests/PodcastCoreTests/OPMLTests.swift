import Foundation
import Testing

@testable import PodcastCore

@Suite struct OPMLTests {
    /// The shape AntennaPod exports, plus folders and the oddities other apps add.
    let file = Data(
        """
        <?xml version='1.0' encoding='UTF-8' standalone='no' ?>
        <opml version="2.0"><head><title>AntennaPod Subscriptions</title></head><body>
        <outline text="A &amp; B" title="A &amp; B" type="rss" xmlUrl="https://example.com/a?x=1&amp;y=2" htmlUrl="https://example.com" />
        <outline text="Folder"><outline text="Nested" type="rss" xmlURL="feed://example.com/b"/></outline>
        <outline text="Again" type="rss" xmlUrl="https://example.com/b"/>
        <outline type="rss" title="" text="" xmlUrl="https://example.com/c"/>
        <outline text="Bad" type="rss" xmlUrl="not a url"/>
        </body></opml>
        """.utf8)

    @Test func readsSubscriptions() throws {
        let subscriptions = try OPML.read(file)
        #expect(subscriptions.map(\.title) == ["A & B", "Nested", nil])
        #expect(
            subscriptions.map(\.feedURL.absoluteString) == [
                "https://example.com/a?x=1&y=2", "https://example.com/b", "https://example.com/c",
            ])
    }

    @Test(arguments: ["", "hello", "<opml><body/></opml>"])
    func rejectsFilesWithoutSubscriptions(_ text: String) {
        #expect(throws: OPML.ReadError.self) { try OPML.read(Data(text.utf8)) }
    }

    @Test func importKeepsUnreachableFeedsAndSurvivesRoundTrip() async throws {
        let server = FakeServer()
        let library = try Library()
        let service = FeedService(library: library) { try await server.answer($0) }
        let old = item("Old", guid: "old", extra: "<pubDate>Tue, 02 Jun 2020 08:30:00 GMT</pubDate>")
        await server.set("https://example.com/a?x=1&y=2", .init(body: rss(old + item("Undated"))))
        await server.set("https://example.com/b", .init(body: rss(old, channel: "<title>B &lt;live&gt; \"q\"</title>")))

        try await service.subscribe(to: "https://example.com/b")
        let result = try await service.importSubscriptions(try OPML.read(file))
        #expect(result == ImportResult(added: 2, alreadySubscribed: 1, unreachable: 1))
        #expect(try await library.podcasts().map(\.title) == ["B <live> \"q\"", "example.com", "Show"])
        #expect(try await library.episodes(.inbox).isEmpty)

        await server.set("https://example.com/c", .init(body: rss(old)))
        try await service.refreshAll()
        let podcasts = try await library.podcasts()
        #expect(podcasts.allSatisfy { $0.lastError == nil })
        let exported = try OPML.read(OPML.write(podcasts))
        #expect(exported.map(\.feedURL) == podcasts.map(\.feedURL))
        #expect(exported.map(\.title) == podcasts.map(\.title))
    }
}
