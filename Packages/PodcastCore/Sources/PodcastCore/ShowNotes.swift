import Foundation

/// Turns the HTML that feeds use for show notes into styled text, without a web view.
/// Images and scripts are dropped, so reading notes never contacts anyone.
public enum ShowNotes {
    /// Links with this scheme mean "play from this many seconds".
    private static let timeScheme = "macantpod-time"

    public static func render(_ html: String) -> AttributedString {
        var renderer = Renderer()
        renderer.read(html)
        var text = renderer.finish()
        linkAddresses(in: &text)
        linkTimestamps(in: &text)
        return text
    }

    /// The position a timestamp link points to, or nil for an ordinary link.
    public static func seconds(from link: URL) -> Double? {
        guard link.scheme == timeScheme else { return nil }
        return Double(link.absoluteString.dropFirst(timeScheme.count + 1))
    }

    private static func linkAddresses(in text: inout AttributedString) {
        let plain = String(text.characters)
        // This pattern is fixed, so failing to build it could only be a programming error.
        guard let detector = try? NSDataDetector(types: NSTextCheckingResult.CheckingType.link.rawValue) else { return }
        for match in detector.matches(in: plain, range: NSRange(plain.startIndex..., in: plain)) {
            guard let url = match.url, isSafe(url) else { continue }
            link(match.range, in: &text, plain: plain, to: url)
        }
    }

    private static func linkTimestamps(in text: inout AttributedString) {
        let plain = String(text.characters)
        let pattern = /(?:^|[^\d:.])((?:(\d{1,2}):)?([0-5]?\d):([0-5]\d))(?![\d:]|\s?[aApP]\.?[mM]\b)/
        for match in plain.matches(of: pattern) {
            let hours = match.2.flatMap { Int($0) } ?? 0
            guard let minutes = Int(match.3), let seconds = Int(match.4) else { continue }
            let url = URL(string: "\(timeScheme):\(hours * 3600 + minutes * 60 + seconds)")
            let time = match.1.startIndex..<match.1.endIndex
            link(NSRange(time, in: plain), in: &text, plain: plain, to: url)
        }
    }

    /// Adds a link unless that text already has one.
    private static func link(_ range: NSRange, in text: inout AttributedString, plain: String, to url: URL?) {
        guard let url, let plainRange = Range(range, in: plain) else { return }
        let start = plain.distance(from: plain.startIndex, to: plainRange.lowerBound)
        let length = plain.distance(from: plainRange.lowerBound, to: plainRange.upperBound)
        let lower = text.characters.index(text.startIndex, offsetBy: start)
        let upper = text.characters.index(lower, offsetBy: length)
        guard text[lower..<upper].runs.allSatisfy({ $0.link == nil }) else { return }
        text[lower..<upper].link = url
    }

    fileprivate static func isSafe(_ url: URL) -> Bool {
        ["http", "https", "mailto"].contains(url.scheme?.lowercased())
    }
}

private struct Renderer {
    private var output = AttributedString()
    /// Line breaks owed before the next text; never written at the very start or end.
    private var pendingBreaks = 0
    private var needsSpace = false
    private var bold = 0
    private var italic = 0
    private var links: [URL?] = []
    /// The next number of each open list, or nil for a bulleted one.
    private var lists: [Int?] = []

    mutating func read(_ html: String) {
        var rest = html[...]
        while let open = rest.firstIndex(of: "<") {
            append(rest[..<open])
            rest = rest[open...]
            if rest.hasPrefix("<!--") {
                rest = rest.range(of: "-->").map { rest[$0.upperBound...] } ?? ""
                continue
            }
            let next = rest.dropFirst().first
            guard next?.isLetter == true || next == "/" || next == "!", let close = rest.firstIndex(of: ">") else {
                // A bare "<", as in "a < b".
                append("<")
                rest = rest.dropFirst()
                continue
            }
            let tag = rest[rest.index(after: open)..<close]
            rest = rest[rest.index(after: close)...]
            let name = tag.prefix { $0.isLetter || $0.isNumber || $0 == "/" }.lowercased()
            if ["script", "style"].contains(name) {
                let end = rest.range(of: "</\(name)", options: .caseInsensitive)
                rest = end.map { rest[$0.lowerBound...] } ?? ""
            } else {
                apply(name.hasSuffix("/") && name.count > 1 ? String(name.dropLast()) : name, tag)
            }
        }
        append(rest)
    }

    func finish() -> AttributedString { output }

