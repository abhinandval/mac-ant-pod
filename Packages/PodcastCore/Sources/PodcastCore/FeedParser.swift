import Foundation

public struct ParsedFeed: Equatable, Sendable {
    public var title: String
    public var author: String?
    public var summary: String?
    public var artworkURL: URL?
    public var websiteURL: URL?
    public var episodes: [ParsedEpisode]
    /// True when the XML broke part-way and only the readable part was kept.
    public var isPartial: Bool
}

public struct ParsedEpisode: Equatable, Sendable {
    /// Stable within a feed: the GUID, or the audio URL when the GUID is missing or reused.
    public var identity: String
    public var title: String
    public var audioURL: URL
    /// The episode's web page, when the feed names one.
    public var webURL: URL?
    public var notesHTML: String?
    public var publishedAt: Date?
    public var duration: Double?
}

public enum FeedError: LocalizedError, Equatable {
    case invalidURL
    case notAFeed
    case http(Int)
    case alreadySubscribed(podcastID: Int64)

    public var errorDescription: String? {
        switch self {
        case .invalidURL: "That isn’t a valid feed address."
        case .notAFeed: "No podcast feed was found at that address."
        case .http(404), .http(410): "The feed no longer exists at this address."
        case .http(401), .http(403): "The feed is private or refused access."
        case .http(let code): "The feed’s server returned an error (\(code))."
        case .alreadySubscribed: "You’re already subscribed to this podcast."
        }
    }
}

public enum FeedParser {
    /// Reads RSS 2.0 and Atom. `baseURL` resolves relative links.
    public static func parse(_ data: Data, baseURL: URL) throws -> ParsedFeed {
        // XMLParser rejects anything, even a blank line, before the XML declaration.
        let whitespace: Set<UInt8> = [0x20, 0x09, 0x0A, 0x0D]
        let trimmed = Data(data.drop { whitespace.contains($0) })

        let delegate = FeedParserDelegate(baseURL: baseURL)
        let parser = XMLParser(data: trimmed)
        parser.delegate = delegate
        let succeeded = parser.parse()

        guard delegate.isFeed, succeeded || !delegate.items.isEmpty else { throw FeedError.notAFeed }
        return delegate.makeFeed(isPartial: !succeeded)
    }

    /// Accepts seconds, `MM:SS` and `HH:MM:SS`.
    static func duration(_ text: String) -> Double? {
        let parts = text.split(separator: ":", omittingEmptySubsequences: false)
            .map { Double($0.trimmingCharacters(in: .whitespaces)) }
        guard (1...3).contains(parts.count) else { return nil }
        var total = 0.0
        for part in parts {
            guard let part, part.isFinite, part >= 0 else { return nil }
            total = total * 60 + part
        }
        return total > 0 ? total : nil
    }

    static func date(_ text: String) -> Date? {
        var text = text.trimmingCharacters(in: .whitespacesAndNewlines)
        if let date = try? Date(text, strategy: .iso8601) { return date }
        if let date = try? Date(text, strategy: Date.ISO8601FormatStyle(includingFractionalSeconds: true)) {
            return date
        }
        // Feeds often carry the wrong weekday, which makes a strict parse fail.
        if let comma = text.firstIndex(of: ",") {
            text = text[text.index(after: comma)...].trimmingCharacters(in: .whitespaces)
        }
        for formatter in dateFormatters {
            if let date = formatter.date(from: text) { return date }
        }
        return nil
    }

    private static let dateFormatters: [DateFormatter] = [
        "d MMM yyyy HH:mm:ss Z", "d MMM yyyy HH:mm:ss zzz",
        "d MMM yyyy HH:mm Z", "d MMM yyyy HH:mm zzz",
        "d MMMM yyyy HH:mm:ss Z", "d MMM yyyy HH:mm:ss", "d MMM yyyy",
        "yyyy-MM-dd HH:mm:ss", "yyyy-MM-dd",
    ].map {
        let formatter = DateFormatter()
        formatter.locale = Locale(identifier: "en_US_POSIX")
        formatter.timeZone = .gmt
        formatter.dateFormat = $0
        return formatter
    }
}

private final class FeedParserDelegate: NSObject, XMLParserDelegate {
    struct Item {
        var fields: [String: String] = [:]
        var audioURL: URL?
    }

    private let baseURL: URL
    private var path: [String] = []
    private var text = ""
    private var channel: [String: String] = [:]
    private var channelArtwork: String?
    private var current: Item?
    private(set) var items: [Item] = []
    private(set) var isFeed = false

    init(baseURL: URL) { self.baseURL = baseURL }

