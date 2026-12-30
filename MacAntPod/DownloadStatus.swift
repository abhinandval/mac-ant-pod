import PodcastCore
import SwiftUI

/// The progress of a download. It is gray while nothing moves.
struct DownloadBar: View {
    let progress: DownloadProgress
    let isPaused: Bool
    let isSelected: Bool
    let width: CGFloat

    var body: some View {
        // A server that doesn't say how large the file is gets a bar without an end.
        ProgressView(value: progress.received == 0 ? 0 : progress.fraction)
            .progressViewStyle(.linear)
            .controlSize(.mini)
            .frame(width: width)
            .tint(isSelected ? .primary : isPaused ? Color(.tertiaryLabelColor) : nil)
    }
}

/// The state of an episode's download, for the status area of its row.
struct DownloadStatus: View {
    let episode: EpisodeSummary
    let density: RowDensity
    let isSelected: Bool
    @Environment(DownloadService.self) private var downloads

    var body: some View {
        switch episode.downloadState {
        case .waiting:
            Image(systemName: "arrow.down.circle.dotted").help("Waiting to download")
        case .downloading:
            let progress = downloads.progress(of: episode)
            HStack(spacing: 6) {
                bar(progress, width: density == .regular ? 60 : 40)
                if density == .regular, let fraction = progress.fraction {
                    Text(fraction, format: .percent.precision(.fractionLength(0))).monospacedDigit()
                }
            }
        case .paused:
            HStack(spacing: 6) {
                if density == .regular { bar(downloads.progress(of: episode), width: 60) }
                Text("Paused")
            }
        case .downloaded:
            Image(systemName: "arrow.down.circle.fill").help("Downloaded")
        case .failed:
            HStack(spacing: 4) {
                FailedSymbol(isSelected: isSelected)
                Text(density == .regular ? "Download failed" : "Failed").foregroundStyle(.primary)
            }
            .help(episode.downloadErrorDetail ?? "")
        case nil:
            EmptyView()
        }
    }

    private func bar(_ progress: DownloadProgress, width: CGFloat) -> DownloadBar {
        DownloadBar(
            progress: progress, isPaused: episode.downloadState == .paused, isSelected: isSelected, width: width)
    }
}

struct FailedSymbol: View {
    let isSelected: Bool

    var body: some View {
        Image(systemName: "exclamationmark.circle")
            .foregroundStyle(isSelected ? AnyShapeStyle(.primary) : AnyShapeStyle(.red))
    }
}
