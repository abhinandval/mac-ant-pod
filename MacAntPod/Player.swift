import AVFoundation
import Observation
import PodcastCore

/// Plays one episode at a time, saves progress, and moves on through the queue.
@Observable
final class Player {
    static let forwardInterval = 30.0
    static let backInterval = 15.0
    static let speeds: [Float] = [0.75, 1, 1.25, 1.5, 1.75, 2, 2.5, 3]
    private static let saveInterval: Duration = .seconds(5)

    private(set) var episode: EpisodeSummary?
    private(set) var position = 0.0
    private(set) var duration: Double?
    /// The listener wants sound; it may still be loading.
    private(set) var isPlaying = false
    private(set) var isBuffering = false
    var errorMessage: String?

    var speed: Float {
        didSet {
            UserDefaults.standard.set(speed, forKey: "playbackSpeed")
            engine.defaultRate = speed
            if isPlaying, isReady { engine.rate = speed }
            mediaControls.update()
        }
    }

    @ObservationIgnored private let library: Library
    @ObservationIgnored private let downloads: DownloadService
    @ObservationIgnored private let engine = AVPlayer()
    @ObservationIgnored private let mediaControls = MediaControls()
    @ObservationIgnored private var observations: [NSKeyValueObservation] = []
    @ObservationIgnored private var itemObservation: NSKeyValueObservation?
    @ObservationIgnored private var endObserver: (any NSObjectProtocol)?
    /// True once the item is loaded and moved to its start point. Before that the
    /// engine reports zero, which must never overwrite the saved position.
    @ObservationIgnored private var isReady = false
    /// Seeks in flight; the engine's clock is out of date until they finish.
    @ObservationIgnored private var pendingSeeks = 0
    @ObservationIgnored private var lastSave = ContinuousClock.now
    @ObservationIgnored private var pausedAt: Date?

    init(library: Library, downloads: DownloadService) {
        self.library = library
        self.downloads = downloads
        let saved = UserDefaults.standard.float(forKey: "playbackSpeed")
        speed = Self.speeds.contains(saved) ? saved : 1
        engine.defaultRate = speed
        observeEngine()
        mediaControls.connect(to: self)

        // Offer the last episode again, without touching the network until Play is pressed.
        do {
            if let last = try library.lastPlayedEpisode() {
                episode = last
                position = last.position
                duration = last.duration
            }
        } catch {
            errorMessage = error.localizedDescription
        }
    }

    // MARK: Controls

    /// Plays an episode from `start`, or from where the listener left off.
    func play(_ next: EpisodeSummary, from start: Double? = nil) {
        // Seeking comes last: it replaces the resume position, even while the audio loads.
        defer { if let start { seek(to: start) } }
        if next.id == episode?.id {
            if !isPlaying { resume() }
            return
        }
        stop()
        // The list's copy can lag behind the latest saved position.
        // If it can't be read again, that copy is still good enough to play.
        let latest = (try? library.episode(id: next.id)) ?? next
        if !latest.isQueued {
            do { try library.enqueue([latest.id], at: .after(nil)) } catch { errorMessage = error.localizedDescription }
        }
        episode = latest
        position = latest.position
        duration = latest.duration
        resume()
    }

    func togglePlayPause() { isPlaying ? pause() : resume() }

    func resume() {
        guard let episode, !isPlaying else { return }
        isPlaying = true
        if engine.currentItem == nil {
            load(episode)
        } else if isReady {
            if let pausedAt {
                let rewind = PlaybackRules.resumeRewind(pausedFor: Date.now.timeIntervalSince(pausedAt))
                if rewind > 0 { seek(to: position - rewind) }
            }
            engine.play()
        }
        mediaControls.update()
    }

    func pause() {
        guard isPlaying else { return }
        isPlaying = false
        pausedAt = .now
        engine.pause()
        save(isStopping: true)
        mediaControls.update()
    }

    /// Saves and unloads the current episode.
    func stop() {
        pause()
        unload()
        episode = nil
        position = 0
        duration = nil
        mediaControls.update()
    }

    func skip(_ seconds: Double) { seek(to: position + seconds) }

