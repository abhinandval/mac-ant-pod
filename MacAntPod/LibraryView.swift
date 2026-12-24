import PodcastCore
import SwiftUI

struct LibraryView: View {
    @Environment(AppModel.self) private var model
    @Environment(Player.self) private var player
    @State private var podcastToRemove: Podcast?

    var body: some View {
        @Bindable var model = model
        @Bindable var player = player

        NavigationSplitView {
            List(selection: $model.selection) {
                Label("All Episodes", systemImage: "list.bullet").tag(AppModel.Selection.allEpisodes)
                Section("Subscriptions") {
                    ForEach(model.podcasts) { podcast in
                        PodcastRow(podcast: podcast)
                            .tag(AppModel.Selection.podcast(podcast.id))
                            .contextMenu {
                                Button("Refresh") { model.refresh(podcast) }
                                Divider()
                                Button("Unsubscribe…", role: .destructive) { podcastToRemove = podcast }
                            }
                    }
                }
            }
            .navigationSplitViewColumnWidth(min: 180, ideal: 220)
        } detail: {
            Group {
                if model.podcasts.isEmpty {
                    ContentUnavailableView {
                        Label("No Podcasts", systemImage: "antenna.radiowaves.left.and.right")
                    } description: {
                        Text("Add a podcast by its feed address to start listening.")
                    } actions: {
                        Button("Add Podcast…") { model.isAddingPodcast = true }
                    }
                } else {
                    EpisodeList(podcast: model.selectedPodcast).id(model.selection)
                }
            }
            .navigationTitle(model.selectedPodcast?.title ?? "All Episodes")
            .safeAreaInset(edge: .bottom, spacing: 0) {
                if player.episode != nil { PlayerBar() }
            }
            .toolbar {
                ToolbarItemGroup {
                    Button("Refresh All", systemImage: "arrow.clockwise") { model.refreshAll() }
                        .disabled(model.isRefreshing || model.podcasts.isEmpty)
                        .help("Check all podcasts for new episodes")
                    Button("Add Podcast", systemImage: "plus") { model.isAddingPodcast = true }
                        .help("Add a podcast by its feed address")
                }
            }
        }
        .task { await model.observePodcasts() }
        .sheet(isPresented: $model.isAddingPodcast) { AddPodcastView() }
        .confirmationDialog(
            "Unsubscribe from “\(podcastToRemove?.title ?? "")”?",
            isPresented: Binding {
                podcastToRemove != nil
            } set: {
                if !$0 { podcastToRemove = nil }
            },
            presenting: podcastToRemove
        ) { podcast in
            Button("Unsubscribe", role: .destructive) { model.unsubscribe(podcast) }
        } message: { _ in
            Text("Its episodes and your listening progress will be removed from this Mac.")
        }
        .alert("Something Went Wrong", message: $model.errorMessage)
        .alert("Can’t Play Episode", message: $player.errorMessage)
    }
}

extension View {
    fileprivate func alert(_ title: LocalizedStringKey, message: Binding<String?>) -> some View {
        alert(
            title,
            isPresented: Binding {
                message.wrappedValue != nil
            } set: {
                if !$0 { message.wrappedValue = nil }
            }
        ) {
            Button("OK") {}
        } message: {
            Text(message.wrappedValue ?? "")
        }
    }
}

private struct PodcastRow: View {
    let podcast: Podcast

    var body: some View {
        HStack {
            ArtworkView(url: podcast.artworkURL, size: 28)
            Text(podcast.title).lineLimit(1)
            Spacer(minLength: 0)
            if let error = podcast.lastError {
                Image(systemName: "exclamationmark.triangle.fill")
                    .foregroundStyle(.yellow)
                    .help(error)
                    .accessibilityLabel("Refresh failed: \(error)")
            }
        }
    }
}

private struct AddPodcastView: View {
    @Environment(AppModel.self) private var model
    @Environment(\.dismiss) private var dismiss
    @State private var address = ""
    @State private var error: String?
    @State private var request: Task<Void, Never>?

    var body: some View {
        Form {
            TextField("Feed address:", text: $address, prompt: Text(verbatim: "https://example.com/feed.xml"))
                .onSubmit(add)
                .disabled(request != nil)
            if let error { Text(error).foregroundStyle(.red) }
        }
        .padding()
        .frame(width: 440)
        .toolbar {
            ToolbarItem(placement: .cancellationAction) {
                Button("Cancel", role: .cancel) {
                    request?.cancel()
                    dismiss()
                }
            }
            ToolbarItem(placement: .confirmationAction) {
                Button("Add", action: add)
                    .disabled(request != nil || address.trimmingCharacters(in: .whitespaces).isEmpty)
            }
            if request != nil {
                ToolbarItem(placement: .status) { ProgressView().controlSize(.small) }
            }
        }
    }

    private func add() {
        guard request == nil else { return }
        error = nil
        request = Task {
            do {
                try await model.addPodcast(address)
                dismiss()
            } catch {
                if !Task.isCancelled { self.error = error.localizedDescription }
            }
            request = nil
        }
    }
}
