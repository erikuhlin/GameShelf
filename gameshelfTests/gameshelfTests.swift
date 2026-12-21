//
//  gameshelfTests.swift
//  gameshelfTests
//
//  Created by Erik Uhlin on 2025-08-25.
//

import Foundation
import Testing
@testable import Gameshelf

struct gameshelfTests {

    @Test func example() async throws {
        // Basic test sanity
    }

    @Test func playStatusDecodesLegacyAndNewValues() throws {
        let decoder = JSONDecoder()

        #expect(try decoder.decode(PlayStatus.self, from: Data("\"Completed\"".utf8)) == .completed)
        #expect(try decoder.decode(PlayStatus.self, from: Data("\"Klar\"".utf8)) == .completed)
        #expect(try decoder.decode(PlayStatus.self, from: Data("\"Genomspelat\"".utf8)) == .completed)
        #expect(try decoder.decode(PlayStatus.self, from: Data("\"100 %\"".utf8)) == .completed)
        #expect(try decoder.decode(PlayStatus.self, from: Data("\"Spelar\"".utf8)) == .playing)
        #expect(try decoder.decode(PlayStatus.self, from: Data("\"Spelar nu\"".utf8)) == .playing)
        #expect(try decoder.decode(PlayStatus.self, from: Data("\"Aktiv\"".utf8)) == .playing)
        #expect(try decoder.decode(PlayStatus.self, from: Data("\"Pågående\"".utf8)) == .playing)
        #expect(try decoder.decode(PlayStatus.self, from: Data("\"Backlog\"".utf8)) == .notStarted)
        #expect(try decoder.decode(PlayStatus.self, from: Data("\"Ej spelat\"".utf8)) == .notStarted)
        #expect(try decoder.decode(PlayStatus.self, from: Data("\"Inte påbörjat\"".utf8)) == .notStarted)
        #expect(try decoder.decode(PlayStatus.self, from: Data("\"Inte spelat\"".utf8)) == .notStarted)
        #expect(try decoder.decode(PlayStatus.self, from: Data("\"Pausat\"".utf8)) == .paused)
        #expect(try decoder.decode(PlayStatus.self, from: Data("\"Tar paus\"".utf8)) == .paused)
        #expect(try decoder.decode(PlayStatus.self, from: Data("\"Droppat\"".utf8)) == .abandoned)
        #expect(try decoder.decode(PlayStatus.self, from: Data("\"Avbruten\"".utf8)) == .abandoned)
        #expect(try decoder.decode(PlayStatus.self, from: Data("\"Avbrutet\"".utf8)) == .abandoned)
        #expect(try decoder.decode(PlayStatus.self, from: Data("\"abandoned\"".utf8)) == .abandoned)
        #expect(try decoder.decode(PlayStatus.self, from: Data("\"Avslutat\"".utf8)) == .abandoned)
        #expect(try decoder.decode(PlayStatus.self, from: Data("\"Slutat spela\"".utf8)) == .abandoned)
        #expect(try decoder.decode(PlayStatus.self, from: Data("\"Önskelista\"".utf8)) == .notStarted)
        #expect(try decoder.decode(PlayStatus.self, from: Data("\"wishlist\"".utf8)) == .notStarted)
    }

    @Test func gameMigratesLegacyBacklogAndWishlist() throws {
        let backlogJson = """
        {
          "id": "00000000-0000-0000-0000-000000000010",
          "title": "Chrono Trigger",
          "platforms": ["SNES"],
          "releaseYear": 1995,
          "genres": ["RPG"],
          "developers": ["Square"],
          "status": "Backlog",
          "rating": 10
        }
        """
        let backlogGame = try JSONDecoder().decode(Game.self, from: Data(backlogJson.utf8))
        #expect(backlogGame.status == .notStarted)
        #expect(backlogGame.isBacklog == true)
        #expect(backlogGame.isOwned == true)

        let wishlistJson = """
        {
          "id": "00000000-0000-0000-0000-000000000011",
          "title": "Silksong",
          "platforms": ["PC"],
          "releaseYear": 2026,
          "genres": ["Metroidvania"],
          "developers": ["Team Cherry"],
          "status": "Önskelista",
          "rating": 0
        }
        """
        let wishlistGame = try JSONDecoder().decode(Game.self, from: Data(wishlistJson.utf8))
        #expect(wishlistGame.status == .notStarted)
        #expect(wishlistGame.isOwned == false)
    }

