import Foundation
import GRDB

/// Episodes the listener wants to keep. Cleanup must never remove them.
extension Library {
    /// Stars episodes, or takes their star away. An episode that is already a favorite keeps its place.
    public func setFavorite(_ isFavorite: Bool, _ ids: [Int64], now: Date = .now) throws {
        try database.write { db in
            for id in ids {
                try db.execute(
                    sql: isFavorite
                        ? "UPDATE episode SET favoritedAt = COALESCE(favoritedAt, ?) WHERE id = ?"
                        : "UPDATE episode SET favoritedAt = NULL WHERE id = ?",
                    arguments: isFavorite ? [now, id] : [id])
            }
        }
    }

    /// Gives episodes back the stars they had, with their dates, as undo needs.
    public func restoreFavorites(_ stars: [Int64: Date?]) throws {
        try database.write { db in
            for (id, favoritedAt) in stars {
                try db.execute(sql: "UPDATE episode SET favoritedAt = ? WHERE id = ?", arguments: [favoritedAt, id])
            }
        }
    }
}
