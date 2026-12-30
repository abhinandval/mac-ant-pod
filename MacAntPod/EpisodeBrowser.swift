import Foundation
import Observation
import PodcastCore

/// The episode list on screen: what it shows, what is selected, and what can be done to it.
@Observable
final class EpisodeBrowser {
    private static let pageSize = 200

    /// Identifies what the list loads. A new value means it must load again.
    struct Query: Hashable {
        var filter: EpisodeFilter = .inbox
        var playState = PlayStateFilter.all
        var search = ""
        var limit = pageSize
    }

    private(set) var query = Query()
    /// Nil until the first load finishes.
    private(set) var episodes: [EpisodeSummary]?
    var selection: Set<Int64> = []
    var isQueueLocked = UserDefaults.standard.bool(forKey: "queueLocked") {
        didSet { UserDefaults.standard.set(isQueueLocked, forKey: "queueLocked") }
    }
    var errorMessage: String?

    @ObservationIgnored weak var undoManager: UndoManager?
    @ObservationIgnored private let library: Library
    @ObservationIgnored private let player: Player
    @ObservationIgnored private let downloads: DownloadService

    init(library: Library, player: Player, downloads: DownloadService) {
        self.library = library
        self.downloads = downloads
        self.player = player
    }

    var filter: EpisodeFilter {
        get { query.filter }
        set {
            guard newValue != filter else { return }
            query = Query(filter: newValue)
            episodes = nil
            selection = []
        }
    }

    /// Narrows the list; the filter bar offers it in All Episodes.
    var playState: PlayStateFilter {
        get { query.playState }
        set {
            guard newValue != playState else { return }
            // The old rows stay until the new ones arrive, so the list doesn't flash empty.
            query.playState = newValue
            query.limit = Self.pageSize
        }
    }

    /// Text that episode titles must contain. Every list can be searched.
    var search: String {
        get { query.search }
        set {
            guard newValue != search else { return }
            query.search = newValue
            query.limit = Self.pageSize
        }
    }

    /// Selected episodes, in list order.
    var selected: [EpisodeSummary] { episodes(selection) }

    func episodes(_ ids: Set<Int64>) -> [EpisodeSummary] {
        (episodes ?? []).filter { ids.contains($0.id) }
    }

    func observeEpisodes() async {
        let query = query
        await reportingErrors {
            let observation = library.observeEpisodes(
                query.filter, playState: query.playState, titleContaining: query.search, limit: query.limit)
            for try await episodes in observation {
                // A result can still arrive after the listener has moved on to another list.
                guard query == self.query else { return }
                self.episodes = episodes
                // A row that search or a filter hid can't be seen or acted on, so it stops being selected.
                selection.formIntersection(episodes.map(\.id))
            }
        }
    }

    func loadMoreIfNeeded(after episode: EpisodeSummary) {
        guard episode.id == episodes?.last?.id, episodes?.count == query.limit else { return }
        query.limit += Self.pageSize
    }

    /// Empty when the episode has no notes, or they couldn't be read.
    func showNotes(of episode: EpisodeSummary) async -> AttributedString {
        do {
            return await Self.render(try await library.notesHTML(episodeID: episode.id) ?? "")
        } catch {
            errorMessage = error.localizedDescription
            return AttributedString()
        }
    }

    /// Off the main thread, because some notes run to many pages.
    @concurrent private nonisolated static func render(_ html: String) async -> AttributedString {
        ShowNotes.render(html)
    }

    // MARK: Triage

    func play(_ episode: EpisodeSummary) {
        if player.episode?.id == episode.id {
            player.togglePlayPause()
        } else {
            if filter == .inbox { moveSelection(past: [episode.id]) }
            player.play(episode)
        }
    }

    func playNext(_ episodes: [EpisodeSummary]) { enqueue(episodes, at: .after(player.episode?.id)) }

    func addToQueue(_ episodes: [EpisodeSummary]) { enqueue(episodes, at: .back) }

    private func enqueue(_ episodes: [EpisodeSummary], at place: Library.QueuePlace) {
        if filter == .inbox { moveSelection(past: episodes.map(\.id)) }
        reportingErrors { try library.enqueue(episodes.map(\.id), at: place) }
    }

    // MARK: Downloads

    func run(_ command: DownloadCommand, on episodes: [EpisodeSummary]) {
        let ids = episodes.map(\.id)
        // A new download joins the queue, which takes it out of the Inbox.
        if command == .download, filter == .inbox { moveSelection(past: ids) }
        reportingErrors {
            switch command {
            case .download, .retry, .resume: try downloads.download(ids)
            case .pause: try downloads.pause(ids)
            }
        }
    }

    /// Cancels unfinished downloads and deletes the files of finished ones. The episodes stay where they are.
    func removeDownloads(of episodes: [EpisodeSummary]) {
        let ids = episodes.filter { $0.downloadState != nil }.map(\.id)
        if filter == .downloads { moveSelection(past: ids) }
        reportingErrors { try downloads.remove(ids) }
    }

    // MARK: Removing and marking

    /// What takes episodes out of the list on screen; nil where they can't be taken out. In Downloads, the
    /// download commands do that.
    var removeTitle: String? {
        switch filter {
        case .inbox: "Remove from Inbox"
        case .queue: "Remove from Queue"
        case .favorites: "Remove from Favorites"
        case .all, .history, .downloads, .podcast: nil
        }
    }

