import Observation
import PodcastCore

/// The app's shared state, and the actions on subscriptions.
@Observable
final class AppModel {
    let player: Player
    let browser: EpisodeBrowser
    @ObservationIgnored private let library: Library
    @ObservationIgnored private let feeds: FeedService

    private(set) var podcasts: [Podcast] = []
    private(set) var counts = TriageCounts()
    private(set) var isRefreshing = false
    var isAddingPodcast = false
    var errorMessage: String?

    init(library: Library) {
        self.library = library
        feeds = FeedService(library: library)
        player = Player(library: library)
        browser = EpisodeBrowser(library: library, player: player)
    }

    var selectedPodcast: Podcast? {
        guard case .podcast(let id) = browser.filter else { return nil }
        return podcasts.first { $0.id == id }
    }

    func observePodcasts() async {
        await perform { for try await podcasts in library.observePodcasts() { self.podcasts = podcasts } }
    }

    func observeCounts() async {
        await perform { for try await counts in library.observeTriageCounts() { self.counts = counts } }
    }

    func addPodcast(_ address: String) async throws {
        do {
            browser.filter = .podcast(try await feeds.subscribe(to: address))
        } catch FeedError.alreadySubscribed(let id) {
            browser.filter = .podcast(id)
        }
    }

    func unsubscribe(_ podcast: Podcast) {
        Task {
            await perform {
                if player.episode?.podcastId == podcast.id { player.stop() }
                try await library.unsubscribe(podcastID: podcast.id)
                if browser.filter == .podcast(podcast.id) { browser.filter = .inbox }
            }
        }
    }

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

    private func perform(_ work: () async throws -> Void) async {
        do { try await work() } catch { errorMessage = error.localizedDescription }
    }
}
