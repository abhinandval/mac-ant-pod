import PodcastCore
import SwiftUI

struct LibraryView: View {
    @Environment(AppModel.self) private var model
    @Environment(Player.self) private var player
    @Environment(\.undoManager) private var undoManager
    @AppStorage("showsNotes") private var showsNotes = false
    @FocusState private var isSearchFocused: Bool
    /// Follows the sidebar button, so the minimum width knows whether the sidebar is open. Starts as
    /// it was at the last quit: the split view shows what its binding says, not what it saved itself.
    /// Not bound to the setting directly, because the sidebar button then keeps a stale label.
    @State private var columns: NavigationSplitViewVisibility =
        UserDefaults.standard.bool(forKey: "hidesSidebar") ? .detailOnly : .all
    /// Measured, because these columns keep their width as the window narrows, and the listener can
    /// drag them wider. They start at the columns' minimums, so that a narrow window isn't widened
    /// before the first measurement.
    @State private var sidebarWidth: CGFloat = 180
    @State private var notesWidth: CGFloat = 260

    var body: some View {
        @Bindable var model = model
        @Bindable var player = player
        @Bindable var browser = model.browser
        @Bindable var downloads = model.downloads

        NavigationSplitView(columnVisibility: $columns) {
            List(
                selection: Binding<EpisodeFilter?> {
                    browser.filter
                } set: {
                    if let new = $0 { browser.filter = new }
                }
            ) {
                Label("Inbox", systemImage: "tray").badge(model.counts.inbox).tag(EpisodeFilter.inbox)
                Label("Queue", systemImage: "list.number").badge(model.counts.queue).tag(EpisodeFilter.queue)
                Label("All Episodes", systemImage: "waveform").tag(EpisodeFilter.all)
                Label("Favorites", systemImage: "star").tag(EpisodeFilter.favorites)
                Label("History", systemImage: "clock.arrow.circlepath").tag(EpisodeFilter.history)
                Label("Downloads", systemImage: "arrow.down.circle")
                    .badge(model.downloadTotals.downloading + model.downloadTotals.waiting)
                    .tag(EpisodeFilter.downloads)
                Section("Podcasts") {
                    ForEach(model.podcasts) { podcast in
                        PodcastRow(podcast: podcast)
                            .tag(EpisodeFilter.podcast(podcast.id))
                            .contextMenu {
                                Button("Refresh") { model.refresh(podcast) }.disabled(!model.canRefresh)
                                Divider()
                                Button("Unsubscribe…", role: .destructive) { model.podcastToRemove = podcast }
                            }
                    }
                }
            }
            .navigationSplitViewColumnWidth(min: 180, ideal: 220, max: 300)
            .onGeometryChange(for: CGFloat.self) {
                $0.size.width
            } action: {
                if $0 > 0 { sidebarWidth = $0 }
            }
        } detail: {
            Group {
                if model.podcasts.isEmpty {
                    ContentUnavailableView {
                        Label("No Podcasts Yet", systemImage: "antenna.radiowaves.left.and.right")
                    } description: {
                        Text(
                            "Add a podcast, or import your subscriptions from AntennaPod or another app as an OPML file."
                        )
                    } actions: {
                        Button("Add Podcast…") { model.isAddingPodcast = true }
                            .buttonStyle(.borderedProminent)
                        Button("Import Subscriptions…") { model.isChoosingImport = true }
                            .disabled(model.isImporting)
                    }
                } else {
                    EpisodeList(podcast: model.selectedPodcast, browser: browser).id(browser.filter)
                }
            }
            // Below this, titles have no room; opening notes widens the window instead (screen 5.9).
            .frame(minWidth: 320)
            .navigationTitle(title)
            .navigationSubtitle(subtitle)
            .searchable(text: $browser.search, placement: .toolbar, prompt: "Search Titles")
            .searchFocused($isSearchFocused)
            .inspector(isPresented: $showsNotes) {
                ShowNotesView(browser: browser)
                    .inspectorColumnWidth(min: 260, ideal: 280, max: 400)
                    .onGeometryChange(for: CGFloat.self) {
                        $0.size.width
                    } action: {
                        if $0 > 0 { notesWidth = $0 }
                    }
            }
            .safeAreaInset(edge: .bottom, spacing: 0) {
                if player.episode != nil { PlayerBar() }
            }
            .toolbar {
                if browser.filter == .queue {
                    ToolbarItemGroup { QueueControls(browser: browser) }
                    // Keeps Lock out of the group beside it (kit: Toolbar).
                    ToolbarSpacer(.fixed)
                }
                ToolbarItemGroup {
                    Button("Refresh All", systemImage: "arrow.clockwise") { model.refreshAll() }
                        .disabled(!model.canRefreshAll)
                        .help("Check all podcasts for new episodes")
                    Button("Add Podcast", systemImage: "plus") { model.isAddingPodcast = true }
                        .help("Find a podcast or add one by its feed address")
                    Button("Show Notes", systemImage: "sidebar.trailing") { showsNotes.toggle() }
                        .help("Show or hide the notes of the selected episode")
                }
            }
        }
        .frame(minWidth: minimumWidth)
        // A menu shortcut on a bare Space never fires on macOS, so the window handles it. A focused
        // text field gets the key first, so typing a space still works.
        .onKeyPress(.space) {
            guard player.episode != nil else { return .ignored }
            player.togglePlayPause()
            return .handled
        }
        .task { await model.observePodcasts() }
        .task { await model.observeCounts() }
        .task { await model.observeDownloadTotals() }
        .onChange(of: columns) { UserDefaults.standard.set(columns == .detailOnly, forKey: "hidesSidebar") }
        .onChange(of: undoManager, initial: true) { browser.undoManager = undoManager }
        .onChange(of: isSearchFocused) { model.isSearchFocused = isSearchFocused }
        .onChange(of: model.isSearchFocused) { isSearchFocused = model.isSearchFocused }
        .sheet(isPresented: $model.isAddingPodcast) { AddPodcastView() }
        .fileImporter(isPresented: $model.isChoosingImport, allowedContentTypes: [.opml, .xml]) {
            model.importSubscriptions(from: $0)
        }
        .fileExporter(
            isPresented: $model.isExporting, document: OPMLDocument(podcasts: model.podcasts),
            contentType: .opml, defaultFilename: exportFilename
        ) { result in
            if case .failure(let error) = result { model.errorMessage = error.localizedDescription }
        }
        .alert("Import Finished", message: $model.importSummary)
        .confirmationDialog(
            "Unsubscribe from “\(model.podcastToRemove?.title ?? "")”?",
            isPresented: Binding {
                model.podcastToRemove != nil
            } set: {
                if !$0 { model.podcastToRemove = nil }
            },
            presenting: model.podcastToRemove
        ) { podcast in
            Button("Unsubscribe", role: .destructive) { model.unsubscribe(podcast) }
        } message: { podcast in
            Text(unsubscribeMessage(downloads: model.downloadCount(of: podcast)))
        }
        .alert("Something Went Wrong", message: $model.errorMessage)
        .alert("Something Went Wrong", message: $browser.errorMessage)
        .alert("Something Went Wrong", message: $downloads.errorMessage)
        .alert("Can’t Play Episode", message: $player.errorMessage)
    }

