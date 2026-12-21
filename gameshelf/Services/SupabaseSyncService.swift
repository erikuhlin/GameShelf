//
//  SupabaseSyncService.swift
//  gameshelf
//
//  Created by Erik Uhlin on 2026-08-27.
//

import Foundation

// MARK: - Supabase Date Parser & Formatter
nonisolated enum SupabaseDateParser: Sendable {
    private nonisolated(unsafe) static let isoWithFractional: ISO8601DateFormatter = {
        let formatter = ISO8601DateFormatter()
        formatter.formatOptions = [.withInternetDateTime, .withFractionalSeconds]
        return formatter
    }()

    private nonisolated(unsafe) static let isoStandard: ISO8601DateFormatter = {
        let formatter = ISO8601DateFormatter()
        formatter.formatOptions = [.withInternetDateTime]
        return formatter
    }()

    private static let fallbackDateFormatter: DateFormatter = {
        let formatter = DateFormatter()
        formatter.locale = Locale(identifier: "en_US_POSIX")
        formatter.timeZone = TimeZone(secondsFromGMT: 0)
        return formatter
    }()

    private static let lock = NSLock()

    nonisolated static func parse(_ string: String?) -> Date? {
        guard let raw = string?.trimmingCharacters(in: .whitespacesAndNewlines), !raw.isEmpty else {
            return nil
        }

        // 1. Snabb standard: ISO8601 med bråkdelar av sekunder (PostgreSQL timestamptz & JS toISOString)
        if let date = isoWithFractional.date(from: raw) {
            return date
        }

        // 2. ISO8601 utan bråkdelar av sekunder (t.ex. 2026-10-08T08:39:06Z)
        if let date = isoStandard.date(from: raw) {
            return date
        }

        // 3. Fallback: Datumformat för PostgreSQL strängformat och datumstämpel
        lock.lock()
        defer { lock.unlock() }

        let formats = [
            "yyyy-MM-dd HH:mm:ssXXXXX",
            "yyyy-MM-dd HH:mm:ss.SSSSSSXXXXX",
            "yyyy-MM-dd HH:mm:ss",
            "yyyy-MM-dd"
        ]
        for fmt in formats {
            fallbackDateFormatter.dateFormat = fmt
            if let date = fallbackDateFormatter.date(from: raw) {
                return date
            }
        }

        return nil
    }

    nonisolated static func string(from date: Date) -> String {
        isoStandard.string(from: date)
    }
}

