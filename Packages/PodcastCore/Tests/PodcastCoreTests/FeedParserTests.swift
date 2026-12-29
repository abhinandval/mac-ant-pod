import Foundation
import Testing

@testable import PodcastCore

let base = URL(string: "https://example.com/show/feed.xml")!

func rss(_ items: String, channel: String = "<title>Show</title>") -> Data {
    Data(
        """
        <?xml version="1.0" encoding="UTF-8"?>
        <rss version="2.0" xmlns:itunes="http://www.itunes.com/dtds/podcast-1.0.dtd" xmlns:content="http://purl.org/rss/1.0/modules/content/">
        <channel>\(channel)\(items)</channel></rss>
        """.utf8)
}

func item(_ name: String, guid: String? = nil, extra: String = "") -> String {
    let guid = guid.map { "<guid>\($0)</guid>" } ?? ""
    return
        "<item><title>\(name)</title>\(guid)<enclosure url=\"https://cdn.example.com/\(name).mp3\" type=\"audio/mpeg\"/>\(extra)</item>"
}

@Suite struct FeedParserTests {
    @Test func readsRSS() throws {
        let feed = try FeedParser.parse(
            rss(
                item(
                    "One", guid: "g1",
                    extra: """
                        <pubDate>Tue, 02 Jun 2026 08:30:00 +0200</pubDate><itunes:duration>1:02:03</itunes:duration>
                        <description>short</description><content:encoded><![CDATA[<p>Long & full</p>]]></content:encoded>
                        """),
                channel: """
                    <title>My &amp; Show</title><link>https://example.com</link><itunes:author>Ann</itunes:author>
                    <itunes:image href="/art.jpg"/><image><url>https://example.com/old.png</url><title>Wrong</title></image>
                    """), baseURL: base)
        #expect(feed.title == "My & Show")
        #expect(feed.author == "Ann")
        #expect(feed.artworkURL?.absoluteString == "https://example.com/art.jpg")
        #expect(feed.websiteURL?.absoluteString == "https://example.com")
        #expect(!feed.isPartial)
        let episode = try #require(feed.episodes.first)
        #expect(episode.identity == "g1")
        #expect(episode.notesHTML == "<p>Long & full</p>")
        #expect(episode.duration == 3723)
        #expect(episode.publishedAt == (try Date("2026-06-02T06:30:00Z", strategy: .iso8601)))
    }

    @Test func readsAtom() throws {
        let feed = try FeedParser.parse(
            Data(
                """
                <feed xmlns="http://www.w3.org/2005/Atom"><title>Atom</title><link href="https://a.example"/>
                <author><name>Bo</name></author>
                <entry><id>e1</id><title>E</title><updated>2026-01-02T03:04:05Z</updated>
                <link rel="alternate" href="https://a.example/e"/><link rel="enclosure" type="audio/mpeg" href="e.mp3"/></entry></feed>
                """.utf8), baseURL: base)
        #expect(feed.title == "Atom" && feed.author == "Bo")
        #expect(feed.websiteURL?.absoluteString == "https://a.example")
        #expect(feed.episodes.map(\.identity) == ["e1"])
        #expect(feed.episodes[0].audioURL.absoluteString == "https://example.com/show/e.mp3")
    }

