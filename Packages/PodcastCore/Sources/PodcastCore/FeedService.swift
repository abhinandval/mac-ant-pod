import Foundation

/// What a server gives us so the next refresh can ask "has this changed?".
struct FeedValidators: Equatable, Sendable {
    var etag: String?
    var lastModified: String?
}

public struct ImportResult: Equatable, Sendable {
    public var added: Int
    public var alreadySubscribed: Int
    /// How many of `added` couldn't be loaded yet.
    public var unreachable: Int
}

/// Downloads feeds and stores them in the library.
public struct FeedService: Sendable {
    public typealias Fetch = @Sendable (URLRequest) async throws -> (Data, URLResponse)

    private let library: Library
    private let fetch: Fetch
    private static let maxConcurrentRefreshes = 6

    public init(library: Library) {
        let configuration = URLSessionConfiguration.default
        configuration.timeoutIntervalForRequest = 30
        configuration.timeoutIntervalForResource = 120
        // Change detection is handled here, so a second cache would only hide updates.
        configuration.requestCachePolicy = .reloadIgnoringLocalCacheData
        configuration.urlCache = nil
        let session = URLSession(configuration: configuration)
        self.init(library: library) { try await session.data(for: $0) }
    }

    public init(library: Library, fetch: @escaping Fetch) {
        self.library = library
        self.fetch = fetch
    }

    /// Turns what someone typed or pasted into a feed URL.
    public static func normalize(_ input: String) throws -> URL {
        var address = input.trimmingCharacters(in: .whitespacesAndNewlines)
        // "feed:https://…" wraps a full address; "feed://host" stands in for one.
        for scheme in ["feed", "pcast", "itpc"] where address.lowercased().hasPrefix(scheme + ":") {
            address = String(address.dropFirst(scheme.count + 1))
            if address.hasPrefix("//") { address = "https:" + address }
            break
        }
        if !address.contains("://") { address = "https://" + address }
        guard let url = URL(string: address), ["http", "https"].contains(url.scheme?.lowercased()),
            let host = url.host(), host.contains(".") || host == "localhost"
        else { throw FeedError.invalidURL }
        return url
    }

    /// Whether the text is a feed address and not words to search for.
    public static func looksLikeAddress(_ input: String) -> Bool {
        !input.trimmingCharacters(in: .whitespaces).contains(" ") && (try? normalize(input)) != nil
    }

    @discardableResult
    public func subscribe(to address: String) async throws -> Int64 {
        let url = try Self.normalize(address)
        if let id = try await library.podcastID(feedURL: url) { throw FeedError.alreadySubscribed(podcastID: id) }
        guard case .feed(let feed, let validators) = try await load(url, validators: FeedValidators()) else {
            throw FeedError.notAFeed
        }
        return try await library.subscribe(to: url, feed: feed, validators: validators)
    }

    /// Refreshes every podcast. A failure is stored on its podcast and never stops the others.
    public func refreshAll() async throws {
        try await refresh(try await library.podcasts())
    }

    /// Subscribes to every feed in the list. Feeds that can't be reached are kept, show their
    /// error, and are tried again at the next refresh.
    public func importSubscriptions(_ subscriptions: [OPML.Subscription]) async throws -> ImportResult {
        let added = try await library.addSubscriptions(subscriptions)
        try await refresh(added)
        let ids = Set(added.map(\.id))
        let failed = try await library.podcasts().filter { ids.contains($0.id) && $0.lastError != nil }
        return ImportResult(
            added: added.count, alreadySubscribed: subscriptions.count - added.count, unreachable: failed.count)
    }

    private func refresh(_ podcasts: [Podcast]) async throws {
        var waiting = podcasts[...]
        try await withThrowingTaskGroup(of: Void.self) { group in
            for podcast in waiting.prefix(Self.maxConcurrentRefreshes) {
                group.addTask { try await refresh(podcast) }
            }
            waiting = waiting.dropFirst(Self.maxConcurrentRefreshes)
            while try await group.next() != nil {
                if let podcast = waiting.popFirst() { group.addTask { try await refresh(podcast) } }
            }
        }
    }

    /// Throws only if the library can't be written or the refresh was cancelled.
    public func refresh(_ podcast: Podcast) async throws {
        do {
            let validators = FeedValidators(etag: podcast.etag, lastModified: podcast.lastModified)
            switch try await load(podcast.feedURL, validators: validators) {
            case .unchanged:
                try await library.finishRefresh(podcastID: podcast.id, error: nil)
            case .feed(let feed, let validators):
                try await library.update(podcastID: podcast.id, with: feed, validators: validators)
            }
        } catch {
            try Task.checkCancellation()
            try await library.finishRefresh(podcastID: podcast.id, error: error.localizedDescription)
        }
    }

    private enum LoadResult {
        case unchanged
        case feed(ParsedFeed, FeedValidators)
    }

    private func load(_ url: URL, validators: FeedValidators) async throws -> LoadResult {
        var request = URLRequest(url: url)
        request.setValue("MacAntPod", forHTTPHeaderField: "User-Agent")
        request.setValue(validators.etag, forHTTPHeaderField: "If-None-Match")
        request.setValue(validators.lastModified, forHTTPHeaderField: "If-Modified-Since")

        let (data, response) = try await fetch(request)
        guard let response = response as? HTTPURLResponse else { throw FeedError.notAFeed }
        if response.statusCode == 304 { return .unchanged }
        guard (200..<300).contains(response.statusCode) else { throw FeedError.http(response.statusCode) }

        let feed = try FeedParser.parse(data, baseURL: response.url ?? url)
        // Remembering a broken copy would stop us from ever fetching the repaired one.
        let fresh =
            feed.isPartial
            ? FeedValidators()
            : FeedValidators(
                etag: response.value(forHTTPHeaderField: "ETag"),
                lastModified: response.value(forHTTPHeaderField: "Last-Modified"))
        return .feed(feed, fresh)
    }
}
