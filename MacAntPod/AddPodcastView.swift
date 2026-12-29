import PodcastCore
import SwiftUI

/// Finds a podcast by name, or adds one by its feed address.
struct AddPodcastView: View {
    @Environment(AppModel.self) private var model
    @Environment(\.dismiss) private var dismiss
    @State private var text = ""
    @State private var results: [DirectoryEntry]?
    @State private var selection: DirectoryEntry.ID?
    @State private var error: String?
    @State private var request: Task<Void, Never>?

    var body: some View {
        VStack(alignment: .leading, spacing: 12) {
            TextField("Search or feed address", text: $text, prompt: Text("Podcast name or feed address"))
                .textFieldStyle(.roundedBorder)
                .onSubmit(submitText)
                // Old results no longer match what is typed.
                .onChange(of: text) { selection = nil }
            if let error {
                // Status color goes on the symbol; the words keep the label color (kit: Readable color).
                Label {
                    Text(error)
                } icon: {
                    Image(systemName: "exclamationmark.circle").foregroundStyle(.red)
                }
            }
            resultList
        }
        .padding()
        .frame(width: 480, height: 420)
        .toolbar {
            ToolbarItem(placement: .cancellationAction) {
                Button("Cancel", role: .cancel) {
                    request?.cancel()
                    dismiss()
                }
            }
            ToolbarItem(placement: .confirmationAction) {
                Button(confirmTitle, action: confirm)
                    .disabled(request != nil || (selection == nil && trimmedText.isEmpty))
            }
            if request != nil {
                ToolbarItem(placement: .status) { ProgressView().controlSize(.small) }
            }
        }
    }

    private var resultList: some View {
        List(results ?? [], selection: $selection) { entry in
            HStack(spacing: 10) {
                ArtworkView(url: entry.artworkURL, size: 40)
                VStack(alignment: .leading) {
                    Text(entry.title).lineLimit(1)
                    if let author = entry.author {
                        Text(author).font(.subheadline).foregroundStyle(.secondary).lineLimit(1)
                    }
                }
                Spacer()
                if model.podcasts.contains(where: { $0.feedURL == entry.feedURL }) {
                    Text("Subscribed").font(.subheadline).foregroundStyle(.secondary)
                }
            }
        }
        .listStyle(.bordered)
        .contextMenu(forSelectionType: DirectoryEntry.ID.self) { _ in
        } primaryAction: { ids in
            if let url = ids.first { subscribe(to: url.absoluteString) }
        }
        .overlay {
            if let results, results.isEmpty {
                ContentUnavailableView("No Podcasts Found", systemImage: "magnifyingglass")
            } else if results == nil {
                Text("Search uses the Apple Podcasts directory.").foregroundStyle(.secondary)
            }
        }
    }

    private var trimmedText: String { text.trimmingCharacters(in: .whitespacesAndNewlines) }

    private var confirmTitle: LocalizedStringKey {
        selection != nil || FeedService.looksLikeAddress(trimmedText) ? "Subscribe" : "Search"
    }

    private func confirm() {
        if let selection { subscribe(to: selection.absoluteString) } else { submitText() }
    }

    private func submitText() {
        guard !trimmedText.isEmpty else { return }
        if FeedService.looksLikeAddress(trimmedText) { subscribe(to: trimmedText) } else { search() }
    }

    private func subscribe(to address: String) {
        perform {
            try await model.addPodcast(address)
            dismiss()
        }
    }

    private func search() {
        perform { results = try await PodcastDirectory().search(trimmedText) }
    }

    private func perform(_ work: @escaping () async throws -> Void) {
        guard request == nil else { return }
        error = nil
        request = Task {
            do {
                try await work()
            } catch {
                if !Task.isCancelled { self.error = error.localizedDescription }
            }
            request = nil
        }
    }
}