    func parser(
        _: XMLParser, didStartElement name: String, namespaceURI _: String?,
        qualifiedName _: String?, attributes: [String: String]
    ) {
        if path.isEmpty { isFeed = ["rss", "feed", "rdf:RDF"].contains(name) }
        path.append(name)
        text = ""

        switch name {
        case "item", "entry":
            current = Item()
        case "enclosure":
            setAudio(attributes["url"], type: attributes["type"])
        case "link" where attributes["href"] != nil:
            if attributes["rel"] == "enclosure" {
                setAudio(attributes["href"], type: attributes["type"])
            } else if attributes["rel"] ?? "alternate" == "alternate" {
                setAlternateLink(attributes["href"])
            }
        case "itunes:image" where current == nil:
            channelArtwork = attributes["href"] ?? channelArtwork
        default:
            break
        }
    }

    func parser(_: XMLParser, foundCharacters string: String) { text += string }

    func parser(_: XMLParser, foundCDATA block: Data) {
        text += String(data: block, encoding: .utf8) ?? String(decoding: block, as: UTF8.self)
    }

    func parser(_: XMLParser, didEndElement name: String, namespaceURI _: String?, qualifiedName _: String?) {
        defer {
            path.removeLast()
            text = ""
        }
        let parent = path.dropLast().last
        let value = text.trimmingCharacters(in: .whitespacesAndNewlines)

        if name == "item" || name == "entry" {
            if let current { items.append(current) }
            current = nil
        } else if value.isEmpty {
            return
        } else if parent == "item" || parent == "entry" {
            current?.fields[name] = value
        } else if parent == "channel" || parent == "feed" {
            channel[name] = value
        } else if parent == "image", name == "url", current == nil {
            channel["image"] = value
        } else if parent == "author", name == "name", current == nil {
            channel["author"] = value
        }
    }

    /// Atom's link to the web page of the feed or entry it stands directly in.
    private func setAlternateLink(_ address: String?) {
        switch path.dropLast().last {
        case "feed": channel["link"] = address
        // An entry can list its page in several forms or languages; the first one is the main one.
        case "entry": if current?.fields["link"] == nil { current?.fields["link"] = address }
        default: break
        }
    }

    private func setAudio(_ address: String?, type: String?) {
        guard current != nil, current?.audioURL == nil, let url = resolve(address) else { return }
        let type = type?.lowercased() ?? ""
        let audioExtensions = ["mp3", "m4a", "m4b", "aac", "wav", "flac", "opus", "ogg", "oga"]
        // Servers often send a blank or generic type, so fall back to the extension.
        if type.hasPrefix("audio/") || audioExtensions.contains(url.pathExtension.lowercased()) {
            current?.audioURL = url
        }
    }

    private func resolve(_ address: String?) -> URL? {
        guard let address = address?.trimmingCharacters(in: .whitespacesAndNewlines), !address.isEmpty,
            let url = URL(string: address, relativeTo: baseURL)?.absoluteURL,
            ["http", "https"].contains(url.scheme?.lowercased())
        else { return nil }
        return url
    }

    func makeFeed(isPartial: Bool) -> ParsedFeed {
        func guid(_ item: Item) -> String? { item.fields["guid"] ?? item.fields["id"] }
        let playable = items.filter { $0.audioURL != nil }
        let guidCounts = Dictionary(playable.compactMap(guid).map { ($0, 1) }, uniquingKeysWith: +)

        var seen = Set<String>()
        let episodes = playable.compactMap { item -> ParsedEpisode? in
            guard let audioURL = item.audioURL else { return nil }
            let unique = guid(item).flatMap { guidCounts[$0] == 1 ? $0 : nil }
            let identity = unique ?? audioURL.absoluteString
            guard seen.insert(identity).inserted else { return nil }
            let fields = item.fields
            return ParsedEpisode(
                identity: identity,
                title: fields["title"] ?? fields["itunes:title"] ?? "Untitled episode",
                audioURL: audioURL,
                webURL: resolve(fields["link"]),
                notesHTML: fields["content:encoded"] ?? fields["content"] ?? fields["description"]
                    ?? fields["summary"] ?? fields["itunes:summary"],
                publishedAt: (fields["pubDate"] ?? fields["published"] ?? fields["updated"] ?? fields["dc:date"])
                    .flatMap(FeedParser.date),
                duration: fields["itunes:duration"].flatMap(FeedParser.duration)
            )
        }
        return ParsedFeed(
            title: channel["title"] ?? baseURL.host() ?? "Untitled podcast",
            author: channel["itunes:author"] ?? channel["author"],
            summary: channel["description"] ?? channel["itunes:summary"] ?? channel["subtitle"],
            artworkURL: resolve(channelArtwork ?? channel["image"] ?? channel["logo"]),
            websiteURL: resolve(channel["link"]),
            episodes: episodes,
            isPartial: isPartial
        )
    }
}