    @Test func dynamicStatusTextsAndIcons() {
        let single: [GamePlayType] = [.singlePlayer]
        let multi: [GamePlayType] = [.multiplayer]
        let ongoing: [GamePlayType] = [.ongoing]

        #expect(PlayStatus.notStarted.title(for: single) == "Backlog")
        #expect(PlayStatus.playing.title(for: single) == "Spelar nu")
        #expect(PlayStatus.paused.title(for: single) == "Pausat")
        #expect(PlayStatus.completed.title(for: single) == "Klarat")
        #expect(PlayStatus.abandoned.title(for: single) == "Slutat")

        #expect(PlayStatus.notStarted.title(for: multi) == "Inte spelat")
        #expect(PlayStatus.playing.title(for: multi) == "Aktiv")
        #expect(PlayStatus.paused.title(for: multi) == "Pausat")
        #expect(PlayStatus.completed.title(for: multi) == "Arkiverad")
        #expect(PlayStatus.abandoned.title(for: multi) == "Avslutat")

        #expect(PlayStatus.playing.title(for: ongoing) == "Aktiv")
        #expect(PlayStatus.completed.title(for: ongoing) == "Arkiverad")
        #expect(PlayStatus.abandoned.title(for: ongoing) == "Avslutat")

        #expect(PlayStatus.playing.icon(for: single) == "play.fill")
        #expect(PlayStatus.playing.icon(for: multi) == "circle.fill")
        #expect(PlayStatus.abandoned.icon(for: single) == "flag.checkered")
    }

    @Test func playTypeInference() {
        let mmoTypes = Game.inferPlayTypes(genres: ["Massively Multiplayer Online (MMO)"], title: "World of Warcraft")
        #expect(mmoTypes.contains(.ongoing))
        #expect(mmoTypes.contains(.multiplayer))

        let coopTypes = Game.inferPlayTypes(genres: ["Shooter"], title: "Helldivers 2", gameModes: ["Co-operative", "Multiplayer"])
        #expect(coopTypes.contains(.coOp))
        #expect(coopTypes.contains(.multiplayer))

        let hllTypes = Game.inferPlayTypes(genres: ["Shooter", "Simulator"], title: "Hell Let Loose: Vietnam")
        #expect(hllTypes.contains(.multiplayer))
        #expect(hllTypes.contains(.ongoing))

        let codTypes = Game.inferPlayTypes(genres: ["Shooter"], title: "Call of Duty: Warzone")
        #expect(codTypes.contains(.multiplayer))
        #expect(codTypes.contains(.ongoing))

        let singleTypes = Game.inferPlayTypes(genres: ["Adventure"], title: "Zelda", gameModes: ["Single player"])
        #expect(singleTypes.contains(.singlePlayer))
    }

    @Test func legacySinglePlayerUpgradesToMultiplayerOnDecode() throws {
        let json = """
        {
          "id": "00000000-0000-0000-0000-000000000099",
          "title": "Hell Let Loose: Vietnam",
          "platforms": ["PlayStation 5"],
          "releaseYear": 2024,
          "genres": ["Shooter", "Simulator"],
          "developers": ["Team17"],
          "status": "Spelar nu",
          "playTypes": ["singlePlayer"]
        }
        """
        let game = try JSONDecoder().decode(Game.self, from: Data(json.utf8))
        #expect(game.isMultiplayerOrOngoing == true)
        #expect(game.playTypes.contains(.multiplayer))
    }

    @Test func gameDecodesLegacyRAWGRating() throws {
        let json = """
        {
          "id": "00000000-0000-0000-0000-000000000001",
          "title": "Test Game",
          "platforms": ["PC"],
          "releaseYear": 2025,
          "genres": [],
          "developers": [],
          "status": "Playing",
          "rating": 8,
          "rawgRating": 4.5,
          "notes": ""
        }
        """
        let game = try JSONDecoder().decode(Game.self, from: Data(json.utf8))
        #expect(game.status == .playing)
        #expect(game.igdbRating == 9.0)
        #expect(game.isOwned == true)
    }

    @Test func gameDecodesExplicitOwnership() throws {
        let json = """
        {
          "id": "00000000-0000-0000-0000-000000000002",
          "title": "Retro Memory",
          "platforms": ["PlayStation 2"],
          "releaseYear": 2004,
          "genres": ["Action"],
          "developers": ["Capcom"],
          "status": "Klar",
          "isOwned": false
        }
        """
        let game = try JSONDecoder().decode(Game.self, from: Data(json.utf8))
        #expect(game.isOwned == false)
        #expect(game.status == .completed)
    }

