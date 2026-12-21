//
//  ProfileStore.swift
//  Gameshelf
//
//  Created by Erik Uhlin on 2025-09-08.
//


import Foundation
import Combine
import SwiftUI

nonisolated struct DismissedRecommendation: Codable, Equatable, Identifiable, Sendable {
    let igdbID: Int
    let title: String
    let coverImageID: String?
    let dismissedAt: Date

    var id: Int { igdbID }

    var coverURL: URL? {
        guard let imageID = coverImageID, !imageID.isEmpty else { return nil }
        return URL(string: "https://images.igdb.com/igdb/image/upload/t_cover_small/\(imageID).jpg")
    }
}

final class ProfileStore: ObservableObject {
    public static let shared = ProfileStore()

    private enum Keys {
        static let birthdate = "profile.birthdate"
        static let age = "profile.age"
        static let platforms = "profile.platforms"
        static let username = "profile.username"
        static let annualGamingGoal = "profile.annualGamingGoal"
        static let favoriteGenres = "profile.favoriteGenres"
        static let playFor = "profile.playFor"
        static let favoriteGameIDs = "profile.favoriteGameIDs"
        static let targetGameIDs = "profile.targetGameIDs"
        static let avatarType = "profile.avatarType"
        static let avatarCustomImageData = "profile.avatarCustomImageData"
        static let playingMood = "profile.playingMood"
        static let gamerBio = "profile.gamerBio"
        static let playstyle = "profile.playstyle"
        static let gotyByYear = "profile.gotyByYear"
        static let wrappedGamesByYear = "profile.wrappedGamesByYear"
        static let wrappedOrderByYear = "profile.wrappedOrderByYear"
        static let dismissedRecommendations = "profile.dismissedRecommendations"
    }

    static let defaultBirthdate: Date = Calendar.current.date(byAdding: .year, value: -25, to: Date()) ?? Date()
    static let defaultPlatforms: Set<String> = []
    static let defaultUsername = ""
    static let defaultAnnualGamingGoal = 0
    static let defaultFavoriteGenres: Set<String> = []
    static let defaultPlayFor: Set<String> = []
    static let defaultAvatarType = "initial"
    static let defaultPlayingMood = ""
    static let defaultGamerBio = ""
    static let defaultPlaystyle: Set<String> = []

    public static let playingMoodOptions = [
        "🧭 Utforska nya världar",
        "☕ Mysigt & Avkopplande",
        "⚔️ Brutal bossutmaning",
        "📖 Djup story & lore",
        "⚡ Snabba matcher & action",
        "🧠 Klurig taktik & hjärngympa",
        "👾 Nostalgisk tidsresa"
    ]

    public static let availablePlatforms = [
        "PlayStation 5",
        "PlayStation 4",
        "PlayStation 3",
        "PlayStation 2",
        "Xbox Series X|S",
        "Xbox One",
        "Xbox 360",
        "Nintendo Switch 2",
        "Nintendo Switch",
        "Nintendo 3DS / DS",
        "Game Boy / GBA",
        "PC / Windows",
        "Steam Deck / Handheld PC",
        "Mac",
        "Mobil / iPad",
        "VR (Quest / PS VR2)",
        "Retro / Emulering"
    ]

    /// Avgör om GOTY & Spelåret Wrapped är aktivt (dyker upp i början av december och är aktivt t.o.m. januari)
    public static var isGotySeason: Bool {
        let month = Calendar.current.component(.month, from: Date())
        return month == 12 || month == 1
    }

    private var isUpdatingFromRemote = false
    private var profileMutationVersion: Int = 0
    private var syncTask: Task<Void, Never>? = nil

    private var hasPendingProfileSync: Bool {
        get { UserDefaults.standard.bool(forKey: currentKey("profile.pendingSync")) }
        set { UserDefaults.standard.set(newValue, forKey: currentKey("profile.pendingSync")) }
    }

    private func currentKey(_ base: String, profileId: UUID? = nil) -> String {
        let pid = profileId ?? ProfileManager.shared.activeProfileId
        return "\(base)_\(pid.uuidString)"
    }

    @Published var username: String {
        didSet {
            if username != oldValue {
                UserDefaults.standard.set(username, forKey: currentKey(Keys.username))
                ProfileManager.shared.updateActiveProfile(name: username)
                syncToRemote()
            }
        }
    }

