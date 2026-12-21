//
//  ForYouEngine.swift
//  gameshelf
//
//  Created by Erik Uhlin on 2026-09-06.
//

import Foundation
import SwiftUI
import Combine

// MARK: - Spelkompassen Filter Types

enum CompassMood: String, CaseIterable, Identifiable, Sendable {
    case all = "Alla känslor"
    case storyRich = "Mysigt & Story"
    case highAction = "Action & Fart"
    case deepTactics = "Djup & Taktik"
    case chillingHorror = "Skräck & Atmosfär"
    case casualFun = "Avkopplande & Indie"

    var id: String { rawValue }

    var icon: String {
        switch self {
        case .all: return "sparkles"
        case .storyRich: return "book.closed.fill"
        case .highAction: return "flame.fill"
        case .deepTactics: return "brain.head.profile"
        case .chillingHorror: return "moon.stars.fill"
        case .casualFun: return "cup.and.saucer.fill"
        }
    }

    var igdbGenres: [String] {
        switch self {
        case .all:
            return []
        case .storyRich:
            return ["Role-playing (RPG)", "Adventure"]
        case .highAction:
            return ["Shooter", "Action", "Hack and slash/Beat 'em up"]
        case .deepTactics:
            return ["Strategy", "Role-playing (RPG)", "Simulator", "Tactical"]
        case .chillingHorror:
            return ["Horror"]
        case .casualFun:
            return ["Platform", "Puzzle", "Indie"]
        }
    }
}

enum CompassEra: String, CaseIterable, Identifiable, Sendable {
    case all = "Alla epoker"
    case era2020s = "2020 och framåt"
    case era2010s = "2010–2019"
    case era2000s = "2000–2009"
    case era90s = "90-talet & Retro"

    var id: String { rawValue }

    var icon: String {
        switch self {
        case .all: return "clock"
        case .era2020s: return "sparkles.tv"
        case .era2010s: return "play.desktopcomputer"
        case .era2000s: return "opticaldisc"
        case .era90s: return "gamecontroller"
        }
    }

    var yearRange: (start: Int?, end: Int?) {
        switch self {
        case .all: return (nil, nil)
        case .era2020s: return (2020, 2026)
        case .era2010s: return (2010, 2019)
        case .era2000s: return (2000, 2009)
        case .era90s: return (1985, 1999)
        }
    }
}

enum CompassPlaytime: String, CaseIterable, Identifiable, Sendable {
    case all = "Alla längder"
    case short = "< 10 tim"
    case medium = "10–25 tim"
    case long = "30+ tim"

    var id: String { rawValue }

    var icon: String {
        switch self {
        case .all: return "hourglass"
        case .short: return "hare.fill"
        case .medium: return "clock.fill"
        case .long: return "tortoise.fill"
        }
    }

    func matches(hours: Int) -> Bool {
        switch self {
        case .all: return true
        case .short: return hours > 0 && hours < 10
        case .medium: return hours >= 10 && hours <= 25
        case .long: return hours >= 30
        }
    }
}

struct CompassPlatformOption: Identifiable, Hashable, Sendable {
    let id: Int
    let name: String
    let icon: String

    static let allPlatforms: [CompassPlatformOption] = [
        CompassPlatformOption(id: 167, name: "PlayStation 5", icon: "playstation.logo"),
        CompassPlatformOption(id: 48, name: "PlayStation 4", icon: "playstation.logo"),
        CompassPlatformOption(id: 9, name: "PlayStation 3", icon: "playstation.logo"),
        CompassPlatformOption(id: 8, name: "PlayStation 2", icon: "playstation.logo"),
        CompassPlatformOption(id: 169, name: "Xbox Series X/S", icon: "xbox.logo"),
        CompassPlatformOption(id: 49, name: "Xbox One", icon: "xbox.logo"),
        CompassPlatformOption(id: 12, name: "Xbox 360", icon: "xbox.logo"),
        CompassPlatformOption(id: 130, name: "Nintendo Switch", icon: "gamecontroller"),
        CompassPlatformOption(id: 37, name: "Nintendo 3DS", icon: "gamecontroller"),
        CompassPlatformOption(id: 21, name: "GameCube", icon: "gamecontroller"),
        CompassPlatformOption(id: 6, name: "PC (Windows)", icon: "desktopcomputer"),
        CompassPlatformOption(id: 14, name: "Mac", icon: "laptopcomputer")
    ]
}

// MARK: - Models

enum ForYouSectionKind: Equatable {
    case spelDNA(focus: String)
    case referenceGame(slot: Int, game: Game)
    case studio(name: String)
    case topRated
    case playingMood(mood: String)
}

struct ForYouCuratedSection: Identifiable {
    let id: String
    var title: String
    var badge: String
    var icon: String
    var accentColor: Color
    var kind: ForYouSectionKind
    var games: [IGDBGame]
}

struct NostalgiaGameItem: Identifiable {
    var id: Int { game.id }
    let game: IGDBGame
    let nostalgiaReason: String
    let eraLabel: String
    let platformLabel: String
}

struct ForYouFingerprint: Sendable {
    let topGenres: [String]
    let favoriteGames: [Game]
    let topDevelopers: [String]
    let userPlatforms: [String]
    let userPlatformIDs: [Int]
    let spelDNA: SpelDNAProfile?
    let ownedIGDBIDs: Set<Int>
    let ownedTitles: Set<String>
    let ownedCanonicalTitles: Set<String>
    let dismissedIGDBIDs: Set<Int>
    let dismissedCanonicalTitles: Set<String>

    nonisolated func isAlreadyInLibraryOrEdition(_ game: IGDBGame, seenCanonicalTitles: Set<String> = []) -> Bool {
        if game.isDLC || game.isSpecialEditionOrBundle { return true }
        if ownedIGDBIDs.contains(game.id) { return true }
        if dismissedIGDBIDs.contains(game.id) { return true }
        if let parent = game.parentGame, ownedIGDBIDs.contains(parent) { return true }
        if let vParent = game.versionParent, ownedIGDBIDs.contains(vParent) { return true }

        let lower = game.name.lowercased().trimmingCharacters(in: .whitespacesAndNewlines)
        if ownedTitles.contains(lower) { return true }

        let canonical = IGDBGame.canonicalBaseTitle(game.name)
        if !canonical.isEmpty && (
            ownedCanonicalTitles.contains(canonical) ||
            dismissedCanonicalTitles.contains(canonical) ||
            seenCanonicalTitles.contains(canonical)
        ) {
            return true
        }
        return false
    }
}

struct CuratedRecommendation: Identifiable, Sendable {
    var id: Int { game.id }
    let game: IGDBGame
    let matchedReason: String
}

struct DismissedHomeEntry: Equatable {
    let recommendation: CuratedRecommendation
    let originalIndex: Int
    let backfilledID: Int?

    static func == (lhs: DismissedHomeEntry, rhs: DismissedHomeEntry) -> Bool {
        lhs.recommendation.game.id == rhs.recommendation.game.id &&
        lhs.recommendation.matchedReason == rhs.recommendation.matchedReason &&
        lhs.originalIndex == rhs.originalIndex &&
        lhs.backfilledID == rhs.backfilledID
    }
}

nonisolated struct CachedForYouPlatform: Codable, Equatable, Sendable {
    let id: Int
    let name: String
}

nonisolated struct CachedForYouGame: Codable, Equatable, Sendable {
    let id: Int
    let name: String
    let summary: String?
    let firstReleaseDate: Int?
    let coverImageID: String?
    let platforms: [CachedForYouPlatform]
    let genres: [String]
    let themes: [String]
    let developerName: String?
    let totalRating: Double?
    let totalRatingCount: Int?
    let hypes: Int?
    let collectionID: Int?
    let collectionName: String?
    let franchiseID: Int?
    let franchiseName: String?
    let category: Int?
    let gameType: Int?
    let parentGame: Int?
    let versionParent: Int?

    init(from game: IGDBGame) {
        self.id = game.id
        self.name = game.name
        self.summary = game.summary
        self.firstReleaseDate = game.firstReleaseDate
        self.coverImageID = game.cover?.imageId
        self.platforms = game.platforms?.map { CachedForYouPlatform(id: $0.id, name: $0.name) } ?? []
        self.genres = game.genres?.map(\.name) ?? []
        self.themes = game.themes?.map(\.name) ?? []
        self.developerName = game.involvedCompanies?.first(where: { $0.developer == true })?.company?.name
        self.totalRating = game.totalRating
        self.totalRatingCount = game.totalRatingCount
        self.hypes = game.hypes
        self.collectionID = game.collection?.id
        self.collectionName = game.collection?.name
        self.franchiseID = game.franchises?.first?.id
        self.franchiseName = game.franchises?.first?.name
        self.category = game.category
        self.gameType = game.gameType
        self.parentGame = game.parentGame
        self.versionParent = game.versionParent
    }

    func toIGDBGame() -> IGDBGame {
        let cover = coverImageID.map { IGDBImage(id: 0, imageId: $0) }
        let igdbPlatforms = platforms.isEmpty ? nil : platforms.map { IGDBPlatform(id: $0.id, name: $0.name) }
        let igdbGenres = genres.isEmpty ? nil : genres.enumerated().map { IGDBGenre(id: $0.offset, name: $0.element) }
        let igdbThemes = themes.isEmpty ? nil : themes.enumerated().map { IGDBNamedItem(id: $0.offset, name: $0.element) }
        let companies: [IGDBInvolvedCompany]? = developerName.map {
            [IGDBInvolvedCompany(company: IGDBNamedItem(id: 0, name: $0), developer: true, publisher: false)]
        }
        let col: IGDBCollection? = (collectionID != nil || collectionName != nil)
            ? IGDBCollection(id: collectionID ?? 0, name: collectionName, games: nil)
            : nil
        let frans: [IGDBFranchise]? = (franchiseID != nil || franchiseName != nil)
            ? [IGDBFranchise(id: franchiseID ?? 0, name: franchiseName, games: nil)]
            : nil

        return IGDBGame(
            id: id,
            name: name,
            summary: summary,
            firstReleaseDate: firstReleaseDate,
            cover: cover,
            platforms: igdbPlatforms,
            genres: igdbGenres,
            totalRating: totalRating,
            involvedCompanies: companies,
            collection: col,
            themes: igdbThemes,
            totalRatingCount: totalRatingCount,
            category: category,
            gameType: gameType,
            parentGame: parentGame,
            versionParent: versionParent,
            hypes: hypes,
            franchises: frans
        )
    }
}