    @Test func gameCollectionEncodesAndDecodesCorrectly() throws {
        let gameID1 = UUID()
        let gameID2 = UUID()
        let collection = GameCollection(
            name: "🎃 Halloween",
            description: "Läskiga spel för hösten",
            gameIDs: [gameID1, gameID2]
        )

        let data = try JSONEncoder().encode(collection)
        let decoded = try JSONDecoder().decode(GameCollection.self, from: data)

        #expect(decoded.name == "🎃 Halloween")
        #expect(decoded.description == "Läskiga spel för hösten")
        #expect(decoded.gameIDs == [gameID1, gameID2])
    }

    @Test func igdbTimeToBeatConvertsSecondsToHours() throws {
        let json = """
        {
          "id": 1,
          "game_id": 25076,
          "hastily": 175371,
          "normally": 318200,
          "completely": 749781
        }
        """
        let ttb = try JSONDecoder().decode(IGDBTimeToBeat.self, from: Data(json.utf8))
        #expect(ttb.mainStoryFormatted == "49 tim")
        #expect(ttb.mainExtraFormatted == "88 tim")
        #expect(ttb.completionistFormatted == "208 tim")
    }

    @Test func igdbGameDecodesAgeRatingsWithMissingCategoryOrRating() throws {
        let json = """
        [
          {
            "id": 119171,
            "name": "Baldur's Gate 3",
            "age_ratings": [
              { "id": 204993 },
              { "id": 162025, "category": 2 }
            ]
          }
        ]
        """
        let games = try JSONDecoder().decode([IGDBGame].self, from: Data(json.utf8))
        #expect(games.count == 1)
        #expect(games.first?.name == "Baldur's Gate 3")
        #expect(games.first?.ageRatings?.count == 2)
    }

    @Test func supabaseDateParserParsesVariousFormats() {
        // Postgres timestamptz (6 mikrosekundsiffror och tidszon)
        let pgDate = SupabaseDateParser.parse("2025-08-25T14:30:00.123456+00:00")
        #expect(pgDate != nil)
        if let d = pgDate {
            let cal = Calendar(identifier: .gregorian)
            var utcCal = cal
            utcCal.timeZone = TimeZone(secondsFromGMT: 0)!
            #expect(utcCal.component(.year, from: d) == 2025)
            #expect(utcCal.component(.month, from: d) == 8)
            #expect(utcCal.component(.day, from: d) == 25)
            #expect(utcCal.component(.hour, from: d) == 14)
            #expect(utcCal.component(.minute, from: d) == 30)
        }

        // JavaScript toISOString (3 millisekunder och Z)
        let jsDate = SupabaseDateParser.parse("2026-01-10T09:15:20.123Z")
        #expect(jsDate != nil)

        // ISO8601 utan millisekunder
        let stdDate = SupabaseDateParser.parse("2026-01-10T09:15:20Z")
        #expect(stdDate != nil)

        // Tom eller ogiltig sträng
        #expect(SupabaseDateParser.parse("") == nil)
        #expect(SupabaseDateParser.parse(nil) == nil)
        #expect(SupabaseDateParser.parse("inte ett datum") == nil)
    }

    @MainActor @Test func priceWatcherTitleMatchPreventsFalsePositives() {
        // Skapa testbara fall för titlar
        let p = PriceWatcherService.shared

        // GTA 6 / GTA VI får INTE matcha GTA Vice City
        #expect(!p.testIsTitleMatch(gameTitle: "Grand Theft Auto VI", dealTitle: "Grand Theft Auto: Vice City  The Definitive Edition"))
        #expect(!p.testIsTitleMatch(gameTitle: "Grand Theft Auto 6", dealTitle: "Grand Theft Auto: Vice City  The Definitive Edition"))
        #expect(!p.testIsTitleMatch(gameTitle: "Grand Theft Auto", dealTitle: "Grand Theft Auto V"))
        #expect(!p.testIsTitleMatch(gameTitle: "Grand Theft Auto", dealTitle: "Grand Theft Auto IV"))
        #expect(!p.testIsTitleMatch(gameTitle: "Grand Theft Auto V", dealTitle: "Grand Theft Auto: Vice City"))
        #expect(!p.testIsTitleMatch(gameTitle: "Fallout 3", dealTitle: "Fallout 4"))
        #expect(!p.testIsTitleMatch(gameTitle: "Halo", dealTitle: "Halo 3"))
        #expect(!p.testIsTitleMatch(gameTitle: "Final Fantasy VII", dealTitle: "Final Fantasy VIII"))

        // Korrekta matchningar SKALL matcha
        #expect(p.testIsTitleMatch(gameTitle: "Grand Theft Auto V", dealTitle: "Grand Theft Auto V Enhanced"))
        #expect(p.testIsTitleMatch(gameTitle: "Grand Theft Auto 5", dealTitle: "Grand Theft Auto V Enhanced"))
        #expect(p.testIsTitleMatch(gameTitle: "Grand Theft Auto: Vice City", dealTitle: "Grand Theft Auto: Vice City  The Definitive Edition"))
        #expect(p.testIsTitleMatch(gameTitle: "Grand Theft Auto: San Andreas", dealTitle: "Grand Theft Auto: San Andreas  The Definitive Edition"))
        #expect(p.testIsTitleMatch(gameTitle: "The Witcher 3", dealTitle: "The Witcher 3: Wild Hunt  Remastered"))
        #expect(p.testIsTitleMatch(gameTitle: "Fallout 4", dealTitle: "Fallout 4 Game of the Year Edition"))
        #expect(p.testIsTitleMatch(gameTitle: "Resident Evil 4", dealTitle: "Resident Evil 4 (2005)"))
    }