    @Published var avatarType: String {
        didSet {
            if avatarType != oldValue {
                UserDefaults.standard.set(avatarType, forKey: currentKey(Keys.avatarType))
                ProfileManager.shared.updateActiveProfile(avatarType: avatarType)
                syncToRemote()
            }
        }
    }

    @Published var avatarCustomImageData: Data? {
        didSet {
            UserDefaults.standard.set(avatarCustomImageData, forKey: currentKey(Keys.avatarCustomImageData))
            ProfileManager.shared.updateActiveProfile(customImageData: avatarCustomImageData)
            syncToRemote()
        }
    }

    @Published var age: Int {
        didSet {
            if age != oldValue {
                UserDefaults.standard.set(age, forKey: currentKey(Keys.age))
                if let newDate = Calendar.current.date(byAdding: .year, value: -age, to: Date()) {
                    self.birthdate = newDate
                }
                syncToRemote()
            }
        }
    }

    @Published var birthdate: Date {
        didSet {
            if birthdate != oldValue {
                UserDefaults.standard.set(birthdate, forKey: currentKey(Keys.birthdate))
            }
        }
    }

    @Published var annualGamingGoal: Int {
        didSet {
            if annualGamingGoal != oldValue {
                UserDefaults.standard.set(annualGamingGoal, forKey: currentKey(Keys.annualGamingGoal))
                syncToRemote()
            }
        }
    }

    @Published var platforms: Set<String> {
        didSet {
            if platforms != oldValue {
                UserDefaults.standard.set(Array(platforms), forKey: currentKey(Keys.platforms))
                syncToRemote()
            }
        }
    }

    @Published var favoriteGenres: Set<String> {
        didSet {
            if favoriteGenres != oldValue {
                UserDefaults.standard.set(Array(favoriteGenres), forKey: currentKey(Keys.favoriteGenres))
                syncToRemote()
            }
        }
    }

    @Published var playFor: Set<String> {
        didSet {
            if playFor != oldValue {
                UserDefaults.standard.set(Array(playFor), forKey: currentKey(Keys.playFor))
                syncToRemote()
            }
        }
    }

    @Published var favoriteGameIDs: [String] {
        didSet {
            if favoriteGameIDs != oldValue {
                UserDefaults.standard.set(favoriteGameIDs, forKey: currentKey(Keys.favoriteGameIDs))
                syncToRemote()
            }
        }
    }

    @Published var targetGameIDs: [String] {
        didSet {
            if targetGameIDs != oldValue {
                UserDefaults.standard.set(targetGameIDs, forKey: currentKey(Keys.targetGameIDs))
                syncToRemote()
            }
        }
    }

    @Published var playingMood: String {
        didSet {
            if playingMood != oldValue {
                UserDefaults.standard.set(playingMood, forKey: currentKey(Keys.playingMood))
                syncToRemote()
            }
        }
    }

    @Published var gamerBio: String {
        didSet {
            if gamerBio != oldValue {
                UserDefaults.standard.set(gamerBio, forKey: currentKey(Keys.gamerBio))
                syncToRemote()
            }
        }
    }

    @Published var playstyle: Set<String> {
        didSet {
            if playstyle != oldValue {
                UserDefaults.standard.set(Array(playstyle), forKey: currentKey(Keys.playstyle))
                syncToRemote()
            }
        }
    }

    @Published var gotyByYear: [String: String] {
        didSet {
            if gotyByYear != oldValue {
                UserDefaults.standard.set(gotyByYear, forKey: currentKey(Keys.gotyByYear))
                syncToRemote()
            }
        }
    }

    @Published var wrappedGamesByYear: [String: [String]] {
        didSet {
            if wrappedGamesByYear != oldValue {
                UserDefaults.standard.set(wrappedGamesByYear, forKey: currentKey(Keys.wrappedGamesByYear))
                syncToRemote()
            }
        }
    }

    @Published var wrappedOrderByYear: [String: [String]] {
        didSet {
            if wrappedOrderByYear != oldValue {
                UserDefaults.standard.set(wrappedOrderByYear, forKey: currentKey(Keys.wrappedOrderByYear))
                syncToRemote()
            }
        }
    }

