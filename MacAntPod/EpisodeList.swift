import PodcastCore
import SwiftUI

struct EpisodeList: View {
    /// Set when the list shows a single podcast.
    let podcast: Podcast?
    @Bindable var browser: EpisodeBrowser
    @Environment(Player.self) private var player
    @State private var density = RowDensity.regular

    var body: some View {
        List(selection: $browser.selection) {
            if let error = podcast?.lastError {
                Label(error, systemImage: "exclamationmark.triangle").foregroundStyle(.secondary)
            }
            ForEach(browser.episodes ?? []) { episode in
                let isCurrent = player.episode?.id == episode.id
                EpisodeRow(
                    episode: episode, showsPodcast: podcast == nil, showsQueued: browser.filter != .queue,
                    density: density, isCurrent: isCurrent, isPlaying: isCurrent && player.isPlaying
                ) {
                    browser.play(episode)
                } unfavorite: {
                    browser.setFavorite(false, [episode])
                }
                .onAppear { browser.loadMoreIfNeeded(after: episode) }
            }
            .onMove(perform: moveAction)
        }
        .contextMenu(forSelectionType: Int64.self) { ids in
            if !ids.isEmpty { EpisodeActions(browser: browser, episodes: browser.episodes(ids)) }
        } primaryAction: { ids in
            if let episode = browser.episodes(ids).first { browser.play(episode) }
        }
        .onDeleteCommand(perform: deleteAction)
        .onGeometryChange(for: RowDensity.self) {
            RowDensity(width: $0.size.width)
        } action: {
            density = $0
        }
        .overlay {
            if browser.episodes?.isEmpty == true, podcast?.lastError == nil { emptyMessage }
        }
        .task(id: browser.query) { await browser.observeEpisodes() }
    }

    private var moveAction: ((IndexSet, Int) -> Void)? {
        guard browser.filter == .queue, !browser.isQueueLocked else { return nil }
        return { browser.moveInQueue(from: $0, to: $1) }
    }

    private var deleteAction: (() -> Void)? {
        guard browser.removeTitle != nil else { return nil }
        return { browser.remove(browser.selected) }
    }

    @ViewBuilder private var emptyMessage: some View {
        switch browser.filter {
        case .inbox:
            ContentUnavailableView(
                "Inbox Is Empty", systemImage: "tray",
                description: Text("New episodes of your podcasts appear here."))
        case .queue:
            ContentUnavailableView(
                "Queue Is Empty", systemImage: "list.number",
                description: Text("Add episodes to hear them one after another."))
        case .favorites:
            ContentUnavailableView(
                "No Favorites", systemImage: "star",
                description: Text("Star episodes you want to keep. Favorites are never cleaned up."))
        case .all, .podcast:
            ContentUnavailableView("No Episodes", systemImage: "waveform")
        }
    }
}
