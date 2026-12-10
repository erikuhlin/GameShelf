//
//  LibraryStore.swift
//  gameshelf
//
//  Created by Erik Uhlin on 2025-08-25.
//

import SwiftUI
import Combine

// MARK: - Legacy model migration (platform/developer changed to arrays)
private struct LegacyGame: Decodable {
    var id: UUID?
    var title: String
    var platform: String
    var releaseYear: Int
    var genres: [String]
    var developer: String
    var status: PlayStatus
    var rating: Int?
    var coverURL: URL?
}

private func migrateLegacy(_ legacy: [LegacyGame]) -> [Game] {
    legacy.map { old in
        Game(
            title: old.title,
            platforms: old.platform.isEmpty ? [] : [old.platform],
            releaseYear: old.releaseYear,
            genres: old.genres,
            developers: old.developer.isEmpty ? [] : [old.developer],
            status: old.status,
            rating: old.rating,
            igdbRating: nil,
            coverURL: old.coverURL,
            notes: ""
        )
    }
}

@MainActor
final class LibraryStore: ObservableObject {
    @Published private(set) var games: [Game] = [] {
        didSet {
            guard isLoaded else { return }
            try? saveGames()
        }
    }

    @Published private(set) var collections: [GameCollection] = [] {
        didSet {
            guard isLoaded else { return }
            try? saveCollections()
        }
    }

    private var isLoaded = false
    private let gamesFileName = "library.json"
    private let collectionsFileName = "collections.json"
    private var checkedGameIDsForDates = Set<UUID>()
    private var isEnrichingDates = false
    private var isSyncingRemote = false
    private var needsAnotherSync = false
    private var gamesMutationEpoch = 0
    private var collectionsMutationEpoch = 0
    private var gameSyncVersions: [UUID: Int] = [:]
    private var collectionSyncVersions: [UUID: Int] = [:]

    // MARK: - Offline Synkkö & Konflikthantering
    private var pendingSyncGameIDs: Set<UUID> = {
        let array = UserDefaults.standard.stringArray(forKey: "pending_sync_game_ids") ?? []
        return Set(array.compactMap { UUID(uuidString: $0) })
    }() {
        didSet {
            let array = pendingSyncGameIDs.map(\.uuidString)
            UserDefaults.standard.set(array, forKey: "pending_sync_game_ids")
        }
    }

    private var pendingDeletedGameIDs: Set<UUID> = {
        let array = UserDefaults.standard.stringArray(forKey: "pending_deleted_game_ids") ?? []
        return Set(array.compactMap { UUID(uuidString: $0) })
    }() {
        didSet {
            let array = pendingDeletedGameIDs.map(\.uuidString)
            UserDefaults.standard.set(array, forKey: "pending_deleted_game_ids")
        }
    }

    private var pendingSyncCollectionIDs: Set<UUID> = {
        let array = UserDefaults.standard.stringArray(forKey: "pending_sync_collection_ids") ?? []
        return Set(array.compactMap { UUID(uuidString: $0) })
    }() {
        didSet {
            let array = pendingSyncCollectionIDs.map(\.uuidString)
            UserDefaults.standard.set(array, forKey: "pending_sync_collection_ids")
        }
    }

    private var pendingDeletedCollectionIDs: Set<UUID> = {
        let array = UserDefaults.standard.stringArray(forKey: "pending_deleted_collection_ids") ?? []
        return Set(array.compactMap { UUID(uuidString: $0) })
    }() {
        didSet {
            let array = pendingDeletedCollectionIDs.map(\.uuidString)
            UserDefaults.standard.set(array, forKey: "pending_deleted_collection_ids")
        }
    }

    private func bumpGameMutation(id: UUID) -> Int {
        gamesMutationEpoch += 1
        let next = (gameSyncVersions[id] ?? 0) + 1
        gameSyncVersions[id] = next
        return next
    }

    private func bumpCollectionMutation(id: UUID) -> Int {
        collectionsMutationEpoch += 1
        let next = (collectionSyncVersions[id] ?? 0) + 1
        collectionSyncVersions[id] = next
        return next
    }

    private func markForSync(gameID: UUID) {
        pendingSyncGameIDs.insert(gameID)
    }

    private func didSyncSuccessfully(gameID: UUID, version: Int) {
        guard (gameSyncVersions[gameID] ?? 0) == version else { return }
        pendingSyncGameIDs.remove(gameID)
    }

    private func markCollectionForSync(collectionID: UUID) {
        pendingSyncCollectionIDs.insert(collectionID)
    }

    private func didSyncCollectionSuccessfully(collectionID: UUID, version: Int) {
        guard (collectionSyncVersions[collectionID] ?? 0) == version else { return }
        pendingSyncCollectionIDs.remove(collectionID)
    }

    func isPendingSync(gameID: UUID) -> Bool {
        pendingSyncGameIDs.contains(gameID)
    }