nonisolated struct CachedCuratedRecommendation: Codable, Equatable, Sendable {
    let game: CachedForYouGame
    let matchedReason: String
}

nonisolated struct HomeForYouCachePayload: Codable, Equatable, Sendable {
    let visible: [CachedCuratedRecommendation]
    let reserve: [CachedCuratedRecommendation]
    let lastUpdatedAt: Date
    let rotationEpoch: Int
    let recentlyShownIDs: [Int]
    let platforms: [String]
    let libraryCount: Int
}

// MARK: - ForYouEngine

@MainActor
final class ForYouEngine: ObservableObject {
    static let shared = ForYouEngine()

    @Published var isLoading = false
    @Published var curatedSections: [ForYouCuratedSection] = []
    @Published var nostalgiaItems: [NostalgiaGameItem] = []
    @Published var compassResults: [IGDBGame] = []
    @Published var isLoadingCompass = false
    @Published var fingerprint: ForYouFingerprint? = nil

    // Persisterad veckocache för För dig (Startsida / LiveDiscoverySection)
    @Published var homeCuratedRecommendations: [CuratedRecommendation] = []
    @Published var isLoadingHomeRecommendations = false
    @Published var lastHomeUpdatedAt: Date? = nil
    private var homeReserveRecommendations: [CuratedRecommendation] = []
    private var homeRotationEpoch: Int = 0
    private var recentlyShownHomeIDs: [Int] = []
    private var lastHomeGameCount: Int = 0
    private var lastHomePlatforms: Set<String> = []
    private var cachedHomeProfileID: UUID? = nil

    var homeNextAutoRefreshDate: Date? {
        lastHomeUpdatedAt?.addingTimeInterval(ForYouRecommendationRanker.weeklyRefreshInterval)
    }

    var homeFreshnessSubtitle: String {
        guard let last = lastHomeUpdatedAt else {
            return "Uppdateras varje vecka"
        }
        let now = Date()
        let elapsed = max(0, now.timeIntervalSince(last))
        let updatedDays = Int(elapsed / 86_400)
        let updatedText: String
        if updatedDays == 0 {
            updatedText = "Uppdaterad idag"
        } else if updatedDays == 1 {
            updatedText = "Uppdaterad igår"
        } else {
            updatedText = "Uppdaterad för \(updatedDays) d sedan"
        }

        let remaining = max(0, ForYouRecommendationRanker.weeklyRefreshInterval - elapsed)
        let daysLeft = Int(ceil(remaining / 86_400))
        if remaining <= 0 {
            return "\(updatedText) • Uppdateras snart"
        } else if daysLeft <= 1 {
            return "\(updatedText) • Ny mix imorgon"
        } else {
            return "\(updatedText) • Ny mix om \(daysLeft) d"
        }
    }

    // Interaktiva valbara alternativ för första sidan
    @Published var selectedReferenceGame1: Game? = nil
    @Published var selectedReferenceGame2: Game? = nil
    @Published var selectedStudio: String? = nil
    @Published var selectedDNAFocus: String = "modern" // "modern", "highest_rated", "classic"
    @Published var availableReferenceGames: [Game] = []
    @Published var availableStudios: [String] = []

    private let fallbackStudios = [
        "Rockstar Games", "FromSoftware", "CD Projekt Red", "Naughty Dog",
        "Bethesda Game Studios", "Capcom", "Nintendo", "Remedy Entertainment",
        "Square Enix", "BioWare", "Insomniac Games", "Sony Interactive Entertainment", "Valve"
    ]

    private init() {}

    // MARK: - 1. Analysera användarens bibliotek & profil
    func buildFingerprint(games: [Game], profile: ProfileStore) -> ForYouFingerprint {
        let owned = games.filter { $0.isOwned }
        let ownedIGDBIDs = Set(games.compactMap(\.igdbID))
        let ownedTitles = Set(games.map { $0.title.lowercased().trimmingCharacters(in: .whitespacesAndNewlines) })
        let ownedCanonicalTitles = Set(games.map { IGDBGame.canonicalBaseTitle($0.title) }.filter { !$0.isEmpty })

        // Genre-frekvens
        var genreCounts: [String: Int] = [:]
        for g in owned {
            for genre in g.genres where !genre.isEmpty {
                genreCounts[genre, default: 0] += 1
            }
        }
        for favGenre in profile.favoriteGenres where !favGenre.isEmpty {
            genreCounts[favGenre, default: 0] += 5
        }
        let topGenres = genreCounts.sorted { $0.value > $1.value }.map(\.key)

        // Studio/utvecklar-frekvens
        var devCounts: [String: Int] = [:]
        for g in owned {
            let weight = (g.rating ?? 0) >= 8 ? 3 : 1
            for dev in g.developers where !dev.isEmpty {
                let cleanDev = dev.trimmingCharacters(in: .whitespacesAndNewlines)
                if cleanDev.lowercased() != "unknown" && cleanDev.count > 2 {
                    devCounts[cleanDev, default: 0] += weight
                }
            }
        }
        let topDevsFromLibrary = devCounts.sorted { $0.value > $1.value }.map(\.key)

        // Kombinera biblioteksstudios med kända kvalitetsstudios
        var combinedStudios: [String] = []
        for d in topDevsFromLibrary {
            if !combinedStudios.contains(d) { combinedStudios.append(d) }
        }
        for f in fallbackStudios {
            if !combinedStudios.contains(f) { combinedStudios.append(f) }
        }
        self.availableStudios = combinedStudios
        if self.selectedStudio == nil {
            self.selectedStudio = topDevsFromLibrary.first ?? fallbackStudios.first
        }

        // Valbara referensspel: Profilfavoriter först, därefter högst rankade i biblioteket
        var candidateGames: [Game] = []
        for favID in profile.favoriteGameIDs {
            let lower = favID.lowercased()
            if let match = owned.first(where: {
                $0.id.uuidString.lowercased() == lower ||
                ($0.igdbID != nil && String($0.igdbID!) == favID)
            }) {
                if !candidateGames.contains(where: { $0.id == match.id }) {
                    candidateGames.append(match)
                }
            }
        }
        let highRated = owned.filter { ($0.rating ?? 0) >= 8 && $0.igdbID != nil }.sorted { ($0.rating ?? 0) > ($1.rating ?? 0) }
        for hr in highRated {
            if !candidateGames.contains(where: { $0.id == hr.id }) {
                candidateGames.append(hr)
            }
        }
        let playingOrCompleted = owned.filter { ($0.status == .playing || $0.status == .completed) && $0.igdbID != nil }
        for pc in playingOrCompleted.prefix(10) {
            if !candidateGames.contains(where: { $0.id == pc.id }) {
                candidateGames.append(pc)
            }
        }
        self.availableReferenceGames = candidateGames

        if self.selectedReferenceGame1 == nil {
            self.selectedReferenceGame1 = candidateGames.first
        }
        if self.selectedReferenceGame2 == nil {
            self.selectedReferenceGame2 = candidateGames.count > 1 ? candidateGames[1] : nil
        }

        // Användarens plattformar
        let platforms = Array(profile.platforms.isEmpty ? PlatformMatcher.currentProfilePlatforms() : profile.platforms)
        var platformIDs: [Int] = []
        for p in platforms {
            let lower = p.lowercased()
            if lower.contains("playstation 5") || lower == "ps5" { platformIDs.append(167) }
            else if lower.contains("playstation 4") || lower == "ps4" { platformIDs.append(48) }
            else if lower.contains("playstation 3") || lower == "ps3" { platformIDs.append(9) }
            else if lower.contains("playstation 2") || lower == "ps2" { platformIDs.append(8) }
            else if lower.contains("xbox series") { platformIDs.append(169) }
            else if lower.contains("xbox one") { platformIDs.append(49) }
            else if lower.contains("xbox 360") { platformIDs.append(12) }
            else if lower.contains("switch") { platformIDs.append(130) }
            else if lower.contains("3ds") { platformIDs.append(37) }
            else if lower.contains("gamecube") { platformIDs.append(21) }
            else if lower.contains("mac") { platformIDs.append(14) }
            else if lower.contains("steam deck") || lower.contains("rog ally") || lower.contains("pc") || lower.contains("windows") { platformIDs.append(6) }
        }

        let spelDNA = SpelDNACalculator.calculate(games: games, playFor: profile.playFor)

        let fp = ForYouFingerprint(
            topGenres: topGenres,
            favoriteGames: candidateGames,
            topDevelopers: topDevsFromLibrary,
            userPlatforms: platforms,
            userPlatformIDs: Array(Set(platformIDs)),
            spelDNA: spelDNA,
            ownedIGDBIDs: ownedIGDBIDs,
            ownedTitles: ownedTitles,
            ownedCanonicalTitles: ownedCanonicalTitles,
            dismissedIGDBIDs: profile.dismissedRecommendationIDSet,
            dismissedCanonicalTitles: profile.dismissedRecommendationCanonicalTitles
        )
        self.fingerprint = fp
        return fp
    }