    func remove(_ episodes: [EpisodeSummary]) {
        let ids = episodes.map(\.id)
        guard !ids.isEmpty else { return }
        switch filter {
        case .inbox:
            moveSelection(past: ids)
            setInInbox(false, ids)
        case .queue:
            let order = (self.episodes ?? []).map(\.id)
            moveSelection(past: ids)
            dequeue(ids, order: order)
        case .favorites:
            setFavorite(false, episodes)
        case .all, .history, .downloads, .podcast:
            break
        }
    }

    func setPlayed(_ isPlayed: Bool, _ episodes: [EpisodeSummary]) {
        let ids = episodes.map(\.id)
        if isPlayed, removeTitle != nil { moveSelection(past: ids) }
        // Otherwise the player's next position save would undo the change.
        if let current = player.episode?.id, ids.contains(current) { player.stop() }
        reportingErrors { try library.setPlayed(isPlayed, ids) }
    }

    func setFavorite(_ isFavorite: Bool, _ episodes: [EpisodeSummary]) {
        let ids = episodes.map(\.id)
        if !isFavorite, filter == .favorites { moveSelection(past: ids) }
        setFavorite(
            isFavorite, ids, undoingTo: Dictionary(uniqueKeysWithValues: episodes.map { ($0.id, $0.favoritedAt) }))
    }

    /// `before` holds each episode's star as it was, so undo also restores the order of Favorites.
    private func setFavorite(_ isFavorite: Bool, _ ids: [Int64], undoingTo before: [Int64: Date?]) {
        let name = isFavorite ? "Favorite" : "Remove from Favorites"
        reportingErrors {
            try library.setFavorite(isFavorite, ids)
            registerUndo(name) { browser in
                browser.reportingErrors {
                    try browser.library.restoreFavorites(before)
                    browser.registerUndo(name) { $0.setFavorite(isFavorite, ids, undoingTo: before) }
                }
            }
        }
    }

    private func setInInbox(_ isInInbox: Bool, _ ids: [Int64]) {
        reportingErrors {
            try library.setInInbox(isInInbox, ids)
            registerUndo("Remove from Inbox") { $0.setInInbox(!isInInbox, ids) }
        }
    }

    private func dequeue(_ ids: [Int64], order: [Int64]) {
        reportingErrors {
            try library.dequeue(ids)
            registerUndo("Remove from Queue") { $0.requeue(ids, order: order) }
        }
    }

    private func requeue(_ ids: [Int64], order: [Int64]) {
        reportingErrors {
            try library.enqueue(ids, at: .back)
            try library.reorderQueue(order)
            registerUndo("Remove from Queue") { $0.dequeue(ids, order: order) }
        }
    }

    // MARK: Queue order

    func moveInQueue(from source: IndexSet, to destination: Int) {
        guard var episodes else { return }
        let old = episodes
        episodes.move(fromOffsets: source, toOffset: destination)
        reorderQueue(episodes, from: old, name: "Move")
    }

    enum MoveDirection { case up, down }

    /// Whether the episodes can move one place that way; never outside the Queue or while it is locked.
    func canMove(_ episodes: [EpisodeSummary], _ direction: MoveDirection) -> Bool {
        guard filter == .queue, !isQueueLocked, let ids = self.episodes?.map(\.id) else { return false }
        return order(moving: episodes, direction, in: ids) != ids
    }

    func move(_ episodes: [EpisodeSummary], _ direction: MoveDirection) {
        guard canMove(episodes, direction), let old = self.episodes else { return }
        let byID = Dictionary(uniqueKeysWithValues: old.map { ($0.id, $0) })
        let new = order(moving: episodes, direction, in: old.map(\.id)).compactMap { byID[$0] }
        reorderQueue(new, from: old, name: direction == .up ? "Move Up" : "Move Down")
    }

    private func order(moving episodes: [EpisodeSummary], _ direction: MoveDirection, in ids: [Int64]) -> [Int64] {
        let moved = Set(episodes.map(\.id))
        return switch direction {
        case .up: TriageRules.movingUp(moved, in: ids)
        case .down: TriageRules.movingDown(moved, in: ids)
        }
    }

    func sortQueue(_ sort: QueueSort) {
        guard filter == .queue, let episodes else { return }
        reorderQueue(sort.sorted(episodes), from: episodes, name: "Sort Queue")
    }

    private func reorderQueue(_ new: [EpisodeSummary], from old: [EpisodeSummary], name: String) {
        // Show the new order at once, or a dragged row would jump back until the library answers.
        if filter == .queue { episodes = new }
        reportingErrors {
            try library.reorderQueue(new.map(\.id))
            registerUndo(name) { $0.reorderQueue(old, from: new, name: name) }
        }
    }

    // MARK: Helpers

    private func moveSelection(past ids: [Int64]) {
        // Acting on something else, such as a right-clicked row, leaves the selection alone.
        guard !selection.isDisjoint(with: ids) else { return }
        let next = TriageRules.selection(afterRemoving: Set(ids), from: (episodes ?? []).map(\.id))
        selection = next.map { [$0] } ?? []
    }

    private func registerUndo(_ name: String, _ action: @escaping @MainActor @Sendable (EpisodeBrowser) -> Void) {
        undoManager?.registerUndo(withTarget: self) { browser in MainActor.assumeIsolated { action(browser) } }
        undoManager?.setActionName(name)
    }

    private func reportingErrors(_ work: () throws -> Void) {
        do { try work() } catch { errorMessage = error.localizedDescription }
    }

    private func reportingErrors(_ work: () async throws -> Void) async {
        do { try await work() } catch { errorMessage = error.localizedDescription }
    }
}