    init() {
        do {
            try loadGames()
            try loadCollections()
            isLoaded = true

            // Engångssanering av tidigare auto-tilldelade completedYear (2026) på genomspelade spel
            let cleanupKey = "has_cleaned_legacy_auto_completed_year_v1"
            if !UserDefaults.standard.bool(forKey: cleanupKey) {
                let currentY = Calendar.current.component(.year, from: Date())
                var modified = false
                self.games = self.games.map { g in
                    var copy = g
                    if copy.completedYear == currentY && copy.title.lowercased() != "007 first light" {
                        copy.completedYear = nil
                        copy.completedDate = nil
                        modified = true
                    }
                    return copy
                }
                if modified {
                    try? saveGames()
                }
                UserDefaults.standard.set(true, forKey: cleanupKey)
            }

            // Engångsmigrering för att spara om eventuella tidigare abandoned-statusar
            let statusCleanupKey = "has_migrated_play_statuses_v2"
            if !UserDefaults.standard.bool(forKey: statusCleanupKey) {
                try? saveGames()
                UserDefaults.standard.set(true, forKey: statusCleanupKey)
            }

            // Engångsmigrering för att rätta till tidigare halverade IGDB-betyg (0-5 -> 0-10)
            let ratingCleanupKey = "has_migrated_legacy_half_igdb_ratings_v1"
            if !UserDefaults.standard.bool(forKey: ratingCleanupKey) {
                var modified = false
                self.games = self.games.map { g in
                    var copy = g
                    if let ir = copy.igdbRating, ir > 0 {
                        let normalized = Game.normalizeIgdbRating(ir)
                        if normalized != ir {
                            copy.igdbRating = normalized
                            modified = true
                        }
                    }
                    return copy
                }
                if modified {
                    try? saveGames()
                }
                UserDefaults.standard.set(true, forKey: ratingCleanupKey)
            }
        } catch {
            self.games = []
            self.collections = []
            isLoaded = true
        }

        // Initiera anonym auth, synk och berika saknade releasedatum i bakgrunden
        Task { [weak self] in
            await SupabaseAuthManager.shared.ensureAnonymousAuth()
            await self?.syncWithRemote()
            await self?.enrichMissingReleaseDates()
        }
    }

    // MARK: - Remote Synchronization
    nonisolated static func mergeRemoteGames(
        localGames: [Game],
        remoteGames: [Game],
        pendingSyncIDs: Set<UUID>,
        pendingDeletedIDs: Set<UUID>,
        isFirstSync: Bool
    ) -> (merged: [Game], toPush: [Game]) {
        if remoteGames.isEmpty {
            if isFirstSync && !localGames.isEmpty {
                let initial = localGames.filter { !pendingDeletedIDs.contains($0.id) }
                return (initial, initial)
            } else if !isFirstSync {
                let localPendingOnly = localGames.filter {
                    pendingSyncIDs.contains($0.id) && !pendingDeletedIDs.contains($0.id)
                }
                return (localPendingOnly, localPendingOnly)
            }
            return ([], [])
        }

        let filteredRemote = remoteGames.filter { !pendingDeletedIDs.contains($0.id) }
        let localMap = Dictionary(localGames.map { ($0.id, $0) }, uniquingKeysWith: { first, _ in first })
        let remoteMap = Dictionary(filteredRemote.map { ($0.id, $0) }, uniquingKeysWith: { first, _ in first })

        var mergedGames: [Game] = []
        var gamesToPushToCloud: [Game] = []

        for r in filteredRemote {
            if let local = localMap[r.id] {
                if pendingSyncIDs.contains(local.id) {
                    // Lokalt spel ändrades offline och har ännu inte synkats till molnet -> behåll lokala ändringen,
                    // men skriv aldrig över sparade todos i molnet om inte lokala todos uttryckligen rensats senare
                    var resolvedLocal = local
                    let localIsNewerNotes = (resolvedLocal.noteUpdatedAt ?? .distantPast) > (r.noteUpdatedAt ?? .distantPast)
                    if resolvedLocal.todos.isEmpty && !r.todos.isEmpty && !localIsNewerNotes {
                        resolvedLocal.todos = r.todos
                        resolvedLocal.storyProgress = r.storyProgress ?? resolvedLocal.storyProgress
                        resolvedLocal.progressNote = r.progressNote ?? resolvedLocal.progressNote
                        resolvedLocal.noteUpdatedAt = r.noteUpdatedAt ?? resolvedLocal.noteUpdatedAt
                    } else if !r.todos.isEmpty,
                              let rUpdated = r.noteUpdatedAt,
                              let lUpdated = resolvedLocal.noteUpdatedAt,
                              rUpdated > lUpdated {
                        resolvedLocal.todos = r.todos
                        resolvedLocal.storyProgress = r.storyProgress ?? resolvedLocal.storyProgress
                        resolvedLocal.progressNote = r.progressNote ?? resolvedLocal.progressNote
                        resolvedLocal.noteUpdatedAt = rUpdated
                    }
                    mergedGames.append(resolvedLocal)
                    gamesToPushToCloud.append(resolvedLocal)
                } else {
                    // Molnet är uppdaterat -> använd remote men bevara lokala datum om de saknas
                    var merged = r
                    if merged.firstReleaseDate == nil {
                        merged.firstReleaseDate = local.firstReleaseDate
                    }
                    if merged.startedPlayingDate == nil {
                        merged.startedPlayingDate = local.startedPlayingDate
                    }
                    if merged.pausedDate == nil {
                        merged.pausedDate = local.pausedDate
                    }
                    mergedGames.append(merged)
                }
            } else {
                mergedGames.append(r)
            }
        }

        // Identifiera lokala spel som inte finns i molnet än.
        // Endast spel som skapats/ändrats lokalt offline (och finns i pendingSyncIDs) eller vid allra första synken ska laddas upp.
        // Om ett spel varken finns i molnet, i pendingDeletedIDs eller i pendingSyncIDs betyder det att det raderades i molnet!
        let localOnlyGames = localGames.filter {
            remoteMap[$0.id] == nil &&
            !pendingDeletedIDs.contains($0.id) &&
            (isFirstSync || pendingSyncIDs.contains($0.id))
        }
        if !localOnlyGames.isEmpty {
            mergedGames.append(contentsOf: localOnlyGames)
            gamesToPushToCloud.append(contentsOf: localOnlyGames)
        }

        return (mergedGames, gamesToPushToCloud)
    }