    // MARK: - 2. Ladda flik 1: Nya favoriter
    func loadPersonalizedRecommendations(games: [Game], profile: ProfileStore, forceReload: Bool = false) async {
        guard curatedSections.isEmpty || forceReload else { return }
        isLoading = true
        let fp = buildFingerprint(games: games, profile: profile)

        var sections: [ForYouCuratedSection] = []
        var seenGameIDs = Set<Int>()

        // Sektion A: Spel-DNA Rekommendation (Smart modern/hög kvalitet)
        if let dna = fp.spelDNA {
            let dnaGames = await fetchArchetypeGames(dna: dna, fp: fp, focus: selectedDNAFocus)
            if !dnaGames.isEmpty {
                for g in dnaGames { seenGameIDs.insert(g.id) }
                sections.append(ForYouCuratedSection(
                    id: "dna_\(dna.id)",
                    title: "För din arketyp: \(dna.title)",
                    badge: "Ditt Spel-DNA",
                    icon: dna.icon,
                    accentColor: dna.accentColor,
                    kind: .spelDNA(focus: selectedDNAFocus),
                    games: dnaGames
                ))
            }
        }

        // Sektion B: Referensspel 1 (T.ex. The Last of Us / Mafia II)
        if let ref1 = selectedReferenceGame1 {
            let similar1 = await fetchSmartSimilarGames(for: ref1, fp: fp, seenIDs: &seenGameIDs)
            if !similar1.isEmpty {
                let shortTitle = ref1.title.components(separatedBy: ":").first?.trimmingCharacters(in: .whitespaces) ?? ref1.title
                sections.append(ForYouCuratedSection(
                    id: "slot1_\(ref1.id.uuidString)",
                    title: "Eftersom du älskade \(shortTitle)",
                    badge: "Liknar din favorit",
                    icon: "heart.fill",
                    accentColor: Color.ds.brandRed,
                    kind: .referenceGame(slot: 1, game: ref1),
                    games: similar1
                ))
            }
        }

        // Sektion C: Referensspel 2 (T.ex. Kingdom Come / RDR2 / Baldur's Gate)
        if let ref2 = selectedReferenceGame2, ref2.id != selectedReferenceGame1?.id {
            let similar2 = await fetchSmartSimilarGames(for: ref2, fp: fp, seenIDs: &seenGameIDs)
            if !similar2.isEmpty {
                let shortTitle = ref2.title.components(separatedBy: ":").first?.trimmingCharacters(in: .whitespaces) ?? ref2.title
                sections.append(ForYouCuratedSection(
                    id: "slot2_\(ref2.id.uuidString)",
                    title: "Eftersom du älskade \(shortTitle)",
                    badge: "Liknar din favorit",
                    icon: "heart.fill",
                    accentColor: Color.ds.brandRed,
                    kind: .referenceGame(slot: 2, game: ref2),
                    games: similar2
                ))
            }
        }

        // Sektion D: Studio i fokus
        let studioName = selectedStudio ?? fp.topDevelopers.first ?? "Rockstar Games"
        let studioGames = await fetchStudioGames(studio: studioName, fp: fp, seenIDs: &seenGameIDs)
        if !studioGames.isEmpty {
            sections.append(ForYouCuratedSection(
                id: "studio_\(studioName)",
                title: "Mästerverk från \(studioName)",
                badge: "Studio i fokus",
                icon: "sparkles",
                accentColor: .orange,
                kind: .studio(name: studioName),
                games: studioGames
            ))
        }

        // Sektion E: Topprankade pärlor i dina favoritgenrer
        let mainGenres = Array(fp.topGenres.prefix(2))
        if !mainGenres.isEmpty {
            if let topRanked = try? await IGDBService.shared.discoverGames(
                startYear: 2012,
                genres: mainGenres,
                minRating: 82,
                sortOption: .popularity,
                limit: 12
            ) {
                let filtered = topRanked.filter {
                    !fp.isAlreadyInLibraryOrEdition($0) &&
                    !seenGameIDs.contains($0.id)
                }
                if !filtered.isEmpty {
                    sections.append(ForYouCuratedSection(
                        id: "top_rated_genre",
                        title: "Kritiskt hyllade pärlor",
                        badge: "Toppbetyg",
                        icon: "star.fill",
                        accentColor: .yellow,
                        kind: .topRated,
                        games: filtered
                    ))
                }
            }
        }

        // Sektion: Dagens Vibe (om profilen har ett aktivt spelhumör)
        if !profile.playingMood.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty {
            let mood = profile.playingMood.trimmingCharacters(in: .whitespacesAndNewlines)
            let moodGames = await fetchMoodGames(mood: mood, fp: fp, seenIDs: &seenGameIDs)
            if !moodGames.isEmpty {
                let cleanTitle = mood.components(separatedBy: " ").dropFirst().joined(separator: " ")
                sections.append(ForYouCuratedSection(
                    id: "mood_\(mood)",
                    title: cleanTitle.isEmpty ? mood : cleanTitle,
                    badge: "Dagens Vibe",
                    icon: moodIcon(for: mood),
                    accentColor: .teal,
                    kind: .playingMood(mood: mood),
                    games: moodGames
                ))
            }
        }

        self.curatedSections = sections
        self.isLoading = false
    }

    // MARK: - 3. Interaktiva uppdateringar av sektioner

    /// Byter referensspel för slot 1 eller 2 och uppdaterar sektionen direkt
    func changeReferenceGame(slot: Int, newGame: Game) async {
        guard let fp = fingerprint else { return }
        if slot == 1 {
            self.selectedReferenceGame1 = newGame
        } else {
            self.selectedReferenceGame2 = newGame
        }

        var seenIDs = Set<Int>()
        for sec in curatedSections {
            if case .referenceGame(let s, _) = sec.kind, s == slot { continue }
            for g in sec.games { seenIDs.insert(g.id) }
        }

        let newGames = await fetchSmartSimilarGames(for: newGame, fp: fp, seenIDs: &seenIDs)
        let shortTitle = newGame.title.components(separatedBy: ":").first?.trimmingCharacters(in: .whitespaces) ?? newGame.title

        withAnimation {
            if let idx = curatedSections.firstIndex(where: {
                if case .referenceGame(let s, _) = $0.kind { return s == slot }
                return false
            }) {
                curatedSections[idx].title = "Eftersom du älskade \(shortTitle)"
                curatedSections[idx].kind = .referenceGame(slot: slot, game: newGame)
                curatedSections[idx].games = newGames
            }
        }
    }

    /// Byter studio i fokus och uppdaterar sektionen direkt
    func changeStudio(newStudio: String) async {
        guard let fp = fingerprint else { return }
        self.selectedStudio = newStudio

        var seenIDs = Set<Int>()
        for sec in curatedSections {
            if case .studio = sec.kind { continue }
            for g in sec.games { seenIDs.insert(g.id) }
        }

        let newGames = await fetchStudioGames(studio: newStudio, fp: fp, seenIDs: &seenIDs)

        withAnimation {
            if let idx = curatedSections.firstIndex(where: {
                if case .studio = $0.kind { return true }
                return false
            }) {
                curatedSections[idx].title = "Mästerverk från \(newStudio)"
                curatedSections[idx].kind = .studio(name: newStudio)
                curatedSections[idx].games = newGames
            }
        }
    }

    /// Byter Spel-DNA fokus och uppdaterar sektionen direkt
    func changeDNAFocus(newFocus: String) async {
        guard let fp = fingerprint, let dna = fp.spelDNA else { return }
        self.selectedDNAFocus = newFocus

        let newGames = await fetchArchetypeGames(dna: dna, fp: fp, focus: newFocus)

        withAnimation {
            if let idx = curatedSections.firstIndex(where: {
                if case .spelDNA = $0.kind { return true }
                return false
            }) {
                curatedSections[idx].kind = .spelDNA(focus: newFocus)
                curatedSections[idx].games = newGames
            }
        }
    }

    // MARK: - 4. Smarta Relevans- & Kvalitetsmotorer

