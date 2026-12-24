import Observation
import PodcastCore

/// What the window shows, and the actions it can take on the library.
@Observable
final class AppModel {
    enum Selection: Hashable {
        case allEpisodes
        case podcast(Int64)
    }

    let library: Library
    let player: Player
    @ObservationIgnored private let feeds: FeedService

    private(set) var podcasts: [Podcast] = []
    private(set) var isRefreshing = false
    var selection: Selection? = .allEpisodes
    var isAddingPodcast = false
    var errorMessage: String?

    init(library: Library) {
        self.library = library
        feeds = FeedService(library: library)
        player = Player(library: library)
    }

    var selectedPodcast: Podcast? {
        guard case .podcast(let id) = selection else { return nil }
        return podcasts.first { $0.id == id }
    }

    func observePodcasts() async {
        do {
            for try await podcasts in library.observePodcasts() { self.podcasts = podcasts }
        } catch {
            errorMessage = error.localizedDescription
        }
    }

    func addPodcast(_ address: String) async throws {
        do {
            selection = .podcast(try await feeds.subscribe(to: address))
        } catch FeedError.alreadySubscribed(let id) {
            selection = .podcast(id)
        }
    }

    func unsubscribe(_ podcast: Podcast) {
        Task {
            await perform {
                if player.episode?.podcastId == podcast.id { player.stop() }
                try await library.unsubscribe(podcastID: podcast.id)
                if selection == .podcast(podcast.id) { selection = .allEpisodes }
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

    func setPlayed(_ isPlayed: Bool, _ episode: EpisodeSummary) {
        // Otherwise the player's next position save would undo the change.
        if player.episode?.id == episode.id { player.stop() }
        do { try library.setPlayed(isPlayed, episodeID: episode.id) } catch {
            errorMessage = error.localizedDescription
        }
    }

    private func perform(_ work: () async throws -> Void) async {
        do { try await work() } catch { errorMessage = error.localizedDescription }
    }
}
