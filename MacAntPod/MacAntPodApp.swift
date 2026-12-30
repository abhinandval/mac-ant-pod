import PodcastCore
import SwiftUI

@main
struct MacAntPodApp: App {
    @NSApplicationDelegateAdaptor private var delegate: AppDelegate

    var body: some Scene {
        Window("MacAntPod", id: "main") {
            Group {
                if let model = delegate.model {
                    LibraryView().environment(model).environment(model.player).environment(model.downloads)
                } else {
                    ContentUnavailableView(
                        "Your Library Couldn’t Be Opened", systemImage: "exclamationmark.triangle",
                        description: Text(delegate.launchError ?? "")
                    )
                    .frame(minWidth: 500)
                }
            }
            // LibraryView sets its own minimum width, which grows with the columns it shows.
            // The 52-point toolbar comes on top, for a 400-point window (kit screen 5.8).
            .frame(minHeight: 348)
        }
        // Opens at the kit's size (screen 5.0), or as much of it as the screen has room for.
        .defaultWindowPlacement { _, context in
            let screen = context.defaultDisplay.visibleRect
            return WindowPlacement(width: min(1100, screen.width), height: min(720, screen.height))
        }
        .commands {
            if let model = delegate.model { AppCommands(model: model) }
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
            let library = try Library(path: folder.appending(path: "library.sqlite").path)
            let downloads = try DownloadService(library: library, folder: folder.appending(path: "Downloads"))
            model = AppModel(library: library, downloads: downloads)
            launchError = nil
        } catch {
            model = nil
            launchError = error.localizedDescription
        }
        super.init()
    }

    func applicationDidFinishLaunching(_: Notification) { model?.start() }

    // Listening continues after the window is closed.
    func applicationShouldTerminateAfterLastWindowClosed(_: NSApplication) -> Bool { false }

    // Downloads need a moment to save where they were, or they would start over at the next launch.
    func applicationShouldTerminate(_ app: NSApplication) -> NSApplication.TerminateReply {
        guard let model else { return .terminateNow }
        Task {
            await model.downloads.suspend()
            app.reply(toApplicationShouldTerminate: true)
        }
        return .terminateLater
    }

    func applicationWillTerminate(_: Notification) { model?.player.pause() }
}