    @Test func smartSearchEngineGeneratesPersonalizedSuggestions() {
        let profile = ProfileStore()
        profile.favoriteGenres = ["RPG"]
        profile.platforms = ["PlayStation 5"]

        let rpgGame = Game(
            title: "Elden Ring",
            platforms: ["PlayStation 5"],
            releaseYear: 2022,
            genres: ["Role-playing (RPG)", "Action"],
            developers: ["FromSoftware"],
            status: .completed,
            rating: 10,
            coverURL: nil,
            isOwned: true
        )

        let suggestions = SmartSearchEngine.generateSuggestions(games: [rpgGame], profile: profile)
        #expect(!suggestions.isEmpty)
        #expect(suggestions.contains(where: { $0.id == "trending" }))
        #expect(suggestions.contains(where: { $0.id.contains("rpg") }))
        #expect(suggestions.contains(where: { $0.id.contains("platform") }))
        #expect(suggestions.contains(where: { $0.id == "masterpieces" }))
        #expect(suggestions.contains(where: { $0.id == "short_gems" }))
        #expect(suggestions.contains(where: { $0.id == "hidden_gems" }))
    }

    @Test func mergeRemoteGamesHandlesDeletionsAndClearedTodos() {
        let keptId = UUID()
        let deletedLocallyId = UUID()
        let deletedOnWebId = UUID()
        let offlineCreatedId = UUID()
        let clearedTodosId = UUID()

        let now = Date()
        let earlier = now.addingTimeInterval(-3600)

        let keptGame = Game(id: keptId, title: "Kept Game", platforms: ["PS5"], releaseYear: 2024, genres: ["RPG"], developers: [], status: .playing, rating: nil, coverURL: nil, isOwned: true)
        let deletedLocallyGame = Game(id: deletedLocallyId, title: "Deleted Locally", platforms: ["PS5"], releaseYear: 2024, genres: [], developers: [], status: .notStarted, rating: nil, coverURL: nil, isOwned: false)
        let deletedOnWebGame = Game(id: deletedOnWebId, title: "Deleted On Web", platforms: ["PC"], releaseYear: 2023, genres: [], developers: [], status: .notStarted, rating: nil, coverURL: nil, isOwned: false)
        let offlineGame = Game(id: offlineCreatedId, title: "Offline New", platforms: ["Switch"], releaseYear: 2025, genres: [], developers: [], status: .notStarted, rating: nil, coverURL: nil, isOwned: false)
        let localClearedGame = Game(
            id: clearedTodosId,
            title: "Cleared Todos",
            platforms: ["PC"],
            releaseYear: 2024,
            genres: [],
            developers: [],
            status: .playing,
            rating: nil,
            coverURL: nil,
            isOwned: true,
            todos: [],
            noteUpdatedAt: now
        )

        let remoteTodoGame = Game(
            id: clearedTodosId,
            title: "Cleared Todos",
            platforms: ["PC"],
            releaseYear: 2024,
            genres: [],
            developers: [],
            status: .playing,
            rating: nil,
            coverURL: nil,
            isOwned: true,
            todos: [GameTodoItem(title: "Old task")],
            noteUpdatedAt: earlier
        )

        let result = LibraryStore.mergeRemoteGames(
            localGames: [keptGame, deletedOnWebGame, offlineGame, localClearedGame],
            remoteGames: [keptGame, deletedLocallyGame, remoteTodoGame],
            pendingSyncIDs: [offlineCreatedId, clearedTodosId],
            pendingDeletedIDs: [deletedLocallyId],
            isFirstSync: false
        )

        #expect(result.merged.contains(where: { $0.id == keptId }))
        #expect(!result.merged.contains(where: { $0.id == deletedLocallyId }))
        #expect(!result.merged.contains(where: { $0.id == deletedOnWebId }))
        #expect(result.merged.contains(where: { $0.id == offlineCreatedId }))
        #expect(result.merged.first(where: { $0.id == clearedTodosId })?.todos.isEmpty == true)
        #expect(result.toPush.contains(where: { $0.id == offlineCreatedId }))
        #expect(result.toPush.contains(where: { $0.id == clearedTodosId }))

        // Empty remote after first sync clears synced games while preserving pendingSyncIDs
        let emptyRemoteResult = LibraryStore.mergeRemoteGames(
            localGames: [keptGame, offlineGame],
            remoteGames: [],
            pendingSyncIDs: [offlineCreatedId],
            pendingDeletedIDs: [],
            isFirstSync: false
        )
        #expect(emptyRemoteResult.merged.map(\.id) == [offlineCreatedId])
        #expect(emptyRemoteResult.toPush.map(\.id) == [offlineCreatedId])
    }