    @Published var dismissedRecommendations: [DismissedRecommendation] = [] {
        didSet {
            if dismissedRecommendations != oldValue {
                persistDismissedRecommendations(dismissedRecommendations, profileId: ProfileManager.shared.activeProfileId)
                syncToRemote()
            }
        }
    }

    private func persistDismissedRecommendations(_ items: [DismissedRecommendation], profileId: UUID) {
        if let data = try? JSONEncoder().encode(items) {
            UserDefaults.standard.set(data, forKey: currentKey(Keys.dismissedRecommendations, profileId: profileId))
        }
    }

    var dismissedRecommendationIDSet: Set<Int> {
        Set(dismissedRecommendations.map(\.igdbID))
    }

    var dismissedRecommendationCanonicalTitles: Set<String> {
        Set(dismissedRecommendations.map { IGDBGame.canonicalBaseTitle($0.title) }.filter { !$0.isEmpty })
    }

    func isRecommendationDismissed(igdbID: Int, title: String? = nil) -> Bool {
        if dismissedRecommendationIDSet.contains(igdbID) { return true }
        if let title, !title.isEmpty {
            let canonical = IGDBGame.canonicalBaseTitle(title)
            if !canonical.isEmpty && dismissedRecommendationCanonicalTitles.contains(canonical) {
                return true
            }
        }
        return false
    }

    func dismissRecommendation(igdbID: Int, title: String, coverImageID: String? = nil) {
        var next = dismissedRecommendations.filter { $0.igdbID != igdbID }
        let entry = DismissedRecommendation(
            igdbID: igdbID,
            title: title,
            coverImageID: coverImageID,
            dismissedAt: Date()
        )
        next.insert(entry, at: 0)
        if next.count > 500 {
            next = Array(next.prefix(500))
        }
        dismissedRecommendations = next
    }

    func restoreDismissedRecommendation(igdbID: Int) {
        let next = dismissedRecommendations.filter { $0.igdbID != igdbID }
        if next.count != dismissedRecommendations.count {
            dismissedRecommendations = next
        }
    }

    func clearAllDismissedRecommendations() {
        if !dismissedRecommendations.isEmpty {
            dismissedRecommendations = []
        }
    }

    func setGoty(gameId: UUID?, forYear year: Int) {
        let yearKey = String(year)
        if let gameId = gameId {
            gotyByYear[yearKey] = gameId.uuidString
        } else {
            gotyByYear.removeValue(forKey: yearKey)
        }
    }

    func getGoty(forYear year: Int) -> UUID? {
        guard let idStr = gotyByYear[String(year)], let uuid = UUID(uuidString: idStr) else {
            return nil
        }
        return uuid
    }

    func getWrappedOrder(forYear year: Int) -> [UUID] {
        let raw = wrappedOrderByYear[String(year)] ?? []
        return raw.compactMap { UUID(uuidString: $0) }
    }

    func hasWrappedOrder(forYear year: Int) -> Bool {
        !(wrappedOrderByYear[String(year)] ?? []).isEmpty
    }

    func setWrappedOrder(_ gameIDs: [UUID], forYear year: Int, syncGotyWithFirst: Bool = true) {
        let yearKey = String(year)
        if gameIDs.isEmpty {
            wrappedOrderByYear.removeValue(forKey: yearKey)
        } else {
            wrappedOrderByYear[yearKey] = gameIDs.map(\.uuidString)
            if syncGotyWithFirst, let first = gameIDs.first {
                gotyByYear[yearKey] = first.uuidString
            }
        }
    }

    func clearWrappedOrder(forYear year: Int) {
        wrappedOrderByYear.removeValue(forKey: String(year))
    }

    func getWrappedGameIDs(forYear year: Int) -> [UUID] {
        let raw = wrappedGamesByYear[String(year)] ?? []
        return raw.compactMap { UUID(uuidString: $0) }
    }

    func isWrappedGame(_ gameId: UUID, forYear year: Int) -> Bool {
        let lower = gameId.uuidString.lowercased()
        return (wrappedGamesByYear[String(year)] ?? []).contains { $0.lowercased() == lower }
    }

    func addWrappedGame(_ gameId: UUID, forYear year: Int) {
        let yearKey = String(year)
        let lower = gameId.uuidString.lowercased()
        var current = wrappedGamesByYear[yearKey] ?? []
        guard !current.contains(where: { $0.lowercased() == lower }) else { return }
        current.append(gameId.uuidString)
        wrappedGamesByYear[yearKey] = current
    }

