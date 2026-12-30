import SwiftUI

/// Says what still works without a network (screens 2.23 and 5.17).
struct OfflineBanner: View {
    let showDownloads: () -> Void
    let dismiss: () -> Void
    @Environment(\.colorScheme) private var colorScheme
    @State private var isStacked = false

    var body: some View {
        HStack(alignment: isStacked ? .top : .center, spacing: 10) {
            Image(systemName: "exclamationmark.triangle.fill")
                .font(.system(size: 14))
                .foregroundStyle(.orange)
                .frame(width: 18, height: 18)
                .accessibilityHidden(true)
            VStack(alignment: .leading, spacing: 6) {
                VStack(alignment: .leading, spacing: 1) {
                    Text("You’re offline").fontWeight(.semibold)
                    Text(
                        "Downloaded episodes still play. Refresh and streaming resume when you’re back online."
                    )
                    .font(.callout)
                    .foregroundStyle(.secondary)
                    .fixedSize(horizontal: false, vertical: true)
                }
                .accessibilityElement(children: .combine)
                if isStacked { button }
            }
            Spacer(minLength: 0)
            if !isStacked { button }
            Button("Dismiss", systemImage: "xmark", action: dismiss)
                .labelStyle(.iconOnly)
                .buttonStyle(.borderless)
                .font(.system(size: 10))
                .foregroundStyle(.secondary)
                .frame(width: 18, height: 18)
        }
        .padding(.horizontal, 12)
        .padding(.vertical, 10)
        .background(.orange.opacity(colorScheme == .dark ? 0.22 : 0.14), in: .rect(cornerRadius: 10))
        // Below this width the message wraps and the button moves under it.
        .onGeometryChange(for: Bool.self) {
            $0.size.width < 600
        } action: {
            isStacked = $0
        }
        .padding(.horizontal, 20)
        .padding(.vertical, 8)
        // Rows scroll away under it.
        .background(.background)
    }

    private var button: some View {
        Button("Show Downloads", action: showDownloads).controlSize(.small)
    }
}