// MARK: - Supabase Sync Actor Service
actor SupabaseSyncService {
    static let shared = SupabaseSyncService()

    private nonisolated struct SupabaseGameDTO: Codable, Sendable {
        var id: UUID
        var user_id: UUID?
        var title: String
        var platform: String?
        var platforms: [String]?
        var release_year: Int?
        var first_release_date: Int?
        var genres: [String]?
        var developers: [String]?
        var status: String?
        var rating: Double?
        var igdb_rating: Double?
        var cover_url: String?
        var igdb_id: Int?
        var estimated_hours: Int?
        var is_owned: Bool?
        var notes: String?
        var todos: [GameTodoItem]?
        var created_at: String?
        var completed_year: Int?
        var completed_date: String?
        var story_progress: String?
        var hours_played: Double?
        var progress_note: String?
        var note_updated_at: String?
        var play_types: [String]?
        var priority: String?
        var is_backlog: Bool?
        var last_played_date: String?
        var started_playing_date: String?
        var paused_date: String?
        var packed_notes_with_meta: String?
        var useCoreColumnsOnly: Bool = false

        enum CodingKeys: String, CodingKey {
            case id, user_id, title, platform, platforms, release_year, first_release_date
            case genres, developers, status, rating, igdb_rating, cover_url, igdb_id
            case estimated_hours, is_owned, notes, todos, created_at
            case completed_year, completed_date
            case story_progress, hours_played, progress_note, note_updated_at
            case play_types, priority, is_backlog, last_played_date
            case started_playing_date, paused_date
        }

        func encode(to encoder: Encoder) throws {
            var container = encoder.container(keyedBy: CodingKeys.self)
            try container.encode(id, forKey: .id)
            try container.encode(user_id, forKey: .user_id)
            try container.encode(title, forKey: .title)
            try container.encode(platform, forKey: .platform)
            try container.encode(platforms ?? [], forKey: .platforms)
            try container.encode(release_year, forKey: .release_year)
            try container.encode(genres ?? [], forKey: .genres)
            try container.encode(developers ?? [], forKey: .developers)
            try container.encode(status ?? PlayStatus.notStarted.rawValue, forKey: .status)
            try container.encode(rating, forKey: .rating)
            try container.encode(igdb_rating, forKey: .igdb_rating)
            try container.encode(cover_url, forKey: .cover_url)
            try container.encode(igdb_id, forKey: .igdb_id)
            try container.encode(estimated_hours, forKey: .estimated_hours)
            try container.encode(is_owned ?? true, forKey: .is_owned)
            try container.encode(todos ?? [], forKey: .todos)
            try container.encode(created_at ?? SupabaseDateParser.string(from: Date()), forKey: .created_at)

            if useCoreColumnsOnly {
                try container.encode(packed_notes_with_meta ?? notes ?? "", forKey: .notes)
            } else {
                try container.encode(first_release_date, forKey: .first_release_date)
                try container.encode(notes ?? "", forKey: .notes)
                try container.encode(completed_year, forKey: .completed_year)
                try container.encode(completed_date, forKey: .completed_date)
                try container.encode(story_progress, forKey: .story_progress)
                try container.encode(hours_played, forKey: .hours_played)
                try container.encode(progress_note, forKey: .progress_note)
                try container.encode(note_updated_at, forKey: .note_updated_at)
                try container.encode(play_types ?? [GamePlayType.singlePlayer.rawValue], forKey: .play_types)
                try container.encode(priority ?? PlayPriority.none.rawValue, forKey: .priority)
                try container.encode(is_backlog ?? false, forKey: .is_backlog)
                try container.encode(last_played_date, forKey: .last_played_date)
                try container.encode(started_playing_date, forKey: .started_playing_date)
                try container.encode(paused_date, forKey: .paused_date)
            }
        }

        init(from game: Game, userId: UUID? = nil, useCoreColumnsOnly: Bool = false) {
            self.id = game.id
            self.user_id = userId
            self.title = game.title
            self.platform = game.platforms.first
            self.platforms = game.platforms
            self.release_year = game.releaseYear
            self.first_release_date = game.firstReleaseDate
            self.genres = game.genres
            self.developers = game.developers
            self.status = game.status.rawValue
            self.rating = game.rating.map { Double($0) }
            self.igdb_rating = game.igdbRating
            self.cover_url = game.coverURL?.absoluteString
            self.igdb_id = game.igdbID
            self.estimated_hours = game.estimatedHours
            self.is_owned = game.isOwned
            self.todos = game.todos
            self.created_at = SupabaseDateParser.string(from: game.dateAdded)
            self.completed_year = game.completedYear
            self.completed_date = game.completedDate.map { SupabaseDateParser.string(from: $0) }
            self.story_progress = game.storyProgress?.rawValue
            self.hours_played = game.hoursPlayed
            self.progress_note = game.progressNote
            self.note_updated_at = game.noteUpdatedAt.map { SupabaseDateParser.string(from: $0) }
            self.play_types = game.playTypes.map(\.rawValue)
            self.priority = game.priority.rawValue
            self.is_backlog = game.isBacklog
            self.last_played_date = game.lastPlayedDate.map { SupabaseDateParser.string(from: $0) }
            self.started_playing_date = game.startedPlayingDate.map { SupabaseDateParser.string(from: $0) }
            self.paused_date = game.pausedDate.map { SupabaseDateParser.string(from: $0) }
            self.useCoreColumnsOnly = useCoreColumnsOnly

            let cleanNotes = game.notes.replacingOccurrences(of: #"<!--GS_META:[\s\S]*?-->\n?"#, with: "", options: .regularExpression).trimmingCharacters(in: .whitespacesAndNewlines)
            self.notes = cleanNotes

            // Packa även metadata i <!--GS_META:...--> för bakåtkompatibilitet om user_games i molnet saknar de utökade kolumnerna
            var metaDict: [String: Any] = [:]
            if let cy = game.completedYear {
                metaDict["completed_year"] = cy
            } else if game.status == .completed {
                metaDict["completed_year"] = NSNull()
            }
            if let cd = self.completed_date { metaDict["completed_date"] = cd }
            if let sp = self.story_progress { metaDict["story_progress"] = sp }
            if let hp = self.hours_played { metaDict["hours_played"] = hp }
            if let pn = self.progress_note { metaDict["progress_note"] = pn }
            if let nu = self.note_updated_at { metaDict["note_updated_at"] = nu }
            if let pt = self.play_types, !pt.isEmpty { metaDict["play_types"] = pt }
            if let lpd = self.last_played_date { metaDict["last_played_date"] = lpd }
            if let spd = self.started_playing_date { metaDict["started_playing_date"] = spd }
            if let pd = self.paused_date { metaDict["paused_date"] = pd }
            metaDict["is_backlog"] = game.isBacklog
            metaDict["is_owned"] = game.isOwned

            if !metaDict.isEmpty,
               let jsonData = try? JSONSerialization.data(withJSONObject: metaDict),
               let metaStr = String(data: jsonData, encoding: .utf8) {
                let tag = "<!--GS_META:\(metaStr)-->"
                self.packed_notes_with_meta = cleanNotes.isEmpty ? tag : "\(tag)\n\(cleanNotes)"
            } else {
                self.packed_notes_with_meta = cleanNotes
            }
        }

        func toDomainGame() -> Game {
            let playStatus: PlayStatus
            var isBacklog = false
            var isOwnedGame = is_owned ?? true
            let statusString = status?.lowercased().trimmingCharacters(in: .whitespacesAndNewlines) ?? "notstarted"
            switch statusString {
            case "playing", "spelar", "spelar nu", "inprogress", "in_progress", "pågående", "aktiv":
                playStatus = .playing
            case "backlog":
                playStatus = .notStarted
                isBacklog = true
            case "unplayed", "ej spelat", "ej påbörjat", "inte påbörjat", "inte spelat", "notstarted", "not_started":
                playStatus = .notStarted
            case "paused", "pausat", "tar paus":
                playStatus = .paused
            case "completed", "klar", "klart", "genomspelat", "hundredpercent", "100 %", "100%":
                playStatus = .completed
            case "inte aktiv längre", "arkiverad", "archived", "arkiv":
                playStatus = .completed
            case "abandoned", "avslutat", "avbruten", "avbrutet", "droppat", "dropped":
                playStatus = .abandoned
            case "slutat spela":
                playStatus = .completed
            case "wishlist", "önskelista":
                playStatus = .notStarted
                isOwnedGame = false
            default:
                playStatus = .notStarted
            }

            var plats = platforms ?? []
            if let single = platform?.trimmingCharacters(in: .whitespacesAndNewlines), !single.isEmpty {
                if !plats.contains(where: { $0.caseInsensitiveCompare(single) == .orderedSame }) {
                    plats.insert(single, at: 0)
                } else if plats.first?.caseInsensitiveCompare(single) != .orderedSame {
                    plats.removeAll { $0.caseInsensitiveCompare(single) == .orderedSame }
                    plats.insert(single, at: 0)
                }
            }

            let intRating: Int? = rating.map { Int(round($0)) }

            let parsedDate: Date
            if let createdStr = created_at, let date = SupabaseDateParser.parse(createdStr) {
                parsedDate = date
            } else {
                parsedDate = Date()
            }

            var parsedCompletedYear = completed_year
            var parsedCompletedDate: Date? = nil
            var metaStoryProgress: String? = nil
            var metaHoursPlayed: Double? = nil
            var metaProgressNote: String? = nil
            var metaNoteUpdatedAt: Date? = nil
            var metaPlayTypes: [String]? = nil
            var metaIsBacklog: Bool? = nil
            var metaLastPlayedDate: Date? = nil
            var metaStartedPlayingDate: Date? = nil
            var metaPausedDate: Date? = nil
            var cleanUserNotes = notes ?? ""

            if let rawNotes = notes, let regex = try? NSRegularExpression(pattern: #"<!--GS_META:([\s\S]*?)-->"#) {
                let nsStr = rawNotes as NSString
                if let match = regex.firstMatch(in: rawNotes, range: NSRange(location: 0, length: nsStr.length)) {
                    let jsonRange = match.range(at: 1)
                    let jsonStr = nsStr.substring(with: jsonRange)
                    if let data = jsonStr.data(using: .utf8),
                       let dict = try? JSONSerialization.jsonObject(with: data) as? [String: Any] {
                        if let cy = dict["completed_year"] as? Int {
                            parsedCompletedYear = cy
                        } else if let cyStr = dict["completed_year"] as? String, let cyInt = Int(cyStr) {
                            parsedCompletedYear = cyInt
                        } else if dict.keys.contains("completed_year") {
                            parsedCompletedYear = nil
                        }
                        if let cdStr = dict["completed_date"] as? String {
                            parsedCompletedDate = SupabaseDateParser.parse(cdStr)
                        }
                        if let spStr = dict["story_progress"] as? String {
                            metaStoryProgress = spStr
                        }
                        if let hpNum = dict["hours_played"] as? Double {
                            metaHoursPlayed = hpNum
                        } else if let hpInt = dict["hours_played"] as? Int {
                            metaHoursPlayed = Double(hpInt)
                        }
                        if let pnStr = dict["progress_note"] as? String {
                            metaProgressNote = pnStr
                        }
                        if let nuStr = dict["note_updated_at"] as? String {
                            metaNoteUpdatedAt = SupabaseDateParser.parse(nuStr)
                        }
                        if let ptArr = dict["play_types"] as? [String] {
                            metaPlayTypes = ptArr
                        }
                        if let ibBool = dict["is_backlog"] as? Bool {
                            metaIsBacklog = ibBool
                        }
                        if let ioBool = dict["is_owned"] as? Bool, is_owned == nil {
                            isOwnedGame = ioBool
                        }
                        if let lpdStr = dict["last_played_date"] as? String {
                            metaLastPlayedDate = SupabaseDateParser.parse(lpdStr)
                        }
                        if let spdStr = dict["started_playing_date"] as? String {
                            metaStartedPlayingDate = SupabaseDateParser.parse(spdStr)
                        }
                        if let pdStr = dict["paused_date"] as? String {
                            metaPausedDate = SupabaseDateParser.parse(pdStr)
                        }
                    }
                    cleanUserNotes = regex.stringByReplacingMatches(in: rawNotes, range: NSRange(location: 0, length: nsStr.length), withTemplate: "").trimmingCharacters(in: .whitespacesAndNewlines)
                }
            }

            if parsedCompletedDate == nil, let compStr = completed_date {
                parsedCompletedDate = SupabaseDateParser.parse(compStr)
            }

            let rawStoryProg = story_progress ?? metaStoryProgress
            let mappedStoryProgress = GameStoryProgress.fromAnyString(rawStoryProg) ?? (playStatus == .completed ? .completed : nil)
            let rawPlayTypes = play_types ?? metaPlayTypes
            let mappedPlayTypes: [GamePlayType]? = rawPlayTypes.flatMap { types in
                let parsed = types.compactMap { GamePlayType(rawValue: $0) }
                return parsed.isEmpty ? nil : parsed
            }
            let mappedPriority = priority.flatMap { PlayPriority(rawValue: $0) } ?? .none
            let mappedLastPlayed = last_played_date.flatMap { SupabaseDateParser.parse($0) } ?? metaLastPlayedDate
            let mappedStartedPlaying = started_playing_date.flatMap { SupabaseDateParser.parse($0) } ?? metaStartedPlayingDate
            let mappedPaused = paused_date.flatMap { SupabaseDateParser.parse($0) } ?? metaPausedDate
            let mappedNoteUpdated = note_updated_at.flatMap { SupabaseDateParser.parse($0) } ?? metaNoteUpdatedAt

            return Game(
                id: id,
                title: title,
                platforms: plats,
                releaseYear: release_year ?? 0,
                genres: genres ?? [],
                developers: developers ?? [],
                status: playStatus,
                rating: intRating,
                igdbRating: Game.normalizeIgdbRating(igdb_rating),
                coverURL: cover_url.flatMap { URL(string: $0) },
                igdbID: igdb_id,
                firstReleaseDate: first_release_date,
                estimatedHours: estimated_hours,
                isOwned: isOwnedGame,
                notes: cleanUserNotes,
                todos: todos ?? [],
                dateAdded: parsedDate,
                playTypes: mappedPlayTypes,
                isBacklog: is_backlog ?? metaIsBacklog ?? isBacklog,
                priority: mappedPriority,
                lastPlayedDate: mappedLastPlayed,
                startedPlayingDate: mappedStartedPlaying,
                pausedDate: mappedPaused,
                completedYear: parsedCompletedYear,
                completedDate: parsedCompletedDate,
                storyProgress: mappedStoryProgress,
                hoursPlayed: hours_played ?? metaHoursPlayed,
                progressNote: progress_note ?? metaProgressNote,
                noteUpdatedAt: mappedNoteUpdated
            )
        }
    }

    private struct SupabaseCollectionDTO: Codable, Sendable {
        var id: UUID
        var user_id: UUID?
        var name: String
        var description: String?
        var game_ids: [UUID]?

        init(from col: GameCollection, userId: UUID? = nil) {
            self.id = col.id
            self.user_id = userId
            self.name = col.name
            self.description = col.description
            self.game_ids = col.gameIDs
        }

        func toDomainCollection() -> GameCollection {
            GameCollection(
                id: id,
                name: name,
                description: description ?? "",
                gameIDs: game_ids ?? []
            )
        }
    }

    private let session: URLSession

    private init() {
        let config = URLSessionConfiguration.default
        config.timeoutIntervalForRequest = 10
        config.timeoutIntervalForResource = 30
        self.session = URLSession(configuration: config)
    }

    private func makeRequest(endpoint: String, method: String = "GET", body: Data? = nil, prefer: String? = nil) async -> URLRequest? {
        let base = SupabaseConfig.baseURLString.trimmingCharacters(in: CharacterSet(charactersIn: "/"))
        guard let fullURL = URL(string: "\(base)/rest/v1/\(endpoint)") else { return nil }

        var request = URLRequest(url: fullURL)
        request.httpMethod = method

        var token = SupabaseConfig.anonKey
        let (isLinked, userToken) = await MainActor.run {
            (SupabaseAuthManager.shared.currentUser?.isLinkedWithRealEmail ?? false,
             SupabaseAuthManager.shared.session?.accessToken)
        }
        if isLinked, let userToken = userToken {
            token = userToken
        }

        request.setValue(SupabaseConfig.anonKey, forHTTPHeaderField: "apikey")
        request.setValue("Bearer \(token)", forHTTPHeaderField: "Authorization")
        request.setValue("application/json", forHTTPHeaderField: "Content-Type")

        if let prefer = prefer {
            request.setValue(prefer, forHTTPHeaderField: "Prefer")
        }

        if let body = body {
            request.httpBody = body
        }

        return request
    }

    private func performRequest(endpoint: String, method: String = "GET", body: Data? = nil, prefer: String? = nil) async throws -> (Data, HTTPURLResponse) {
        let isLinked = await MainActor.run {
            SupabaseAuthManager.shared.currentUser?.isLinkedWithRealEmail ?? false
        }
        if isLinked {
            _ = await SupabaseAuthManager.shared.refreshSessionIfNeeded(force: false)
        }

        guard let request = await makeRequest(endpoint: endpoint, method: method, body: body, prefer: prefer) else {
            throw URLError(.badURL)
        }

        let (data, response) = try await session.data(for: request)
        guard let httpResponse = response as? HTTPURLResponse else {
            throw URLError(.badServerResponse)
        }

        if httpResponse.statusCode == 401 && isLinked {
            let refreshed = await SupabaseAuthManager.shared.refreshSessionIfNeeded(force: true)
            if refreshed,
               let retryRequest = await makeRequest(endpoint: endpoint, method: method, body: body, prefer: prefer) {
                let (retryData, retryResponse) = try await session.data(for: retryRequest)
                if let retryHttp = retryResponse as? HTTPURLResponse {
                    return (retryData, retryHttp)
                }
            }
        }

        return (data, httpResponse)
    }

    nonisolated static func encodeGameDTOJSON(_ games: [Game], userId: UUID, useCoreColumnsOnly: Bool = false) throws -> Data {
        let dtos = games.map { SupabaseGameDTO(from: $0, userId: userId, useCoreColumnsOnly: useCoreColumnsOnly) }
        return try JSONEncoder().encode(dtos)
    }

    // MARK: - One-Time Migration
    /// Engångsmigrering som läser in lokala spel och laddar upp dem till Supabase vid första anslutning
    func migrateLocalGamesIfNeeded(localGames: [Game]) async {
        guard !localGames.isEmpty else { return }
        try? await upsertGames(localGames)
    }

    // MARK: - Games Sync
    private var useCoreUserGamesSchemaOnly: Bool = false

    /// Hämtar ett enskilt spel från Supabase för att säkerställa att vi inte skriver över senast sparad progress
    func fetchRemoteGame(id: UUID) async throws -> Game? {
        guard SupabaseConfig.isSyncEnabled else { return nil }
        let currentUserId = await MainActor.run { SupabaseAuthManager.shared.persistentUserId }
        let (data, httpResponse) = try await performRequest(
            endpoint: "user_games?id=eq.\(id.uuidString.lowercased())&user_id=eq.\(currentUserId.uuidString.lowercased())&select=*&limit=1"
        )
        guard (200...299).contains(httpResponse.statusCode) else {
            return nil
        }

        let dtos = try JSONDecoder().decode([SupabaseGameDTO].self, from: data)
        return dtos.first?.toDomainGame()
    }

    /// Hämtar användarens spel från Supabase
    func fetchRemoteGames(forUserId explicitId: UUID? = nil) async throws -> [Game] {
        guard SupabaseConfig.isSyncEnabled else { return [] }
        let currentUserId: UUID
        if let explicitId {
            currentUserId = explicitId
        } else {
            currentUserId = await MainActor.run { SupabaseAuthManager.shared.persistentUserId }
        }
        let (data, httpResponse) = try await performRequest(
            endpoint: "user_games?user_id=eq.\(currentUserId.uuidString.lowercased())&select=*&order=created_at.desc"
        )
        guard (200...299).contains(httpResponse.statusCode) else {
            throw URLError(.badServerResponse)
        }

        let dtos = try JSONDecoder().decode([SupabaseGameDTO].self, from: data)
        return dtos.map { $0.toDomainGame() }
    }

    /// Skapar eller uppdaterar flera spel i Supabase i snabba batch-anrop
    func upsertGames(_ games: [Game], forUserId explicitId: UUID? = nil) async throws {
        guard SupabaseConfig.isSyncEnabled, !games.isEmpty else { return }
        let currentUserId: UUID
        if let explicitId {
            currentUserId = explicitId
        } else {
            currentUserId = await MainActor.run { SupabaseAuthManager.shared.persistentUserId }
        }

        // Dela upp i batcher om max 50 spel per anrop
        let batchSize = 50
        for i in stride(from: 0, to: games.count, by: batchSize) {
            let chunk = Array(games[i..<min(i + batchSize, games.count)])
            let data = try Self.encodeGameDTOJSON(chunk, userId: currentUserId, useCoreColumnsOnly: useCoreUserGamesSchemaOnly)

            let (respData, httpResponse) = try await performRequest(
                endpoint: "user_games",
                method: "POST",
                body: data,
                prefer: "resolution=merge-duplicates,return=minimal"
            )
            let statusCode = httpResponse.statusCode
            guard (200...299).contains(statusCode) else {
                let err = String(data: respData, encoding: .utf8) ?? "Kunde inte spara spel"
                print("❌ upsertGames error (\(statusCode)): \(err)")

                // Om databasschemat saknar utökade kolumner (t.ex. PGRST204, first_release_date, story_progress etc.),
                // spara med bas-kolumnerna där todos ingår och övrig metadata ligger i <!--GS_META:...-->
                if !useCoreUserGamesSchemaOnly,
                   statusCode == 400 || err.contains("PGRST204") || err.contains("42703") || err.contains("column") || err.contains("schema cache") || err.contains("first_release_date") {
                    if let fbData = try? Self.encodeGameDTOJSON(chunk, userId: currentUserId, useCoreColumnsOnly: true),
                       let (_, fbResp) = try? await performRequest(
                           endpoint: "user_games",
                           method: "POST",
                           body: fbData,
                           prefer: "resolution=merge-duplicates,return=minimal"
                       ),
                       (200...299).contains(fbResp.statusCode) {
                        useCoreUserGamesSchemaOnly = true
                        continue
                    }
                }

                throw NSError(domain: "SyncError", code: statusCode, userInfo: [NSLocalizedDescriptionKey: err])
            }
        }
    }

    /// Skapar eller uppdaterar ett enskilt spel i Supabase (upsert)
    func upsertGame(_ game: Game) async throws {
        try await upsertGames([game])
    }

    /// Tar bort ett spel från Supabase
    func deleteGame(id: UUID) async throws {
        guard SupabaseConfig.isSyncEnabled else { return }
        let currentUserId = await MainActor.run { SupabaseAuthManager.shared.persistentUserId }
        let (respData, httpResponse) = try await performRequest(
            endpoint: "user_games?id=eq.\(id.uuidString.lowercased())&user_id=eq.\(currentUserId.uuidString.lowercased())",
            method: "DELETE"
        )
        let statusCode = httpResponse.statusCode
        guard (200...299).contains(statusCode) else {
            let err = String(data: respData, encoding: .utf8) ?? "Kunde inte ta bort spel"
            print("❌ deleteGame error (\(statusCode)): \(err)")
            throw NSError(domain: "SyncError", code: statusCode, userInfo: [NSLocalizedDescriptionKey: err])
        }
    }

    // MARK: - Collections Sync

    /// Hämtar användarens samlingar från Supabase
    func fetchRemoteCollections(forUserId explicitId: UUID? = nil) async throws -> [GameCollection] {
        guard SupabaseConfig.isSyncEnabled else { return [] }
        let currentUserId: UUID
        if let explicitId {
            currentUserId = explicitId
        } else {
            currentUserId = await MainActor.run { SupabaseAuthManager.shared.persistentUserId }
        }
        let (data, httpResponse) = try await performRequest(
            endpoint: "collections?user_id=eq.\(currentUserId.uuidString.lowercased())&select=*&order=created_at.desc"
        )
        guard (200...299).contains(httpResponse.statusCode) else {
            throw URLError(.badServerResponse)
        }

        let dtos = try JSONDecoder().decode([SupabaseCollectionDTO].self, from: data)
        return dtos.map { $0.toDomainCollection() }
    }

    /// Skapar eller uppdaterar en samling i Supabase (upsert)
    func upsertCollection(_ collection: GameCollection) async throws {
        guard SupabaseConfig.isSyncEnabled else { return }
        let currentUserId = await MainActor.run { SupabaseAuthManager.shared.persistentUserId }
        let dto = SupabaseCollectionDTO(from: collection, userId: currentUserId)
        let data = try JSONEncoder().encode(dto)

        let (respData, httpResponse) = try await performRequest(
            endpoint: "collections",
            method: "POST",
            body: data,
            prefer: "resolution=merge-duplicates,return=representation"
        )
        let statusCode = httpResponse.statusCode
        guard (200...299).contains(statusCode) else {
            let err = String(data: respData, encoding: .utf8) ?? "Kunde inte spara samling"
            print("❌ upsertCollection error (\(statusCode)): \(err)")
            throw NSError(domain: "SyncError", code: statusCode, userInfo: [NSLocalizedDescriptionKey: err])
        }
    }

    /// Tar bort en samling från Supabase
    func deleteCollection(id: UUID) async throws {
        guard SupabaseConfig.isSyncEnabled else { return }
        let currentUserId = await MainActor.run { SupabaseAuthManager.shared.persistentUserId }
        let (respData, httpResponse) = try await performRequest(
            endpoint: "collections?id=eq.\(id.uuidString.lowercased())&user_id=eq.\(currentUserId.uuidString.lowercased())",
            method: "DELETE"
        )
        let statusCode = httpResponse.statusCode
        guard (200...299).contains(statusCode) else {
            let err = String(data: respData, encoding: .utf8) ?? "Kunde inte ta bort samling"
            print("❌ deleteCollection error (\(statusCode)): \(err)")
            throw NSError(domain: "SyncError", code: statusCode, userInfo: [NSLocalizedDescriptionKey: err])
        }
    }

    // MARK: - Profile Sync
    struct RemoteProfileRecord: Codable {
        var id: String
        var username: String?
        var full_name: String?
        var avatar_url: String?
        var updated_at: String?
    }

    struct ProfilePreferencesData: Codable {
        var age: Int?
        var platforms: [String]?
        var favoriteGenres: [String]?
        var playFor: [String]?
        var favoriteGameIDs: [String]?
        var annualGamingGoal: Int?
        var avatarType: String?
        var targetGameIDs: [String]?
        var playingMood: String?
        var gamerBio: String?
        var playstyle: [String]?
        var gotyByYear: [String: String]?
        var wrappedGamesByYear: [String: [String]]?
        var wrappedOrderByYear: [String: [String]]?
        var dismissedRecommendationIDs: [Int]?
        var dismissedRecommendationTitles: [String: String]?
    }

    func fetchProfile(userId: UUID) async throws -> (username: String?, avatarUrl: String?, preferences: ProfilePreferencesData?)? {
        let (data, httpResponse) = try await performRequest(
            endpoint: "profiles?id=eq.\(userId.uuidString.lowercased())&select=*",
            method: "GET"
        )
        guard (200...299).contains(httpResponse.statusCode) else {
            throw URLError(.badServerResponse)
        }

        let records = try JSONDecoder().decode([RemoteProfileRecord].self, from: data)
        guard let record = records.first else { return nil }

        var prefs: ProfilePreferencesData? = nil
        if let fn = record.full_name, let fnData = fn.data(using: .utf8) {
            prefs = try? JSONDecoder().decode(ProfilePreferencesData.self, from: fnData)
        }

        return (record.username, record.avatar_url, prefs)
    }

    func upsertProfile(
        userId: UUID,
        username: String,
        avatarUrl: String?,
        preferences: ProfilePreferencesData
    ) async throws {
        let prefsData = try JSONEncoder().encode(preferences)
        let fullNameJSON = String(data: prefsData, encoding: .utf8) ?? "{}"

        let record = RemoteProfileRecord(
            id: userId.uuidString.lowercased(),
            username: username,
            full_name: fullNameJSON,
            avatar_url: avatarUrl,
            updated_at: SupabaseDateParser.string(from: Date())
        )

        let body = try JSONEncoder().encode(record)
        let (respData, httpResponse) = try await performRequest(
            endpoint: "profiles",
            method: "POST",
            body: body,
            prefer: "resolution=merge-duplicates,return=representation"
        )
        let statusCode = httpResponse.statusCode
        guard (200...299).contains(statusCode) else {
            let err = String(data: respData, encoding: .utf8) ?? "Kunde inte spara profil"
            print("❌ upsertProfile error (\(statusCode)): \(err)")
            throw NSError(domain: "SyncError", code: statusCode, userInfo: [NSLocalizedDescriptionKey: err])
        }
    }

    // MARK: - Walkthrough Templates (public.game_walkthroughs)
    private var walkthroughCacheByIgdbId: [Int: GameWalkthroughTemplate] = [:]
    private var walkthroughCacheByTitle: [String: GameWalkthroughTemplate] = [:]

    /// Hämtar en 1:1 walkthrough-mall från Supabase (först via igdb_id, sedan via normalized_title)
    func fetchWalkthroughTemplate(igdbId: Int?, title: String, forceRefresh: Bool = false) async throws -> GameWalkthroughTemplate? {
        let normTitle = GameWalkthroughTemplate.normalizeTitle(title)
        if !forceRefresh {
            if let igdbId = igdbId, let cached = walkthroughCacheByIgdbId[igdbId] {
                return cached
            }
            if !normTitle.isEmpty, let cached = walkthroughCacheByTitle[normTitle] {
                return cached
            }
        }

        // 1. Slå upp via igdb_id om det finns
        if let igdbId = igdbId, igdbId > 0 {
            if let request = await makeRequest(
                endpoint: "game_walkthroughs?igdb_id=eq.\(igdbId)&select=*&limit=1",
                method: "GET"
            ) {
                let (data, response) = try await session.data(for: request)
                if let httpResp = response as? HTTPURLResponse, (200...299).contains(httpResp.statusCode),
                   let templates = try? JSONDecoder().decode([GameWalkthroughTemplate].self, from: data),
                   let first = templates.first {
                    walkthroughCacheByIgdbId[igdbId] = first
                    walkthroughCacheByTitle[first.normalizedTitle] = first
                    return first
                }
            }
        }

        // 2. Fallback: Slå upp via normalized_title (hanterar olika utgåvor/remasters)
        if !normTitle.isEmpty,
           let encodedTitle = normTitle.addingPercentEncoding(withAllowedCharacters: .urlQueryAllowed),
           let request = await makeRequest(
               endpoint: "game_walkthroughs?normalized_title=eq.\(encodedTitle)&select=*&limit=1",
               method: "GET"
           ) {
            let (data, response) = try await session.data(for: request)
            if let httpResp = response as? HTTPURLResponse, (200...299).contains(httpResp.statusCode),
               let templates = try? JSONDecoder().decode([GameWalkthroughTemplate].self, from: data),
               let first = templates.first {
                walkthroughCacheByTitle[normTitle] = first
                if let igdbId = igdbId {
                    walkthroughCacheByIgdbId[igdbId] = first
                }
                return first
            }
        }

        return nil
    }

    /// Sparar en ny AI-genererad mall i public.game_walkthroughs ENDAST om spelet helt saknar mall (skriver aldrig över befintlig/verifierad mall)
    @discardableResult
    func insertWalkthroughTemplateIfMissing(_ template: GameWalkthroughTemplate) async throws -> Bool {
        if let existing = try? await fetchWalkthroughTemplate(igdbId: template.igdbId, title: template.title, forceRefresh: true),
           !existing.items.isEmpty {
            return false
        }
        try await upsertWalkthroughTemplate(template)
        return true
    }

    /// Sparar eller uppdaterar en walkthrough-mall i public.game_walkthroughs (Admin-publicering)
    func upsertWalkthroughTemplate(_ template: GameWalkthroughTemplate) async throws {
        walkthroughCacheByIgdbId[template.igdbId] = template
        walkthroughCacheByTitle[template.normalizedTitle] = template

        guard SupabaseConfig.isSyncEnabled else { return }
        let body = try JSONEncoder().encode([template])
        guard let request = await makeRequest(
            endpoint: "game_walkthroughs?on_conflict=igdb_id",
            method: "POST",
            body: body,
            prefer: "resolution=merge-duplicates,return=minimal"
        ) else {
            throw URLError(.badURL)
        }

        let (respData, response) = try await session.data(for: request)
        let statusCode = (response as? HTTPURLResponse)?.statusCode ?? 500
        guard (200...299).contains(statusCode) else {
            let err = String(data: respData, encoding: .utf8) ?? "Kunde inte spara walkthrough-mall"
            print("❌ upsertWalkthroughTemplate error (\(statusCode)): \(err)")
            throw NSError(domain: "SyncError", code: statusCode, userInfo: [NSLocalizedDescriptionKey: err])
        }
    }
}