    nonisolated static func mergeRemoteCollections(
        localCollections: [GameCollection],
        remoteCollections: [GameCollection],
        pendingSyncIDs: Set<UUID>,
        pendingDeletedIDs: Set<UUID>,
        isFirstSync: Bool
    ) -> (merged: [GameCollection], toPush: [GameCollection]) {
        if remoteCollections.isEmpty {
            if isFirstSync && !localCollections.isEmpty {
                let initial = localCollections.filter { !pendingDeletedIDs.contains($0.id) }
                return (initial, initial)
            } else if !isFirstSync {
                let localPendingOnly = localCollections.filter {
                    pendingSyncIDs.contains($0.id) && !pendingDeletedIDs.contains($0.id)
                }
                return (localPendingOnly, localPendingOnly)
            }
            return ([], [])
        }

        let filteredRemote = remoteCollections.filter { !pendingDeletedIDs.contains($0.id) }
        let localMap = Dictionary(localCollections.map { ($0.id, $0) }, uniquingKeysWith: { first, _ in first })
        let remoteMap = Dictionary(filteredRemote.map { ($0.id, $0) }, uniquingKeysWith: { first, _ in first })

        var mergedCollections: [GameCollection] = []
        var collectionsToPush: [GameCollection] = []

        for r in filteredRemote {
            if let local = localMap[r.id], pendingSyncIDs.contains(local.id) {
                mergedCollections.append(local)
                collectionsToPush.append(local)
            } else {
                mergedCollections.append(r)
            }
        }

        let localOnlyCollections = localCollections.filter {
            remoteMap[$0.id] == nil &&
            !pendingDeletedIDs.contains($0.id) &&
            (isFirstSync || pendingSyncIDs.contains($0.id))
        }
        if !localOnlyCollections.isEmpty {
            mergedCollections.append(contentsOf: localOnlyCollections)
            collectionsToPush.append(contentsOf: localOnlyCollections)
        }

        return (mergedCollections, collectionsToPush)
    }

    func flushPendingDeletes() async {
        guard SupabaseConfig.isSyncEnabled else { return }
        if !pendingDeletedGameIDs.isEmpty {
            for delID in Array(pendingDeletedGameIDs) {
                do {
                    try await SupabaseSyncService.shared.deleteGame(id: delID)
                    pendingDeletedGameIDs.remove(delID)
                } catch {
                    // Kvar i kön för nästa synk
                }
            }
        }
        if !pendingDeletedCollectionIDs.isEmpty {
            for delColID in Array(pendingDeletedCollectionIDs) {
                do {
                    try await SupabaseSyncService.shared.deleteCollection(id: delColID)
                    pendingDeletedCollectionIDs.remove(delColID)
                } catch {
                    // Kvar i kön för nästa synk
                }
            }
        }
    }

