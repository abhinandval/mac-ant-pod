import PodcastCore
import SwiftUI

/// One episode in Downloads, with its progress and the actions that fit its state (screen 4.1).
struct DownloadRow: View {
    let episode: EpisodeSummary
    let density: RowDensity
    let state: RowState
    let togglePlay: () -> Void
    let run: (DownloadCommand) -> Void
    let remove: () -> Void
    @Environment(DownloadService.self) private var downloads
    @State private var showsFailure = false

    var body: some View {
        // Read once, so one drawing never mixes two reports.
        let progress = downloads.progress(of: episode)
        EpisodeRowFrame(
            episode: episode, state: state,
            spokenDescription: [episode.title, words(progress), episode.podcastTitle].joined(separator: ", "),
            showDetails: episode.downloadState == .failed ? { showsFailure = true } : nil
        ) {
            if [.downloading, .paused].contains(episode.downloadState) {
                DownloadBar(
                    progress: progress, isPaused: episode.downloadState == .paused, isSelected: state.isSelected,
                    width: barWidth)
            }
            if episode.downloadState == .failed {
                Button {
                    showsFailure = true
                } label: {
                    HStack(spacing: 8) {
                        FailedSymbol(isSelected: state.isSelected)
                        Text(words(progress)).foregroundStyle(.primary).lineLimit(1)
                    }
                    .contentShape(.rect)
                }
                .buttonStyle(.plain)
                .help("Show why the download failed")
                .popover(isPresented: $showsFailure, arrowEdge: .bottom) { failure }
            } else {
                Text(words(progress)).monospacedDigit().lineLimit(1)
            }
        } trailing: {
            actions
        }
    }

    /// The whole reason, and what can be done about it (screen 4.3).
    private var failure: some View {
        VStack(alignment: .leading, spacing: 12) {
            Text("Download Failed").font(.headline)
            Text(episode.downloadErrorDetail ?? words(downloads.progress(of: episode)))
                .fixedSize(horizontal: false, vertical: true)
            HStack(spacing: 8) {
                Button("Try Again") {
                    showsFailure = false
                    run(.retry)
                }
                .buttonStyle(.borderedProminent)
                .keyboardShortcut(.defaultAction)
                Button("Remove Download") {
                    showsFailure = false
                    remove()
                }
            }
        }
        .padding(16)
        .frame(width: 300, alignment: .leading)
    }

    @ViewBuilder private var actions: some View {
        switch episode.downloadState {
        case .downloading: button("Pause Download", "pause.fill") { run(.pause) }
        case .waiting: button("Cancel Download", "xmark", action: remove)
        case .paused: button("Resume Download", "arrow.down.circle") { run(.resume) }
        case .failed: button("Try Download Again", "arrow.clockwise") { run(.retry) }
        case .downloaded:
            button("Remove Download", "trash", action: remove)
            RowPlayButton(state: state, action: togglePlay)
        case nil: EmptyView()
        }
    }

    private func button(_ title: LocalizedStringKey, _ symbol: String, action: @escaping () -> Void) -> some View {
        Button(title, systemImage: symbol, action: action)
            .labelStyle(.iconOnly)
            .buttonStyle(.borderless)
            .font(.system(size: 13))
            .frame(width: 24)
            .foregroundStyle(state.isSelected ? .primary : .secondary)
            .help(title)
    }

    private var barWidth: CGFloat {
        switch density {
        case .regular: 160
        case .compact: 80
        case .narrow: 40
        }
    }

    // MARK: Words

    private func words(_ progress: DownloadProgress) -> String {
        switch episode.downloadState {
        case .downloading:
            guard density != .narrow, let seconds = progress.secondsLeft else { return amount(progress) }
            return String(localized: "\(amount(progress)) · \(timeLeft(seconds)) left")
        case .waiting:
            return downloads.isOnline
                ? String(localized: "Waiting…") : String(localized: "Waiting for a connection…")
        case .paused:
            guard progress.received > 0 else { return String(localized: "Paused") }
            return String(localized: "Paused · \(amount(progress))")
        case .failed:
            return episode.downloadError ?? String(localized: "Download failed")
        case .downloaded:
            return "\(size(progress.received)) · \(finished)"
        case nil:
            return ""
        }
    }

    /// Such as "12.4 of 48 MB", with both numbers in the unit of the whole.
    private func amount(_ progress: DownloadProgress) -> String {
        guard let total = progress.total else { return size(progress.received) }
        let part = ByteCountFormatter()
        part.allowedUnits = total < 1_000_000 ? .useKB : total < 1_000_000_000 ? .useMB : .useGB
        part.includesUnit = false
        // Keeps "7.0" as wide as "7.6", so the words after it stay still.
        part.zeroPadsFractionDigits = true
        part.allowsNonnumericFormatting = false
        return String(localized: "\(part.string(fromByteCount: progress.received)) of \(size(total))")
    }

    private func size(_ bytes: Int64) -> String { bytes.formatted(.byteCount(style: .file, spellsOutZero: false)) }

    private func timeLeft(_ seconds: Double) -> String {
        let units: Set<Duration.UnitsFormatStyle.Unit> = seconds < 60 ? [.seconds] : [.hours, .minutes]
        return Duration.seconds(seconds.rounded(.up)).formatted(.units(allowed: units, width: .abbreviated))
    }

    private var finished: String {
        guard let date = episode.downloadedAt else { return String(localized: "Downloaded") }
        if Calendar.current.isDateInToday(date) { return String(localized: "Downloaded today") }
        if Calendar.current.isDateInYesterday(date) { return String(localized: "Downloaded yesterday") }
        return String(localized: "Downloaded \(date.formatted(.dateTime.day().month().year()))")
    }
}
