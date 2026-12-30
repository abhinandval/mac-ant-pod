import PodcastCore
import SwiftUI

struct AppCommands: Commands {
    @Bindable var model: AppModel

    private var player: Player { model.player }
    private var browser: EpisodeBrowser { model.browser }

    var body: some Commands {
        CommandGroup(replacing: .newItem) {
            Button("Add Podcast…", systemImage: "plus") { model.isAddingPodcast = true }
                .keyboardShortcut("n")
            Button("Refresh All", systemImage: "arrow.clockwise") { model.refreshAll() }
                .keyboardShortcut("r")
                .disabled(model.isRefreshing || model.podcasts.isEmpty)
            Divider()
            // The sidebar's context menu repeats these; the menu bar makes them reachable by keyboard.
            Button("Refresh Podcast") { if let podcast = model.selectedPodcast { model.refresh(podcast) } }
                .disabled(model.selectedPodcast == nil)
            Button("Unsubscribe…") { model.podcastToRemove = model.selectedPodcast }
                .disabled(model.selectedPodcast == nil)
        }
        CommandGroup(replacing: .importExport) {
            Button("Import Subscriptions…") { model.isChoosingImport = true }
                .disabled(model.isImporting)
            Button("Export Subscriptions…") { model.isExporting = true }
                .disabled(model.podcasts.isEmpty)
        }
        CommandGroup(before: .sidebar) {
            Button("Inbox") { browser.filter = .inbox }.keyboardShortcut("1")
            Button("Queue") { browser.filter = .queue }.keyboardShortcut("2")
            Button("All Episodes") { browser.filter = .all }.keyboardShortcut("3")
            Button("Favorites") { browser.filter = .favorites }.keyboardShortcut("4")
            Button("History") { browser.filter = .history }.keyboardShortcut("5")
            Button("Downloads") { browser.filter = .downloads }.keyboardShortcut("6")
            Divider()
            PlayStatePicker(
                selection: Binding {
                    browser.playState
                } set: {
                    browser.playState = $0
                }
            )
            .disabled(browser.filter != .all)
            Divider()
        }
        CommandGroup(after: .textEditing) {
            Button("Find…") { model.isSearchFocused = true }
                .keyboardShortcut("f")
                .disabled(model.isAddingPodcast)
        }
        InspectorCommands()
        CommandMenu("Episode") {
            EpisodeActions(
                browser: browser, episodes: browser.selected, isInMenuBar: true,
                leavesEditingKeys: model.isSearchFocused
            )
            // While the sheet is open, these keys belong to its text field.
            .disabled(browser.selection.isEmpty || model.isAddingPodcast)
        }
        CommandMenu("Playback") {
            Group {
                // Space is handled by the window; see LibraryView.
                Button(player.isPlaying ? "Pause" : "Play") { player.togglePlayPause() }
                // In the search field, these keys select text instead.
                Button("Skip Forward") { player.skip(Player.forwardInterval) }
                    .keyboardShortcut(
                        model.isSearchFocused ? nil : KeyboardShortcut(.rightArrow, modifiers: [.command, .shift]))
                Button("Skip Back") { player.skip(-Player.backInterval) }
                    .keyboardShortcut(
                        model.isSearchFocused ? nil : KeyboardShortcut(.leftArrow, modifiers: [.command, .shift]))
            }
            .disabled(player.episode == nil || model.isAddingPodcast)
            Divider()
            SpeedPicker(player: player)
        }
    }
}

/// The actions on episodes, shared by the Episode menu and the list's context menu. The menu bar shows
/// every command with its shortcut and dims what doesn't apply; a context menu leaves that out.
struct EpisodeActions: View {
    let browser: EpisodeBrowser
    let episodes: [EpisodeSummary]
    var isInMenuBar = false
    /// Leaves ⌘⌫ to the text field that has focus, where it deletes to the start of the line.
    var leavesEditingKeys = false
    @AppStorage("showsNotes") private var showsNotes = false