    /// Says what goes for good (screen 2.21).
    private func unsubscribeMessage(downloads: Int) -> LocalizedStringKey {
        switch downloads {
        case 0: "Its episodes and your listening progress will be removed from this Mac."
        case 1: "Its episodes, 1 download and your listening progress will be removed from this Mac."
        default: "Its episodes, \(downloads) downloads and your listening progress will be removed from this Mac."
        }
    }

    /// The window stops shrinking where the open columns would no longer fit: the list keeps 320
    /// points. Hiding the sidebar or notes lets the window go narrower (screens 5.8 and 5.9).
    private var minimumWidth: CGFloat {
        let sidebar = columns == .detailOnly ? 0 : sidebarWidth
        let notes = showsNotes ? notesWidth : 0
        return max(500, sidebar + 320 + notes)
    }

    /// Dated, so several exports sort by when they were made, such as "MacAntPod Subscriptions 2026-12-29".
    private var exportFilename: String {
        String(localized: "MacAntPod Subscriptions \(Date.now.formatted(.iso8601.year().month().day()))")
    }

    /// Says when the queue's order is locked (screen 2.9), and sums up Downloads (screen 4.1).
    private var subtitle: String {
        switch model.browser.filter {
        case .queue where model.browser.isQueueLocked: String(localized: "Locked")
        case .downloads: downloadSummary
        default: ""
        }
    }

