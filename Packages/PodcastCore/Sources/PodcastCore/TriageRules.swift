import Foundation

/// One-off ways to sort the queue.
public enum QueueSort: String, CaseIterable, Sendable {
    case newestFirst, oldestFirst, shortestFirst, longestFirst, podcast, title

    public func sorted(_ episodes: [EpisodeSummary]) -> [EpisodeSummary] {
        func before(_ a: String, _ b: String) -> Bool { a.localizedStandardCompare(b) == .orderedAscending }
        // Swift's sort is stable, so equal episodes keep the order the listener gave them.
        return switch self {
        case .newestFirst: episodes.sorted { $0.publishedAt > $1.publishedAt }
        case .oldestFirst: episodes.sorted { $0.publishedAt < $1.publishedAt }
        // Unknown lengths go last either way.
        case .shortestFirst: episodes.sorted { $0.duration ?? .infinity < $1.duration ?? .infinity }
        case .longestFirst: episodes.sorted { $0.duration ?? 0 > $1.duration ?? 0 }
        case .podcast: episodes.sorted { before($0.podcastTitle, $1.podcastTitle) }
        case .title: episodes.sorted { before($0.title, $1.title) }
        }
    }
}

public enum TriageRules {
    /// What to select once `removed` leave the list, so triage can go on from the keyboard:
    /// the next episode, or the previous one at the end of the list.
    public static func selection(afterRemoving removed: Set<Int64>, from ids: [Int64]) -> Int64? {
        guard let last = ids.lastIndex(where: removed.contains) else { return nil }
        return ids[(last + 1)...].first ?? ids[..<last].last { !removed.contains($0) }
    }

    /// Moves each of `moved` one place up. Neighbors move together, and what is already at the top stays.
    public static func movingUp(_ moved: Set<Int64>, in ids: [Int64]) -> [Int64] {
        var ids = ids
        for index in ids.indices.dropFirst() where moved.contains(ids[index]) && !moved.contains(ids[index - 1]) {
            ids.swapAt(index, index - 1)
        }
        return ids
    }

    /// Moves each of `moved` one place down, the mirror of `movingUp`.
    public static func movingDown(_ moved: Set<Int64>, in ids: [Int64]) -> [Int64] {
        movingUp(moved, in: ids.reversed()).reversed()
    }
}
