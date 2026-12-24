import PodcastCore
import SwiftUI

/// Show notes of the selected episode, or of the playing one when nothing is selected.
struct ShowNotesView: View {
    let browser: EpisodeBrowser
    @Environment(Player.self) private var player
    @State private var notes: AttributedString?

    private var episode: EpisodeSummary? {
        browser.selection.isEmpty ? player.episode : browser.selected.first
    }

    var body: some View {
        Group {
            if browser.selection.count > 1 {
                ContentUnavailableView("\(browser.selection.count) Episodes Selected", systemImage: "doc.on.doc")
            } else if let episode {
                ScrollView { content(episode) }
            } else {
                ContentUnavailableView("No Episode Selected", systemImage: "doc.text")
            }
        }
        .task(id: episode?.id) {
            notes = nil
            if let episode { notes = await browser.showNotes(of: episode) }
        }
    }

    private func content(_ episode: EpisodeSummary) -> some View {
        VStack(alignment: .leading, spacing: 8) {
            Text(episode.title).font(.headline)
            Text(episode.podcastTitle).font(.subheadline).foregroundStyle(.secondary)
            Divider()
            if let notes {
                if notes.characters.isEmpty {
                    Text("This episode has no show notes.").foregroundStyle(.secondary)
                } else {
                    Text(notes)
                }
            }
        }
        .textSelection(.enabled)
        .frame(maxWidth: .infinity, alignment: .leading)
        .padding()
        .environment(
            \.openURL,
            OpenURLAction { link in
                guard let seconds = ShowNotes.seconds(from: link) else { return .systemAction }
                player.play(episode, from: seconds)
                return .handled
            })
    }
}