    func addWrappedGames(_ gameIds: [UUID], forYear year: Int) {
        guard !gameIds.isEmpty else { return }
        let yearKey = String(year)
        var current = wrappedGamesByYear[yearKey] ?? []
        var existingLower = Set(current.map { $0.lowercased() })
        var changed = false
        for id in gameIds {
            let lower = id.uuidString.lowercased()
            if !existingLower.contains(lower) {
                current.append(id.uuidString)
                existingLower.insert(lower)
                changed = true
            }
        }
        if changed {
            wrappedGamesByYear[yearKey] = current
        }
    }

    func removeWrappedGame(_ gameId: UUID, forYear year: Int) {
        let yearKey = String(year)
        let lower = gameId.uuidString.lowercased()
        var current = wrappedGamesByYear[yearKey] ?? []
        current.removeAll { $0.lowercased() == lower }
        if current.isEmpty {
            wrappedGamesByYear.removeValue(forKey: yearKey)
        } else {
            wrappedGamesByYear[yearKey] = current
        }

        // Ta även bort från eventuell manuell rangordning
        if var order = wrappedOrderByYear[yearKey] {
            order.removeAll { $0.lowercased() == lower }
            if order.isEmpty {
                wrappedOrderByYear.removeValue(forKey: yearKey)
            } else {
                wrappedOrderByYear[yearKey] = order
            }
        }
    }

    func toggleWrappedGame(_ gameId: UUID, forYear year: Int) {
        if isWrappedGame(gameId, forYear: year) {
            removeWrappedGame(gameId, forYear: year)
        } else {
            addWrappedGame(gameId, forYear: year)
        }
    }

    init() {
        self.username = Self.defaultUsername
        self.avatarType = Self.defaultAvatarType
        self.avatarCustomImageData = nil
        self.age = 25
        self.birthdate = Self.defaultBirthdate
        self.annualGamingGoal = Self.defaultAnnualGamingGoal
        self.platforms = Self.defaultPlatforms
        self.favoriteGenres = Self.defaultFavoriteGenres
        self.playFor = Self.defaultPlayFor
        self.favoriteGameIDs = []
        self.targetGameIDs = []
        self.playingMood = Self.defaultPlayingMood
        self.gamerBio = Self.defaultGamerBio
        self.playstyle = Self.defaultPlaystyle
        self.gotyByYear = [:]
        self.wrappedGamesByYear = [:]
        self.wrappedOrderByYear = [:]
        self.dismissedRecommendations = []

        loadProfile(for: ProfileManager.shared.activeProfileId)

        // Hämta och synka profil mot Supabase i bakgrunden
        Task { [weak self] in
            await self?.syncWithRemote()
        }
    }