    /// Hämtar liknande spel med kvalitetsspärr + smart genrekontroll + automatisk påfyllnad
    private func fetchSmartSimilarGames(for game: Game, fp: ForYouFingerprint, seenIDs: inout Set<Int>) async -> [IGDBGame] {
        var results: [IGDBGame] = []
        var seenCanonicals = Set<String>()
        let refGenres = Set(game.genres.map { $0.lowercased().trimmingCharacters(in: .whitespacesAndNewlines) })

        // Steg 1: Officiella IGDB similar_games med betyg >= 70 och genreöverlapp
        if let igdbID = game.igdbID {
            if let similar = try? await IGDBService.shared.fetchSimilarGames(forGameID: igdbID, limit: 14) {
                for g in similar {
                    guard !fp.isAlreadyInLibraryOrEdition(g, seenCanonicalTitles: seenCanonicals),
                          !seenIDs.contains(g.id) else { continue }

                    // Kasta bort spel med lågt betyg
                    if let r = g.totalRating, r < 70 { continue }

                    // Filtrera bort irrelevanta skräp-/memespel som saknar genreöverlapp (t.ex. Dude Simulator vs Kingdom Come)
                    let simGenres = Set(g.genres?.map { $0.name.lowercased().trimmingCharacters(in: .whitespacesAndNewlines) } ?? [])
                    if !refGenres.isEmpty && !simGenres.isEmpty && refGenres.isDisjoint(with: simGenres) {
                        continue
                    }

                    results.append(g)
                    seenIDs.insert(g.id)
                    let canonical = IGDBGame.canonicalBaseTitle(g.name)
                    if !canonical.isEmpty { seenCanonicals.insert(canonical) }
                }
            }
        }

        // Steg 2: Komplettera med hyllade spel från samma genre så att hyllan alltid blir fylld med 10-14 starka titlar
        if results.count < 10, let mainGenre = game.genres.first {
            if let genrePicks = try? await IGDBService.shared.discoverGames(
                startYear: 2012,
                genres: [mainGenre],
                minRating: 76,
                sortOption: .popularity,
                limit: 16
            ) {
                for g in genrePicks {
                    guard !fp.isAlreadyInLibraryOrEdition(g, seenCanonicalTitles: seenCanonicals),
                          !seenIDs.contains(g.id) else { continue }
                    results.append(g)
                    seenIDs.insert(g.id)
                    let canonical = IGDBGame.canonicalBaseTitle(g.name)
                    if !canonical.isEmpty { seenCanonicals.insert(canonical) }
                    if results.count >= 14 { break }
                }
            }
        }

        return Array(results.prefix(14))
    }

    /// Hämtar spel för användarens arketyp utan att blanda in 90-tals retro eller obskyra moddar
    private func fetchArchetypeGames(dna: SpelDNAProfile, fp: ForYouFingerprint, focus: String) async -> [IGDBGame] {
        let dnaGenres = extractGenresForArchetype(dna.archetypeID, fallback: fp.topGenres)

        let startYear: Int?
        let endYear: Int?
        let sort: DiscoverSortOption
        let minRating: Int

        switch focus {
        case "highest_rated":
            startYear = 2008
            endYear = nil
            sort = .rating
            minRating = 84
        case "classic":
            startYear = 1998
            endYear = 2014
            sort = .popularity
            minRating = 80
        default: // "modern"
            startYear = 2014
            endYear = nil
            sort = .popularity
            minRating = 76
        }

        if let games = try? await IGDBService.shared.discoverGames(
            startYear: startYear,
            endYear: endYear,
            genres: dnaGenres,
            minRating: minRating,
            sortOption: sort,
            limit: 16
        ) {
            var seenCanonicals = Set<String>()
            var filtered: [IGDBGame] = []
            for g in games {
                guard !fp.isAlreadyInLibraryOrEdition(g, seenCanonicalTitles: seenCanonicals) else { continue }
                let canonical = IGDBGame.canonicalBaseTitle(g.name)
                if !canonical.isEmpty { seenCanonicals.insert(canonical) }
                filtered.append(g)
            }
            return filtered
        }
        return []
    }

    /// Hämtar hyllade spel från vald studio
    private func fetchStudioGames(studio: String, fp: ForYouFingerprint, seenIDs: inout Set<Int>) async -> [IGDBGame] {
        if let devGames = try? await IGDBService.shared.discoverGames(
            startYear: 2000,
            developer: studio,
            minRating: 72,
            sortOption: .popularity,
            limit: 12
        ) {
            var items: [IGDBGame] = []
            var seenCanonicals = Set<String>()
            for g in devGames {
                guard !fp.isAlreadyInLibraryOrEdition(g, seenCanonicalTitles: seenCanonicals),
                      !seenIDs.contains(g.id) else { continue }
                items.append(g)
                seenIDs.insert(g.id)
                let canonical = IGDBGame.canonicalBaseTitle(g.name)
                if !canonical.isEmpty { seenCanonicals.insert(canonical) }
            }
            return items
        }
        return []
    }

    /// Hämtar spel som matchar profilens aktuella Spelhumör & Vibe
    private func fetchMoodGames(mood: String, fp: ForYouFingerprint, seenIDs: inout Set<Int>) async -> [IGDBGame] {
        let genres: [String]
        let minRating: Int
        let startYear: Int?

        let lower = mood.lowercased()
        if lower.contains("utforska") {
            genres = ["Adventure", "Role-playing (RPG)"]
            minRating = 75
            startYear = 2015
        } else if lower.contains("mysigt") || lower.contains("avkopplande") {
            genres = ["Puzzle", "Simulator", "Indie", "Adventure"]
            minRating = 74
            startYear = 2016
        } else if lower.contains("boss") || lower.contains("brutal") {
            genres = ["Action", "Hack and slash/Beat 'em up", "Role-playing (RPG)"]
            minRating = 76
            startYear = 2015
        } else if lower.contains("story") || lower.contains("lore") {
            genres = ["Role-playing (RPG)", "Adventure"]
            minRating = 78
            startYear = 2014
        } else if lower.contains("action") || lower.contains("tempo") || lower.contains("snabb") {
            genres = ["Action", "Shooter", "Fighting"]
            minRating = 75
            startYear = 2017
        } else if lower.contains("taktik") || lower.contains("hjärngympa") {
            genres = ["Strategy", "Tactical", "Puzzle"]
            minRating = 75
            startYear = 2015
        } else if lower.contains("nostalgi") || lower.contains("retro") {
            genres = ["Platform", "Arcade", "Adventure"]
            minRating = 75
            startYear = 1995
        } else {
            genres = Array(fp.topGenres.prefix(2))
            minRating = 75
            startYear = 2015
        }

        if let results = try? await IGDBService.shared.discoverGames(
            startYear: startYear,
            platformIDs: fp.userPlatformIDs,
            genres: genres,
            minRating: minRating,
            sortOption: .popularity,
            limit: 16
        ) {
            var items: [IGDBGame] = []
            var seenCanonicals = Set<String>()
            for g in results {
                guard !fp.isAlreadyInLibraryOrEdition(g, seenCanonicalTitles: seenCanonicals),
                      !seenIDs.contains(g.id) else { continue }
                items.append(g)
                seenIDs.insert(g.id)
                let canonical = IGDBGame.canonicalBaseTitle(g.name)
                if !canonical.isEmpty { seenCanonicals.insert(canonical) }
                if items.count >= 12 { break }
            }
            return items
        }
        return []
    }

    private func moodIcon(for mood: String) -> String {
        let lower = mood.lowercased()
        if lower.contains("utforska") { return "safari.fill" }
        if lower.contains("mysigt") { return "cup.and.saucer.fill" }
        if lower.contains("boss") { return "shield.lefthalf.filled" }
        if lower.contains("story") { return "book.closed.fill" }
        if lower.contains("action") || lower.contains("tempo") { return "bolt.fill" }
        if lower.contains("taktik") { return "brain.head.profile" }
        if lower.contains("nostalgi") { return "clock.arrow.circlepath" }
        return "sparkles"
    }

    // MARK: - 4b. Startsida: Kurerade rekommendationer för 'För dig' med persistent veckocache, batchad hämtning & rotation
    private func homeCacheKey(for profileID: UUID) -> String {
        "forYou.homeCache.v2_\(profileID.uuidString)"
    }

    private func hydrateHomeCacheIfNeeded(for profileID: UUID) {
        if cachedHomeProfileID != profileID {
            cachedHomeProfileID = profileID
            homeCuratedRecommendations = []
            homeReserveRecommendations = []
            lastHomeUpdatedAt = nil
            homeRotationEpoch = 0
            recentlyShownHomeIDs = []
            lastHomeGameCount = 0
            lastHomePlatforms = []
        }
        guard homeCuratedRecommendations.isEmpty && lastHomeUpdatedAt == nil else { return }
        guard let data = UserDefaults.standard.data(forKey: homeCacheKey(for: profileID)),
              let payload = try? JSONDecoder().decode(HomeForYouCachePayload.self, from: data) else {
            return
        }
        self.homeCuratedRecommendations = payload.visible.map {
            CuratedRecommendation(game: $0.game.toIGDBGame(), matchedReason: $0.matchedReason)
        }
        self.homeReserveRecommendations = payload.reserve.map {
            CuratedRecommendation(game: $0.game.toIGDBGame(), matchedReason: $0.matchedReason)
        }
        self.lastHomeUpdatedAt = payload.lastUpdatedAt
        self.homeRotationEpoch = payload.rotationEpoch
        self.recentlyShownHomeIDs = payload.recentlyShownIDs
        self.lastHomePlatforms = Set(payload.platforms)
        self.lastHomeGameCount = payload.libraryCount
    }

