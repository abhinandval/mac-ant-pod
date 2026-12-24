import Foundation
import Testing

@testable import PodcastCore

@Suite struct PodcastDirectoryTests {
    func directory(status: Int = 200, _ json: String, check: @escaping @Sendable (URL) -> Void = { _ in })
        -> PodcastDirectory
    {
        PodcastDirectory { request in
            let url = try #require(request.url)
            check(url)
            let response = HTTPURLResponse(url: url, statusCode: status, httpVersion: nil, headerFields: nil)
            return (Data(json.utf8), try #require(response))
        }
    }

    @Test func returnsShowsWithFeeds() async throws {
        let json = """
            {"resultCount": 3, "results": [
              {"collectionName": "One", "artistName": "Ann", "feedUrl": "https://example.com/1", "artworkUrl100": "https://example.com/1.jpg"},
              {"collectionName": "No feed"},
              {"collectionName": "One again", "feedUrl": "https://example.com/1"}]}
            """
        let entries = try await directory(json) { url in
            #expect(url.absoluteString.contains("term=caf%C3%A9%20%26%20co"))
        }.search("café & co")
        #expect(entries.map(\.title) == ["One"])
        #expect(entries[0].author == "Ann" && entries[0].artworkURL != nil)
    }

    @Test func reportsServerTrouble() async {
        await #expect(throws: DirectoryError.self) { try await directory(status: 503, "{}").search("x") }
        await #expect(throws: DirectoryError.self) { try await directory("<html>").search("x") }
    }

    @Test(arguments: [
        ("planet money", false), ("npr", false), ("example.com/feed", true), ("https://x.example/a", true),
    ])
    func tellsAddressesFromSearches(_ input: String, _ isAddress: Bool) {
        #expect(FeedService.looksLikeAddress(input) == isAddress)
    }
}
