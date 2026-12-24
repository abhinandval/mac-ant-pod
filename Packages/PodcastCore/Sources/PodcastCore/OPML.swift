import Foundation

/// The file format podcast apps use to exchange subscriptions.
public enum OPML {
    public struct Subscription: Equatable, Sendable {
        public var title: String?
        public var feedURL: URL

        public init(title: String?, feedURL: URL) {
            self.title = title
            self.feedURL = feedURL
        }
    }

    public enum ReadError: LocalizedError {
        case noSubscriptions

        public var errorDescription: String? { "No podcast subscriptions were found in this file." }
    }

    /// Reads every feed in the file, including those inside folders. Skips repeated and invalid addresses.
    public static func read(_ data: Data) throws -> [Subscription] {
        let delegate = OPMLDelegate()
        let parser = XMLParser(data: data)
        parser.delegate = delegate
        // A damaged file still yields the subscriptions before the damage.
        parser.parse()
        guard !delegate.subscriptions.isEmpty else { throw ReadError.noSubscriptions }
        return delegate.subscriptions
    }

    public static func write(_ podcasts: [Podcast]) -> Data {
        func element(_ name: String, _ attributes: [String: String] = [:], _ children: [XMLNode] = []) -> XMLElement {
            let element = XMLElement(name: name)
            element.setAttributesWith(attributes)
            element.setChildren(children)
            return element
        }
        let outlines = podcasts.map { podcast in
            var attributes = [
                "type": "rss", "text": podcast.title, "title": podcast.title,
                "xmlUrl": podcast.feedURL.absoluteString,
            ]
            attributes["htmlUrl"] = podcast.websiteURL?.absoluteString
            return element("outline", attributes)
        }
        let title = XMLElement(name: "title", stringValue: "MacAntPod Subscriptions")
        let document = XMLDocument(
            rootElement: element(
                "opml", ["version": "2.0"], [element("head", [:], [title]), element("body", [:], outlines)]))
        document.version = "1.0"
        document.characterEncoding = "UTF-8"
        return document.xmlData(options: .nodePrettyPrint)
    }
}

private final class OPMLDelegate: NSObject, XMLParserDelegate {
    private(set) var subscriptions: [OPML.Subscription] = []
    private var seen = Set<URL>()

    func parser(
        _: XMLParser, didStartElement name: String, namespaceURI _: String?,
        qualifiedName _: String?, attributes: [String: String]
    ) {
        // Apps disagree on the capitals in "xmlUrl".
        let attributes = Dictionary(attributes.map { ($0.lowercased(), $1) }, uniquingKeysWith: { first, _ in first })
        guard name.lowercased() == "outline", let address = attributes["xmlurl"],
            let url = try? FeedService.normalize(address), seen.insert(url).inserted
        else { return }
        let title = [attributes["title"], attributes["text"]].lazy.compactMap { $0 }.first { !$0.isEmpty }
        subscriptions.append(.init(title: title, feedURL: url))
    }
}