    func syncWithRemote() async {
        guard SupabaseConfig.isSyncEnabled else { return }
        guard !isSyncingRemote else {
            needsAnotherSync = true
            return
        }
        isSyncingRemote = true
        needsAnotherSync = false
        defer {
            isSyncingRemote = false
            if needsAnotherSync {
                needsAnotherSync = false
                Task { [weak self] in
                    await self?.syncWithRemote()
                }
            }
        }

        let initialMigrationKey = "has_migrated_legacy_local_games_to_supabase"
        let isFirstSync = !UserDefaults.standard.bool(forKey: initialMigrationKey)

        // Engångsmigrering av befintliga lokala spel vid allra första anslutningen
        if isFirstSync && (!self.games.isEmpty || !self.collections.isEmpty) {
            let gamesToMigrate = self.games.filter { !pendingDeletedGameIDs.contains($0.id) }
            let colsToMigrate = self.collections.filter { !pendingDeletedCollectionIDs.contains($0.id) }
            do {
                if !gamesToMigrate.isEmpty {
                    try await SupabaseSyncService.shared.upsertGames(gamesToMigrate)
                }
                for col in colsToMigrate {
                    try await SupabaseSyncService.shared.upsertCollection(col)
                }
                UserDefaults.standard.set(true, forKey: initialMigrationKey)
            } catch {
                // Ignorera nätverksfel
            }
        }

        // 1. Bearbeta eventuella lokalt borttagna spel/samlingar som ännu inte raderats i molnet
        await flushPendingDeletes()

        // 2. Synka spel från servern (speglar ändringar och bevarar lokala offline-ändringar)
        do {
            let gamesEpochBeforeFetch = gamesMutationEpoch
            let remoteGames = try await SupabaseSyncService.shared.fetchRemoteGames()
            if gamesMutationEpoch != gamesEpochBeforeFetch {
                needsAnotherSync = true
            } else {
                let result = Self.mergeRemoteGames(
                    localGames: self.games,
                    remoteGames: remoteGames,
                    pendingSyncIDs: pendingSyncGameIDs,
                    pendingDeletedIDs: pendingDeletedGameIDs,
                    isFirstSync: isFirstSync
                )
                self.games = result.merged
                try? saveGames()

                // Skicka upp alla lokala offline-ändringar till Supabase
                if !result.toPush.isEmpty {
                    let pushSnapshot = result.toPush.map { ($0, gameSyncVersions[$0.id] ?? 0) }
                    Task { [weak self] in
                        for (g, version) in pushSnapshot {
                            guard let self else { break }
                            guard !self.pendingDeletedGameIDs.contains(g.id) else { continue }
                            do {
                                try await SupabaseSyncService.shared.upsertGame(g)
                                self.didSyncSuccessfully(gameID: g.id, version: version)
                            } catch {
                                // Fortsätt behålla i pendingSyncGameIDs
                            }
                        }
                    }
                }
                UserDefaults.standard.set(true, forKey: initialMigrationKey)
            }
        } catch {
            // Ignorera offline / nätverksfel så lokal data fortsätter fungera
        }

        // 3. Synka samlingar från servern
        do {
            let collectionsEpochBeforeFetch = collectionsMutationEpoch
            let remoteCollections = try await SupabaseSyncService.shared.fetchRemoteCollections()
            if collectionsMutationEpoch != collectionsEpochBeforeFetch {
                needsAnotherSync = true
            } else {
                let colResult = Self.mergeRemoteCollections(
                    localCollections: self.collections,
                    remoteCollections: remoteCollections,
                    pendingSyncIDs: pendingSyncCollectionIDs,
                    pendingDeletedIDs: pendingDeletedCollectionIDs,
                    isFirstSync: isFirstSync
                )
                self.collections = colResult.merged
                try? saveCollections()

                if !colResult.toPush.isEmpty {
                    let colPushSnapshot = colResult.toPush.map { ($0, collectionSyncVersions[$0.id] ?? 0) }
                    Task { [weak self] in
                        for (col, version) in colPushSnapshot {
                            guard let self else { break }
                            guard !self.pendingDeletedCollectionIDs.contains(col.id) else { continue }
                            do {
                                try await SupabaseSyncService.shared.upsertCollection(col)
                                self.didSyncCollectionSuccessfully(collectionID: col.id, version: version)
                            } catch {
                                // Kvar i pendingSyncCollectionIDs
                            }
                        }
                    }
                }
            }
        } catch {
            // Ignorera nätverksfel
        }

        // 4. Berika befintliga spel som saknar releasedatum i bakgrunden
        await enrichMissingReleaseDates()
    }

