import Foundation
import Network
import Observation
import PodcastCore

/// The app's shared state, and the actions on subscriptions.
@Observable
final class AppModel {
    let player: Player
    let browser: EpisodeBrowser
    let downloads: DownloadService
    @ObservationIgnored private let library: Library
    @ObservationIgnored private let feeds: FeedService

    private(set) var podcasts: [Podcast] = []
    private(set) var counts = TriageCounts()
    private(set) var downloadTotals = DownloadTotals()
    private(set) var isRefreshing = false
    private(set) var isImporting = false
    /// The listener closed the offline banner; it comes back the next time the network goes.
    var hidesOfflineBanner = false
    var isAddingPodcast = false
    var isChoosingImport = false
    var isExporting = false
    /// The podcast whose Unsubscribe confirmation is showing.
    var podcastToRemove: Podcast?
    /// Whether the search field has focus; Find sets it to move there. While it is true, editing keys
    /// such as ⌘⌫ belong to the field, not to the menus.
    var isSearchFocused = false
    var importSummary: String?
    var errorMessage: String?

    init(library: Library, downloads: DownloadService) {
        self.library = library
        self.downloads = downloads
        feeds = FeedService(library: library)
        player = Player(library: library, downloads: downloads)
        browser = EpisodeBrowser(library: library, player: player, downloads: downloads)
    }

    var selectedPodcast: Podcast? {
        guard case .podcast(let id) = browser.filter else { return nil }
        return podcasts.first { $0.id == id }
    }

    /// Goes on with the downloads, and follows the network for as long as the app runs, even while its
    /// window is closed.
    func start() {
        do { try downloads.start() } catch { errorMessage = error.localizedDescription }
        Task {
            // Anything but a certain "no" counts, such as a VPN that connects on demand.
            for await path in NWPathMonitor() {
                downloads.isOnline = path.status != .unsatisfied
                if downloads.isOnline { hidesOfflineBanner = false }
            }
        }
    }

    func observePodcasts() async {
        await perform { for try await podcasts in library.observePodcasts() { self.podcasts = podcasts } }
    }

    func observeCounts() async {
        await perform { for try await counts in library.observeTriageCounts() { self.counts = counts } }
    }

    func observeDownloadTotals() async {
        await perform { for try await totals in library.observeDownloadTotals() { downloadTotals = totals } }
    }

    /// Subscribes, or finds the existing subscription. Returns the podcast's id.
    @discardableResult
    func addPodcast(_ address: String) async throws -> Int64 {
        do {
            return try await feeds.subscribe(to: address)
        } catch FeedError.alreadySubscribed(let id) {
            return id
        }
    }

    func downloadCount(of podcast: Podcast) -> Int {
        // Unsubscribing reports the same problem, if there is one.
        (try? library.downloadedEpisodeIDs(podcastID: podcast.id).count) ?? 0
    }

    func unsubscribe(_ podcast: Podcast) {
        Task {
            await perform {
                if player.episode?.podcastId == podcast.id { player.stop() }
                try await downloads.unsubscribe(podcastID: podcast.id)
                if browser.filter == .podcast(podcast.id) { browser.filter = .inbox }
            }
        }
    }

    var canRefresh: Bool { downloads.isOnline }

    var canRefreshAll: Bool { canRefresh && !isRefreshing && !podcasts.isEmpty }

    func refresh(_ podcast: Podcast) {
        Task { await perform { try await feeds.refresh(podcast) } }
    }

    func refreshAll() {
        guard !isRefreshing else { return }
        isRefreshing = true
        Task {
            await perform { try await feeds.refreshAll() }
            isRefreshing = false
        }
    }

    func importSubscriptions(from file: Result<URL, any Error>) {
        guard !isImporting else { return }
        isImporting = true
        Task {
            await perform {
                let url = try file.get()
                let hasAccess = url.startAccessingSecurityScopedResource()
                defer { if hasAccess { url.stopAccessingSecurityScopedResource() } }
                let result = try await feeds.importSubscriptions(OPML.read(Data(contentsOf: url)))
                importSummary = summary(of: result)
            }
            isImporting = false
        }
    }

    private func summary(of result: ImportResult) -> String {
        var parts = [String(localized: "Podcasts added: \(result.added).")]
        if result.alreadySubscribed > 0 {
            parts.append(String(localized: "Already in your library: \(result.alreadySubscribed)."))
        }
        if result.unreachable > 0 {
            parts.append(
                String(
                    localized: """
                        Couldn’t be loaded yet: \(result.unreachable). They are marked in the sidebar and will be \
                        tried again at the next refresh.
                        """))
        }
        return parts.joined(separator: "\n")
    }

    private func perform(_ work: () async throws -> Void) async {
        do { try await work() } catch { errorMessage = error.localizedDescription }
    }
}
