import PodcastCore
import SwiftUI

/// Finds podcasts by name as the listener types, or adds one by its feed address (screens 1.5–1.11).
struct AddPodcastView: View {
    /// What the area under the text field shows.
    private enum Phase {
        case ready, searching, results([DirectoryEntry]), unreachable
        /// An address was submitted and is being fetched.
        case checking
        /// The address answered, but couldn't be added.
        case rejected(any Error)
    }

    @Environment(AppModel.self) private var model
    @Environment(\.dismiss) private var dismiss
    @State private var text = ""
    @State private var phase = Phase.ready
    @State private var selection: DirectoryEntry.ID?
    /// Feeds whose Subscribe button was clicked and that haven't answered yet.
    @State private var subscribing: Set<DirectoryEntry.ID> = []
    @State private var subscribeError: String?
    @State private var addressRequest: Task<Void, Never>?
    /// Raised by Try Again, so the same words are searched once more.
    @State private var attempt = 0
    @FocusState private var isFieldFocused: Bool

    var body: some View {
        VStack(spacing: 0) {
            VStack(spacing: 12) {
                TextField("Search or feed address", text: $text, prompt: Text("Podcast name or feed address"))
                    .textFieldStyle(.roundedBorder)
                    .focused($isFieldFocused)
                    .onSubmit(submit)
                resultList
            }
            .padding(16)
            Divider()
            footer.padding(.horizontal, 20).frame(height: 64)
        }
        .frame(width: 480, height: 373)
        .onAppear { isFieldFocused = true }
        .onDisappear { addressRequest?.cancel() }
        .task(id: Search(words: trimmedText, attempt: attempt)) { await search() }
    }

    // MARK: Results

    private var resultList: some View {
        List(results, selection: $selection) { entry in
            ResultRow(entry: entry, state: state(of: entry)) {
                subscribe(to: entry)
            }
        }
        .listStyle(.bordered)
        .onKeyPress(.return) {
            submit()
            return .handled
        }
        .overlay { message }
    }

    @ViewBuilder private var message: some View {
        switch phase {
        case .ready:
            VStack(spacing: 8) {
                Image(systemName: "magnifyingglass").font(.system(size: 28)).foregroundStyle(.tertiary)
                Text("Search Apple Podcasts by name,\nor paste a feed address.")
                    .multilineTextAlignment(.center)
                    .foregroundStyle(.secondary)
            }
        case .searching:
            HStack(spacing: 8) {
                ProgressView().controlSize(.small)
                Text("Searching…").foregroundStyle(.secondary)
            }
        case .results(let entries):
            if entries.isEmpty {
                ContentUnavailableView(
                    "No Results for “\(trimmedText)”", systemImage: "magnifyingglass",
                    description: Text("Check the spelling, or paste the podcast’s feed address."))
            }
        case .unreachable:
            ContentUnavailableView {
                Label("Can’t Reach Apple Podcasts", systemImage: "exclamationmark.icloud")
            } description: {
                Text("Check your connection, or paste a feed address instead.")
            } actions: {
                Button("Try Again") { attempt += 1 }
            }
        case .checking:
            VStack(spacing: 10) {
                ProgressView()
                Text("Checking the feed…").foregroundStyle(.secondary)
                Text(trimmedText).font(.subheadline).foregroundStyle(.secondary)
                    .lineLimit(1).truncationMode(.middle).frame(maxWidth: 320)
            }
        case .rejected(let error):
            rejection(error)
        }
    }

    private func rejection(_ error: any Error) -> some View {
        let isWebPage = error as? FeedError == .notAFeed
        return VStack(spacing: 10) {
            Image(systemName: "exclamationmark.circle").font(.system(size: 28)).foregroundStyle(.red)
            Text(isWebPage ? "That address isn’t a podcast feed" : "Can’t add that address").font(.headline)
            Text(
                isWebPage
                    ? String(localized: "It’s a web page. Look for an RSS or “Subscribe” link on it.")
                    : error.localizedDescription
            )
            .foregroundStyle(.secondary)
            .multilineTextAlignment(.center)
            .frame(maxWidth: 320)
        }
    }

    // MARK: Footer

    /// A name is searched and the sheet stays open until Done; an address is one podcast to confirm.
    /// Drawn here rather than as toolbar items, because sheets leave out the hint's placement.
    private var footer: some View {
        HStack(spacing: 8) {
            if isAddress {
                Spacer()
                Button("Cancel", role: .cancel) { dismiss() }.keyboardShortcut(.cancelAction)
                Button("Subscribe", action: submit).keyboardShortcut(.defaultAction).disabled(!canSubmitAddress)
            } else {
                hint.font(.subheadline).lineLimit(2)
                Spacer()
                Button("Done") { dismiss() }.keyboardShortcut(.cancelAction)
            }
        }
    }

