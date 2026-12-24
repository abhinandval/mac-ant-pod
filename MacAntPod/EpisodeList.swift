import PodcastCore
import SwiftUI

struct EpisodeList: View {
    private static let pageSize = 200

    /// Nil shows episodes from every podcast.
    let podcast: Podcast?
    @Environment(AppModel.self) private var model
    @Environment(Player.self) private var player
    @State private var episodes: [EpisodeSummary]?
    @State private var limit = pageSize
    @State private var selection: Int64?

    var body: some View {
        List(selection: $selection) {
            if let error = podcast?.lastError {
                Label(error, systemImage: "exclamationmark.triangle").foregroundStyle(.secondary)
            }
            ForEach(episodes ?? []) { episode in
                let isCurrent = player.episode?.id == episode.id
                EpisodeRow(
                    episode: episode, showsPodcast: podcast == nil,
                    isCurrent: isCurrent, isPlaying: isCurrent && player.isPlaying
                ) {
                    if isCurrent { player.togglePlayPause() } else { player.play(episode) }
                }
                .onAppear {
                    if episode.id == episodes?.last?.id, episodes?.count == limit { limit += Self.pageSize }
                }
            }
        }
        .contextMenu(forSelectionType: Int64.self) { ids in
            if let episode = episode(ids) {
                Button("Play") { player.play(episode) }
                Button(episode.isPlayed ? "Mark as Unplayed" : "Mark as Played") {
                    model.setPlayed(!episode.isPlayed, episode)
                }
            }
        } primaryAction: { ids in
            if let episode = episode(ids) { player.play(episode) }
        }
        .overlay {
            if episodes?.isEmpty == true, podcast?.lastError == nil {
                ContentUnavailableView("No Episodes", systemImage: "waveform")
            }
        }
        .task(id: limit) {
            do {
                for try await episodes in model.library.observeEpisodes(podcastID: podcast?.id, limit: limit) {
                    self.episodes = episodes
                }
            } catch {
                model.errorMessage = error.localizedDescription
            }
        }
    }

    private func episode(_ ids: Set<Int64>) -> EpisodeSummary? {
        episodes?.first { ids.contains($0.id) }
    }
}

private struct EpisodeRow: View {
    let episode: EpisodeSummary
    let showsPodcast: Bool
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
            status.font(.subheadline).foregroundStyle(.secondary)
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
            let units: Set<Duration.UnitsFormatStyle.Unit> = remaining < .seconds(60) ? [.seconds] : [.hours, .minutes]
            let text = remaining.formatted(.units(allowed: units, width: .narrow))
            Text(episode.position > 0 ? "\(text) left" : text).monospacedDigit()
        }
    }
}