    public func loadProfile(for profileId: UUID) {
        isUpdatingFromRemote = true
        defer { isUpdatingFromRemote = false }

        let isPrimary = profileId == ProfileManager.shared.profiles.first?.id

        func stringVal(_ key: String, defaultVal: String) -> String {
            if let v = UserDefaults.standard.string(forKey: currentKey(key, profileId: profileId)) {
                return v
            }
            if isPrimary, let legacy = UserDefaults.standard.string(forKey: key), !legacy.isEmpty {
                return legacy
            }
            return defaultVal
        }

        func intVal(_ key: String, defaultVal: Int) -> Int {
            if UserDefaults.standard.object(forKey: currentKey(key, profileId: profileId)) != nil {
                return UserDefaults.standard.integer(forKey: currentKey(key, profileId: profileId))
            }
            if isPrimary, UserDefaults.standard.object(forKey: key) != nil {
                return UserDefaults.standard.integer(forKey: key)
            }
            return defaultVal
        }

        func arrayVal<T>(_ key: String, defaultVal: [T]) -> [T] {
            if let arr = UserDefaults.standard.array(forKey: currentKey(key, profileId: profileId)) as? [T] {
                return arr
            }
            if isPrimary, let legacy = UserDefaults.standard.array(forKey: key) as? [T] {
                return legacy
            }
            return defaultVal
        }

        self.username = stringVal(Keys.username, defaultVal: Self.defaultUsername)
        self.annualGamingGoal = intVal(Keys.annualGamingGoal, defaultVal: Self.defaultAnnualGamingGoal)
        self.age = intVal(Keys.age, defaultVal: 25)
        self.birthdate = Calendar.current.date(byAdding: .year, value: -self.age, to: Date()) ?? Self.defaultBirthdate
        self.platforms = Set(arrayVal(Keys.platforms, defaultVal: Array(Self.defaultPlatforms)))
        self.favoriteGenres = Set(arrayVal(Keys.favoriteGenres, defaultVal: Array(Self.defaultFavoriteGenres)))
        self.playFor = Set(arrayVal(Keys.playFor, defaultVal: Array(Self.defaultPlayFor)))
        self.favoriteGameIDs = arrayVal(Keys.favoriteGameIDs, defaultVal: [])
        self.targetGameIDs = arrayVal(Keys.targetGameIDs, defaultVal: [])
        self.avatarType = stringVal(Keys.avatarType, defaultVal: Self.defaultAvatarType)
        if let data = UserDefaults.standard.data(forKey: currentKey(Keys.avatarCustomImageData, profileId: profileId)) {
            self.avatarCustomImageData = data
        } else if isPrimary {
            self.avatarCustomImageData = UserDefaults.standard.data(forKey: Keys.avatarCustomImageData)
        } else {
            self.avatarCustomImageData = nil
        }
        self.playingMood = stringVal(Keys.playingMood, defaultVal: Self.defaultPlayingMood)
        self.gamerBio = stringVal(Keys.gamerBio, defaultVal: Self.defaultGamerBio)
        self.playstyle = Set(arrayVal(Keys.playstyle, defaultVal: Array(Self.defaultPlaystyle)))
        self.gotyByYear = UserDefaults.standard.dictionary(forKey: currentKey(Keys.gotyByYear, profileId: profileId)) as? [String: String] ?? [:]
        self.wrappedGamesByYear = UserDefaults.standard.dictionary(forKey: currentKey(Keys.wrappedGamesByYear, profileId: profileId)) as? [String: [String]] ?? [:]
        self.wrappedOrderByYear = UserDefaults.standard.dictionary(forKey: currentKey(Keys.wrappedOrderByYear, profileId: profileId)) as? [String: [String]] ?? [:]
        if let rawData = UserDefaults.standard.data(forKey: currentKey(Keys.dismissedRecommendations, profileId: profileId)),
           let decoded = try? JSONDecoder().decode([DismissedRecommendation].self, from: rawData) {
            self.dismissedRecommendations = decoded
        } else if isPrimary,
                  let legacyData = UserDefaults.standard.data(forKey: Keys.dismissedRecommendations),
                  let decoded = try? JSONDecoder().decode([DismissedRecommendation].self, from: legacyData) {
            self.dismissedRecommendations = decoded
        } else {
            self.dismissedRecommendations = []
        }
    }

    private func mergeRemoteDismissedRecommendations(ids: [Int], titles: [String: String]?) {
        let localByID = Dictionary(self.dismissedRecommendations.map { ($0.igdbID, $0) }, uniquingKeysWith: { first, _ in first })
        var seen = Set<Int>()
        var merged: [DismissedRecommendation] = []
        for id in ids where !seen.contains(id) {
            seen.insert(id)
            if let existing = localByID[id] {
                merged.append(existing)
            } else {
                let title = titles?[String(id)] ?? "Spel #\(id)"
                merged.append(DismissedRecommendation(
                    igdbID: id,
                    title: title,
                    coverImageID: nil,
                    dismissedAt: Date()
                ))
            }
            if merged.count >= 500 { break }
        }
        self.dismissedRecommendations = merged
    }

