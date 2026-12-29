import PodcastCore
import SwiftUI

/// How much an episode row shows, following the kit's size rules (screen 5.10).
nonisolated enum RowDensity {
    /// 600 points and wider: everything.
    case regular
    /// 420 to 599 points: the queue symbol goes.
    case compact
    /// Below 420 points: the duration joins the subtitle.
    case narrow

    init(width: CGFloat) {
        self =
            switch width {
            case 600...: .regular
            case 420...: .compact
            default: .narrow
            }
    }
}

struct EpisodeRow: View {
    let episode: EpisodeSummary
    let showsPodcast: Bool
    let showsQueued: Bool
    let density: RowDensity
    let isCurrent: Bool
    let isPlaying: Bool
    /// A selected row's accent background would hide accent-colored marks.
    let isSelected: Bool
    let togglePlay: () -> Void
    let unfavorite: () -> Void

    var body: some View {
        HStack(spacing: 8) {
            indicator.frame(width: 10).accessibilityHidden(true)
            if showsPodcast { ArtworkView(url: episode.artworkURL, size: 40) }
            VStack(alignment: .leading, spacing: 2) {
                Text(episode.title)
                    .fontWeight(isNew || isCurrent ? .semibold : .regular)
                    .foregroundStyle(episode.isPlayed ? .secondary : .primary)
                    .lineLimit(1)
                    .help(episode.title)
                HStack(spacing: 8) {
                    Text(subtitle).lineLimit(1)
                    if let progress {
                        ProgressView(value: progress).controlSize(.mini).frame(width: 40).tint(
                            isSelected ? .primary : nil)
                    }
                }
                .font(.subheadline)
                .foregroundStyle(.secondary)
            }
            // Spoken as one sentence, so state isn't lost when a narrow row hides its symbols.
            .accessibilityElement(children: .ignore)
            .accessibilityLabel(spokenDescription)
            Spacer(minLength: 0)
            if episode.isFavorite {
                Button("Remove from Favorites", systemImage: "star.fill", action: unfavorite)
                    .labelStyle(.iconOnly)
                    .buttonStyle(.borderless)
                    .font(.subheadline)
                    .foregroundStyle(isSelected ? AnyShapeStyle(.primary) : AnyShapeStyle(.yellow))
                    .help("Remove from Favorites")
            }
            status
                .font(.subheadline)
                .foregroundStyle(.secondary)
                .accessibilityHidden(true)
            Button(
                isPlaying ? "Pause" : "Play", systemImage: isPlaying ? "pause.circle.fill" : "play.circle",
                action: togglePlay
            )
            .labelStyle(.iconOnly)
            .buttonStyle(.borderless)
            .font(.system(size: 19))
            .frame(width: 24)
            .foregroundStyle(isCurrent ? accent : AnyShapeStyle(.secondary))
        }
        // The system list adds 8 points, which makes the kit's 56-point row.
        .frame(height: 48)
    }

    /// The tint, or on a selected row the selected text color, as the kit's selected rows show.
    private var accent: AnyShapeStyle { isSelected ? AnyShapeStyle(.primary) : AnyShapeStyle(.tint) }

    /// Not started yet; an episode in progress is no longer new.
    private var isNew: Bool { !episode.isPlayed && episode.position == 0 }

    private var progress: Double? {
        guard !episode.isPlayed, episode.position > 0, let duration = episode.duration, duration > 0 else {
            return nil
        }
        return min(1, episode.position / duration)
    }

    @ViewBuilder private var indicator: some View {
        if isCurrent {
            Image(systemName: "waveform").font(.caption2).foregroundStyle(accent)
        } else if isNew {
            Circle().fill(accent).frame(width: 8, height: 8)
        } else {
            // Holds the column, so artwork lines up whether or not a row has an indicator.
            Color.clear
        }
    }

    private var subtitle: String {
        var parts: [String] = []
        if showsPodcast { parts.append(episode.podcastTitle) }
        if density == .narrow {
            parts.append(episode.publishedAt.formatted(.dateTime.day().month()))
            if !episode.isPlayed, let remaining { parts.append(remaining) }
        } else {
            parts.append(episode.publishedAt.formatted(.dateTime.day().month().year()))
        }
        return parts.joined(separator: " · ")
    }

    @ViewBuilder private var status: some View {
        HStack(spacing: 8) {
            if showsQueued, episode.isQueued, density == .regular { Image(systemName: "list.number") }
            if episode.isPlayed {
                Image(systemName: "checkmark")
            } else if density != .narrow, let remaining {
                Text(remaining).monospacedDigit()
            }
        }
    }

    /// Time left to hear, such as "32 min" or "12 min left"; nil when the length is unknown.
    private var remaining: String? {
        guard let duration = episode.duration else { return nil }
        let left = Duration.seconds(max(0, duration - episode.position))
        let units: Set<Duration.UnitsFormatStyle.Unit> = left < .seconds(60) ? [.seconds] : [.hours, .minutes]
        let text = left.formatted(.units(allowed: units, width: .abbreviated))
        return episode.position > 0 ? String(localized: "\(text) left") : text
    }

    private var spokenDescription: String {
        var parts = [episode.title]
        if isCurrent { parts.append(String(localized: isPlaying ? "Now playing" : "Paused")) }
        if episode.isPlayed {
            parts.append(String(localized: "Played"))
        } else if isNew {
            parts.append(String(localized: "Unplayed"))
        }
        if !episode.isPlayed, let remaining { parts.append(remaining) }
        if episode.isFavorite { parts.append(String(localized: "Favorite")) }
        if showsQueued, episode.isQueued { parts.append(String(localized: "In the queue")) }
        if showsPodcast { parts.append(episode.podcastTitle) }
        parts.append(episode.publishedAt.formatted(date: .long, time: .omitted))
        return parts.joined(separator: ", ")
    }
}