    private func persistHomeCache(for profileID: UUID) {
        guard let lastUpdatedAt = lastHomeUpdatedAt else { return }
        let payload = HomeForYouCachePayload(
            visible: homeCuratedRecommendations.map {
                CachedCuratedRecommendation(game: CachedForYouGame(from: $0.game), matchedReason: $0.matchedReason)
            },
            reserve: homeReserveRecommendations.map {
                CachedCuratedRecommendation(game: CachedForYouGame(from: $0.game), matchedReason: $0.matchedReason)
            },
            lastUpdatedAt: lastUpdatedAt,
            rotationEpoch: homeRotationEpoch,
            recentlyShownIDs: recentlyShownHomeIDs,
            platforms: Array(lastHomePlatforms).sorted(),
            libraryCount: lastHomeGameCount
        )
        if let data = try? JSONEncoder().encode(payload) {
            UserDefaults.standard.set(data, forKey: homeCacheKey(for: profileID))
        }
    }

    private func isUnavailable(_ game: IGDBGame, libraryIDs: Set<Int>, libraryTitles: Set<String>, libraryCanonicals: Set<String>, dismissedIDs: Set<Int>, dismissedCanonicals: Set<String>) -> Bool {
        if libraryIDs.contains(game.id) || dismissedIDs.contains(game.id) { return true }
        if let parent = game.parentGame, libraryIDs.contains(parent) { return true }
        if let vParent = game.versionParent, libraryIDs.contains(vParent) { return true }
        let lower = game.name.lowercased().trimmingCharacters(in: .whitespacesAndNewlines)
        if libraryTitles.contains(lower) { return true }
        let canonical = IGDBGame.canonicalBaseTitle(game.name)
        if !canonical.isEmpty && (libraryCanonicals.contains(canonical) || dismissedCanonicals.contains(canonical)) {
            return true
        }
        return false
    }

    @discardableResult
    private func pruneAndBackfill(games: [Game], profile: ProfileStore, targetCount: Int = 16) -> Bool {
        let libraryIDs = Set(games.compactMap(\.igdbID))
        let libraryTitles = Set(games.map { $0.title.lowercased().trimmingCharacters(in: .whitespacesAndNewlines) })
        let libraryCanonicals = Set(games.map { IGDBGame.canonicalBaseTitle($0.title) }.filter { !$0.isEmpty })
        let dismissedIDs = profile.dismissedRecommendationIDSet
        let dismissedCanonicals = profile.dismissedRecommendationCanonicalTitles

        let beforeVisible = homeCuratedRecommendations.map(\.game.id)
        let beforeReserve = homeReserveRecommendations.map(\.game.id)

        var seenVisibleIDs = Set<Int>()
        var seenVisibleCanonicals = Set<String>()
        var filteredVisible: [CuratedRecommendation] = []
        for item in homeCuratedRecommendations {
            guard !isUnavailable(item.game, libraryIDs: libraryIDs, libraryTitles: libraryTitles, libraryCanonicals: libraryCanonicals, dismissedIDs: dismissedIDs, dismissedCanonicals: dismissedCanonicals) else {
                continue
            }
            let canonical = IGDBGame.canonicalBaseTitle(item.game.name)
            if seenVisibleIDs.contains(item.game.id) || (!canonical.isEmpty && seenVisibleCanonicals.contains(canonical)) {
                continue
            }
            seenVisibleIDs.insert(item.game.id)
            if !canonical.isEmpty { seenVisibleCanonicals.insert(canonical) }
            filteredVisible.append(item)
        }

        var filteredReserve: [CuratedRecommendation] = []
        for item in homeReserveRecommendations {
            guard !isUnavailable(item.game, libraryIDs: libraryIDs, libraryTitles: libraryTitles, libraryCanonicals: libraryCanonicals, dismissedIDs: dismissedIDs, dismissedCanonicals: dismissedCanonicals) else {
                continue
            }
            let canonical = IGDBGame.canonicalBaseTitle(item.game.name)
            if seenVisibleIDs.contains(item.game.id) || (!canonical.isEmpty && seenVisibleCanonicals.contains(canonical)) {
                continue
            }
            filteredReserve.append(item)
        }

        // Fyll på upp till targetCount från reservpoolen (prioritera unika franchises)
        var usedFranchises = Set(filteredVisible.compactMap { franchiseKey(for: $0.game)?.lowercased() })
        while filteredVisible.count < targetCount && !filteredReserve.isEmpty {
            let pickIdx = filteredReserve.firstIndex { item in
                guard let fk = franchiseKey(for: item.game)?.lowercased() else { return true }
                return !usedFranchises.contains(fk)
            } ?? 0
            let next = filteredReserve.remove(at: pickIdx)
            let canonical = IGDBGame.canonicalBaseTitle(next.game.name)
            if !seenVisibleIDs.contains(next.game.id) && (canonical.isEmpty || !seenVisibleCanonicals.contains(canonical)) {
                seenVisibleIDs.insert(next.game.id)
                if !canonical.isEmpty { seenVisibleCanonicals.insert(canonical) }
                if let fk = franchiseKey(for: next.game)?.lowercased() {
                    usedFranchises.insert(fk)
                }
                filteredVisible.append(next)
            }
        }

        let changed = (beforeVisible != filteredVisible.map(\.game.id)) || (beforeReserve != filteredReserve.map(\.game.id))
        if changed {
            homeCuratedRecommendations = filteredVisible
            homeReserveRecommendations = filteredReserve
        }
        return changed
    }

    func pruneUnavailableHomeRecommendations(games: [Game], profile: ProfileStore) {
        let profileID = ProfileManager.shared.activeProfileId
        hydrateHomeCacheIfNeeded(for: profileID)
        if pruneAndBackfill(games: games, profile: profile) {
            persistHomeCache(for: profileID)
        }
    }

    @discardableResult
    func dismissRecommendation(game: IGDBGame, profile: ProfileStore) -> DismissedHomeEntry? {
        let profileID = ProfileManager.shared.activeProfileId
        hydrateHomeCacheIfNeeded(for: profileID)

        let canonical = IGDBGame.canonicalBaseTitle(game.name)
        var removedEntry: DismissedHomeEntry? = nil

        if let idx = homeCuratedRecommendations.firstIndex(where: { $0.game.id == game.id }) {
            let removed = homeCuratedRecommendations.remove(at: idx)
            var backfilledID: Int? = nil

            let usedFranchises = Set(homeCuratedRecommendations.compactMap { franchiseKey(for: $0.game)?.lowercased() })
            if !homeReserveRecommendations.isEmpty {
                let pickIdx = homeReserveRecommendations.firstIndex { item in
                    let itemCanon = IGDBGame.canonicalBaseTitle(item.game.name)
                    if item.game.id == game.id || (!canonical.isEmpty && itemCanon == canonical) {
                        return false
                    }
                    guard let fk = franchiseKey(for: item.game)?.lowercased() else { return true }
                    return !usedFranchises.contains(fk)
                } ?? homeReserveRecommendations.firstIndex { item in
                    let itemCanon = IGDBGame.canonicalBaseTitle(item.game.name)
                    return item.game.id != game.id && (canonical.isEmpty || itemCanon != canonical)
                }

                if let pickIdx {
                    let replacement = homeReserveRecommendations.remove(at: pickIdx)
                    homeCuratedRecommendations.append(replacement)
                    backfilledID = replacement.game.id
                }
            }
            removedEntry = DismissedHomeEntry(
                recommendation: removed,
                originalIndex: idx,
                backfilledID: backfilledID
            )
        }

        // Ta bort från reservpoolen, Spel-DNA-sektioner, Spelkompassen & Nostalgi
        homeReserveRecommendations.removeAll { item in
            item.game.id == game.id || (!canonical.isEmpty && IGDBGame.canonicalBaseTitle(item.game.name) == canonical)
        }
        curatedSections = curatedSections.compactMap { section in
            var copy = section
            copy.games.removeAll { g in
                g.id == game.id || (!canonical.isEmpty && IGDBGame.canonicalBaseTitle(g.name) == canonical)
            }
            return copy.games.isEmpty ? nil : copy
        }
        compassResults.removeAll { g in
            g.id == game.id || (!canonical.isEmpty && IGDBGame.canonicalBaseTitle(g.name) == canonical)
        }
        nostalgiaItems.removeAll { item in
            item.game.id == game.id || (!canonical.isEmpty && IGDBGame.canonicalBaseTitle(item.game.name) == canonical)
        }

        // Spara persistent i profilen (synkas via Supabase JSON)
        profile.dismissRecommendation(
            igdbID: game.id,
            title: game.name,
            coverImageID: game.cover?.imageId
        )

        persistHomeCache(for: profileID)
        return removedEntry
    }