    @Test func mergeRemoteCollectionsHandlesDeletionsAndEmptyRemote() {
        let keptColId = UUID()
        let deletedLocallyColId = UUID()
        let deletedOnWebColId = UUID()
        let offlineColId = UUID()

        let keptCol = GameCollection(id: keptColId, name: "Favorites", gameIDs: [])
        let deletedLocallyCol = GameCollection(id: deletedLocallyColId, name: "Pending Delete", gameIDs: [])
        let deletedOnWebCol = GameCollection(id: deletedOnWebColId, name: "Removed On Web", gameIDs: [])
        let offlineCol = GameCollection(id: offlineColId, name: "Offline Col", gameIDs: [])

        let result = LibraryStore.mergeRemoteCollections(
            localCollections: [keptCol, deletedOnWebCol, offlineCol],
            remoteCollections: [keptCol, deletedLocallyCol],
            pendingSyncIDs: [offlineColId],
            pendingDeletedIDs: [deletedLocallyColId],
            isFirstSync: false
        )

        #expect(result.merged.contains(where: { $0.id == keptColId }))
        #expect(!result.merged.contains(where: { $0.id == deletedLocallyColId }))
        #expect(!result.merged.contains(where: { $0.id == deletedOnWebColId }))
        #expect(result.merged.contains(where: { $0.id == offlineColId }))
        #expect(result.toPush.map(\.id) == [offlineColId])

        // Deleting last collection on web clears local synced collection
        let emptyRemoteResult = LibraryStore.mergeRemoteCollections(
            localCollections: [keptCol, offlineCol],
            remoteCollections: [],
            pendingSyncIDs: [offlineColId],
            pendingDeletedIDs: [],
            isFirstSync: false
        )
        #expect(emptyRemoteResult.merged.map(\.id) == [offlineColId])
        #expect(emptyRemoteResult.toPush.map(\.id) == [offlineColId])
    }

    @Test func encodeGameDTOJSONEncodesExplicitNullsAndMatchesKeysAcrossBatch() throws {
        let userId = UUID()
        let now = Date()

        let populatedGame = Game(
            title: "Populated",
            platforms: ["PlayStation 5"],
            releaseYear: 2025,
            genres: ["Action"],
            developers: ["Studio"],
            status: .completed,
            rating: 9,
            igdbRating: 8.5,
            coverURL: URL(string: "https://example.com/cover.jpg"),
            igdbID: 123,
            firstReleaseDate: 1700000000,
            estimatedHours: 20,
            isOwned: true,
            notes: "Great game",
            lastPlayedDate: now,
            startedPlayingDate: now,
            pausedDate: now,
            completedYear: 2025,
            completedDate: now,
            storyProgress: .completed,
            hoursPlayed: 22.5,
            progressNote: "Finished",
            noteUpdatedAt: now
        )

        let clearedGame = Game(
            title: "Cleared",
            platforms: [],
            releaseYear: 2026,
            genres: [],
            developers: [],
            status: .notStarted,
            rating: nil,
            igdbRating: nil,
            coverURL: nil,
            igdbID: nil,
            firstReleaseDate: nil,
            estimatedHours: nil,
            isOwned: false,
            notes: "",
            lastPlayedDate: nil,
            startedPlayingDate: nil,
            pausedDate: nil,
            completedYear: nil,
            completedDate: nil,
            storyProgress: nil,
            hoursPlayed: nil,
            progressNote: nil,
            noteUpdatedAt: nil
        )

        let data = try SupabaseSyncService.encodeGameDTOJSON([populatedGame, clearedGame], userId: userId, useCoreColumnsOnly: false)
        let array = try JSONSerialization.jsonObject(with: data) as? [[String: Any]]
        #expect(array?.count == 2)

        if let array, array.count == 2 {
            let firstKeys = Set(array[0].keys)
            let secondKeys = Set(array[1].keys)
            #expect(firstKeys == secondKeys)

            let clearedObj = array[1]
            #expect(clearedObj["platform"] is NSNull)
            #expect(clearedObj["rating"] is NSNull)
            #expect(clearedObj["completed_year"] is NSNull)
            #expect(clearedObj["completed_date"] is NSNull)
            #expect(clearedObj["story_progress"] is NSNull)
            #expect(clearedObj["progress_note"] is NSNull)
            #expect((clearedObj["platforms"] as? [Any])?.isEmpty == true)
        }
    }

