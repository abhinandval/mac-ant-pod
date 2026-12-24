import PodcastCore
import SwiftUI

struct EpisodeList: View {
    /// Set when the list shows a single podcast.
    let podcast: Podcast?
    @Bindable var browser: EpisodeBrowser
    @Environment(Player.self) private var player

    var body: some View {
        List(selection: $browser.selection) {
            if let error = podcast?.lastError {
                Label(error, systemImage: "exclamationmark.triangle").foregroundStyle(.secondary)
            }
            ForEach(browser.episodes ?? []) { episode in
                let isCurrent = player.episode?.id == episode.id
                EpisodeRow(
                    episode: episode, showsPodcast: podcast == nil, showsQueued: browser.filter != .queue,
                    isCurrent: isCurrent, isPlaying: isCurrent && player.isPlaying
                ) {
                    browser.play(episode)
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
        case .all, .podcast:
            ContentUnavailableView("No Episodes", systemImage: "waveform")
        }
    }
}

private struct EpisodeRow: View {
    let episode: EpisodeSummary
    let showsPodcast: Bool
    let showsQueued: Bool
    let isCurrent: Bool
    let isPlaying: Bool
    let togglePlay: () -> Void

    var body: some View {
        HStack(spacing: 10) {
            if showsPodcast { ArtworkView(url: episode.artworkURL, size: 40) }
            VStack(alignment: .leading, spacing: 2) {
                Text(episode.title)
                    .fontWeight(isCurrent ? .semibold : .regular)
                    .foregroundStyle(episode.isPlayed ? .secondary : .primary)
                    .lineLimit(1)
                HStack(spacing: 4) {
                    if showsPodcast { Text("\(episode.podcastTitle) ·").lineLimit(1) }
                    Text(episode.publishedAt, format: .dateTime.day().month().year())
                }
                .font(.subheadline)
                .foregroundStyle(.secondary)
            }
            Spacer()
            HStack(spacing: 6) {
                if showsQueued, episode.isQueued {
                    Image(systemName: "list.number").help("In the queue").accessibilityLabel("In the queue")
                }
                status
            }
            .font(.subheadline)
            .foregroundStyle(.secondary)
            Button(
                isPlaying ? "Pause" : "Play", systemImage: isPlaying ? "pause.circle.fill" : "play.circle",
                action: togglePlay
            )
            .labelStyle(.iconOnly)
            .buttonStyle(.borderless)
            .font(.title2)
            .foregroundStyle(isCurrent ? AnyShapeStyle(.tint) : AnyShapeStyle(.secondary))
        }
        .padding(.vertical, 3)
    }

    @ViewBuilder private var status: some View {
        if episode.isPlayed {
            Label("Played", systemImage: "checkmark").labelStyle(.iconOnly)
        } else if let duration = episode.duration {
            let remaining = Duration.seconds(max(0, duration - episode.position))
            let units: Set<Duration.UnitsFormatStyle.Unit> =
                remaining < .seconds(60) ? [.seconds] : [.hours, .minutes]
            let text = remaining.formatted(.units(allowed: units, width: .narrow))
            Text(episode.position > 0 ? "\(text) left" : text).monospacedDigit()
        }
    }
}
