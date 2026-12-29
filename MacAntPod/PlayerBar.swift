import AVKit
import PodcastCore
import SwiftUI

/// What the player bar shows at each width, following the kit's size rules (screen 5.11).
nonisolated enum PlayerDensity {
    /// 760 points and wider: everything.
    case regular
    /// 600 to 759 points: a shorter scrubber.
    case compact
    /// 420 to 599 points: the artwork hides, and speed moves into More.
    case narrow
    /// Below 420 points: the skip buttons go too. The keyboard and media keys still skip.
    case minimal

    init(width: CGFloat) {
        self =
            switch width {
            case 760...: .regular
            case 600...: .compact
            case 420...: .narrow
            default: .minimal
            }
    }

    var isNarrow: Bool { self == .narrow || self == .minimal }

    var scrubberWidth: CGFloat {
        switch self {
        case .regular: 260
        case .compact: 120
        case .narrow, .minimal: 140
        }
    }
}

struct PlayerBar: View {
    @Environment(Player.self) private var player
    @State private var density = PlayerDensity.regular
    /// Where the knob is while being dragged; playback only moves on release.
    @State private var scrubPosition: Double?

    var body: some View {
        HStack(spacing: 14) {
            if !density.isNarrow { ArtworkView(url: player.episode?.artworkURL, size: 44) }
            controls
            VStack(alignment: .leading, spacing: 1) {
                Text(player.episode?.title ?? "").lineLimit(1).help(player.episode?.title ?? "")
                Text(player.episode?.podcastTitle ?? "")
                    .font(.subheadline).foregroundStyle(.secondary).lineLimit(1)
                scrubber
            }
            // Room for the times on either side of the scrubber.
            .frame(maxWidth: density.scrubberWidth + 80, alignment: .leading)
            Spacer(minLength: 0)
            if density.isNarrow { moreMenu } else { speedMenu }
            RoutePicker().frame(width: 28, height: 28).help("Choose where to play")
        }
        .padding(.horizontal, 14)
        .frame(height: 60)
        .background(.bar)
        .overlay(alignment: .top) { Divider() }
        .onGeometryChange(for: PlayerDensity.self) {
            PlayerDensity(width: $0.size.width)
        } action: {
            density = $0
        }
    }

    private var speedMenu: some View {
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
    }

    private var moreMenu: some View {
        Menu {
            Menu("Speed") { SpeedPicker(player: player) }
        } label: {
            Label("More", systemImage: "ellipsis.circle")
        }
        .menuStyle(.button)
        // The borderless style would draw a menu's symbol in the label color, darker than its neighbors.
        .buttonStyle(.plain)
        .foregroundStyle(.secondary)
        .menuIndicator(.hidden)
        .labelStyle(.iconOnly)
        .font(.system(size: 15))
        .frame(width: 28, height: 28)
        .help("More playback controls")
    }

    private var controls: some View {
        HStack(spacing: 6) {
            if density != .minimal {
                Button("Skip back 15 seconds", systemImage: "gobackward.15") { player.skip(-Player.backInterval) }
                    .frame(width: 28, height: 28)
            }
            Button(player.isPlaying ? "Pause" : "Play", systemImage: player.isPlaying ? "pause.fill" : "play.fill") {
                player.togglePlayPause()
            }
            .font(.system(size: 20))
            .frame(width: 32, height: 28)
            if density != .minimal {
                Button("Skip forward 30 seconds", systemImage: "goforward.30") { player.skip(Player.forwardInterval) }
                    .frame(width: 28, height: 28)
            }
        }
        .font(.system(size: 15))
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
            .frame(minWidth: 60, maxWidth: density.scrubberWidth)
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