    func seek(to target: Double) {
        guard episode != nil else { return }
        position = min(max(0, target), duration ?? .greatestFiniteMagnitude)
        if isReady {
            pendingSeeks += 1
            engine.seek(
                to: CMTime(seconds: position, preferredTimescale: 600), toleranceBefore: .zero, toleranceAfter: .zero
            ) { [weak self] _ in
                Task { @MainActor in
                    guard let self else { return }
                    self.pendingSeeks -= 1
                    self.mediaControls.update()
                }
            }
        }
        if isReady || engine.currentItem == nil { save(isStopping: false) }
        mediaControls.update()
    }

    // MARK: Loading

    private func load(_ episode: EpisodeSummary) {
        let start = PlaybackRules.resumePosition(
            position: position, lastPlayedAt: episode.lastPlayedAt, duration: duration)
        position = start
        isReady = false
        isBuffering = true

        // It may have been downloaded, or its file removed, since it became the current episode. If it
        // can't be read again, the copy at hand is still good enough to play.
        let latest = (try? library.episode(id: episode.id)) ?? episode
        let item = AVPlayerItem(url: downloads.file(of: latest) ?? latest.audioURL)
        item.audioTimePitchAlgorithm = .timeDomain
        itemObservation = item.observe(\.status) { [weak self] item, _ in
            Task { @MainActor in self?.statusChanged(of: item) }
        }
        endObserver = NotificationCenter.default.addObserver(
            forName: AVPlayerItem.didPlayToEndTimeNotification, object: item, queue: .main
        ) { [weak self] _ in
            MainActor.assumeIsolated { self?.finish() }
        }
        engine.replaceCurrentItem(with: item)
    }

    private func statusChanged(of item: AVPlayerItem) {
        guard item === engine.currentItem else { return }
        switch item.status {
        case .readyToPlay where !isReady:
            if item.duration.isNumeric { duration = item.duration.seconds }
            isReady = true
            // `position` includes any skip made while loading.
            if position > 0 { seek(to: position) }
            if isPlaying { engine.play() }
            mediaControls.update()
        case .failed:
            fail(item.error)
        default:
            break
        }
    }

    private func fail(_ error: (any Error)?) {
        pause()
        unload()
        errorMessage = error?.localizedDescription ?? "This episode couldn’t be played."
        mediaControls.update()
    }

    private func finish() {
        guard let finished = episode else { return }
        isPlaying = false
        unload()
        episode = nil
        position = 0
        duration = nil
        do {
            if let next = try library.finish(episodeID: finished.id) { play(next) }
        } catch {
            errorMessage = error.localizedDescription
        }
        mediaControls.update()
    }

    private func unload() {
        itemObservation = nil
        if let endObserver { NotificationCenter.default.removeObserver(endObserver) }
        endObserver = nil
        engine.replaceCurrentItem(with: nil)
        isReady = false
        isBuffering = false
        pausedAt = nil
    }

    // MARK: Following the engine

    private func observeEngine() {
        // Lives as long as the player, which lives as long as the app.
        _ = engine.addPeriodicTimeObserver(
            forInterval: CMTime(seconds: 0.5, preferredTimescale: 600), queue: .main
        ) { [weak self] time in
            MainActor.assumeIsolated { self?.tick(time.seconds) }
        }
        observations = [
            engine.observe(\.timeControlStatus) { [weak self] _, _ in
                Task { @MainActor in self?.engineStateChanged() }
            }
        ]
    }

    private func engineStateChanged() {
        let status = engine.timeControlStatus
        isBuffering = isPlaying && status == .waitingToPlayAtSpecifiedRate
        mediaControls.update()
    }

    private func tick(_ seconds: Double) {
        guard isReady, isPlaying, pendingSeeks == 0, seconds.isFinite else { return }
        position = seconds
        if ContinuousClock.now - lastSave >= Self.saveInterval { save(isStopping: false) }
    }

    private func save(isStopping: Bool) {
        // Nothing was heard if the episode never finished loading.
        guard let episode, isReady || engine.currentItem == nil else { return }
        lastSave = .now
        do {
            try library.savePosition(
                episodeID: episode.id, position: position, duration: duration, isStopping: isStopping)
        } catch {
            errorMessage = "Your place couldn’t be saved: \(error.localizedDescription)"
        }
    }
}