    // MARK: - Release Date Background Enrichment
    private func enrichMissingReleaseDates() async {
        guard !isEnrichingDates else { return }
        isEnrichingDates = true
        defer { isEnrichingDates = false }

        let currentYear = Calendar.current.component(.year, from: Date())

        while true {
            let gamesNeedingDates = self.games
                .filter { $0.firstReleaseDate == nil && !checkedGameIDsForDates.contains($0.id) }
                .sorted { g1, g2 in
                    // Prioritera spel från innevarande och framtida år så "Kommande"-taggar sätts rätt direkt
                    let g1Prio = g1.releaseYear >= currentYear ? 1 : 0
                    let g2Prio = g2.releaseYear >= currentYear ? 1 : 0
                    return g1Prio > g2Prio
                }
            guard !gamesNeedingDates.isEmpty else { break }

            var updatedBatch: [Game] = []

            // Bearbeta max 8 spel per batch med 260ms paus för att respektera IGDB:s rate limit (max 4 req/s)
            for game in gamesNeedingDates.prefix(8) {
                checkedGameIDsForDates.insert(game.id)
                do {
                    try? await Task.sleep(nanoseconds: 260_000_000)

                    if let igdbId = game.igdbID {
                        let detail = try await IGDBService.shared.fetchGameDetails(id: igdbId)
                        if let date = detail.firstReleaseDate {
                            var updated = game
                            updated.firstReleaseDate = date
                            if let year = detail.releaseYear {
                                updated.releaseYear = year
                            }
                            updatedBatch.append(updated)
                        }
                    } else {
                        var results = try await IGDBService.shared.searchGames(query: game.title)
                        if results.isEmpty {
                            let cleaned = GameAliasResolver.cleanGameTitle(game.title)
                            if cleaned != game.title && !cleaned.isEmpty {
                                results = (try? await IGDBService.shared.searchGames(query: cleaned)) ?? []
                            }
                        }
                        if let first = results.first(where: { $0.firstReleaseDate != nil }) {
                            var updated = game
                            updated.firstReleaseDate = first.firstReleaseDate
                            updated.igdbID = first.id
                            if let year = first.releaseYear {
                                updated.releaseYear = year
                            }
                            updatedBatch.append(updated)
                        }
                    }
                } catch {
                    checkedGameIDsForDates.remove(game.id)
                }
            }

            // Tillämpa alla uppdateringar i batch så listan inte hoppar
            if !updatedBatch.isEmpty {
                var gamesToUpsert: [(Game, Int)] = []
                for updated in updatedBatch {
                    guard !pendingDeletedGameIDs.contains(updated.id) else { continue }
                    if let idx = self.games.firstIndex(where: { $0.id == updated.id }) {
                        var current = self.games[idx]
                        current.firstReleaseDate = updated.firstReleaseDate
                        if current.igdbID == nil, let newIgdbId = updated.igdbID {
                            current.igdbID = newIgdbId
                        }
                        if updated.releaseYear > 0 {
                            current.releaseYear = updated.releaseYear
                        }
                        self.games[idx] = current
                        let version = bumpGameMutation(id: current.id)
                        markForSync(gameID: current.id)
                        gamesToUpsert.append((current, version))
                    }
                }
                for (gameToUpsert, version) in gamesToUpsert {
                    Task { [weak self] in
                        guard let self else { return }
                        guard !self.pendingDeletedGameIDs.contains(gameToUpsert.id),
                              self.games.contains(where: { $0.id == gameToUpsert.id }) else { return }
                        do {
                            try await SupabaseSyncService.shared.upsertGame(gameToUpsert)
                            self.didSyncSuccessfully(gameID: gameToUpsert.id, version: version)
                        } catch {
                            // Kvar i synkkön
                        }
                    }
                }
            }
        }
    }

    // MARK: - Game Public API
    func add(_ game: Game) {
        var toAdd = game
        if toAdd.status == .playing && toAdd.startedPlayingDate == nil {
            toAdd.startedPlayingDate = Date()
        } else if toAdd.status == .paused && toAdd.pausedDate == nil {
            toAdd.pausedDate = Date()
        }
        pendingDeletedGameIDs.remove(toAdd.id)
        games.removeAll(where: { $0.id == toAdd.id })
        games.insert(toAdd, at: 0)
        let version = bumpGameMutation(id: toAdd.id)
        markForSync(gameID: toAdd.id)
        Task { [weak self] in
            do {
                try await SupabaseSyncService.shared.upsertGame(toAdd)
                self?.didSyncSuccessfully(gameID: toAdd.id, version: version)
            } catch {
                // Kvar i synkkön
            }
            if toAdd.firstReleaseDate == nil {
                await self?.enrichMissingReleaseDates()
            }
        }
    }

    func delete(_ game: Game) {
        let gameId = game.id
        _ = bumpGameMutation(id: gameId)
        var resolvedIgdbID = game.igdbID
        if let idx = games.firstIndex(where: { $0.id == gameId }) {
            let removed = games.remove(at: idx)
            resolvedIgdbID = removed.igdbID ?? game.igdbID
        }
        removeGameFromAllCollections(gameId)
        ProfileStore.shared.removeTargetGoal(gameID: gameId)
        ProfileStore.shared.removeFavoriteGame(id: gameId.uuidString, igdbID: resolvedIgdbID)
        try? saveGames()
        try? saveCollections()
        pendingSyncGameIDs.remove(gameId)
        pendingDeletedGameIDs.insert(gameId)
        Task { [weak self] in
            do {
                try await SupabaseSyncService.shared.deleteGame(id: gameId)
                self?.pendingDeletedGameIDs.remove(gameId)
            } catch {
                // Kvar i pendingDeletedGameIDs för att raderas när nätverket är tillbaka
            }
        }
    }

