import PodcastCore
import SwiftUI

struct EpisodeList: View {
    /// Set when the list shows a single podcast.
    let podcast: Podcast?
    @Bindable var browser: EpisodeBrowser
    @Environment(AppModel.self) private var model
    @Environment(Player.self) private var player
    @State private var density = RowDensity.regular

    var body: some View {
        List(selection: $browser.selection) {
            if let error = podcast?.lastError {
                Label(error, systemImage: "exclamationmark.triangle").foregroundStyle(.secondary)
            }
            if browser.filter == .history {
                ForEach(HistoryRules.days(browser.episodes ?? [])) { day in
                    Section(title(of: day.heading)) { ForEach(day.episodes, content: row) }
                }
            } else {
                ForEach(browser.episodes ?? [], content: row).onMove(perform: moveAction)
            }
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
        .safeAreaInset(edge: .top, spacing: 0) {
            VStack(spacing: 0) {
                // In Downloads each row says that it waits for a connection.
                if !model.downloads.isOnline, !model.hidesOfflineBanner, browser.filter != .downloads {
                    OfflineBanner {
                        browser.filter = .downloads
                    } dismiss: {
                        model.hidesOfflineBanner = true
                    }
                }
                if browser.filter == .all { FilterBar(browser: browser) }
            }
        }
        .overlay {
            if browser.episodes?.isEmpty == true, podcast?.lastError == nil { emptyMessage }
        }
        .task(id: browser.query) { await browser.observeEpisodes() }
    }

    private func row(_ episode: EpisodeSummary) -> some View {
        let isCurrent = player.episode?.id == episode.id
        let state = RowState(
            isCurrent: isCurrent, isPlaying: isCurrent && player.isPlaying,
            isSelected: browser.selection.contains(episode.id))
        return Group {
            if browser.filter == .downloads {
                DownloadRow(episode: episode, density: density, state: state) {
                    browser.play(episode)
                } run: {
                    browser.run($0, on: [episode])
                } remove: {
                    browser.removeDownloads(of: [episode])
                }
            } else {
                EpisodeRow(
                    episode: episode, showsPodcast: podcast == nil, showsQueued: browser.filter != .queue,
                    density: density, state: state,
                    needsConnection: !model.downloads.isOnline && !episode.isDownloaded
                ) {
                    browser.play(episode)
                } unfavorite: {
                    browser.setFavorite(false, [episode])
                }
            }
        }
        .onAppear { browser.loadMoreIfNeeded(after: episode) }
    }

    private func title(of heading: DayHeading) -> String {
        switch heading {
        case .today: String(localized: "Today")
        case .yesterday: String(localized: "Yesterday")
        case .weekday(let day): day.formatted(.dateTime.weekday(.wide))
        case .date(let day): day.formatted(date: .complete, time: .omitted)
        }
    }

    private var moveAction: ((IndexSet, Int) -> Void)? {
        guard browser.filter == .queue, !browser.isQueueLocked else { return nil }
        return { browser.moveInQueue(from: $0, to: $1) }
    }

    private var deleteAction: (() -> Void)? {
        if browser.filter == .downloads { return { browser.removeDownloads(of: browser.selected) } }
        guard browser.removeTitle != nil else { return nil }
        return { browser.remove(browser.selected) }
    }

    @ViewBuilder private var emptyMessage: some View {
        if !browser.search.isEmpty {
            ContentUnavailableView(
                "No Matches", systemImage: "magnifyingglass",
                description: Text("No episode title in this list contains “\(browser.search)”."))
        } else if browser.playState == .unplayed {
            ContentUnavailableView(
                "No Unplayed Episodes", systemImage: "waveform",
                description: Text("You’ve heard every episode. Choose All to see them again."))
        } else if browser.playState == .inProgress {
            ContentUnavailableView(
                "Nothing in Progress", systemImage: "waveform",
                description: Text("Episodes you’ve started but not finished appear here."))
        } else {
            placeEmptyMessage
        }
    }

    @ViewBuilder private var placeEmptyMessage: some View {
        switch browser.filter {
        case .inbox:
            ContentUnavailableView(
                "Inbox Zero", systemImage: "tray",
                description: Text("New episodes from your podcasts arrive here."))
        case .queue:
            ContentUnavailableView(
                "Nothing Queued", systemImage: "list.number",
                description: Text("Add episodes from the Inbox with ⌘↩, or play one to start the queue."))
        case .favorites:
            ContentUnavailableView(
                "No Favorites", systemImage: "star",
                description: Text("Star episodes you want to keep. Favorites are never cleaned up."))
        case .history:
            ContentUnavailableView(
                "No History", systemImage: "clock.arrow.circlepath",
                description: Text("Episodes you play appear here, newest first."))
        case .downloads:
            ContentUnavailableView(
                "No Downloads", systemImage: "arrow.down.circle",
                description: Text("Download episodes with ⌘D to play them offline."))
        case .all, .podcast:
            ContentUnavailableView("No Episodes", systemImage: "waveform")
        }
    }
}

/// Narrows All Episodes to unplayed episodes or those in progress (screen 2.11).
private struct FilterBar: View {
    @Bindable var browser: EpisodeBrowser

    var body: some View {
        HStack {
            PlayStatePicker(selection: $browser.playState).pickerStyle(.segmented).labelsHidden().fixedSize()
            Spacer()
        }
        .padding(.horizontal, 20)
        .padding(.vertical, 8)
        .background(.bar)
    }
}

/// The play-state choices, shared by the filter bar and the View menu.
struct PlayStatePicker: View {
    @Binding var selection: PlayStateFilter

    var body: some View {
        Picker("Show", selection: $selection) {
            Text("All").tag(PlayStateFilter.all)
            Text("Unplayed").tag(PlayStateFilter.unplayed)
            Text("In Progress").tag(PlayStateFilter.inProgress)
        }
    }
}