    @Test func storyProgressCodableAndLegacyParsingWorks() throws {
        let encoder = JSONEncoder()
        let decoder = JSONDecoder()

        let pct = GameStoryProgress(percentage: 42)
        #expect(pct.rawValue == "42%")
        #expect(pct.stageLabel == "Mitt i spelet")
        #expect(pct.isCompleted == false)

        let encoded = try encoder.encode(pct)
        let encodedString = String(data: encoded, encoding: .utf8)
        #expect(encodedString == "\"42%\"")

        let decodedFromString = try decoder.decode(GameStoryProgress.self, from: Data("\"42%\"".utf8))
        #expect(decodedFromString == pct)

        let decodedFromInt = try decoder.decode(GameStoryProgress.self, from: Data("42".utf8))
        #expect(decodedFromInt == pct)

        #expect(GameStoryProgress(percentage: 150).percentage == 100)
        #expect(GameStoryProgress(percentage: -5).percentage == 0)
        #expect(GameStoryProgress.fromAnyString("0%") == nil)
        #expect(GameStoryProgress.fromAnyString("Precis börjat")?.percentage == 15)
        #expect(GameStoryProgress.fromAnyString("midway")?.percentage == 50)
        #expect(GameStoryProgress.fromAnyString("nearEnd")?.percentage == 85)
        #expect(GameStoryProgress.fromAnyString("completed")?.percentage == 100)
        #expect(GameStoryProgress.fromAnyString("completed")?.isCompleted == true)

        let gameWithPercent = Game(
            title: "Percent Game",
            platforms: ["PlayStation 5"],
            releaseYear: 2025,
            genres: ["Action"],
            developers: ["Studio"],
            status: .playing,
            rating: nil,
            coverURL: nil,
            storyProgress: GameStoryProgress(percentage: 68)
        )
        let progressInfo = GamingGoalEngine.calculateProgress(for: gameWithPercent)
        #expect(progressInfo.hasTasks == false)
        #expect(progressInfo.percentage == 68)
    }

    // MARK: - För dig: Genre mapping, Rankning, Dolda titlar & Veckovis rotation

    @Test func forYouGenreMapperMapsSwedishAndProfileGenres() {
        #expect(ForYouGenreMapper.toIGDBGenres("Skräck") == ["Horror"])
        #expect(ForYouGenreMapper.toIGDBGenres("Survival Horror") == ["Horror"])
        #expect(ForYouGenreMapper.toIGDBGenres("Äventyr") == ["Adventure"])
        #expect(ForYouGenreMapper.toIGDBGenres("RPG") == ["Role-playing (RPG)"])
        #expect(ForYouGenreMapper.toIGDBGenres("Action-RPG") == ["Role-playing (RPG)"])
        #expect(ForYouGenreMapper.toIGDBGenres("Skjutspel") == ["Shooter"])
        #expect(ForYouGenreMapper.toIGDBGenres("Plattform") == ["Platform"])
        #expect(ForYouGenreMapper.swedishDisplayName(for: "Role-playing (RPG)") == "RPG")
        #expect(ForYouGenreMapper.swedishDisplayName(for: "Horror") == "Skräck")
    }

