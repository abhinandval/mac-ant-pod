import AVKit
import PodcastCore
import SwiftUI

struct PlayerBar: View {
    @Environment(Player.self) private var player
    /// Where the knob is while being dragged; playback only moves on release.
    @State private var scrubPosition: Double?

    var body: some View {
        HStack(spacing: 14) {
            ArtworkView(url: player.episode?.artworkURL, size: 44)
            controls
            VStack(alignment: .leading, spacing: 0) {
                Text(player.episode?.title ?? "").lineLimit(1)
                Text(player.episode?.podcastTitle ?? "")
                    .font(.subheadline).foregroundStyle(.secondary).lineLimit(1)
                scrubber
            }
            Menu {
                SpeedPicker(player: player)
            } label: {
                Text(player.speed.speedLabel).monospacedDigit()
            }
            .menuStyle(.button)
            .fixedSize()
            .help("Playback speed")
            .accessibilityLabel("Playback speed")
            .accessibilityValue(player.speed.speedLabel)
            RoutePicker().frame(width: 24, height: 24).help("Choose where to play")
        }
        .padding(.horizontal, 14)
        .padding(.vertical, 8)
        .background(.bar)
        .overlay(alignment: .top) { Divider() }
    }

    private var controls: some View {
        HStack(spacing: 12) {
            Button("Skip back 15 seconds", systemImage: "gobackward.15") { player.skip(-Player.backInterval) }
            Button(player.isPlaying ? "Pause" : "Play", systemImage: player.isPlaying ? "pause.fill" : "play.fill") {
                player.togglePlayPause()
            }
            .font(.title)
            .frame(width: 28)
            Button("Skip forward 30 seconds", systemImage: "goforward.30") { player.skip(Player.forwardInterval) }
        }
        .font(.title3)
        .labelStyle(.iconOnly)
        .buttonStyle(.borderless)
    }

    private var scrubber: some View {
        let duration = max(player.duration ?? 0, 1)
        let position = min(scrubPosition ?? player.position, duration)
        return HStack(spacing: 8) {
            Text(position.clockLabel)
            Slider(
                value: Binding {
                    position
                } set: {
                    scrubPosition = $0
                }, in: 0...duration
            ) {
                Text("Position")
            } onEditingChanged: { isEditing in
                if !isEditing, let target = scrubPosition {
                    player.seek(to: target)
                    scrubPosition = nil
                }
            }
            .labelsHidden()
            .controlSize(.mini)
            .disabled(player.duration == nil)
            .accessibilityValue(position.clockLabel)
            if player.isBuffering {
                ProgressView().controlSize(.mini)
            } else {
                Text(player.duration.map { "-" + ($0 - position).clockLabel } ?? "--:--")
            }
        }
        .font(.caption.monospacedDigit())
        .foregroundStyle(.secondary)
    }
}

struct SpeedPicker: View {
    @Bindable var player: Player

    var body: some View {
        Picker("Speed", selection: $player.speed) {
            ForEach(Player.speeds, id: \.self) { Text($0.speedLabel).tag($0) }
        }
        .pickerStyle(.inline)
    }
}

/// The system AirPlay button, which SwiftUI doesn't offer.
private struct RoutePicker: NSViewRepresentable {
    func makeNSView(context _: Context) -> AVRoutePickerView {
        let view = AVRoutePickerView()
        view.isRoutePickerButtonBordered = false
        return view
    }

    func updateNSView(_: AVRoutePickerView, context _: Context) {}
}

extension Float {
    fileprivate var speedLabel: String { formatted(.number.precision(.fractionLength(0...2))) + "×" }
}

extension Double {
    fileprivate var clockLabel: String {
        let value = Duration.seconds(max(0, self))
        return self >= 3600
            ? value.formatted(.time(pattern: .hourMinuteSecond))
            : value.formatted(.time(pattern: .minuteSecond))
    }
}