    /// What is going on, then what the files take up, such as "2 downloading · 1.2 GB".
    private var downloadSummary: String {
        let totals = model.downloadTotals
        if totals.episodes == 0 { return String(localized: "No downloads") }
        var parts: [String] = []
        if totals.downloading > 0 {
            parts.append(String(localized: "\(totals.downloading) downloading"))
        } else if totals.waiting > 0 {
            parts.append(String(localized: "\(totals.waiting) waiting"))
        } else if totals.failed > 0 {
            parts.append(String(localized: "\(totals.failed) failed"))
        }
        if totals.bytes > 0 { parts.append(totals.bytes.formatted(.byteCount(style: .file))) }
        // Nothing runs, waits, failed or finished, so all of them are paused.
        return parts.isEmpty ? String(localized: "\(totals.episodes) paused") : parts.joined(separator: " · ")
    }

    private var title: String {
        switch model.browser.filter {
        case .inbox: "Inbox"
        case .queue: "Queue"
        case .all: "All Episodes"
        case .favorites: "Favorites"
        case .history: "History"
        case .downloads: "Downloads"
        case .podcast: model.selectedPodcast?.title ?? ""
        }
    }
}

/// Sorting and the order lock, side by side in the toolbar (screen 2.9).
private struct QueueControls: View {
    @Bindable var browser: EpisodeBrowser

    var body: some View {
        Menu("Sort Queue", systemImage: "arrow.up.arrow.down") {
            ForEach(QueueSort.allCases, id: \.self) { sort in
                Button(title(sort)) { browser.sortQueue(sort) }
            }
        }
        .disabled(browser.isQueueLocked)
        .help(browser.isQueueLocked ? "Unlock the queue to sort it" : "Sort the queue once")
        Toggle(isOn: $browser.isQueueLocked) {
            Label("Lock Order", systemImage: browser.isQueueLocked ? "lock.fill" : "lock.open")
        }
        .help(browser.isQueueLocked ? "Let the queue be reordered" : "Keep the queue in this order")
    }

    private func title(_ sort: QueueSort) -> LocalizedStringKey {
        switch sort {
        case .newestFirst: "Newest First"
        case .oldestFirst: "Oldest First"
        case .shortestFirst: "Shortest First"
        case .longestFirst: "Longest First"
        case .podcast: "Podcast"
        case .title: "Title"
        }
    }
}

extension View {
    fileprivate func alert(_ title: LocalizedStringKey, message: Binding<String?>) -> some View {
        alert(
            title,
            isPresented: Binding {
                message.wrappedValue != nil
            } set: {
                if !$0 { message.wrappedValue = nil }
            }
        ) {
            Button("OK") {}
        } message: {
            Text(message.wrappedValue ?? "")
        }
    }
}

private struct PodcastRow: View {
    let podcast: Podcast

    var body: some View {
        HStack {
            ArtworkView(url: podcast.artworkURL, size: 20)
            Text(podcast.title).lineLimit(1)
            Spacer(minLength: 0)
            if let error = podcast.lastError {
                Image(systemName: "exclamationmark.triangle.fill")
                    .foregroundStyle(.orange)
                    .help(error)
                    .accessibilityLabel("Refresh failed: \(error)")
            }
        }
    }
}