    func undoDismissRecommendation(_ entry: DismissedHomeEntry, profile: ProfileStore) {
        let profileID = ProfileManager.shared.activeProfileId
        hydrateHomeCacheIfNeeded(for: profileID)

        profile.restoreDismissedRecommendation(igdbID: entry.recommendation.game.id)

        if let backfilledID = entry.backfilledID,
           let bfIdx = homeCuratedRecommendations.firstIndex(where: { $0.game.id == backfilledID }) {
            let movedBack = homeCuratedRecommendations.remove(at: bfIdx)
            if !homeReserveRecommendations.contains(where: { $0.game.id == movedBack.game.id }) {
                homeReserveRecommendations.insert(movedBack, at: 0)
            }
        }

        if !homeCuratedRecommendations.contains(where: { $0.game.id == entry.recommendation.game.id }) {
            let safeIndex = min(max(0, entry.originalIndex), homeCuratedRecommendations.count)
            homeCuratedRecommendations.insert(entry.recommendation, at: safeIndex)
        }

        persistHomeCache(for: profileID)
    }

    private func franchiseKey(for game: IGDBGame) -> String? {
        if let colID = game.collection?.id, colID > 0 { return "col_\(colID)" }
        if let colName = game.collection?.name, !colName.isEmpty { return "col_\(colName.lowercased())" }
        if let franID = game.franchises?.first?.id, franID > 0 { return "fran_\(franID)" }
        if let franName = game.franchises?.first?.name, !franName.isEmpty { return "fran_\(franName.lowercased())" }
        return nil
    }

    private func moodQueryConfig(for mood: String, fallbackGenres: [String]) -> (genres: [String], shortTitle: String, minRating: Int, startYear: Int) {
        let trimmed = mood.trimmingCharacters(in: .whitespacesAndNewlines)
        let lower = trimmed.lowercased()
        if lower.contains("utforska") {
            return (["Adventure", "Role-playing (RPG)"], "Utforska", 75, 2015)
        } else if lower.contains("mysigt") || lower.contains("avkopplande") {
            return (["Puzzle", "Simulator", "Indie", "Adventure"], "Mysigt", 74, 2015)
        } else if lower.contains("boss") || lower.contains("brutal") {
            return (["Action", "Hack and slash/Beat 'em up", "Role-playing (RPG)"], "Utmaning", 76, 2015)
        } else if lower.contains("story") || lower.contains("lore") {
            return (["Role-playing (RPG)", "Adventure"], "Story", 78, 2015)
        } else if lower.contains("action") || lower.contains("tempo") || lower.contains("snabb") {
            return (["Action", "Shooter", "Fighting"], "Action", 75, 2016)
        } else if lower.contains("taktik") || lower.contains("hjärngympa") {
            return (["Strategy", "Tactical", "Puzzle"], "Taktik", 75, 2015)
        } else if lower.contains("nostalgi") || lower.contains("retro") {
            return (["Platform", "Arcade", "Adventure"], "Nostalgi", 75, 2015)
        } else {
            let parts = trimmed.components(separatedBy: " ")
            let short = parts.count > 1 ? parts.dropFirst().joined(separator: " ") : trimmed
            return (fallbackGenres.isEmpty ? ["Action", "Role-playing (RPG)"] : Array(fallbackGenres.prefix(2)), short, 75, 2015)
        }
    }