    public func importAndSyncProfile(userId: UUID) async {
        do {
            if let result = try await SupabaseSyncService.shared.fetchProfile(userId: userId) {
                await MainActor.run {
                    self.isUpdatingFromRemote = true
                    defer { self.isUpdatingFromRemote = false }
                    if let u = result.username, !u.isEmpty { self.username = u }
                    if let a = result.avatarUrl, !a.isEmpty { self.avatarType = a }
                    if let prefs = result.preferences {
                        if let age = prefs.age, age > 0 { self.age = age }
                        if let plats = prefs.platforms { self.platforms = Set(plats) }
                        if let genres = prefs.favoriteGenres { self.favoriteGenres = Set(genres) }
                        if let pf = prefs.playFor { self.playFor = Set(pf) }
                        if let favs = prefs.favoriteGameIDs { self.favoriteGameIDs = favs }
                        if let goal = prefs.annualGamingGoal, goal > 0 { self.annualGamingGoal = goal }
                        if let at = prefs.avatarType, !at.isEmpty { self.avatarType = at }
                        if let tg = prefs.targetGameIDs { self.targetGameIDs = tg }
                        if let mood = prefs.playingMood, !mood.isEmpty { self.playingMood = mood }
                        if let bio = prefs.gamerBio { self.gamerBio = bio }
                        if let ps = prefs.playstyle { self.playstyle = Set(ps) }
                        if let gy = prefs.gotyByYear { self.gotyByYear = gy }
                        if let wg = prefs.wrappedGamesByYear { self.wrappedGamesByYear = wg }
                        if let wo = prefs.wrappedOrderByYear { self.wrappedOrderByYear = wo }
                        if let dismissedIDs = prefs.dismissedRecommendationIDs {
                            self.mergeRemoteDismissedRecommendations(ids: dismissedIDs, titles: prefs.dismissedRecommendationTitles)
                        }
                    }

                    UserDefaults.standard.set(self.username, forKey: currentKey(Keys.username, profileId: userId))
                    UserDefaults.standard.set(self.avatarType, forKey: currentKey(Keys.avatarType, profileId: userId))
                    UserDefaults.standard.set(self.age, forKey: currentKey(Keys.age, profileId: userId))
                    UserDefaults.standard.set(Array(self.platforms), forKey: currentKey(Keys.platforms, profileId: userId))
                    UserDefaults.standard.set(Array(self.favoriteGenres), forKey: currentKey(Keys.favoriteGenres, profileId: userId))
                    UserDefaults.standard.set(Array(self.playFor), forKey: currentKey(Keys.playFor, profileId: userId))
                    UserDefaults.standard.set(self.favoriteGameIDs, forKey: currentKey(Keys.favoriteGameIDs, profileId: userId))
                    UserDefaults.standard.set(self.annualGamingGoal, forKey: currentKey(Keys.annualGamingGoal, profileId: userId))
                    UserDefaults.standard.set(self.targetGameIDs, forKey: currentKey(Keys.targetGameIDs, profileId: userId))
                    UserDefaults.standard.set(self.playingMood, forKey: currentKey(Keys.playingMood, profileId: userId))
                    UserDefaults.standard.set(self.gamerBio, forKey: currentKey(Keys.gamerBio, profileId: userId))
                    UserDefaults.standard.set(Array(self.playstyle), forKey: currentKey(Keys.playstyle, profileId: userId))
                    UserDefaults.standard.set(self.gotyByYear, forKey: currentKey(Keys.gotyByYear, profileId: userId))
                    UserDefaults.standard.set(self.wrappedGamesByYear, forKey: currentKey(Keys.wrappedGamesByYear, profileId: userId))
                    UserDefaults.standard.set(self.wrappedOrderByYear, forKey: currentKey(Keys.wrappedOrderByYear, profileId: userId))
                    self.persistDismissedRecommendations(self.dismissedRecommendations, profileId: userId)
                    UserDefaults.standard.set(false, forKey: currentKey("profile.pendingSync", profileId: userId))
                    UserDefaults.standard.set(false, forKey: currentKey("profile.pendingSync"))
                    ProfileManager.shared.updateActiveProfile(name: self.username, avatarType: self.avatarType)
                }
            }
        } catch {
            print("⚠️ Error importing profile: \(error)")
        }
    }

    public func switchToProfile(id: UUID) {
        syncTask?.cancel()
        ProfileManager.shared.setActiveProfile(id: id)
        loadProfile(for: id)
        Task { [weak self] in
            await self?.syncWithRemote()
        }
    }

    private func buildPreferencesData() -> SupabaseSyncService.ProfilePreferencesData {
        SupabaseSyncService.ProfilePreferencesData(
            age: self.age,
            platforms: Array(self.platforms),
            favoriteGenres: Array(self.favoriteGenres),
            playFor: Array(self.playFor),
            favoriteGameIDs: self.favoriteGameIDs,
            annualGamingGoal: self.annualGamingGoal,
            avatarType: self.avatarType,
            targetGameIDs: self.targetGameIDs,
            playingMood: self.playingMood,
            gamerBio: self.gamerBio,
            playstyle: Array(self.playstyle),
            gotyByYear: self.gotyByYear,
            wrappedGamesByYear: self.wrappedGamesByYear,
            wrappedOrderByYear: self.wrappedOrderByYear,
            dismissedRecommendationIDs: self.dismissedRecommendations.map(\.igdbID),
            dismissedRecommendationTitles: Dictionary(
                self.dismissedRecommendations.map { (String($0.igdbID), $0.title) },
                uniquingKeysWith: { first, _ in first }
            )
        )
    }

