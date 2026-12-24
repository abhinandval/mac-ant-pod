import PodcastCore
import SwiftUI

@main
struct MacAntPodApp: App {
    @NSApplicationDelegateAdaptor private var delegate: AppDelegate

    var body: some Scene {
        Window("MacAntPod", id: "main") {
            Group {
                if let model = delegate.model {
                    LibraryView().environment(model).environment(model.player)
                } else {
                    ContentUnavailableView(
                        "Your Library Couldn’t Be Opened", systemImage: "exclamationmark.triangle",
                        description: Text(delegate.launchError ?? ""))
                }
            }
            .frame(minWidth: 640, minHeight: 400)
        }
        .defaultSize(width: 960, height: 640)
        .commands {
            if let model = delegate.model { AppCommands(model: model, player: model.player) }
        }
    }
}

final class AppDelegate: NSObject, NSApplicationDelegate {
    let model: AppModel?
    let launchError: String?

    override init() {
        do {
            let folder = URL.applicationSupportDirectory.appending(path: "MacAntPod")
            try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
            model = AppModel(library: try Library(path: folder.appending(path: "library.sqlite").path))
            launchError = nil
        } catch {
            model = nil
            launchError = error.localizedDescription
        }
        super.init()
    }

    // Listening continues after the window is closed.
    func applicationShouldTerminateAfterLastWindowClosed(_: NSApplication) -> Bool { false }

    func applicationWillTerminate(_: Notification) { model?.player.pause() }
}

struct AppCommands: Commands {
    @Bindable var model: AppModel
    let player: Player

    var body: some Commands {
        CommandGroup(replacing: .newItem) {
            Button("Add Podcast…", systemImage: "plus") { model.isAddingPodcast = true }
                .keyboardShortcut("n")
            Button("Refresh All", systemImage: "arrow.clockwise") { model.refreshAll() }
                .keyboardShortcut("r")
                .disabled(model.isRefreshing || model.podcasts.isEmpty)
        }
        CommandMenu("Playback") {
            Button(player.isPlaying ? "Pause" : "Play") { player.togglePlayPause() }
                .keyboardShortcut(.space, modifiers: [])
                .disabled(player.episode == nil)
            Button("Skip Forward") { player.skip(Player.forwardInterval) }
                .keyboardShortcut(.rightArrow, modifiers: [.command, .shift])
                .disabled(player.episode == nil)
            Button("Skip Back") { player.skip(-Player.backInterval) }
                .keyboardShortcut(.leftArrow, modifiers: [.command, .shift])
                .disabled(player.episode == nil)
            Divider()
            SpeedPicker(player: player)
        }
    }
}