    @ViewBuilder private var hint: some View {
        if let subscribeError {
            // Status color goes on the symbol; the words keep the label color (kit: Readable color).
            Label {
                Text(subscribeError)
            } icon: {
                Image(systemName: "exclamationmark.circle").foregroundStyle(.red)
            }
        } else {
            Text(results.isEmpty ? "⌘V pastes a feed address." : "Return subscribes to the selected podcast.")
                .foregroundStyle(.secondary)
        }
    }

    // MARK: State

    private struct Search: Hashable {
        var words: String
        var attempt: Int
    }

    private var trimmedText: String { text.trimmingCharacters(in: .whitespacesAndNewlines) }
    private var isAddress: Bool { FeedService.looksLikeAddress(trimmedText) }

    private var results: [DirectoryEntry] {
        if case .results(let entries) = phase { entries } else { [] }
    }

    /// Not while an address is being checked, nor again until a rejected one is changed.
    private var canSubmitAddress: Bool {
        if case .ready = phase { true } else { false }
    }

    private func state(of entry: DirectoryEntry) -> ResultRow.State {
        if model.podcasts.contains(where: { $0.feedURL == entry.feedURL }) { return .subscribed }
        return subscribing.contains(entry.id) ? .subscribing : .available
    }

    // MARK: Actions

    private func search() async {
        addressRequest?.cancel()
        selection = nil
        subscribeError = nil
        // An address is only fetched when submitted, so a half-typed one never contacts a server.
        guard !trimmedText.isEmpty, !isAddress else {
            phase = .ready
            return
        }
        phase = .searching
        do {
            // Waits for a pause in typing. A new keystroke cancels this task.
            try await Task.sleep(for: .milliseconds(400))
            let found = try await PodcastDirectory().search(trimmedText)
            if !Task.isCancelled { phase = .results(found) }
        } catch {
            if !Task.isCancelled { phase = .unreachable }
        }
    }

    /// Return subscribes to the address typed, or to the selected result.
    private func submit() {
        if isAddress {
            if canSubmitAddress { subscribeToAddress() }
        } else if let entry = results.first(where: { $0.id == selection }), state(of: entry) == .available {
            subscribe(to: entry)
        }
    }

    private func subscribe(to entry: DirectoryEntry) {
        subscribeError = nil
        subscribing.insert(entry.id)
        Task {
            do {
                try await model.addPodcast(entry.feedURL.absoluteString)
            } catch {
                subscribeError = error.localizedDescription
            }
            subscribing.remove(entry.id)
        }
    }

    private func subscribeToAddress() {
        phase = .checking
        addressRequest = Task {
            do {
                let id = try await model.addPodcast(trimmedText)
                guard !Task.isCancelled else { return }
                model.browser.filter = .podcast(id)
                dismiss()
            } catch {
                if !Task.isCancelled { phase = .rejected(error) }
            }
        }
    }
}

/// A podcast in the directory, with what can be done about it (kit: Search result row).
private struct ResultRow: View {
    enum State { case available, subscribing, subscribed }

    let entry: DirectoryEntry
    let state: State
    let subscribe: () -> Void

    var body: some View {
        HStack(spacing: 10) {
            ArtworkView(url: entry.artworkURL, size: 40)
            VStack(alignment: .leading, spacing: 2) {
                Text(entry.title).fontWeight(.semibold).lineLimit(1)
                if let author = entry.author {
                    Text(author).font(.subheadline).foregroundStyle(.secondary).lineLimit(1)
                }
            }
            // Otherwise the row's line starts at the Subscribed label.
            .alignmentGuide(.listRowSeparatorLeading) { $0[.leading] }
            Spacer(minLength: 0)
            switch state {
            case .available:
                Button("Subscribe", action: subscribe)
                    .controlSize(.small)
                    .accessibilityLabel("Subscribe to \(entry.title)")
            case .subscribing:
                HStack(spacing: 6) {
                    ProgressView().controlSize(.mini)
                    Text("Subscribing…")
                }
                .font(.subheadline).foregroundStyle(.secondary)
            case .subscribed:
                Label("Subscribed", systemImage: "checkmark").font(.subheadline).foregroundStyle(.secondary)
            }
        }
    }
}