    @Test func forYouRankerFiltersLibraryDismissedQualityAndPlatform() {
        let baseContext = ForYouRankingContext(
            currentYear: 2026,
            hasModernPlatform: true,
            libraryIDs: [10],
            libraryTitles: ["owned game"],
            libraryCanonicalTitles: ["owned game"],
            dismissedIDs: [20],
            dismissedCanonicalTitles: ["hidden saga"],
            genreAffinity: ["Role-playing (RPG)": 5.0, "Adventure": 3.0],
            developerAffinity: [:],
            spelDNAGenres: ["Role-playing (RPG)"],
            moodGenres: [],
            activeMoodShortTitle: nil,
            recentlyShownIDs: [],
            rotationEpoch: 0
        )

        func makeCandidate(
            id: Int,
            name: String,
            year: Int? = 2024,
            rating: Double? = 85,
            count: Int? = 120,
            isDLC: Bool = false,
            isUnreleased: Bool = false,
            hasCover: Bool = true,
            playable: Bool = true
        ) -> ForYouCandidateInput {
            ForYouCandidateInput(
                id: id,
                name: name,
                canonicalTitle: IGDBGame.canonicalBaseTitle(name),
                releaseYear: year,
                isUnreleased: isUnreleased,
                isDLCOrBundle: isDLC,
                hasCover: hasCover,
                genres: ["Role-playing (RPG)"],
                themes: [],
                developer: "Studio A",
                totalRating: rating,
                totalRatingCount: count,
                franchiseKey: nil,
                isPlayableOnUserPlatforms: playable,
                similarMatches: [],
                matchedMoodLabel: nil
            )
        }

        let candidates: [ForYouCandidateInput] = [
            makeCandidate(id: 1, name: "Valid Modern Gem", year: 2024, rating: 88, count: 200),
            makeCandidate(id: 10, name: "Already Owned"),
            makeCandidate(id: 20, name: "Dismissed Direct"),
            makeCandidate(id: 21, name: "Hidden Saga: Deluxe Edition"),
            makeCandidate(id: 30, name: "DLC Pack", isDLC: true),
            makeCandidate(id: 31, name: "Future Game", isUnreleased: true),
            makeCandidate(id: 32, name: "No Cover", hasCover: false),
            makeCandidate(id: 33, name: "Wrong Platform", playable: false),
            makeCandidate(id: 34, name: "Low Rating Modern", year: 2023, rating: 70, count: 100),
            makeCandidate(id: 35, name: "Low Vote Modern", year: 2023, rating: 90, count: 8),
            makeCandidate(id: 36, name: "Low Rating Classic", year: 2018, rating: 78, count: 200),
            makeCandidate(id: 37, name: "Low Vote Classic", year: 2018, rating: 88, count: 25),
            makeCandidate(id: 38, name: "Too Old Game", year: 2013, rating: 95, count: 500),
            makeCandidate(id: 39, name: "Great Modern Classic", year: 2018, rating: 89, count: 400)
        ]

        let result = ForYouRecommendationRanker.rank(candidates: candidates, context: baseContext)
        let allIDs = Set((result.visible + result.reserve).map(\.id))
        #expect(allIDs == Set([1, 39]))
        #expect(result.visible.first?.id == 1)
    }

