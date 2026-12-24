import PodcastCore
import SwiftUI
import UniformTypeIdentifiers

nonisolated extension UTType {
    static let opml = UTType(importedAs: "org.opml.opml")
}

/// Hands the subscriptions to the system's save panel.
nonisolated struct OPMLDocument: FileDocument {
    static let readableContentTypes = [UTType.opml]
    let podcasts: [Podcast]

    init(podcasts: [Podcast]) { self.podcasts = podcasts }

    // The protocol asks for this, but importing goes through `OPML.read`.
    init(configuration _: ReadConfiguration) throws { throw CocoaError(.featureUnsupported) }

    func fileWrapper(configuration _: WriteConfiguration) -> FileWrapper {
        FileWrapper(regularFileWithContents: OPML.write(podcasts))
    }
}
