import AppKit
import MediaPlayer
import PodcastCore

/// Connects the player to media keys, Control Center and headphone buttons.
final class MediaControls {
    private weak var player: Player?
    private var artwork: MPMediaItemArtwork?
    private var artworkEpisodeID: Int64?

    func connect(to player: Player) {
        self.player = player
        let center = MPRemoteCommandCenter.shared()
        center.skipForwardCommand.preferredIntervals = [NSNumber(value: Player.forwardInterval)]
        center.skipBackwardCommand.preferredIntervals = [NSNumber(value: Player.backInterval)]
        handle(center.playCommand) { player, _ in player.resume() }
        handle(center.pauseCommand) { player, _ in player.pause() }
        handle(center.togglePlayPauseCommand) { player, _ in player.togglePlayPause() }
        handle(center.skipForwardCommand) { player, _ in player.skip(Player.forwardInterval) }
        handle(center.skipBackwardCommand) { player, _ in player.skip(-Player.backInterval) }
        // Keyboards have next/previous keys but no skip keys.
        handle(center.nextTrackCommand) { player, _ in player.skip(Player.forwardInterval) }
        handle(center.previousTrackCommand) { player, _ in player.skip(-Player.backInterval) }
        handle(center.changePlaybackPositionCommand) { player, time in
            if let time { player.seek(to: time) }
        }
    }

    /// Shows the system what is playing. Call after any change the listener could notice.
    func update() {
        let center = MPNowPlayingInfoCenter.default()
        guard let player, let episode = player.episode else {
            center.nowPlayingInfo = nil
            center.playbackState = .stopped
            return
        }
        loadArtworkIfNeeded(for: episode)
        var info: [String: Any] = [
            MPMediaItemPropertyTitle: episode.title,
            MPMediaItemPropertyArtist: episode.podcastTitle,
            MPNowPlayingInfoPropertyMediaType: MPNowPlayingInfoMediaType.audio.rawValue,
            MPNowPlayingInfoPropertyElapsedPlaybackTime: player.position,
            MPNowPlayingInfoPropertyDefaultPlaybackRate: player.speed,
            MPNowPlayingInfoPropertyPlaybackRate: player.isPlaying && !player.isBuffering ? player.speed : 0,
        ]
        info[MPMediaItemPropertyPlaybackDuration] = player.duration
        info[MPMediaItemPropertyArtwork] = artwork
        center.nowPlayingInfo = info
        center.playbackState = player.isPlaying ? .playing : .paused
    }

    private func handle(_ command: MPRemoteCommand, _ action: @escaping @MainActor (Player, Double?) -> Void) {
        command.addTarget { @Sendable [weak self] event in
            let time = (event as? MPChangePlaybackPositionCommandEvent)?.positionTime
            Task { @MainActor in
                if let player = self?.player, player.episode != nil { action(player, time) }
            }
            return .success
        }
    }

    private func loadArtworkIfNeeded(for episode: EpisodeSummary) {
        guard artworkEpisodeID != episode.id else { return }
        artworkEpisodeID = episode.id
        artwork = nil
        guard let url = episode.artworkURL else { return }
        Task {
            guard let image = await ArtworkLoader.shared.image(for: url, pixels: 600),
                artworkEpisodeID == episode.id
            else { return }
            let size = CGSize(width: image.width, height: image.height)
            // The system calls this from its own thread.
            artwork = MPMediaItemArtwork(boundsSize: size) { @Sendable _ in NSImage(cgImage: image, size: size) }
            update()
        }
    }
}