    private mutating func apply(_ name: String, _ tag: Substring) {
        switch name {
        case "br": pendingBreaks += 1
        case "p", "/p", "blockquote", "/blockquote", "hr", "table", "/table": breakLine(2)
        case "div", "/div", "tr", "/li": breakLine(1)
        case "h1", "h2", "h3", "h4", "h5", "h6":
            breakLine(2)
            bold += 1
        case "/h1", "/h2", "/h3", "/h4", "/h5", "/h6":
            bold = max(0, bold - 1)
            breakLine(2)
        case "b", "strong": bold += 1
        case "/b", "/strong": bold = max(0, bold - 1)
        case "i", "em": italic += 1
        case "/i", "/em": italic = max(0, italic - 1)
        case "a": links.append(address(in: tag))
        case "/a": _ = links.popLast()
        case "ul", "ol":
            breakLine(lists.isEmpty ? 2 : 1)
            lists.append(name == "ol" ? 1 : nil)
        case "/ul", "/ol":
            _ = lists.popLast()
            breakLine(lists.isEmpty ? 2 : 1)
        case "li": beginListItem()
        default: break
        }
    }

    private mutating func beginListItem() {
        breakLine(1)
        let indent = String(repeating: "    ", count: max(0, lists.count - 1))
        if let number = lists.last ?? nil {
            lists[lists.count - 1] = number + 1
            write("\(indent)\(number).")
        } else {
            write("\(indent)•")
        }
        needsSpace = true
    }

    private mutating func breakLine(_ count: Int) { pendingBreaks = max(pendingBreaks, count) }

    private mutating func append(_ source: some StringProtocol) {
        // As in a browser, any run of white space is one space, and none at the start of a line.
        let text = HTMLEntities.decode(String(source))
        for (index, word) in text.split(omittingEmptySubsequences: false, whereSeparator: \.isWhitespace).enumerated() {
            if index > 0 { needsSpace = true }
            if !word.isEmpty { write(String(word)) }
        }
    }

    private mutating func write(_ word: String) {
        var word = word
        if !output.characters.isEmpty, pendingBreaks > 0 {
            output += AttributedString(String(repeating: "\n", count: min(pendingBreaks, 2)))
        } else if needsSpace, !output.characters.isEmpty {
            word = " " + word
        }
        pendingBreaks = 0
        needsSpace = false
        var run = AttributedString(word)
        var intent = InlinePresentationIntent()
        if bold > 0 { intent.insert(.stronglyEmphasized) }
        if italic > 0 { intent.insert(.emphasized) }
        if !intent.isEmpty { run.inlinePresentationIntent = intent }
        if let link = links.last ?? nil { run.link = link }
        output += run
    }

    private func address(in tag: Substring) -> URL? {
        guard let match = tag.firstMatch(of: /(?i)href\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/),
            let value = match.1 ?? match.2 ?? match.3,
            let url = URL(string: HTMLEntities.decode(String(value)).trimmingCharacters(in: .whitespacesAndNewlines)),
            ShowNotes.isSafe(url)
        else { return nil }
        return url
    }
}

private enum HTMLEntities {
    static func decode(_ text: String) -> String {
        guard text.contains("&") else { return text }
        return text.replacing(/&(#[xX]?[0-9a-fA-F]+|[a-zA-Z]+);/) { match in
            character(String(match.1)) ?? String(match.0)
        }
    }

    private static func character(_ name: String) -> String? {
        guard name.hasPrefix("#") else { return named[name] }
        let digits = name.dropFirst()
        let code = digits.first?.lowercased() == "x" ? UInt32(digits.dropFirst(), radix: 16) : UInt32(digits)
        return code.flatMap(Unicode.Scalar.init).map { String(Character($0)) }
    }

    /// The names that turn up in show notes. An unknown name is shown as written.
    private static let named = [
        "amp": "&", "lt": "<", "gt": ">", "quot": "\"", "apos": "'", "nbsp": "\u{A0}",
        "ndash": "–", "mdash": "—", "lsquo": "‘", "rsquo": "’", "ldquo": "“", "rdquo": "”",
        "hellip": "…", "bull": "•", "middot": "·", "copy": "©", "reg": "®", "trade": "™",
        "euro": "€", "pound": "£", "deg": "°", "times": "×", "laquo": "«", "raquo": "»",
        "aacute": "á", "agrave": "à", "acirc": "â", "atilde": "ã", "auml": "ä", "aring": "å", "aelig": "æ",
        "ccedil": "ç", "eacute": "é", "egrave": "è", "ecirc": "ê", "euml": "ë",
        "iacute": "í", "icirc": "î", "iuml": "ï", "ntilde": "ñ",
        "oacute": "ó", "ocirc": "ô", "otilde": "õ", "ouml": "ö", "oslash": "ø",
        "uacute": "ú", "ugrave": "ù", "ucirc": "û", "uuml": "ü", "szlig": "ß",
        "Auml": "Ä", "Ouml": "Ö", "Uuml": "Ü", "Eacute": "É", "Aring": "Å", "Oslash": "Ø",
    ]
}