    var body: some View {
        command("Play", isAvailable: episodes.count == 1) {
            if let episode = episodes.first { browser.play(episode) }
        }
        Button("Play Next") { browser.playNext(episodes) }
            .keyboardShortcut(shortcut(.return, [.command, .shift]))
        if isInMenuBar || browser.filter != .queue {
            Button("Add to Queue") { browser.addToQueue(episodes) }
                .keyboardShortcut(shortcut(.return, .command))
        }
        Divider()
        command("Move Up", isAvailable: browser.canMove(episodes, .up)) { browser.move(episodes, .up) }
            .keyboardShortcut(shortcut(.upArrow, [.command, .option]))
        command("Move Down", isAvailable: browser.canMove(episodes, .down)) { browser.move(episodes, .down) }
            .keyboardShortcut(shortcut(.downArrow, [.command, .option]))
        Divider()
        let allPlayed = episodes.allSatisfy(\.isPlayed)
        Button(allPlayed ? "Mark as Unplayed" : "Mark as Played") { browser.setPlayed(!allPlayed, episodes) }
            .keyboardShortcut(shortcut("u", [.command, .shift]))
        if let title = browser.removeTitle {
            Button(title) { browser.remove(episodes) }
                .keyboardShortcut(leavesEditingKeys ? nil : shortcut(.delete, .command))
        }
        let allFavorite = episodes.allSatisfy(\.isFavorite)
        Button(allFavorite ? "Remove from Favorites" : "Favorite") { browser.setFavorite(!allFavorite, episodes) }
            .keyboardShortcut(shortcut("f", [.command, .shift]))
        Divider()
        downloadCommands
        Divider()
        command("Show Notes", isAvailable: episodes.count == 1) {
            // The notes follow the selection, and a right-clicked row may not be selected.
            browser.selection = Set(episodes.map(\.id))
            showsNotes = true
        }
        let link = episodes.count == 1 ? episodes.first?.webURL : nil
        command("Copy Link", isAvailable: link != nil) {
            guard let link else { return }
            // As text too, because a URL alone can't be pasted into a text field.
            NSPasteboard.general.clearContents()
            NSPasteboard.general.setString(link.absoluteString, forType: .URL)
            NSPasteboard.general.setString(link.absoluteString, forType: .string)
        }
    }

    @ViewBuilder private var downloadCommands: some View {
        let next = DownloadCommand(for: episodes.map(\.downloadState))
        command(title(next), isAvailable: next != nil) {
            if let next { browser.run(next, on: episodes) }
        }
        .keyboardShortcut(shortcut("d", .command))
        let states = episodes.compactMap(\.downloadState)
        let isUnfinished = !states.isEmpty && states.allSatisfy { [.waiting, .downloading, .paused].contains($0) }
        command(isUnfinished ? "Cancel Download" : "Remove Download", isAvailable: !states.isEmpty) {
            browser.removeDownloads(of: episodes)
        }
        // In Downloads this is what takes a row out of the list, so it has the key of the other lists.
        .keyboardShortcut(
            browser.filter == .downloads && !leavesEditingKeys ? shortcut(.delete, .command) : nil)
    }

    private func title(_ command: DownloadCommand?) -> LocalizedStringKey {
        switch command {
        case .download, nil: "Download"
        case .retry: "Try Download Again"
        case .resume: "Resume Download"
        case .pause: "Pause Download"
        }
    }

    @ViewBuilder private func command(
        _ title: LocalizedStringKey, isAvailable: Bool, action: @escaping () -> Void
    ) -> some View {
        if isAvailable || isInMenuBar { Button(title, action: action).disabled(!isAvailable) }
    }

    private func shortcut(_ key: KeyEquivalent, _ modifiers: EventModifiers) -> KeyboardShortcut? {
        isInMenuBar ? KeyboardShortcut(key, modifiers: modifiers) : nil
    }
}