    func loadHomeCuratedRecommendations(
        games: [Game],
        profile: ProfileStore,
        forceReload: Bool = false,
        advanceRotation: Bool = false
    ) async {
        let profileID = ProfileManager.shared.activeProfileId
        hydrateHomeCacheIfNeeded(for: profileID)

        let didPrune = pruneAndBackfill(games: games, profile: profile)
        let currentPlatforms = profile.platforms
        let libraryCount = games.count
        let now = Date()

        let timerExpired: Bool = {
            guard let last = lastHomeUpdatedAt else { return false }
            return now.timeIntervalSince(last) >= ForYouRecommendationRanker.weeklyRefreshInterval
        }()

        let shouldFetch = forceReload || ForYouRecommendationRanker.shouldRefresh(
            lastUpdatedAt: lastHomeUpdatedAt,
            now: now,
            visibleCount: homeCuratedRecommendations.count,
            cachedPlatforms: lastHomePlatforms,
            currentPlatforms: currentPlatforms,
            cachedLibraryCount: lastHomeGameCount,
            currentLibraryCount: libraryCount
        )

        if !shouldFetch {
            if didPrune {
                persistHomeCache(for: profileID)
            }
            return
        }

        isLoadingHomeRecommendations = true
        defer { isLoadingHomeRecommendations = false }

        let shouldRotate = advanceRotation || timerExpired
        if shouldRotate && !homeCuratedRecommendations.isEmpty {
            let currentIDs = homeCuratedRecommendations.map(\.game.id)
            var mergedHistory = recentlyShownHomeIDs.filter { !currentIDs.contains($0) }
            mergedHistory.append(contentsOf: currentIDs)
            if mergedHistory.count > 48 {
                mergedHistory = Array(mergedHistory.suffix(48))
            }
            recentlyShownHomeIDs = mergedHistory
            homeRotationEpoch += 1
        }
        let activeEpoch = homeRotationEpoch
        let recentIDSet = Set(recentlyShownHomeIDs)

        let libraryTitles = Set(games.map { $0.title.lowercased().trimmingCharacters(in: .whitespacesAndNewlines) })
        let libraryCanonicalTitles = Set(games.map { IGDBGame.canonicalBaseTitle($0.title) }.filter { !$0.isEmpty })
        let libraryIDs = Set(games.compactMap { $0.igdbID })
        let dismissedIDs = profile.dismissedRecommendationIDSet
        let dismissedCanonicalTitles = profile.dismissedRecommendationCanonicalTitles

        // Bestäm användarens aktiva plattformar
        let rawUserPlatforms = profile.platforms.isEmpty ? PlatformMatcher.currentProfilePlatforms() : profile.platforms
        var effectivePlatforms = rawUserPlatforms
        if effectivePlatforms.isEmpty {
            let libraryPlats = Set(games.flatMap(\.platforms).filter { !$0.isEmpty })
            if !libraryPlats.isEmpty {
                effectivePlatforms = libraryPlats
            } else {
                effectivePlatforms = ["PlayStation 5", "Xbox Series X|S", "Nintendo Switch", "PC / Windows"]
            }
        }

        let userPlatformIDs = Set(PlatformMatcher.igdbPlatformIDs(for: effectivePlatforms))
        let platformIDList = Array(userPlatformIDs)

        let hasModernPlatform = effectivePlatforms.contains { p in
            let lower = p.lowercased()
            return lower.contains("playstation 5") || lower.contains("ps5") ||
                   lower.contains("playstation 4") || lower.contains("ps4") ||
                   lower.contains("xbox series") || lower.contains("xbox one") ||
                   lower.contains("switch") || lower.contains("pc") ||
                   lower.contains("windows") || lower.contains("steam") ||
                   lower.contains("mac") || lower.contains("vr") ||
                   lower.contains("mobil") || lower.contains("ipad")
        }

        // Exkludera övergivna spel med lågt betyg från att styra rekommendationerna
        let positiveGames = games.filter { g in
            guard g.isOwned else { return false }
            if g.status == .abandoned && (g.rating ?? 0) < 7 {
                return false
            }
            return true
        }

        // Genre- & utvecklaraffinitet från profil + bibliotek
        var genreAffinity: [String: Double] = [:]
        for favGenre in profile.favoriteGenres where !favGenre.isEmpty {
            for mapped in ForYouGenreMapper.toIGDBGenres(favGenre) {
                genreAffinity[mapped, default: 0] += 4.5
            }
        }
        for g in positiveGames {
            let ratingWeight: Double = (g.rating ?? 0) >= 8 ? 2.0 : ((g.status == .playing || g.status == .completed) ? 1.4 : 0.9)
            for rawGenre in g.genres where !rawGenre.isEmpty {
                for mapped in ForYouGenreMapper.toIGDBGenres(rawGenre) {
                    genreAffinity[mapped, default: 0] += ratingWeight
                }
            }
        }
        let sortedAffinityGenres = genreAffinity.sorted { $0.value > $1.value }.map(\.key)
        let primaryQueryGenres = sortedAffinityGenres.isEmpty ? ["Action", "Role-playing (RPG)", "Adventure"] : Array(sortedAffinityGenres.prefix(3))

        var devAffinity: [String: Double] = [:]
        for g in positiveGames {
            let weight: Double = (g.rating ?? 0) >= 8 ? 2.5 : (g.status == .completed ? 1.5 : 0.8)
            for dev in g.developers where !dev.isEmpty {
                let clean = dev.trimmingCharacters(in: .whitespacesAndNewlines)
                if clean.lowercased() != "unknown" && clean.count > 2 {
                    devAffinity[clean, default: 0] += weight
                }
            }
        }
        let topDevelopers = devAffinity.sorted { $0.value > $1.value }.map(\.key)

        // Spel-DNA & Spelhumör
        let spelDNA = SpelDNACalculator.calculate(games: games, playFor: profile.playFor)
        let spelDNAGenres: Set<String> = Set(spelDNA.map { extractGenresForArchetype($0.archetypeID, fallback: primaryQueryGenres) } ?? [])

        let trimmedMood = profile.playingMood.trimmingCharacters(in: .whitespacesAndNewlines)
        let moodConfig: (genres: [String], shortTitle: String, minRating: Int, startYear: Int)? = trimmedMood.isEmpty
            ? nil
            : moodQueryConfig(for: trimmedMood, fallbackGenres: primaryQueryGenres)

        // Bygg referensspel (favoriter -> aktiva -> högt betygsatta/klarade)
        let favoriteGames: [Game] = profile.favoriteGameIDs.compactMap { favID in
            let lower = favID.lowercased()
            return positiveGames.first(where: {
                $0.id.uuidString.lowercased() == lower ||
                ($0.igdbID != nil && String($0.igdbID!) == favID)
            })
        }
        let activeGames = positiveGames.filter { $0.status == .playing }
        let ratedOrCompleted = positiveGames
            .filter { ($0.rating ?? 0) >= 7 || $0.status == .completed }
            .sorted { ($0.rating ?? 7) > ($1.rating ?? 7) }

        var allRefs: [(game: Game, badgePrefix: String, weight: Double)] = []
        for fav in favoriteGames {
            if !allRefs.contains(where: { $0.game.id == fav.id }) {
                allRefs.append((fav, "Favorit", 2.0))
            }
        }
        for act in activeGames {
            if !allRefs.contains(where: { $0.game.id == act.id }) {
                allRefs.append((act, "Spelar nu", 1.5))
            }
        }
        for r in ratedOrCompleted {
            if !allRefs.contains(where: { $0.game.id == r.id }) {
                allRefs.append((r, "Toppval", 1.2))
            }
        }
        if allRefs.isEmpty {
            for g in positiveGames.prefix(4) {
                allRefs.append((g, "Liknar", 1.0))
            }
        }

        let refsWithIGDB = allRefs.filter { $0.game.igdbID != nil }
        let selectedRefs: [(game: Game, badgePrefix: String, weight: Double)]
        if refsWithIGDB.count > 8 {
            let pinned = Array(refsWithIGDB.prefix(3))
            let rest = Array(refsWithIGDB.dropFirst(3))
            let shift = activeEpoch % rest.count
            let rotated = Array(rest[shift...] + rest[..<shift])
            selectedRefs = pinned + Array(rotated.prefix(5))
        } else {
            selectedRefs = Array(refsWithIGDB.prefix(8))
        }

        let refIDs = selectedRefs.compactMap { $0.game.igdbID }
        let refMetaByID = Dictionary(
            selectedRefs.compactMap { ref -> (Int, (game: Game, badgePrefix: String, weight: Double))? in
                guard let id = ref.game.igdbID else { return nil }
                return (id, ref)
            },
            uniquingKeysWith: { first, _ in first }
        )

        let modernSort: DiscoverSortOption = (activeEpoch % 2 == 0) ? .popularity : .rating
        let modernOffset = (activeEpoch % 4) * 10
        let classicOffset = (activeEpoch % 3) * 10
        let moodOrStudioOffset = (activeEpoch % 3) * 8
        let selectedStudioForHome: String? = topDevelopers.isEmpty ? nil : topDevelopers[activeEpoch % min(topDevelopers.count, 5)]

        // Parallell hämtning av 4 oberoende kandidat-källor
        async let similarFetch: (games: [IGDBGame], refMatchesByCandidateID: [Int: [SimilarMatchRef]]) = {
            guard !refIDs.isEmpty else { return ([], [:]) }
            guard let idMap = try? await IGDBService.shared.fetchSimilarGameIDMap(forGameIDs: refIDs) else {
                return ([], [:])
            }
            var refMatches: [Int: [SimilarMatchRef]] = [:]
            var orderedCandidateIDs: [Int] = []
            var seenCandIDs = Set<Int>()

            for (refID, similarIDs) in idMap {
                guard let ref = refMetaByID[refID] else { continue }
                let refGenres = Set(ref.game.genres.flatMap { ForYouGenreMapper.toIGDBGenres($0) })
                let matchRef = SimilarMatchRef(
                    referenceTitle: ref.game.title,
                    badgePrefix: ref.badgePrefix,
                    weight: ref.weight,
                    referenceGenres: refGenres
                )
                for candID in similarIDs.prefix(20) {
                    if libraryIDs.contains(candID) || dismissedIDs.contains(candID) { continue }
                    refMatches[candID, default: []].append(matchRef)
                    if !seenCandIDs.contains(candID) {
                        seenCandIDs.insert(candID)
                        orderedCandidateIDs.append(candID)
                    }
                }
            }
            // Prioritera kandidater som matchar flera referenser
            let prioritizedIDs = orderedCandidateIDs
                .sorted { (refMatches[$0]?.count ?? 0) > (refMatches[$1]?.count ?? 0) }
                .prefix(120)
            let fetched = (try? await IGDBService.shared.fetchGamesByIDs(Array(prioritizedIDs), minRating: 72, minRatingCount: 15)) ?? []
            return (fetched, refMatches)
        }()

        async let modernFetch: [IGDBGame] = (try? await IGDBService.shared.discoverGames(
            startYear: hasModernPlatform ? 2020 : 1985,
            platformIDs: platformIDList,
            genres: primaryQueryGenres,
            minRating: 76,
            minRatingCount: 25,
            sortOption: modernSort,
            limit: 28,
            offset: modernOffset
        )) ?? []

        async let classicFetch: [IGDBGame] = {
            guard hasModernPlatform else { return [] }
            return (try? await IGDBService.shared.discoverGames(
                startYear: 2015,
                endYear: 2019,
                platformIDs: platformIDList,
                genres: primaryQueryGenres,
                minRating: 82,
                minRatingCount: 60,
                sortOption: .rating,
                limit: 18,
                offset: classicOffset
            )) ?? []
        }()

        async let moodOrStudioFetch: (games: [IGDBGame], moodLabel: String?) = {
            if let mc = moodConfig {
                let res = (try? await IGDBService.shared.discoverGames(
                    startYear: hasModernPlatform ? mc.startYear : 1990,
                    platformIDs: platformIDList,
                    genres: mc.genres,
                    minRating: mc.minRating,
                    minRatingCount: 20,
                    sortOption: .popularity,
                    limit: 20,
                    offset: moodOrStudioOffset
                )) ?? []
                return (res, mc.shortTitle)
            } else if let studio = selectedStudioForHome {
                let res = (try? await IGDBService.shared.discoverGames(
                    startYear: hasModernPlatform ? 2015 : 1990,
                    platformIDs: platformIDList,
                    developer: studio,
                    minRating: 76,
                    minRatingCount: 20,
                    sortOption: .popularity,
                    limit: 16,
                    offset: 0
                )) ?? []
                return (res, nil)
            }
            return ([], nil)
        }()

        let (similarResult, modernGames, classicGames, moodStudioResult) = await (
            similarFetch,
            modernFetch,
            classicFetch,
            moodOrStudioFetch
        )

        var gamesByID: [Int: IGDBGame] = [:]
        var moodLabelByID: [Int: String] = [:]
        for g in similarResult.games { gamesByID[g.id] = g }
        for g in modernGames { gamesByID[g.id] = g }
        for g in classicGames { gamesByID[g.id] = g }
        for g in moodStudioResult.games {
            gamesByID[g.id] = g
            if let ml = moodStudioResult.moodLabel {
                moodLabelByID[g.id] = ml
            }
        }

        let currentYear = Calendar.current.component(.year, from: now)
        let rankingContext = ForYouRankingContext(
            currentYear: currentYear,
            hasModernPlatform: hasModernPlatform,
            libraryIDs: libraryIDs,
            libraryTitles: libraryTitles,
            libraryCanonicalTitles: libraryCanonicalTitles,
            dismissedIDs: dismissedIDs,
            dismissedCanonicalTitles: dismissedCanonicalTitles,
            genreAffinity: genreAffinity,
            developerAffinity: devAffinity,
            spelDNAGenres: spelDNAGenres,
            moodGenres: Set(moodConfig?.genres ?? []),
            activeMoodShortTitle: moodConfig?.shortTitle,
            recentlyShownIDs: recentIDSet,
            rotationEpoch: activeEpoch
        )

        func buildInputs(from pool: [Int: IGDBGame]) -> [ForYouCandidateInput] {
            pool.values.map { g in
                let isPlayable = PlatformMatcher.isPlayableOnUserPlatforms(
                    game: g,
                    userPlatforms: effectivePlatforms,
                    userPlatformIDs: userPlatformIDs
                )
                return ForYouCandidateInput(
                    id: g.id,
                    name: g.name,
                    canonicalTitle: IGDBGame.canonicalBaseTitle(g.name),
                    releaseYear: g.releaseYear,
                    isUnreleased: g.isUnreleased,
                    isDLCOrBundle: g.isDLC || g.isSpecialEditionOrBundle,
                    hasCover: g.cover?.imageId != nil,
                    genres: g.genres?.map(\.name) ?? [],
                    themes: g.themes?.map(\.name) ?? [],
                    developer: g.developerName,
                    totalRating: g.totalRating,
                    totalRatingCount: g.totalRatingCount,
                    franchiseKey: franchiseKey(for: g),
                    isPlayableOnUserPlatforms: isPlayable,
                    similarMatches: similarResult.refMatchesByCandidateID[g.id] ?? [],
                    matchedMoodLabel: moodLabelByID[g.id]
                )
            }
        }

        var ranked = ForYouRecommendationRanker.rank(candidates: buildInputs(from: gamesByID), context: rankingContext)

        // Bredare fallback om färre än 8 giltiga rekommendationer hittades (t.ex. smal plattform eller många dolda titlar)
        if ranked.visible.count < 8 {
            if let fallback = try? await IGDBService.shared.discoverGames(
                startYear: hasModernPlatform ? 2015 : 1985,
                platformIDs: platformIDList,
                genres: [],
                minRating: 72,
                minRatingCount: 10,
                sortOption: .popularity,
                limit: 40,
                offset: 0
            ) {
                for g in fallback { gamesByID[g.id] = g }
                ranked = ForYouRecommendationRanker.rank(candidates: buildInputs(from: gamesByID), context: rankingContext)
            }
        }

        let newVisible: [CuratedRecommendation] = ranked.visible.compactMap { item in
            gamesByID[item.id].map { CuratedRecommendation(game: $0, matchedReason: item.matchedReason) }
        }
        let newReserve: [CuratedRecommendation] = ranked.reserve.compactMap { item in
            gamesByID[item.id].map { CuratedRecommendation(game: $0, matchedReason: item.matchedReason) }
        }

        // Behåll befintliga kort om nätverket misslyckades helt
        if !newVisible.isEmpty || homeCuratedRecommendations.isEmpty {
            self.homeCuratedRecommendations = newVisible
            self.homeReserveRecommendations = newReserve
            self.lastHomeUpdatedAt = now
            self.lastHomeGameCount = libraryCount
            self.lastHomePlatforms = currentPlatforms
            self.persistHomeCache(for: profileID)
        }
    }