    private func syncToRemote() {
        guard !isUpdatingFromRemote else { return }
        hasPendingProfileSync = true
        profileMutationVersion += 1
        let version = profileMutationVersion
        let userId = SupabaseAuthManager.shared.persistentUserId
        let pendingKey = currentKey("profile.pendingSync")
        let userPendingKey = currentKey("profile.pendingSync", profileId: userId)
        let uName = self.username
        let aType = self.avatarType
        let prefs = buildPreferencesData()

        syncTask?.cancel()
        syncTask = Task { [weak self] in
            try? await Task.sleep(nanoseconds: 150_000_000)
            if Task.isCancelled { return }
            guard let self = self else { return }
            do {
                try await SupabaseSyncService.shared.upsertProfile(
                    userId: userId,
                    username: uName,
                    avatarUrl: aType,
                    preferences: prefs
                )
                await MainActor.run {
                    if self.profileMutationVersion == version {
                        UserDefaults.standard.set(false, forKey: pendingKey)
                        UserDefaults.standard.set(false, forKey: userPendingKey)
                    }
                }
            } catch {
                // Kvar i pendingSync tills nästa synk
            }
        }
    }

    func syncWithRemote() async {
        let userId = await MainActor.run { SupabaseAuthManager.shared.persistentUserId }
        let pendingKey = await MainActor.run { self.currentKey("profile.pendingSync") }
        let userPendingKey = await MainActor.run { self.currentKey("profile.pendingSync", profileId: userId) }
        let isPending = UserDefaults.standard.bool(forKey: pendingKey) || UserDefaults.standard.bool(forKey: userPendingKey)

        if isPending {
            let (versionBeforePush, uName, aType, prefs) = await MainActor.run {
                self.syncTask?.cancel()
                return (self.profileMutationVersion, self.username, self.avatarType, self.buildPreferencesData())
            }
            do {
                try await SupabaseSyncService.shared.upsertProfile(
                    userId: userId,
                    username: uName,
                    avatarUrl: aType,
                    preferences: prefs
                )
                await MainActor.run {
                    if self.profileMutationVersion == versionBeforePush {
                        UserDefaults.standard.set(false, forKey: pendingKey)
                        UserDefaults.standard.set(false, forKey: userPendingKey)
                    }
                }
                return
            } catch {
                print("⚠️ ProfileStore pending push error: \(error)")
                return
            }
        }

        do {
            let versionBeforeFetch = await MainActor.run { self.profileMutationVersion }
            if let result = try await SupabaseSyncService.shared.fetchProfile(userId: userId) {
                await MainActor.run {
                    guard self.profileMutationVersion == versionBeforeFetch else { return }
                    self.isUpdatingFromRemote = true
                    defer { self.isUpdatingFromRemote = false }
                    if let u = result.username, !u.isEmpty {
                        self.username = u
                    }
                    if let a = result.avatarUrl, !a.isEmpty {
                        self.avatarType = a
                    }
                    if let prefs = result.preferences {
                        if let age = prefs.age, age > 0 { self.age = age }
                        if let plats = prefs.platforms { self.platforms = Set(plats) }
                        if let genres = prefs.favoriteGenres { self.favoriteGenres = Set(genres) }
                        if let pf = prefs.playFor { self.playFor = Set(pf) }
                        if let favs = prefs.favoriteGameIDs {
                            self.favoriteGameIDs = favs
                            UserDefaults.standard.set(favs, forKey: currentKey(Keys.favoriteGameIDs, profileId: userId))
                        }
                        if let goal = prefs.annualGamingGoal, goal > 0 {
                            self.annualGamingGoal = goal
                            UserDefaults.standard.set(goal, forKey: currentKey(Keys.annualGamingGoal, profileId: userId))
                        }
                        if let at = prefs.avatarType, !at.isEmpty { self.avatarType = at }
                        if let tg = prefs.targetGameIDs {
                            self.targetGameIDs = tg
                            UserDefaults.standard.set(tg, forKey: currentKey(Keys.targetGameIDs, profileId: userId))
                        }
                        if let mood = prefs.playingMood, !mood.isEmpty { self.playingMood = mood }
                        if let bio = prefs.gamerBio { self.gamerBio = bio }
                        if let ps = prefs.playstyle { self.playstyle = Set(ps) }
                        if let gy = prefs.gotyByYear {
                            self.gotyByYear = gy
                            UserDefaults.standard.set(gy, forKey: currentKey(Keys.gotyByYear, profileId: userId))
                        }
                        if let wg = prefs.wrappedGamesByYear {
                            self.wrappedGamesByYear = wg
                            UserDefaults.standard.set(wg, forKey: currentKey(Keys.wrappedGamesByYear, profileId: userId))
                        }
                        if let wo = prefs.wrappedOrderByYear {
                            self.wrappedOrderByYear = wo
                            UserDefaults.standard.set(wo, forKey: currentKey(Keys.wrappedOrderByYear, profileId: userId))
                        }
                        if let dismissedIDs = prefs.dismissedRecommendationIDs {
                            self.mergeRemoteDismissedRecommendations(ids: dismissedIDs, titles: prefs.dismissedRecommendationTitles)
                            self.persistDismissedRecommendations(self.dismissedRecommendations, profileId: userId)
                        }
                    }
                }
            } else {
                await MainActor.run {
                    self.syncToRemote()
                }
            }
        } catch {
            print("⚠️ ProfileStore syncWithRemote error: \(error)")
        }
    }

