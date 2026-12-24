import Foundation

/// A podcast found by searching, not necessarily subscribed to.
public struct DirectoryEntry: Identifiable, Hashable, Sendable {
    public var feedURL: URL
    public var title: String
    public var author: String?
    public var artworkURL: URL?

    public var id: URL { feedURL }
}

public enum DirectoryError: LocalizedError {
    case unavailable

    public var errorDescription: String? { "Podcast search isn’t available right now. Try again in a moment." }
}

/// Searches Apple's podcast directory, which needs no account or key.
public struct PodcastDirectory: Sendable {
    private let fetch: FeedService.Fetch

    public init(fetch: @escaping FeedService.Fetch = { try await URLSession.shared.data(for: $0) }) {
        self.fetch = fetch
    }

    public func search(_ words: String) async throws -> [DirectoryEntry] {
        var components = URLComponents()
        components.scheme = "https"
        components.host = "itunes.apple.com"
        components.path = "/search"
        components.queryItems = [
            URLQueryItem(name: "media", value: "podcast"),
            URLQueryItem(name: "limit", value: "50"),
            URLQueryItem(name: "term", value: words),
        ]
        guard let url = components.url else { throw DirectoryError.unavailable }
        let (data, response) = try await fetch(URLRequest(url: url))
        guard (response as? HTTPURLResponse)?.statusCode == 200,
            let answer = try? JSONDecoder().decode(Answer.self, from: data)
        else { throw DirectoryError.unavailable }

        var seen = Set<URL>()
        return answer.results.compactMap { result in
            // Shows that exist only inside Apple's app have no feed.
            guard let feedURL = result.feedUrl.flatMap(URL.init(string:)), seen.insert(feedURL).inserted else {
                return nil
            }
            return DirectoryEntry(
                feedURL: feedURL, title: result.collectionName, author: result.artistName,
                artworkURL: result.artworkUrl100.flatMap(URL.init(string:)))
        }
    }

    private struct Answer: Decodable {
        struct Result: Decodable {
            var collectionName: String
            var artistName: String?
            var feedUrl: String?
            var artworkUrl100: String?
        }
        var results: [Result]
    }
}