    @Test func readsEpisodeLinksFromRSS() throws {
        let feed = try FeedParser.parse(
            rss(
                item("Absolute", extra: "<link> https://example.com/one </link>")
                    + item("Relative", extra: "<link>/two</link>")
                    + item("Unsafe", extra: "<link>javascript:alert(1)</link>")
                    + item("Missing"),
                channel: "<title>Show</title><link>https://example.com</link>"), baseURL: base)
        #expect(
            feed.episodes.map(\.webURL?.absoluteString) == [
                "https://example.com/one", "https://example.com/two", nil, nil,
            ])
    }

    @Test func readsTheMainEpisodeLinkFromAtom() throws {
        let feed = try FeedParser.parse(
            Data(
                """
                <feed xmlns="http://www.w3.org/2005/Atom"><title>Atom</title><link href="https://a.example"/>
                <entry><id>e1</id><title>E</title><link rel="enclosure" type="audio/mpeg" href="e.mp3"/>
                <link rel="replies" href="https://a.example/e/comments"/><link href="https://a.example/e"/>
                <link rel="alternate" hreflang="de" href="https://a.example/de/e"/>
                <source><link href="https://other.example"/></source></entry></feed>
                """.utf8), baseURL: base)
        #expect(feed.websiteURL?.absoluteString == "https://a.example")
        #expect(feed.episodes.map(\.webURL?.absoluteString) == ["https://a.example/e"])
    }

    @Test func missingOrReusedGUIDsFallBackToAudioURL() throws {
        let feed = try FeedParser.parse(
            rss(item("A") + item("B", guid: "same") + item("C", guid: "same") + item("D", guid: "ok")), baseURL: base)
        #expect(
            feed.episodes.map(\.identity) == [
                "https://cdn.example.com/A.mp3", "https://cdn.example.com/B.mp3", "https://cdn.example.com/C.mp3", "ok",
            ])
    }

    @Test func skipsItemsWithoutAudio() throws {
        let feed = try FeedParser.parse(
            rss(
                """
                <item><title>Post</title></item>
                <item><title>Video</title><enclosure url="https://x.example/v.mp4" type="video/mp4"/></item>
                <item><title>File</title><enclosure url="file:///etc/passwd.mp3" type="audio/mpeg"/></item>
                <item><title>Generic</title><enclosure url="https://x.example/a.mp3?x=1" type="application/octet-stream"/></item>
                """), baseURL: base)
        #expect(feed.episodes.map(\.title) == ["Generic"])
    }

    @Test func toleratesLeadingBlankLines() throws {
        #expect(try FeedParser.parse(Data("\n\n ".utf8) + rss(item("A")), baseURL: base).episodes.count == 1)
    }

    @Test func keepsReadablePartOfBrokenFeed() throws {
        let broken = Data(
            (String(decoding: rss(item("A") + item("B")), as: UTF8.self)
                .replacingOccurrences(of: "<item><title>B", with: "<item><title>B & <oops")).utf8)
        let feed = try FeedParser.parse(broken, baseURL: base)
        #expect(feed.isPartial)
        #expect(feed.episodes.map(\.title) == ["A"])
    }

    @Test(arguments: ["<html><body>Hi</body></html>", "", "not xml", "{\"a\":1}"])
    func rejectsNonFeeds(_ text: String) {
        #expect(throws: FeedError.notAFeed) { try FeedParser.parse(Data(text.utf8), baseURL: base) }
    }

    @Test(arguments: [
        "Tue, 02 Jun 2026 06:30:00 GMT", "Mon, 02 Jun 2026 06:30:00 +0000", "2 Jun 2026 06:30:00 +0000",
        "Tue, 02 Jun 2026 02:30:00 EDT", "Tue, 02 Jun 2026 06:30 +0000", "2026-06-02T06:30:00Z",
        "2026-06-02T08:30:00+02:00", "2026-06-02T06:30:00.000Z", "Tue, 2 June 2026 06:30:00 +0000",
    ])
    func readsDates(_ text: String) throws {
        #expect(FeedParser.date(text) == (try Date("2026-06-02T06:30:00Z", strategy: .iso8601)))
    }

    @Test func rejectsBadDatesAndDurations() {
        #expect(FeedParser.date("yesterday") == nil)
        #expect(FeedParser.duration("90") == 90)
        #expect(FeedParser.duration("01:30") == 90)
        for bad in ["", "abc", "0", "-5", "1:2:3:4", "1::2", "nan", "inf"] { #expect(FeedParser.duration(bad) == nil) }
    }
}
