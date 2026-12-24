import Foundation

public enum PlaybackRules {
    /// How far to step back when resuming, so the listener regains context.
    public static func resumeRewind(pausedFor interval: TimeInterval) -> TimeInterval {
        switch interval {
        case ..<60: 0
        case ..<3_600: 3
        case ..<86_400: 10
        default: 20
        }
    }

    /// Where playback should start for an episode last heard at `position`.
    public static func resumePosition(
        position: Double, lastPlayedAt: Date?, duration: Double?, now: Date = .now
    ) -> Double {
        // A position at the very end would finish the episode immediately.
        if let duration, duration > 0, position >= duration - 1 { return 0 }
        guard let lastPlayedAt else { return max(0, position) }
        return max(0, position - resumeRewind(pausedFor: now.timeIntervalSince(lastPlayedAt)))
    }
}
