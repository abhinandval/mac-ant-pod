import AVFoundation
import AppKit
import MediaPlayer
import Observation
import PodcastCore

/// Plays one episode at a time, saves progress, and answers the system's media controls.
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
            updateNowPlaying()
        }
    }

    @ObservationIgnored private let library: Library
    @ObservationIgnored private let engine = AVPlayer()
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
    @ObservationIgnored private var artwork: MPMediaItemArtwork?

    init(library: Library) {
        self.library = library
        let saved = UserDefaults.standard.float(forKey: "playbackSpeed")
        speed = Self.speeds.contains(saved) ? saved : 1
        engine.defaultRate = speed
        observeEngine()
        registerRemoteCommands()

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

    func play(_ next: EpisodeSummary) {
        if next.id == episode?.id {
            if !isPlaying { resume() }
            return
        }
        stop()
        // The list's copy can lag behind the latest saved position.
        // If it can't be read again, that copy is still good enough to play.
        let latest = (try? library.episode(id: next.id)) ?? next
        episode = latest
        position = latest.position
        duration = latest.duration
        resume()
    }

    func togglePlayPause() { isPlaying ? pause() : resume() }

    func resume() {
        guard let episode, !isPlaying else { return }
        errorMessage = nil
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
        updateNowPlaying()
    }

    func pause() {
        guard isPlaying else { return }
        isPlaying = false
        pausedAt = .now
        engine.pause()
        save(isStopping: true)
        updateNowPlaying()
    }

    /// Saves and unloads the current episode.
    func stop() {
        pause()
        unload()
        episode = nil
        position = 0
        duration = nil
        artwork = nil
        updateNowPlaying()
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
                    self.updateNowPlaying()
                }
            }
        }
        if isReady || engine.currentItem == nil { save(isStopping: false) }
        updateNowPlaying()
    }

    // MARK: Loading

    private func load(_ episode: EpisodeSummary) {
        let start = PlaybackRules.resumePosition(
            position: position, lastPlayedAt: episode.lastPlayedAt, duration: duration)
        position = start
        isReady = false
        isBuffering = true

        let item = AVPlayerItem(url: episode.audioURL)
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
        loadArtwork(for: episode)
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
            updateNowPlaying()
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
        updateNowPlaying()
    }

    private func finish() {
        guard let finished = episode else { return }
        isPlaying = false
        unload()
        episode = nil
        position = 0
        duration = nil
        artwork = nil
        do { try library.setPlayed(true, episodeID: finished.id) } catch { errorMessage = error.localizedDescription }
        updateNowPlaying()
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
        updateNowPlaying()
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

    // MARK: System media controls

    private func registerRemoteCommands() {
        let center = MPRemoteCommandCenter.shared()
        center.skipForwardCommand.preferredIntervals = [NSNumber(value: Self.forwardInterval)]
        center.skipBackwardCommand.preferredIntervals = [NSNumber(value: Self.backInterval)]
        handle(center.playCommand) { player, _ in player.resume() }
        handle(center.pauseCommand) { player, _ in player.pause() }
        handle(center.togglePlayPauseCommand) { player, _ in player.togglePlayPause() }
        handle(center.skipForwardCommand) { player, _ in player.skip(Self.forwardInterval) }
        handle(center.skipBackwardCommand) { player, _ in player.skip(-Self.backInterval) }
        // Keyboards have next/previous keys but no skip keys.
        handle(center.nextTrackCommand) { player, _ in player.skip(Self.forwardInterval) }
        handle(center.previousTrackCommand) { player, _ in player.skip(-Self.backInterval) }
        handle(center.changePlaybackPositionCommand) { player, time in
            if let time { player.seek(to: time) }
        }
    }

    private func handle(_ command: MPRemoteCommand, _ action: @escaping @MainActor (Player, Double?) -> Void) {
        command.addTarget { @Sendable [weak self] event in
            let time = (event as? MPChangePlaybackPositionCommandEvent)?.positionTime
            Task { @MainActor in
                if let self, self.episode != nil { action(self, time) }
            }
            return .success
        }
    }

    private func updateNowPlaying() {
        let center = MPNowPlayingInfoCenter.default()
        guard let episode else {
            center.nowPlayingInfo = nil
            center.playbackState = .stopped
            return
        }
        var info: [String: Any] = [
            MPMediaItemPropertyTitle: episode.title,
            MPMediaItemPropertyArtist: episode.podcastTitle,
            MPNowPlayingInfoPropertyMediaType: MPNowPlayingInfoMediaType.audio.rawValue,
            MPNowPlayingInfoPropertyElapsedPlaybackTime: position,
            MPNowPlayingInfoPropertyDefaultPlaybackRate: speed,
            MPNowPlayingInfoPropertyPlaybackRate: isPlaying && !isBuffering ? speed : 0,
        ]
        info[MPMediaItemPropertyPlaybackDuration] = duration
        info[MPMediaItemPropertyArtwork] = artwork
        center.nowPlayingInfo = info
        center.playbackState = isPlaying ? .playing : .paused
    }

    private func loadArtwork(for episode: EpisodeSummary) {
        guard let url = episode.artworkURL else { return }
        Task {
            guard let image = await ArtworkLoader.shared.image(for: url, pixels: 600),
                self.episode?.id == episode.id
            else { return }
            let size = CGSize(width: image.width, height: image.height)
            // The system calls this from its own thread.
            artwork = MPMediaItemArtwork(boundsSize: size) { @Sendable _ in NSImage(cgImage: image, size: size) }
            updateNowPlaying()
        }
    }
}