    func delete(at offsets: IndexSet) {
        let removedGames = offsets.map { games[$0] }
        games.remove(atOffsets: offsets)
        for game in removedGames {
            let id = game.id
            _ = bumpGameMutation(id: id)
            removeGameFromAllCollections(id)
            ProfileStore.shared.removeTargetGoal(gameID: id)
            ProfileStore.shared.removeFavoriteGame(id: id.uuidString, igdbID: game.igdbID)
            pendingSyncGameIDs.remove(id)
            pendingDeletedGameIDs.insert(id)
            Task { [weak self] in
                do {
                    try await SupabaseSyncService.shared.deleteGame(id: id)
                    self?.pendingDeletedGameIDs.remove(id)
                } catch {
                    // Kvar i pendingDeletedGameIDs
                }
            }
        }
        try? saveGames()
        try? saveCollections()
    }

    func update(_ game: Game) {
        var updated = game
        guard !pendingDeletedGameIDs.contains(updated.id) else { return }
        let previous = games.first(where: { $0.id == updated.id })

        // Bevara "Spelar sedan" från tidigare sparad post om det redan sattes en gång
        if updated.startedPlayingDate == nil, let prevStart = previous?.startedPlayingDate {
            updated.startedPlayingDate = prevStart
        }

        if !updated.isOwned {
            updated.isBacklog = false
            updated.status = .notStarted
            updated.storyProgress = nil
            updated.completedYear = nil
            updated.completedDate = nil
            ProfileStore.shared.removeTargetGoal(gameID: updated.id)
        } else if updated.status == .playing {
            updated.isBacklog = false
            if updated.lastPlayedDate == nil {
                updated.lastPlayedDate = Date()
            }
            if updated.startedPlayingDate == nil {
                updated.startedPlayingDate = Date()
            }
        } else if updated.status == .paused {
            if previous?.status != .paused || updated.pausedDate == nil {
                updated.pausedDate = Date()
            }
        } else if updated.status == .completed || updated.status == .abandoned {
            ProfileStore.shared.removeTargetGoal(gameID: updated.id)
        }

        if let idx = games.firstIndex(where: { $0.id == updated.id }) {
            games[idx] = updated
            try? saveGames()
            let version = bumpGameMutation(id: updated.id)
            markForSync(gameID: updated.id)
            Task { [weak self] in
                do {
                    try await SupabaseSyncService.shared.upsertGame(updated)
                    self?.didSyncSuccessfully(gameID: updated.id, version: version)
                } catch {
                    // Kvar i synkkön så det sparas i molnet vid nästa anslutning
                }
            }
        }
    }

    // MARK: - Collections Public API

    @discardableResult
    func createCollection(name: String, description: String = "", initialGameIDs: [UUID] = []) -> GameCollection {
        let trimmed = name.trimmingCharacters(in: .whitespacesAndNewlines)
        let collection = GameCollection(
            name: trimmed.isEmpty ? "Ny samling" : trimmed,
            description: description.trimmingCharacters(in: .whitespacesAndNewlines),
            gameIDs: initialGameIDs
        )
        pendingDeletedCollectionIDs.remove(collection.id)
        collections.insert(collection, at: 0)
        let version = bumpCollectionMutation(id: collection.id)
        markCollectionForSync(collectionID: collection.id)
        Task { [weak self] in
            do {
                try await SupabaseSyncService.shared.upsertCollection(collection)
                self?.didSyncCollectionSuccessfully(collectionID: collection.id, version: version)
            } catch {
                // Kvar i pendingSyncCollectionIDs
            }
        }
        return collection
    }

    func updateCollection(_ collection: GameCollection) {
        guard !pendingDeletedCollectionIDs.contains(collection.id) else { return }
        if let idx = collections.firstIndex(where: { $0.id == collection.id }) {
            collections[idx] = collection
            let version = bumpCollectionMutation(id: collection.id)
            markCollectionForSync(collectionID: collection.id)
            Task { [weak self] in
                do {
                    try await SupabaseSyncService.shared.upsertCollection(collection)
                    self?.didSyncCollectionSuccessfully(collectionID: collection.id, version: version)
                } catch {
                    // Kvar i pendingSyncCollectionIDs
                }
            }
        }
    }