    func isTargetGoal(gameID: UUID) -> Bool {
        let str = gameID.uuidString.lowercased()
        return targetGameIDs.contains(where: { $0.lowercased() == str })
    }

    func toggleTargetGoal(gameID: UUID) {
        let str = gameID.uuidString.lowercased()
        if let idx = targetGameIDs.firstIndex(where: { $0.lowercased() == str }) {
            targetGameIDs.remove(at: idx)
        } else {
            // Begränsa till max 3 aktiva fokusmål
            if targetGameIDs.count >= 3 {
                targetGameIDs.removeFirst()
            }
            targetGameIDs.append(str)
        }
    }

    func removeTargetGoal(gameID: UUID) {
        let str = gameID.uuidString.lowercased()
        targetGameIDs.removeAll(where: { $0.lowercased() == str })
    }

    func addTargetGoal(gameID: UUID) {
        let str = gameID.uuidString.lowercased()
        guard !targetGameIDs.contains(where: { $0.lowercased() == str }) else { return }
        if targetGameIDs.count >= 3 {
            targetGameIDs.removeFirst()
        }
        targetGameIDs.append(str)
    }

    func reorderTargetGoals(from source: IndexSet, to destination: Int) {
        targetGameIDs.move(fromOffsets: source, toOffset: destination)
    }

    func toggle(_ platform: String) {
        if platforms.contains(platform) { platforms.remove(platform) } else { platforms.insert(platform) }
    }

    func toggleGenre(_ genre: String) {
        if favoriteGenres.contains(genre) {
            favoriteGenres.remove(genre)
        } else {
            favoriteGenres.insert(genre)
        }
    }

    func togglePlayFor(_ motive: String) {
        if playFor.contains(motive) {
            playFor.remove(motive)
        } else {
            playFor.insert(motive)
        }
    }

    func togglePlaystyle(_ style: String) {
        if playstyle.contains(style) {
            playstyle.remove(style)
        } else {
            playstyle.insert(style)
        }
    }

    func addFavoriteGame(id: String) {
        let lower = id.lowercased()
        guard !favoriteGameIDs.contains(where: { $0.lowercased() == lower }) else { return }
        guard favoriteGameIDs.count < 10 else { return }
        favoriteGameIDs.append(id)
    }

    func removeFavoriteGame(id: String, igdbID: Int? = nil) {
        let lower = id.lowercased()
        let igdbLower = igdbID.map { String($0).lowercased() }
        favoriteGameIDs.removeAll { entry in
            let e = entry.lowercased()
            if e == lower { return true }
            if let igdbLower, e == igdbLower { return true }
            return false
        }
    }
}