    @Test func forYouRankerLimitsClassicsAndFranchisesAndAppliesRotationPenalty() {
        var candidates: [ForYouCandidateInput] = []

        // 8 moderna klassiker (2016–2019) med högt betyg
        for i in 1...8 {
            candidates.append(ForYouCandidateInput(
                id: 100 + i,
                name: "Classic \(i)",
                canonicalTitle: "classic \(i)",
                releaseYear: 2018,
                isUnreleased: false,
                isDLCOrBundle: false,
                hasCover: true,
                genres: ["Action"],
                themes: [],
                developer: nil,
                totalRating: 92,
                totalRatingCount: 500,
                franchiseKey: "classic_fran_\(i)",
                isPlayableOnUserPlatforms: true,
                similarMatches: [],
                matchedMoodLabel: nil
            ))
        }

        // 2 spel ur samma franchise (moderna)
        for i in 1...2 {
            candidates.append(ForYouCandidateInput(
                id: 200 + i,
                name: "Franchise Entry \(i)",
                canonicalTitle: "franchise entry \(i)",
                releaseYear: 2024,
                isUnreleased: false,
                isDLCOrBundle: false,
                hasCover: true,
                genres: ["Action"],
                themes: [],
                developer: "Top Studio",
                totalRating: 90,
                totalRatingCount: 300,
                franchiseKey: "shared_franchise",
                isPlayableOnUserPlatforms: true,
                similarMatches: [
                    SimilarMatchRef(referenceTitle: "Fav Game", badgePrefix: "Favorit", weight: 2.0, referenceGenres: ["Action"])
                ],
                matchedMoodLabel: nil
            ))
        }

        // 15 moderna spel (olika franchises)
        for i in 1...15 {
            candidates.append(ForYouCandidateInput(
                id: 300 + i,
                name: "Modern \(i)",
                canonicalTitle: "modern \(i)",
                releaseYear: 2023,
                isUnreleased: false,
                isDLCOrBundle: false,
                hasCover: true,
                genres: ["Action"],
                themes: [],
                developer: nil,
                totalRating: 82,
                totalRatingCount: 200,
                franchiseKey: "modern_fran_\(i)",
                isPlayableOnUserPlatforms: true,
                similarMatches: [],
                matchedMoodLabel: nil
            ))
        }

        let context = ForYouRankingContext(
            currentYear: 2026,
            hasModernPlatform: true,
            libraryIDs: [],
            libraryTitles: [],
            libraryCanonicalTitles: [],
            dismissedIDs: [],
            dismissedCanonicalTitles: [],
            genreAffinity: ["Action": 5.0],
            developerAffinity: ["Top Studio": 2.0],
            spelDNAGenres: [],
            moodGenres: [],
            activeMoodShortTitle: nil,
            recentlyShownIDs: [],
            rotationEpoch: 1,
            visibleLimit: 16,
            reserveLimit: 40,
            maxModernClassicsInVisible: 5
        )

        let firstRun = ForYouRecommendationRanker.rank(candidates: candidates, context: context)
        #expect(firstRun.visible.count == 16)

        let classicCount = firstRun.visible.filter { (101...108).contains($0.id) }.count
        #expect(classicCount <= 5)

        let sharedFranchiseCount = firstRun.visible.filter { $0.id == 201 || $0.id == 202 }.count
        #expect(sharedFranchiseCount == 1)

        // Rotationsstraff ska trycka ner tidigare visade titlar till förmån för nya
        let rotatedContext = ForYouRankingContext(
            currentYear: 2026,
            hasModernPlatform: true,
            libraryIDs: [],
            libraryTitles: [],
            libraryCanonicalTitles: [],
            dismissedIDs: [],
            dismissedCanonicalTitles: [],
            genreAffinity: ["Action": 5.0],
            developerAffinity: ["Top Studio": 2.0],
            spelDNAGenres: [],
            moodGenres: [],
            activeMoodShortTitle: nil,
            recentlyShownIDs: Set(firstRun.visible.map(\.id)),
            rotationEpoch: 2,
            visibleLimit: 16,
            reserveLimit: 40,
            maxModernClassicsInVisible: 5
        )

        let secondRun = ForYouRecommendationRanker.rank(candidates: candidates, context: rotatedContext)
        let firstSet = Set(firstRun.visible.map(\.id))
        let secondSet = Set(secondRun.visible.map(\.id))
        #expect(firstSet != secondSet)
        // Alla ovisade kandidater från reservpoolen ska ta plats före tidigare visade
        let newlyShown = secondSet.subtracting(firstSet)
        #expect(newlyShown.count >= 8)
    }

    @Test func forYouWeeklyRefreshPolicy() {
        let now = Date()
        let sixDaysAgo = now.addingTimeInterval(-(6 * 24 * 3600))
        let sevenDaysAgo = now.addingTimeInterval(-(7 * 24 * 3600 + 5))

        // Inom 7 dagar med samma plattform och full lista -> ingen refresh
        #expect(ForYouRecommendationRanker.shouldRefresh(
            lastUpdatedAt: sixDaysAgo,
            now: now,
            visibleCount: 16,
            cachedPlatforms: ["PlayStation 5"],
            currentPlatforms: ["PlayStation 5"],
            cachedLibraryCount: 20,
            currentLibraryCount: 21
        ) == false)

        // 7 dagar har gått -> refresh
        #expect(ForYouRecommendationRanker.shouldRefresh(
            lastUpdatedAt: sevenDaysAgo,
            now: now,
            visibleCount: 16,
            cachedPlatforms: ["PlayStation 5"],
            currentPlatforms: ["PlayStation 5"],
            cachedLibraryCount: 20,
            currentLibraryCount: 20
        ) == true)

        // Plattformsbyte -> refresh
        #expect(ForYouRecommendationRanker.shouldRefresh(
            lastUpdatedAt: sixDaysAgo,
            now: now,
            visibleCount: 16,
            cachedPlatforms: ["PlayStation 5"],
            currentPlatforms: ["PC / Windows"],
            cachedLibraryCount: 20,
            currentLibraryCount: 20
        ) == true)

        // Färre än 8 kort kvar -> refresh
        #expect(ForYouRecommendationRanker.shouldRefresh(
            lastUpdatedAt: sixDaysAgo,
            now: now,
            visibleCount: 7,
            cachedPlatforms: ["PlayStation 5"],
            currentPlatforms: ["PlayStation 5"],
            cachedLibraryCount: 20,
            currentLibraryCount: 20
        ) == true)

        // Saknad cache -> refresh
        #expect(ForYouRecommendationRanker.shouldRefresh(
            lastUpdatedAt: nil,
            now: now,
            visibleCount: 0,
            cachedPlatforms: [],
            currentPlatforms: ["PlayStation 5"],
            cachedLibraryCount: 0,
            currentLibraryCount: 20
        ) == true)
    }
}