    func deleteCollection(_ collection: GameCollection) {
        let id = collection.id
        _ = bumpCollectionMutation(id: id)
        collections.removeAll(where: { $0.id == id })
        try? saveCollections()
        pendingSyncCollectionIDs.remove(id)
        pendingDeletedCollectionIDs.insert(id)
        Task { [weak self] in
            do {
                try await SupabaseSyncService.shared.deleteCollection(id: id)
                self?.pendingDeletedCollectionIDs.remove(id)
            } catch {
                // Kvar i pendingDeletedCollectionIDs
            }
        }
    }

    func toggleGame(_ gameID: UUID, in collectionID: UUID) {
        guard !pendingDeletedCollectionIDs.contains(collectionID) else { return }
        guard let idx = collections.firstIndex(where: { $0.id == collectionID }) else { return }
        var col = collections[idx]
        if col.gameIDs.contains(gameID) {
            col.gameIDs.removeAll(where: { $0 == gameID })
        } else {
            col.gameIDs.append(gameID)
        }
        collections[idx] = col
        let version = bumpCollectionMutation(id: col.id)
        markCollectionForSync(collectionID: col.id)
        Task { [weak self] in
            do {
                try await SupabaseSyncService.shared.upsertCollection(col)
                self?.didSyncCollectionSuccessfully(collectionID: col.id, version: version)
            } catch {
                // Kvar i pendingSyncCollectionIDs
            }
        }
    }

    func addGame(_ gameID: UUID, to collectionID: UUID) {
        guard !pendingDeletedCollectionIDs.contains(collectionID) else { return }
        guard let idx = collections.firstIndex(where: { $0.id == collectionID }) else { return }
        if !collections[idx].gameIDs.contains(gameID) {
            collections[idx].gameIDs.append(gameID)
            let updatedCol = collections[idx]
            let version = bumpCollectionMutation(id: updatedCol.id)
            markCollectionForSync(collectionID: updatedCol.id)
            Task { [weak self] in
                do {
                    try await SupabaseSyncService.shared.upsertCollection(updatedCol)
                    self?.didSyncCollectionSuccessfully(collectionID: updatedCol.id, version: version)
                } catch {
                    // Kvar i pendingSyncCollectionIDs
                }
            }
        }
    }

    func removeGame(_ gameID: UUID, from collectionID: UUID) {
        guard !pendingDeletedCollectionIDs.contains(collectionID) else { return }
        guard let idx = collections.firstIndex(where: { $0.id == collectionID }) else { return }
        collections[idx].gameIDs.removeAll(where: { $0 == gameID })
        let updatedCol = collections[idx]
        let version = bumpCollectionMutation(id: updatedCol.id)
        markCollectionForSync(collectionID: updatedCol.id)
        Task { [weak self] in
            do {
                try await SupabaseSyncService.shared.upsertCollection(updatedCol)
                self?.didSyncCollectionSuccessfully(collectionID: updatedCol.id, version: version)
            } catch {
                // Kvar i pendingSyncCollectionIDs
            }
        }
    }

    func collections(for gameID: UUID) -> [GameCollection] {
        collections.filter { $0.gameIDs.contains(gameID) }
    }

    func games(in collection: GameCollection) -> [Game] {
        collection.gameIDs.compactMap { id in
            games.first(where: { $0.id == id })
        }
    }

    private func removeGameFromAllCollections(_ gameID: UUID) {
        var updatedCollections: [(GameCollection, Int)] = []
        for idx in collections.indices {
            if collections[idx].gameIDs.contains(gameID) {
                collections[idx].gameIDs.removeAll(where: { $0 == gameID })
                let col = collections[idx]
                guard !pendingDeletedCollectionIDs.contains(col.id) else { continue }
                let version = bumpCollectionMutation(id: col.id)
                markCollectionForSync(collectionID: col.id)
                updatedCollections.append((col, version))
            }
        }
        if !updatedCollections.isEmpty {
            try? saveCollections()
            Task { [weak self] in
                for (col, version) in updatedCollections {
                    guard let self else { break }
                    guard !self.pendingDeletedCollectionIDs.contains(col.id) else { continue }
                    do {
                        try await SupabaseSyncService.shared.upsertCollection(col)
                        self.didSyncCollectionSuccessfully(collectionID: col.id, version: version)
                    } catch {
                        // Kvar i pendingSyncCollectionIDs
                    }
                }
            }
        }
    }

    // MARK: - Persistence (JSON)
    private func documentsURL() throws -> URL {
        let urls = FileManager.default.urls(for: .documentDirectory, in: .userDomainMask)
        guard let url = urls.first else { throw CocoaError(.fileNoSuchFile) }
        return url
    }

    private func gamesURL(for profileId: UUID? = nil) throws -> URL {
        let pid = profileId ?? ProfileManager.shared.activeProfileId
        let profileFilename = "library_\(pid.uuidString).json"
        let profileURL = try documentsURL().appendingPathComponent(profileFilename)
        if FileManager.default.fileExists(atPath: profileURL.path) {
            return profileURL
        }
        let legacyURL = try documentsURL().appendingPathComponent(gamesFileName)
        if FileManager.default.fileExists(atPath: legacyURL.path) && pid == ProfileManager.shared.profiles.first?.id {
            return legacyURL
        }
        return profileURL
    }

