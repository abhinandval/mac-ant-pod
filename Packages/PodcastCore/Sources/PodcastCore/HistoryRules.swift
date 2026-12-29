import Foundation

/// How a list names a day: relative while that is clearer, then by date.
public enum DayHeading: Hashable, Sendable {
    case today, yesterday
    /// Two to six days ago, so the name of the weekday is unambiguous. Holds the start of the day.
    case weekday(Date)
    /// Earlier days. Holds the start of the day.
    case date(Date)
}

/// One day of listening history.
public struct HistoryDay: Identifiable, Hashable, Sendable {
    public var heading: DayHeading
    public var episodes: [EpisodeSummary]
    public var id: DayHeading { heading }
}

public enum HistoryRules {
    /// Groups episodes, already sorted most recently heard first, by the day they were last heard.
    public static func days(_ episodes: [EpisodeSummary], now: Date = .now, calendar: Calendar = .current)
        -> [HistoryDay]
    {
        var days: [HistoryDay] = []
        for episode in episodes {
            guard let heardAt = episode.lastPlayedAt else { continue }
            let heading = heading(for: heardAt, now: now, calendar: calendar)
            if days.last?.heading == heading {
                days[days.count - 1].episodes.append(episode)
            } else {
                days.append(HistoryDay(heading: heading, episodes: [episode]))
            }
        }
        return days
    }

    static func heading(for date: Date, now: Date, calendar: Calendar) -> DayHeading {
        let day = calendar.startOfDay(for: date)
        let daysAgo = calendar.dateComponents([.day], from: day, to: calendar.startOfDay(for: now)).day ?? 0
        return switch daysAgo {
        case ...0: .today
        case 1: .yesterday
        case 2...6: .weekday(day)
        default: .date(day)
        }
    }
}
