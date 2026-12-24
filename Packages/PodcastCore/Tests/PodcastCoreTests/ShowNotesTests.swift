import Foundation
import Testing

@testable import PodcastCore

@Suite struct ShowNotesTests {
    func plain(_ html: String) -> String { String(ShowNotes.render(html).characters) }

    func links(_ html: String) -> [String: String] {
        let text = ShowNotes.render(html)
        return Dictionary(
            text.runs.compactMap { run in
                run.link.map {
                    (String(text[run.range].characters).trimmingCharacters(in: .whitespaces), $0.absoluteString)
                }
            }, uniquingKeysWith: { first, _ in first })
    }

    @Test(arguments: [
        ("<p>One</p>\n<p>Two</p>", "One\n\nTwo"), ("a<br>b<br/>c<br />d", "a\nb\nc\nd"),
        ("  lots \n of   space ", "lots of space"), ("<b>a</b> b<i>c</i>", "a bc"),
        ("<ul><li>x</li><li>y</li></ul>after", "• x\n• y\n\nafter"), ("<ol><li>x<li>y</ol>", "1. x\n2. y"),
        ("Q&amp;A &#8212; caf&eacute; &#x1F600; &bogus;", "Q&A — café 😀 &bogus;"),
        ("&lt;b&gt;", "<b>"), ("a < b", "a < b"), ("x<!-- <p>hidden</p> -->y", "xy"),
        ("a<script>alert('<p>')</script>b<STYLE>p{}</STYLE>c", "abc"), ("cut <a href=", "cut <a href="),
        ("<img src='https://spy.example/x.gif'>text", "text"), ("", ""), ("Plain text only", "Plain text only"),
    ])
    func rendersText(_ html: String, _ expected: String) { #expect(plain(html) == expected) }

    @Test func keepsSafeLinksOnly() {
        #expect(links("<a href=\"https://a.example/?x=1&amp;y=2\">site</a>") == ["site": "https://a.example/?x=1&y=2"])
        #expect(links("<a class=x href='mailto:a@b.example'>mail</a>") == ["mail": "mailto:a@b.example"])
        #expect(links("<a href=\"javascript:alert(1)\">bad</a> <a href=\"file:///etc/passwd\">bad</a>").isEmpty)
        #expect(links("See https://b.example/page.") == ["https://b.example/page": "https://b.example/page"])
    }

    @Test func linksTimestamps() throws {
        let found = links("<p>00:05 Intro<br>(1:02:03) Main<br>12:30 pm start, 3:75, 1.5:30, ratio 16:9</p>")
        #expect(found == ["00:05": "macantpod-time:5", "1:02:03": "macantpod-time:3723"])
        #expect(ShowNotes.seconds(from: try #require(URL(string: "macantpod-time:3723"))) == 3723)
        #expect(ShowNotes.seconds(from: try #require(URL(string: "https://a.example"))) == nil)
        // A time that is already a link keeps its own address.
        #expect(links("<a href=\"https://a.example\">05:00</a>") == ["05:00": "https://a.example"])
    }

    @Test func marksEmphasis() {
        let text = ShowNotes.render("a <strong>b <em>c</em></strong> d")
        let intents = text.runs.map { $0.inlinePresentationIntent ?? [] }
        #expect(intents == [[], .stronglyEmphasized, [.stronglyEmphasized, .emphasized], []])
    }

    @Test(.timeLimit(.minutes(1))) func copesWithLongNotes() {
        let html = String(
            repeating: "<p>Some words with a <a href=\"https://a.example\">link</a> at 10:00 & more</p>", count: 2000)
        #expect(plain(html).count > 50_000)
    }
}