    // MARK: - 5. Flik 2: Spelminnen & Nostalgi Radar
    func loadNostalgiaRadar(
        games: [Game],
        profile: ProfileStore,
        era: CompassEra = .all,
        platformID: Int? = nil,
        forceReload: Bool = false
    ) async {
        if !nostalgiaItems.isEmpty && !forceReload && era == .all && platformID == nil {
            return
        }

        let fp = fingerprint ?? buildFingerprint(games: games, profile: profile)
        var pIDs: [Int] = []
        if let p = platformID {
            pIDs = [p]
        }

        let startYear: Int?
        let endYear: Int?

        switch era {
        case .all:
            startYear = 1995
            endYear = 2018
        case .era90s:
            startYear = 1990
            endYear = 1999
        case .era2000s:
            startYear = 2000
            endYear = 2009
        case .era2010s:
            startYear = 2010
            endYear = 2019
        case .era2020s:
            startYear = 2020
            endYear = 2024
        }

        do {
            let fetched = try await IGDBService.shared.discoverGames(
                startYear: startYear,
                endYear: endYear,
                platformIDs: pIDs,
                genres: Array(fp.topGenres.prefix(4)),
                minRating: 78,
                sortOption: .popularity,
                limit: 36
            )

            var seenCanonicals = Set<String>()
            var missingGames: [IGDBGame] = []
            for game in fetched {
                guard !fp.isAlreadyInLibraryOrEdition(game, seenCanonicalTitles: seenCanonicals) else { continue }
                let canonical = IGDBGame.canonicalBaseTitle(game.name)
                if !canonical.isEmpty { seenCanonicals.insert(canonical) }
                missingGames.append(game)
            }

            var items: [NostalgiaGameItem] = []
            for g in missingGames {
                let y = g.releaseYear ?? 2005
                let eraLabel: String
                let reason: String

                if y <= 1999 {
                    eraLabel = "90-talet"
                    reason = "Klassiker från 90-talet"
                } else if y <= 2009 {
                    eraLabel = "2000-talet"
                    reason = "Gyllene 2000-talspärla"
                } else if y <= 2015 {
                    eraLabel = "PS3/360-eran"
                    reason = "Hyllad milstolpe"
                } else {
                    eraLabel = "Modern klassiker"
                    reason = "Hyllad storfavorit"
                }

                let plat = g.platforms?.first?.name ?? "Retro"
                items.append(NostalgiaGameItem(
                    game: g,
                    nostalgiaReason: reason,
                    eraLabel: eraLabel,
                    platformLabel: plat
                ))
            }

            self.nostalgiaItems = items
        } catch {
            print("⚠️ ForYouEngine loadNostalgiaRadar error: \(error)")
        }
    }

    // MARK: - 6. Spelkompassen: Kör filtrering
    func applyCompass(
        games: [Game],
        profile: ProfileStore,
        mood: CompassMood,
        playtime: CompassPlaytime,
        era: CompassEra,
        platformID: Int?
    ) async {
        isLoadingCompass = true
        let fp = fingerprint ?? buildFingerprint(games: games, profile: profile)

        let startYear = era.yearRange.start
        let endYear = era.yearRange.end
        let genres = mood.igdbGenres
        var platformIDs: [Int] = []
        if let p = platformID {
            platformIDs = [p]
        }

        do {
            let results = try await IGDBService.shared.discoverGames(
                startYear: startYear,
                endYear: endYear,
                platformIDs: platformIDs,
                genres: genres,
                minRating: 72,
                sortOption: .popularity,
                limit: 30
            )

            var seenCanonicals = Set<String>()
            var filtered: [IGDBGame] = []
            for g in results {
                guard !fp.isAlreadyInLibraryOrEdition(g, seenCanonicalTitles: seenCanonicals) else { continue }
                let canonical = IGDBGame.canonicalBaseTitle(g.name)
                if !canonical.isEmpty { seenCanonicals.insert(canonical) }
                filtered.append(g)
            }

            self.compassResults = filtered
            self.isLoadingCompass = false
        } catch {
            print("⚠️ ForYouEngine applyCompass error: \(error)")
            self.isLoadingCompass = false
        }
    }

    /// Snabbfilter för upptäckt (Dolda pärlor, Korta spel, 90+ Mästerverk)
    func applyQuickPreset(
        games: [Game],
        profile: ProfileStore,
        preset: String
    ) async {
        isLoadingCompass = true
        let fp = fingerprint ?? buildFingerprint(games: games, profile: profile)
        let userPlatforms = fp.userPlatformIDs
 
        do {
            let results: [IGDBGame]
            switch preset {
            case "hidden_gems":
                // Betyg 80+, men lägre count / indie / mindre kända
                results = try await IGDBService.shared.discoverGames(
                    startYear: 2014,
                    platformIDs: userPlatforms,
                    genres: ["Indie", "Adventure", "Role-playing (RPG)", "Puzzle"],
                    minRating: 80,
                    sortOption: .rating,
                    limit: 30
                )
            case "short_games":
                // Korta upplevelser (äventyr/plattform/pussel)
                results = try await IGDBService.shared.discoverGames(
                    startYear: 2016,
                    platformIDs: userPlatforms,
                    genres: ["Platform", "Puzzle", "Indie", "Adventure"],
                    minRating: 78,
                    sortOption: .popularity,
                    limit: 30
                )
            case "masterpieces":
                // 90+ på IGDB
                results = try await IGDBService.shared.discoverGames(
                    startYear: 2005,
                    platformIDs: userPlatforms,
                    genres: [],
                    minRating: 90,
                    sortOption: .rating,
                    limit: 30
                )
            default:
                results = []
            }

            var seenCanonicals = Set<String>()
            var filtered: [IGDBGame] = []
            for g in results {
                guard !fp.isAlreadyInLibraryOrEdition(g, seenCanonicalTitles: seenCanonicals) else { continue }
                let canonical = IGDBGame.canonicalBaseTitle(g.name)
                if !canonical.isEmpty { seenCanonicals.insert(canonical) }
                filtered.append(g)
            }

            self.compassResults = filtered
            self.isLoadingCompass = false
        } catch {
            print("⚠️ ForYouEngine applyQuickPreset error: \(error)")
            self.isLoadingCompass = false
        }
    }

    // MARK: - Helpers
    private func extractGenresForArchetype(_ id: SpelDNAArchetypeID, fallback: [String]) -> [String] {
        switch id {
        case .storyDrivenExplorer, .atmosphereHunter:
            return ["Adventure", "Role-playing (RPG)"]
        case .rpgCompletionist, .completionistPrime:
            return ["Role-playing (RPG)", "Adventure"]
        case .indieConnoisseur, .pixelPurist, .zenCultivator:
            return ["Indie", "Platform", "Puzzle"]
        case .cozyAdventurer:
            return ["Adventure", "Puzzle", "Simulator"]
        case .tacticalOperator, .grandStrategist, .squadStrategist:
            return ["Strategy", "Shooter", "Tactical"]
        case .hardcoreChallenger, .soulsSurvivor:
            return ["Action", "Role-playing (RPG)", "Hack and slash/Beat 'em up"]
        case .retroArchivist:
            return ["Platform", "Adventure", "Arcade"]
        case .openWorldWanderer:
            return ["Adventure", "Role-playing (RPG)", "Action"]
        default:
            return Array(fallback.prefix(2))
        }
    }

    func removeNostalgiaItem(id: Int) {
        withAnimation {
            nostalgiaItems.removeAll { $0.id == id }
        }
    }
}