    private func collectionsURL(for profileId: UUID? = nil) throws -> URL {
        let pid = profileId ?? ProfileManager.shared.activeProfileId
        let profileFilename = "collections_\(pid.uuidString).json"
        let profileURL = try documentsURL().appendingPathComponent(profileFilename)
        if FileManager.default.fileExists(atPath: profileURL.path) {
            return profileURL
        }
        let legacyURL = try documentsURL().appendingPathComponent(collectionsFileName)
        if FileManager.default.fileExists(atPath: legacyURL.path) && pid == ProfileManager.shared.profiles.first?.id {
            return legacyURL
        }
        return profileURL
    }

    func saveGames() throws {
        let pid = ProfileManager.shared.activeProfileId
        let url = try documentsURL().appendingPathComponent("library_\(pid.uuidString).json")
        let encoder = JSONEncoder()
        encoder.outputFormatting = [.prettyPrinted, .withoutEscapingSlashes]
        let data = try encoder.encode(games)
        try data.write(to: url, options: .atomic)
    }

    func saveCollections() throws {
        let pid = ProfileManager.shared.activeProfileId
        let url = try documentsURL().appendingPathComponent("collections_\(pid.uuidString).json")
        let encoder = JSONEncoder()
        encoder.outputFormatting = [.prettyPrinted, .withoutEscapingSlashes]
        let data = try encoder.encode(collections)
        try data.write(to: url, options: .atomic)
    }

    func loadGames(for profileId: UUID? = nil) throws {
        let url = try gamesURL(for: profileId)
        guard FileManager.default.fileExists(atPath: url.path) else {
            self.games = []
            return
        }
        let data = try Data(contentsOf: url)
        let decoder = JSONDecoder()
        do {
            self.games = try decoder.decode([Game].self, from: data)
        } catch {
            if let legacy = try? decoder.decode([LegacyGame].self, from: data) {
                self.games = migrateLegacy(legacy)
                try? saveGames()
            } else {
                throw error
            }
        }
    }

    func loadCollections(for profileId: UUID? = nil) throws {
        let url = try collectionsURL(for: profileId)
        guard FileManager.default.fileExists(atPath: url.path) else {
            self.collections = []
            return
        }
        let data = try Data(contentsOf: url)
        let decoder = JSONDecoder()
        self.collections = (try? decoder.decode([GameCollection].self, from: data)) ?? []
    }

    func importAndSyncProfile(userId: UUID) async throws -> Int {
        try? saveGames()
        try? saveCollections()

        checkedGameIDsForDates.removeAll()
        gamesMutationEpoch += 1
        collectionsMutationEpoch += 1
        gameSyncVersions.removeAll()
        collectionSyncVersions.removeAll()
        pendingSyncGameIDs.removeAll()
        pendingDeletedGameIDs.removeAll()
        pendingSyncCollectionIDs.removeAll()
        pendingDeletedCollectionIDs.removeAll()

        let remoteGames = try await SupabaseSyncService.shared.fetchRemoteGames(forUserId: userId)
        let remoteCollections = (try? await SupabaseSyncService.shared.fetchRemoteCollections(forUserId: userId)) ?? []

        self.games = remoteGames
        self.collections = remoteCollections

        try? saveGames()
        try? saveCollections()

        UserDefaults.standard.set(true, forKey: "hasCompletedOnboarding")

        Task {
            await enrichMissingReleaseDates()
        }

        return remoteGames.count
    }

    func switchToProfile(id: UUID) {
        try? saveGames()
        try? saveCollections()

        checkedGameIDsForDates.removeAll()
        gamesMutationEpoch += 1
        collectionsMutationEpoch += 1
        do {
            try loadGames(for: id)
            try loadCollections(for: id)
        } catch {
            self.games = []
            self.collections = []
        }

        Task {
            await syncWithRemote()
            await enrichMissingReleaseDates()
        }
    }

    // Gruppindelning per plattform (för hyllvy)
    var shelvesByPlatform: [Shelf] {
        let pairs: [(String, Game)] = games.flatMap { g in
            let names = g.platforms.isEmpty ? ["Unspecified"] : g.platforms
            return names.map { ($0, g) }
        }
        let groups = Dictionary(grouping: pairs, by: { $0.0 })
        let keys = groups.keys.sorted()
        return keys.map { key in
            let items = groups[key]!.map { $0.1 }.sorted { $0.title < $1.title }
            return Shelf(title: key, games: items)
        }
    }
}

struct Shelf: Identifiable, Hashable {
    var id = UUID()
    var title: String
    var games: [Game]
}
