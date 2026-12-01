//
//  YearWrappedSheet.swift
//  gameshelf
//
//  Created by Erik Uhlin on 2026-09-11.
//

import SwiftUI

struct YearWrappedSheet: View {
    @EnvironmentObject var store: LibraryStore
    @EnvironmentObject var profile: ProfileStore
    @Environment(\.dismiss) private var dismiss

    @State private var selectedYear: Int
    @State private var showingShareStory = false
    @State private var showingAddGamesSheet = false
    @State private var showingReorderSheet = false
    @State private var shareImage: Image?
    @State private var isExporting = false

    init(initialYear: Int? = nil) {
        let now = Date()
        let cal = Calendar.current
        let currentYear = cal.component(.year, from: now)
        let month = cal.component(.month, from: now)
        let defaultYear = (month == 1) ? (currentYear - 1) : currentYear
        _selectedYear = State(initialValue: initialYear ?? defaultYear)
    }

    private func effectiveReleaseYear(for game: Game) -> Int? {
        if game.releaseYear > 1970 {
            return game.releaseYear
        }
        if let ts = game.firstReleaseDate {
            let y = Calendar.current.component(.year, from: Date(timeIntervalSince1970: TimeInterval(ts)))
            return y > 1970 ? y : nil
        }
        return nil
    }

    private var currentCalendarYear: Int {
        Calendar.current.component(.year, from: Date())
    }

    private var availableYears: [Int] {
        let currentYear = currentCalendarYear
        var years = Set<Int>([currentYear, currentYear - 1, currentYear - 2])
        for game in store.games {
            if let y = game.completedYear, y > 1970 {
                years.insert(y)
            } else if let d = game.completedDate {
                let y = Calendar.current.component(.year, from: d)
                if y > 1970 { years.insert(y) }
            }
            // Inkludera utgivningsår för spel användaren spelat/klarat så man kan kora GOTY bakåt i tiden
            if game.status != .notStarted, let ry = effectiveReleaseYear(for: game), ry <= currentYear {
                years.insert(ry)
            }
        }
        for key in profile.gotyByYear.keys {
            if let y = Int(key), y > 1970 { years.insert(y) }
        }
        for key in profile.wrappedGamesByYear.keys {
            if let y = Int(key), y > 1970 { years.insert(y) }
        }
        return Array(years).sorted(by: >)
    }

    /// Spel som klarades under det valda året
    private var yearCompletedGames: [Game] {
        store.games.filter { game in
            guard game.status == .completed else { return false }
            if let y = game.completedYear {
                return y == selectedYear
            }
            if let d = game.completedDate {
                return Calendar.current.component(.year, from: d) == selectedYear
            }
            return false
        }
    }

    private var yearCompletedIDs: Set<UUID> {
        Set(yearCompletedGames.map(\.id))
    }

    /// Manuellt tillagda spel (pågående / ongoing / oavslutade) för det valda året
    private var yearAddedGames: [Game] {
        let addedIDs = Set(profile.getWrappedGameIDs(forYear: selectedYear))
        return store.games.filter { game in
            !yearCompletedIDs.contains(game.id) && addedIDs.contains(game.id)
        }
    }

    /// Alla spel i årets Spelår (avklarade detta år + tillagda pågående/ongoing)
    private var yearAllGames: [Game] {
        yearCompletedGames + yearAddedGames
    }

    /// Sorterad lista över alla spel i Spelåret (manuell ordning om satt, annars GOTY först -> betyg -> titel)
    private var sortedYearGames: [Game] {
        let customOrder = profile.getWrappedOrder(forYear: selectedYear)
        if !customOrder.isEmpty {
            var orderIndex: [UUID: Int] = [:]
            for (idx, id) in customOrder.enumerated() where orderIndex[id] == nil {
                orderIndex[id] = idx
            }

            return yearAllGames.sorted { a, b in
                let idxA = orderIndex[a.id]
                let idxB = orderIndex[b.id]
                if let ia = idxA, let ib = idxB { return ia < ib }
                if idxA != nil { return true }
                if idxB != nil { return false }

                let rA = a.rating ?? 0
                let rB = b.rating ?? 0
                if rA != rB { return rA > rB }
                return a.title.localizedCaseInsensitiveCompare(b.title) == .orderedAscending
            }
        }

        let gotyID = crownedGotyGame?.id
        return yearAllGames.sorted { a, b in
            if a.id == gotyID { return true }
            if b.id == gotyID { return false }
            let rA = a.rating ?? 0
            let rB = b.rating ?? 0
            if rA != rB { return rA > rB }
            return a.title.localizedCaseInsensitiveCompare(b.title) == .orderedAscending
        }
    }

    /// Kandidater för Game of the Year: ENDAST spel som faktiskt släpptes under `selectedYear`
    /// och som användaren spelat/klarat (eller lagt till i årets Spelår)
    private var gotyCandidateGames: [Game] {
        let yearOrderIndex: [UUID: Int] = Dictionary(
            uniqueKeysWithValues: sortedYearGames.enumerated().map { ($0.element.id, $0.offset) }
        )
        let yearAllIDSet = Set(yearAllGames.map(\.id))

        let matching = store.games.filter { game in
            guard effectiveReleaseYear(for: game) == selectedYear else { return false }
            return game.status != .notStarted || yearAllIDSet.contains(game.id)
        }

        return matching.sorted { a, b in
            let idxA = yearOrderIndex[a.id]
            let idxB = yearOrderIndex[b.id]
            if let ia = idxA, let ib = idxB { return ia < ib }
            if idxA != nil { return true }
            if idxB != nil { return false }

            let rA = a.rating ?? 0
            let rB = b.rating ?? 0
            if rA != rB { return rA > rB }

            let cA = a.status == .completed ? 1 : 0
            let cB = b.status == .completed ? 1 : 0
            if cA != cB { return cA > cB }

            return a.title.localizedCaseInsensitiveCompare(b.title) == .orderedAscending
        }
    }

    /// Avgör om detta är ett historiskt år utan egen dagboksaktivitet (rent GOTY Hall of Fame-läge)
    private var isHistoricalGotyOnlyYear: Bool {
        selectedYear < currentCalendarYear && yearAllGames.isEmpty
    }

    /// Det krönta GOTY-spelet för det valda året
    private var crownedGotyGame: Game? {
        guard let gotyId = profile.getGoty(forYear: selectedYear) else { return nil }
        return store.games.first { $0.id == gotyId }
    }

    /// Total beräknad och loggad speltid för året (tillagda ej-klara räknar enbart loggade timmar)
    private var totalYearHours: Int {
        let completedHours = yearCompletedGames.reduce(0) { total, game in
            let hours = max(Int(game.effectiveHoursPlayed), game.estimatedHours ?? 0)
            return total + hours
        }
        let addedHours = yearAddedGames.reduce(0) { total, game in
            return total + Int(game.effectiveHoursPlayed)
        }
        return completedHours + addedHours
    }

    /// Snittbetyg för årets spel i Spelåret
    private var averageYearRating: Double? {
        let rated = yearAllGames.compactMap { $0.rating }.filter { $0 > 0 }
        guard !rated.isEmpty else { return nil }
        return Double(rated.reduce(0, +)) / Double(rated.count)
    }

    /// Toppgenre för året
    private var topGenreForYear: String? {
        var counts: [String: Int] = [:]
        for g in yearAllGames {
            for genre in g.genres where !genre.isEmpty {
                counts[genre, default: 0] += 1
            }
        }
        return counts.max(by: { $0.value < $1.value })?.key
    }

    /// Mest spelade plattform för året
    private var topPlatformForYear: String? {
        var counts: [String: Int] = [:]
        for g in yearAllGames {
            for p in g.platforms where !p.isEmpty {
                counts[p, default: 0] += 1
            }
        }
        return counts.max(by: { $0.value < $1.value })?.key
    }

    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(spacing: 20) {
                    // 1. Årsväljare & Rubrik
                    yearSelectorHeader

                    // 2. GOTY Sektion (Krönt vinnare eller väljare – endast spel släppta valt år)
                    gotySection

                    // 3. Spelåret i siffror (döljs om det är ett äldre år utan loggade genomspelningar)
                    if !isHistoricalGotyOnlyYear {
                        wrappedStatsSection
                    }

                    // 4. Spel i ditt Spelår (topplista över klara + tillagda pågående/ongoing)
                    yearGamesListSection

                    // 5. Dela-kort knapp (visas om det finns spel i spelåret eller ett korat GOTY)
                    if !yearAllGames.isEmpty || crownedGotyGame != nil {
                        shareStoryButton
                    }
                }
                .padding(.horizontal, 16)
                .padding(.top, 10)
                .padding(.bottom, 40)
            }
            .background(Color(.systemGroupedBackground).ignoresSafeArea())
            .navigationTitle("Spelåret \(selectedYear)")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) {
                    Button("Klar") {
                        dismiss()
                    }
                    .fontWeight(.semibold)
                }
            }
            .sheet(isPresented: $showingShareStory) {
                let shareTop: [Game] = {
                    if !sortedYearGames.isEmpty {
                        return Array(sortedYearGames.prefix(3))
                    }
                    if let goty = crownedGotyGame {
                        return [goty]
                    }
                    return []
                }()
                YearWrappedShareView(
                    year: selectedYear,
                    goty: crownedGotyGame,
                    topGames: shareTop,
                    completedCount: yearCompletedGames.count,
                    totalHours: totalYearHours,
                    avgRating: averageYearRating,
                    topGenre: topGenreForYear,
                    topPlatform: topPlatformForYear,
                    username: profile.username.isEmpty ? "Spelare" : profile.username,
                    avatarType: profile.avatarType
                )
            }
            .sheet(isPresented: $showingAddGamesSheet) {
                YearWrappedAddGamesSheet(
                    year: selectedYear,
                    excludedGameIDs: yearCompletedIDs
                )
                .environmentObject(store)
                .environmentObject(profile)
            }
            .sheet(isPresented: $showingReorderSheet) {
                YearWrappedReorderSheet(
                    year: selectedYear,
                    initialGames: sortedYearGames,
                    yearCompletedIDs: yearCompletedIDs
                )
                .environmentObject(profile)
            }
        }
    }

    // MARK: - 1. Årsväljare
    private var yearSelectorHeader: some View {
        HStack {
            VStack(alignment: .leading, spacing: 2) {
                Text("SPELÅRET WRAPPED")
                    .font(.system(size: 11, weight: .black))
                    .foregroundStyle(Color.amber)
                    .tracking(1.5)

                Text("Sammanfattning & GOTY")
                    .font(.title2.weight(.bold))
                    .foregroundStyle(.primary)
            }

            Spacer()

            Picker("År", selection: $selectedYear) {
                ForEach(availableYears, id: \.self) { y in
                    let hasGoty = profile.getGoty(forYear: y) != nil
                    Text(hasGoty ? "\(String(y)) 👑" : "\(String(y))").tag(y)
                }
            }
            .pickerStyle(.menu)
            .tint(.amber)
            .font(.subheadline.weight(.bold))
            .padding(.horizontal, 8)
            .padding(.vertical, 4)
            .background(Color(.secondarySystemGroupedBackground), in: Capsule())
            .overlay(Capsule().stroke(Color.amber.opacity(0.3), lineWidth: 1))
        }
        .padding(.top, 4)
    }

    // MARK: - 2. GOTY Sektion
    private var gotySection: some View {
        VStack(alignment: .leading, spacing: 12) {
            HStack(spacing: 6) {
                Text("👑")
                    .font(.title3)
                VStack(alignment: .leading, spacing: 1) {
                    Text("Game of the Year \(String(selectedYear))")
                        .font(.headline)
                        .foregroundStyle(.primary)
                    Text("Endast spel släppta \(String(selectedYear)) • Sparas i Hall of Fame")
                        .font(.system(size: 10.5, weight: .medium))
                        .foregroundStyle(.secondary)
                }
                Spacer()

                if crownedGotyGame != nil {
                    Button("Byt vinnare") {
                        withAnimation {
                            profile.setGoty(gameId: nil, forYear: selectedYear)
                        }
                    }
                    .font(.caption.weight(.bold))
                    .foregroundStyle(Color.amber)
                }
            }

            if let goty = crownedGotyGame {
                // Det valda vinnarspelet
                crownedGotyCard(goty: goty)
            } else {
                // Ingen vald än: Väljare
                unselectedGotyPicker
            }
        }
        .padding(16)
        .background(
            LinearGradient(
                colors: [Color.amber.opacity(0.12), Color(.secondarySystemGroupedBackground)],
                startPoint: .topLeading,
                endPoint: .bottomTrailing
            )
        )
        .clipShape(RoundedRectangle(cornerRadius: 20, style: .continuous))
        .overlay(
            RoundedRectangle(cornerRadius: 20, style: .continuous)
                .stroke(crownedGotyGame != nil ? Color.amber.opacity(0.4) : Color.white.opacity(0.08), lineWidth: 1.5)
        )
    }

    /// Krönt GOTY Kort
    private func crownedGotyCard(goty: Game) -> some View {
        HStack(spacing: 16) {
            // Omslag med guldkrona
            ZStack(alignment: .topLeading) {
                if let url = goty.coverURL {
                    AsyncImage(url: url) { phase in
                        switch phase {
                        case .success(let image):
                            image.resizable().aspectRatio(contentMode: .fill)
                        default:
                            Color.zinc800
                        }
                    }
                    .frame(width: 80, height: 110)
                    .clipShape(RoundedRectangle(cornerRadius: 12, style: .continuous))
                } else {
                    RoundedRectangle(cornerRadius: 12, style: .continuous)
                        .fill(Color.zinc800)
                        .frame(width: 80, height: 110)
                        .overlay(Image(systemName: "gamecontroller.fill").foregroundStyle(.white.opacity(0.3)))
                }

                // Guld-tag
                Text("1:A PLATS 👑")
                    .font(.system(size: 8.5, weight: .black))
                    .foregroundStyle(.black)
                    .padding(.horizontal, 5)
                    .padding(.vertical, 2.5)
                    .background(Color.amber, in: RoundedRectangle(cornerRadius: 4, style: .continuous))
                    .padding(4)
            }

            VStack(alignment: .leading, spacing: 6) {
                Text("DITT ÅRETS SPEL \(selectedYear)")
                    .font(.system(size: 10, weight: .black))
                    .foregroundStyle(Color.amber)
                    .tracking(1)

                Text(goty.title)
                    .font(.title3.weight(.bold))
                    .foregroundStyle(.primary)
                    .lineLimit(2)

                HStack(spacing: 8) {
                    if let r = goty.rating, r > 0 {
                        HStack(spacing: 4) {
                            Image(systemName: "star.fill")
                                .foregroundStyle(Color.amber)
                                .font(.system(size: 11))
                            Text("\(r) / 10")
                                .font(.subheadline.weight(.bold))
                                .foregroundStyle(Color.amber)
                        }
                    }

                    if !yearCompletedIDs.contains(goty.id) {
                        statusBadge(for: goty)
                    }
                }

                if !goty.genres.isEmpty {
                    Text(goty.genres.prefix(2).joined(separator: " • "))
                        .font(.caption)
                        .foregroundStyle(.secondary)
                        .lineLimit(1)
                }
            }

            Spacer()
        }
        .padding(12)
        .background(Color.black.opacity(0.2))
        .clipShape(RoundedRectangle(cornerRadius: 14, style: .continuous))
    }

    /// Om inget GOTY är valt – visa kandidater släppta `selectedYear` att klicka på
    private var unselectedGotyPicker: some View {
        VStack(alignment: .leading, spacing: 10) {
            Text("Välj din vinnare bland spel du spelat som släpptes \(String(selectedYear)):")
                .font(.caption)
                .foregroundStyle(.secondary)

            if gotyCandidateGames.isEmpty {
                HStack(spacing: 8) {
                    Image(systemName: "info.circle")
                        .foregroundStyle(Color.amber)
                    Text("Inga spelade spel släppta \(String(selectedYear)) hittades i biblioteket än. Markera ett \(String(selectedYear))-spel som påbörjat eller klart för att kora GOTY \(String(selectedYear)).")
                        .font(.caption)
                        .foregroundStyle(.secondary)
                }
                .padding(12)
                .background(Color(.tertiarySystemGroupedBackground), in: RoundedRectangle(cornerRadius: 12))
            } else {
                ScrollView(.horizontal, showsIndicators: false) {
                    HStack(spacing: 12) {
                        ForEach(gotyCandidateGames) { game in
                            let isNonCompleted = game.status != .completed
                            Button {
                                selectGoty(game: game)
                            } label: {
                                VStack(alignment: .leading, spacing: 6) {
                                    ZStack {
                                        if let url = game.coverURL {
                                            AsyncImage(url: url) { phase in
                                                switch phase {
                                                case .success(let image):
                                                    image.resizable().aspectRatio(contentMode: .fill)
                                                default:
                                                    Color.zinc800
                                                }
                                            }
                                            .frame(width: 90, height: 125)
                                            .clipShape(RoundedRectangle(cornerRadius: 12, style: .continuous))
                                        } else {
                                            RoundedRectangle(cornerRadius: 12, style: .continuous)
                                                .fill(Color.zinc800)
                                                .frame(width: 90, height: 125)
                                                .overlay(Image(systemName: "gamecontroller").foregroundStyle(.white.opacity(0.3)))
                                        }

                                        // Överlägg: status (vänster) och betyg (höger)
                                        VStack {
                                            HStack(alignment: .top, spacing: 2) {
                                                if isNonCompleted {
                                                    Text(game.playTypes.contains(.ongoing) && game.status != .playing ? "Ongoing" : game.statusDisplayTitle)
                                                        .font(.system(size: 8, weight: .bold))
                                                        .foregroundStyle(.white)
                                                        .lineLimit(1)
                                                        .padding(.horizontal, 4.5)
                                                        .padding(.vertical, 2)
                                                        .background(game.status.color.opacity(0.88), in: Capsule())
                                                }
                                                Spacer(minLength: 0)
                                                if let r = game.rating, r > 0 {
                                                    Text("★ \(r)")
                                                        .font(.system(size: 9, weight: .bold))
                                                        .foregroundStyle(.white)
                                                        .padding(.horizontal, 4)
                                                        .padding(.vertical, 2)
                                                        .background(Color.black.opacity(0.75), in: Capsule())
                                                }
                                            }
                                            .padding(4)
                                            Spacer()
                                        }
                                        .frame(width: 90, height: 125)
                                    }

                                    Text(game.title)
                                        .font(.caption.weight(.bold))
                                        .foregroundStyle(.primary)
                                        .lineLimit(1)
                                        .frame(width: 90, alignment: .leading)

                                    Text("Välj som GOTY 👑")
                                        .font(.system(size: 9, weight: .bold))
                                        .foregroundStyle(Color.amber)
                                }
                            }
                            .buttonStyle(.plain)
                        }
                    }
                    .padding(.vertical, 4)
                }
            }
        }
    }

    private func selectGoty(game: Game) {
        let generator = UIImpactFeedbackGenerator(style: .medium)
        generator.impactOccurred()
        withAnimation(.spring(response: 0.35, dampingFraction: 0.75)) {
            profile.setGoty(gameId: game.id, forYear: selectedYear)
        }
    }

    // MARK: - 3. Spelåret i siffror (Wrapped Stats)
    private var wrappedStatsSection: some View {
        VStack(alignment: .leading, spacing: 14) {
            Text("Spelåret i siffror")
                .font(.headline)
                .foregroundStyle(.primary)

            LazyVGrid(columns: [GridItem(.flexible(), spacing: 12), GridItem(.flexible(), spacing: 12)], spacing: 12) {
                statCard(
                    icon: "checkmark.seal.fill",
                    color: .green,
                    title: "Genomspelade",
                    value: "\(yearCompletedGames.count) spel",
                    subtitle: yearAddedGames.isEmpty ? "under \(selectedYear)" : "+ \(yearAddedGames.count) tillagda"
                )

                statCard(
                    icon: "clock.fill",
                    color: .orange,
                    title: "Speltid",
                    value: totalYearHours > 0 ? "\(totalYearHours) tim" : "—",
                    subtitle: "Main Story & loggat"
                )

                statCard(
                    icon: "star.fill",
                    color: .amber,
                    title: "Snittbetyg",
                    value: averageYearRating.map { String(format: "%.1f", $0) } ?? "—",
                    subtitle: "Betygsatta spel"
                )

                statCard(
                    icon: "gamecontroller.fill",
                    color: .blue,
                    title: "Toppgenre",
                    value: topGenreForYear ?? "—",
                    subtitle: topPlatformForYear ?? "Olika plattformar"
                )
            }

            // Årsmålskort för det valda året
            if profile.annualGamingGoal > 0 {
                let goal = profile.annualGamingGoal
                let count = yearCompletedGames.count
                let pct = min(1.0, Double(count) / Double(max(1, goal)))

                VStack(alignment: .leading, spacing: 8) {
                    HStack {
                        Text("🎯 Årsmål \(selectedYear)")
                            .font(.caption.weight(.bold))
                            .foregroundStyle(.secondary)
                        Spacer()
                        Text("\(count) av \(goal) spel (\(Int(pct * 100))%)")
                            .font(.caption.weight(.bold))
                            .foregroundStyle(count >= goal ? Color.green : Color.primary)
                    }

                    GeometryReader { geo in
                        ZStack(alignment: .leading) {
                            Capsule()
                                .fill(Color.zinc800)
                            Capsule()
                                .fill(count >= goal ? Color.green : Color.red)
                                .frame(width: geo.size.width * CGFloat(pct))
                        }
                    }
                    .frame(height: 8)
                }
                .padding(14)
                .background(Color(.secondarySystemGroupedBackground), in: RoundedRectangle(cornerRadius: 14))
            }
        }
        .padding(16)
        .background(Color(.secondarySystemGroupedBackground))
        .clipShape(RoundedRectangle(cornerRadius: 20, style: .continuous))
    }

    private func statCard(icon: String, color: Color, title: String, value: String, subtitle: String) -> some View {
        VStack(alignment: .leading, spacing: 4) {
            HStack {
                Image(systemName: icon)
                    .foregroundStyle(color)
                    .font(.caption.weight(.bold))
                Spacer()
            }

            Text(value)
                .font(.title3.weight(.heavy))
                .foregroundStyle(.primary)
                .lineLimit(1)
                .minimumScaleFactor(0.8)
                .padding(.top, 2)

            Text(title)
                .font(.caption2.weight(.semibold))
                .foregroundStyle(.secondary)

            Text(subtitle)
                .font(.system(size: 10, weight: .medium))
                .foregroundStyle(color.opacity(0.9))
                .lineLimit(1)
        }
        .padding(12)
        .background(Color(.tertiarySystemGroupedBackground))
        .clipShape(RoundedRectangle(cornerRadius: 14, style: .continuous))
    }

    // MARK: - 4. Spel i ditt Spelår (Klara + Tillagda pågående/ongoing)
    private var yearGamesListSection: some View {
        VStack(alignment: .leading, spacing: 12) {
            HStack {
                HStack(spacing: 6) {
                    Text("Spel i ditt Spelår \(selectedYear)")
                        .font(.headline)
                        .foregroundStyle(.primary)
                    if !sortedYearGames.isEmpty {
                        Text("(\(sortedYearGames.count))")
                            .font(.caption.weight(.bold))
                            .foregroundStyle(.secondary)
                    }
                }

                Spacer()

                HStack(spacing: 6) {
                    if sortedYearGames.count > 1 {
                        Button {
                            showingReorderSheet = true
                        } label: {
                            HStack(spacing: 4) {
                                Image(systemName: "arrow.up.arrow.down")
                                    .font(.system(size: 10, weight: .bold))
                                Text("Ordna")
                                    .font(.caption.weight(.bold))
                            }
                            .padding(.horizontal, 10)
                            .padding(.vertical, 5)
                            .background(Color(.secondarySystemGroupedBackground), in: Capsule())
                            .overlay(Capsule().stroke(Color.white.opacity(0.12), lineWidth: 1))
                            .foregroundStyle(.primary)
                        }
                        .buttonStyle(.plain)
                    }

                    Button {
                        showingAddGamesSheet = true
                    } label: {
                        HStack(spacing: 4) {
                            Image(systemName: "plus")
                                .font(.system(size: 10, weight: .bold))
                            Text("Lägg till")
                                .font(.caption.weight(.bold))
                        }
                        .padding(.horizontal, 10)
                        .padding(.vertical, 5)
                        .background(Color(.secondarySystemGroupedBackground), in: Capsule())
                        .overlay(Capsule().stroke(Color.amber.opacity(0.35), lineWidth: 1))
                        .foregroundStyle(Color.amber)
                    }
                    .buttonStyle(.plain)
                }
            }

            if sortedYearGames.isEmpty {
                VStack(spacing: 10) {
                    Text(
                        isHistoricalGotyOnlyYear
                        ? "Inga spel loggade som avklarade under \(String(selectedYear)). Du kan ändå kora ditt Game of the Year \(String(selectedYear)) ovan för din GOTY Hall of Fame, eller lägga till spel nedan."
                        : "Inga klara eller tillagda spel för \(String(selectedYear)) än. Lägg till pågående eller ongoing-spel som du vill ha med i årets topplista!"
                    )
                        .font(.caption)
                        .foregroundStyle(.secondary)
                        .multilineTextAlignment(.center)

                    Button {
                        showingAddGamesSheet = true
                    } label: {
                        HStack(spacing: 6) {
                            Image(systemName: "plus.circle.fill")
                            Text(
                                selectedYear < currentCalendarYear
                                ? "Bygg topplista med spel från \(String(selectedYear))"
                                : "Lägg till pågående / ongoing spel"
                            )
                                .font(.caption.weight(.bold))
                        }
                        .padding(.horizontal, 14)
                        .padding(.vertical, 8)
                        .background(Color.amber.opacity(0.15), in: Capsule())
                        .foregroundStyle(Color.amber)
                    }
                    .buttonStyle(.plain)
                }
                .frame(maxWidth: .infinity)
                .padding(16)
                .background(Color(.secondarySystemGroupedBackground))
                .clipShape(RoundedRectangle(cornerRadius: 16))
            } else {
                VStack(spacing: 8) {
                    ForEach(Array(sortedYearGames.enumerated()), id: \.element.id) { index, game in
                        let isGoty = game.id == crownedGotyGame?.id
                        let isManuallyAdded = !yearCompletedIDs.contains(game.id)
                        let relYear = effectiveReleaseYear(for: game)
                        let isEligibleForGoty = relYear == selectedYear

                        HStack(spacing: 10) {
                            Text("#\(index + 1)")
                                .font(.caption.weight(.bold))
                                .foregroundStyle((index == 0 || isGoty) ? Color.amber : Color.secondary)
                                .frame(width: 22, alignment: .leading)

                            if let url = game.coverURL {
                                AsyncImage(url: url) { phase in
                                    switch phase {
                                    case .success(let image):
                                        image.resizable().aspectRatio(contentMode: .fill)
                                    default:
                                        Color.zinc800
                                    }
                                }
                                .frame(width: 36, height: 48)
                                .clipShape(RoundedRectangle(cornerRadius: 6))
                            } else {
                                RoundedRectangle(cornerRadius: 6)
                                    .fill(Color.zinc800)
                                    .frame(width: 36, height: 48)
                                    .overlay(
                                        Image(systemName: "gamecontroller.fill")
                                            .font(.caption2)
                                            .foregroundStyle(.white.opacity(0.3))
                                    )
                            }

                            VStack(alignment: .leading, spacing: 3) {
                                HStack(spacing: 5) {
                                    Text(game.title)
                                        .font(.subheadline.weight(.semibold))
                                        .foregroundStyle(.primary)
                                        .lineLimit(1)

                                    if isGoty {
                                        Text("👑 GOTY")
                                            .font(.system(size: 8.5, weight: .black))
                                            .foregroundStyle(.black)
                                            .padding(.horizontal, 5)
                                            .padding(.vertical, 1.5)
                                            .background(Color.amber, in: Capsule())
                                    }
                                }

                                HStack(spacing: 6) {
                                    statusBadge(for: game)

                                    if let ry = relYear, ry != selectedYear {
                                        Text("Släppt \(String(ry))")
                                            .font(.system(size: 9.5, weight: .semibold))
                                            .foregroundStyle(.secondary)
                                            .padding(.horizontal, 5.5)
                                            .padding(.vertical, 2)
                                            .background(Color(.tertiarySystemGroupedBackground), in: Capsule())
                                    } else if let plat = game.platforms.first {
                                        Text(plat)
                                            .font(.caption2)
                                            .foregroundStyle(.secondary)
                                            .lineLimit(1)
                                    }
                                }
                            }

                            Spacer(minLength: 4)

                            HStack(spacing: 6) {
                                if let r = game.rating, r > 0 {
                                    HStack(spacing: 2.5) {
                                        Image(systemName: "star.fill")
                                            .font(.system(size: 9.5))
                                            .foregroundStyle(Color.amber)
                                        Text("\(r)")
                                            .font(.caption.weight(.bold))
                                            .foregroundStyle(Color.amber)
                                    }
                                    .padding(.horizontal, 7)
                                    .padding(.vertical, 4)
                                    .background(Color.amber.opacity(0.12), in: Capsule())
                                }

                                if !isGoty && isEligibleForGoty {
                                    Button {
                                        selectGoty(game: game)
                                    } label: {
                                        Image(systemName: "crown")
                                            .font(.system(size: 12, weight: .semibold))
                                            .foregroundStyle(Color.amber)
                                            .padding(6)
                                            .background(Color.amber.opacity(0.12), in: Circle())
                                    }
                                    .buttonStyle(.plain)
                                    .accessibilityLabel("Kora \(game.title) till Game of the Year \(String(selectedYear))")
                                }

                                if isManuallyAdded {
                                    Button {
                                        withAnimation {
                                            profile.removeWrappedGame(game.id, forYear: selectedYear)
                                        }
                                    } label: {
                                        Image(systemName: "xmark")
                                            .font(.system(size: 10, weight: .bold))
                                            .foregroundStyle(.secondary)
                                            .padding(6)
                                            .background(Color(.tertiarySystemGroupedBackground), in: Circle())
                                    }
                                    .buttonStyle(.plain)
                                    .accessibilityLabel("Ta bort \(game.title) från Spelåret")
                                }
                            }
                        }
                        .padding(.vertical, 4)

                        if index < sortedYearGames.count - 1 {
                            Divider()
                        }
                    }
                }
                .padding(14)
                .background(Color(.secondarySystemGroupedBackground))
                .clipShape(RoundedRectangle(cornerRadius: 16))
            }
        }
    }

    private func statusBadge(for game: Game) -> some View {
        let isCompletedThisYear = yearCompletedIDs.contains(game.id)
        let color: Color = isCompletedThisYear ? .teal : game.status.color
        let title: String = isCompletedThisYear ? game.status.title(for: game.playTypes) : game.statusDisplayTitle
        let isOngoing = game.playTypes.contains(.ongoing)

        return HStack(spacing: 4) {
            HStack(spacing: 3) {
                Circle()
                    .fill(color)
                    .frame(width: 5, height: 5)
                Text(title)
                    .font(.system(size: 9.5, weight: .bold))
                    .foregroundStyle(color)
            }
            .padding(.horizontal, 6)
            .padding(.vertical, 2)
            .background(color.opacity(0.14), in: Capsule())

            if isOngoing && !isCompletedThisYear {
                HStack(spacing: 2) {
                    Image(systemName: "infinity")
                        .font(.system(size: 8, weight: .bold))
                    Text("Ongoing")
                        .font(.system(size: 9, weight: .bold))
                }
                .foregroundStyle(Color.indigo)
                .padding(.horizontal, 5.5)
                .padding(.vertical, 2)
                .background(Color.indigo.opacity(0.14), in: Capsule())
            }
        }
    }

    // MARK: - 5. Dela-knapp
    private var shareStoryButton: some View {
        Button {
            showingShareStory = true
        } label: {
            HStack(spacing: 8) {
                Image(systemName: "square.and.arrow.up.fill")
                Text("Dela ditt Spelår \(selectedYear)")
                    .fontWeight(.bold)
            }
            .frame(maxWidth: .infinity)
            .padding(.vertical, 14)
            .background(
                LinearGradient(colors: [Color.red, Color.amber], startPoint: .leading, endPoint: .trailing)
            )
            .foregroundStyle(.white)
            .clipShape(RoundedRectangle(cornerRadius: 16, style: .continuous))
            .shadow(color: Color.red.opacity(0.3), radius: 10, y: 4)
        }
        .padding(.top, 8)
    }
}

// MARK: - Story Card För Delning (9:16)
struct YearWrappedShareView: View {
    let year: Int
    let goty: Game?
    let topGames: [Game]
    let completedCount: Int
    let totalHours: Int
    let avgRating: Double?
    let topGenre: String?
    let topPlatform: String?
    let username: String
    let avatarType: String

    @Environment(\.dismiss) private var dismiss
    @Environment(\.displayScale) private var displayScale
    @State private var preloadedCovers: [UUID: UIImage] = [:]
    @State private var renderedImage: UIImage? = nil
    @State private var showingActivitySheet = false
    @State private var isRendering = false

    private var firstPlace: Game? { topGames.indices.contains(0) ? topGames[0] : goty }
    private var secondPlace: Game? { topGames.indices.contains(1) ? topGames[1] : nil }
    private var thirdPlace: Game? { topGames.indices.contains(2) ? topGames[2] : nil }

    private var isFirstPlaceCrownedGoty: Bool {
        guard let first = firstPlace, let goty = goty else { return false }
        return first.id == goty.id
    }

    var body: some View {
        NavigationStack {
            VStack(spacing: 16) {
                Spacer()

                // Själva story-kortet
                storyCardContent
                    .frame(width: 340, height: 580)
                    .clipShape(RoundedRectangle(cornerRadius: 28, style: .continuous))
                    .shadow(color: Color.black.opacity(0.5), radius: 25, y: 10)

                Spacer()

                Button {
                    Task {
                        await renderAndShare()
                    }
                } label: {
                    HStack(spacing: 8) {
                        if isRendering {
                            ProgressView()
                                .tint(.white)
                        } else {
                            Image(systemName: "square.and.arrow.up")
                        }
                        Text(isRendering ? "Förbereder bild..." : "Dela eller spara bild")
                            .font(.headline)
                    }
                    .frame(maxWidth: .infinity)
                    .padding(.vertical, 14)
                    .background(
                        LinearGradient(colors: [Color.red, Color.amber], startPoint: .leading, endPoint: .trailing)
                    )
                    .foregroundStyle(.white)
                    .clipShape(RoundedRectangle(cornerRadius: 16, style: .continuous))
                    .shadow(color: Color.red.opacity(0.35), radius: 8, x: 0, y: 4)
                }
                .disabled(isRendering)
                .padding(.horizontal, 24)
                .padding(.bottom, 12)
            }
            .background(Color.black.ignoresSafeArea())
            .navigationTitle("Dela Story")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) {
                    Button("Klar") {
                        dismiss()
                    }
                    .foregroundStyle(.white)
                }
            }
            .sheet(isPresented: $showingActivitySheet) {
                if let img = renderedImage {
                    ShareActivityView(activityItems: [img])
                }
            }
            .task {
                await preloadTopCovers()
            }
        }
    }

    private func preloadTopCovers() async {
        let gamesToLoad = Array([firstPlace, secondPlace, thirdPlace].compactMap { $0 })
        guard !gamesToLoad.isEmpty else { return }

        var images: [UUID: UIImage] = [:]
        await withTaskGroup(of: (UUID, UIImage?).self) { group in
            for game in gamesToLoad {
                guard let url = game.coverURL else { continue }
                group.addTask {
                    if let cached = await CoverImageCache.shared.image(for: url) {
                        return (game.id, cached)
                    }
                    if let (data, _) = try? await URLSession.shared.data(from: url),
                       let img = UIImage(data: data) {
                        await CoverImageCache.shared.insert(img, data: data, for: url)
                        return (game.id, img)
                    }
                    return (game.id, nil)
                }
            }

            for await (id, img) in group {
                if let img = img {
                    images[id] = img
                }
            }
        }

        await MainActor.run {
            self.preloadedCovers = images
        }
    }

    @MainActor
    private func renderAndShare() async {
        isRendering = true
        defer { isRendering = false }

        if preloadedCovers.isEmpty {
            await preloadTopCovers()
        }

        let renderer = ImageRenderer(content: storyCardContent.frame(width: 340, height: 580))
        renderer.scale = displayScale > 0 ? displayScale : 3.0

        if let uiImage = renderer.uiImage {
            self.renderedImage = uiImage
            self.showingActivitySheet = true
            UIImpactFeedbackGenerator(style: .medium).impactOccurred()
        }
    }

    @ViewBuilder
    private func coverImage(for game: Game, width: CGFloat, height: CGFloat, cornerRadius: CGFloat) -> some View {
        Group {
            if let preloaded = preloadedCovers[game.id] {
                Image(uiImage: preloaded)
                    .resizable()
                    .aspectRatio(contentMode: .fill)
            } else if let url = game.coverURL {
                AsyncImage(url: url) { phase in
                    switch phase {
                    case .success(let image):
                        image.resizable().aspectRatio(contentMode: .fill)
                    default:
                        Color.zinc800
                    }
                }
            } else {
                Color.zinc800
                    .overlay(
                        Image(systemName: "gamecontroller.fill")
                            .foregroundStyle(.white.opacity(0.28))
                    )
            }
        }
        .frame(width: width, height: height)
        .clipShape(RoundedRectangle(cornerRadius: cornerRadius, style: .continuous))
    }

    private var storyCardContent: some View {
        ZStack {
            // Bakgrundsgradient
            LinearGradient(
                colors: [Color(hex: "1a1306"), Color(hex: "0d0e12"), Color(hex: "17090b")],
                startPoint: .topLeading,
                endPoint: .bottomTrailing
            )

            // Subtil gyllene glöd bakom podiumet
            Circle()
                .fill(Color.amber.opacity(0.18))
                .frame(width: 260, height: 260)
                .blur(radius: 65)
                .offset(y: -85)

            VStack(spacing: 12) {
                // Header med användare och Gameshelf
                HStack {
                    HStack(spacing: 8) {
                        Text(avatarType.contains("preset:") ? "🎮" : "🕹️")
                            .font(.system(size: 15))
                            .frame(width: 26, height: 26)
                            .background(Color.white.opacity(0.1), in: Circle())
                        Text(username)
                            .font(.system(size: 12.5, weight: .bold))
                            .foregroundStyle(.white)
                    }

                    Spacer()

                    HStack(spacing: 4) {
                        Image(systemName: "books.vertical.fill")
                            .font(.system(size: 10.5))
                            .foregroundStyle(Color.red)
                        Text("GAMESHELF")
                            .font(.system(size: 9.5, weight: .black))
                            .foregroundStyle(.white.opacity(0.8))
                            .tracking(1.2)
                    }
                }
                .padding(.horizontal, 20)
                .padding(.top, 20)

                // Titel
                VStack(spacing: 3) {
                    Text("SPELÅRET \(String(year))")
                        .font(.system(size: 26, weight: .black))
                        .foregroundStyle(
                            LinearGradient(colors: [.white, Color.amber], startPoint: .topLeading, endPoint: .bottomTrailing)
                        )
                    Text(secondPlace != nil ? "WRAPPED • TOPP \(thirdPlace != nil ? "3" : "2")" : "WRAPPED")
                        .font(.system(size: 10.5, weight: .heavy))
                        .foregroundStyle(Color.amber)
                        .tracking(3.5)
                }

                // Topp 3 Podium / GOTY Showcase
                if let first = firstPlace {
                    VStack(spacing: 10) {
                        // Omslags-podium (#2 vänster, #1 GOTY störst i mitten, #3 höger)
                        HStack(alignment: .bottom, spacing: 10) {
                            if let second = secondPlace {
                                podiumSideCover(
                                    game: second,
                                    rankLabel: goty?.id == second.id ? "👑 #2" : "#2",
                                    accent: goty?.id == second.id ? Color.amber : Color(hex: "CBD5E1"),
                                    rotation: thirdPlace != nil ? -3 : 0
                                )
                            }

                            // #1 GOTY – störst och upphöjd i mitten
                            ZStack(alignment: .top) {
                                coverImage(for: first, width: 112, height: 152, cornerRadius: 15)
                                    .overlay(
                                        RoundedRectangle(cornerRadius: 15, style: .continuous)
                                            .stroke(
                                                LinearGradient(
                                                    colors: [Color.amber, Color(hex: "FDE68A"), Color.amber],
                                                    startPoint: .topLeading,
                                                    endPoint: .bottomTrailing
                                                ),
                                                lineWidth: 2.2
                                            )
                                    )
                                    .shadow(color: Color.amber.opacity(0.45), radius: 14, y: 5)

                                Text(isFirstPlaceCrownedGoty ? "👑 GOTY" : "🏆 #1")
                                    .font(.system(size: 9, weight: .black))
                                    .foregroundStyle(.black)
                                    .padding(.horizontal, 8)
                                    .padding(.vertical, 3)
                                    .background(Color.amber, in: Capsule())
                                    .shadow(color: .black.opacity(0.35), radius: 4, y: 2)
                                    .offset(y: -10)
                            }
                            .padding(.bottom, secondPlace != nil ? 12 : 0)

                            if let third = thirdPlace {
                                podiumSideCover(
                                    game: third,
                                    rankLabel: goty?.id == third.id ? "👑 #3" : "#3",
                                    accent: goty?.id == third.id ? Color.amber : Color(hex: "D97706"),
                                    rotation: 3
                                )
                            }
                        }
                        .padding(.top, 10)

                        // #1 Titel & betyg
                        VStack(spacing: 2) {
                            Text(first.title)
                                .font(.system(size: 15, weight: .heavy))
                                .foregroundStyle(.white)
                                .lineLimit(1)
                                .frame(maxWidth: 280)

                            if let r = first.rating, r > 0 {
                                Text("★ \(r) / 10")
                                    .font(.system(size: 11, weight: .bold))
                                    .foregroundStyle(Color.amber)
                            }
                        }

                        // Kompakt lista för #2 och #3 med fulla titlar
                        if secondPlace != nil || thirdPlace != nil {
                            VStack(spacing: 6) {
                                if let second = secondPlace {
                                    runnerUpRow(
                                        rank: goty?.id == second.id ? "👑 #2" : "#2",
                                        game: second,
                                        accent: goty?.id == second.id ? Color.amber : Color(hex: "CBD5E1")
                                    )
                                }

                                if secondPlace != nil && thirdPlace != nil {
                                    Divider()
                                        .background(Color.white.opacity(0.09))
                                }

                                if let third = thirdPlace {
                                    runnerUpRow(
                                        rank: goty?.id == third.id ? "👑 #3" : "#3",
                                        game: third,
                                        accent: goty?.id == third.id ? Color.amber : Color(hex: "D97706")
                                    )
                                }
                            }
                            .padding(.horizontal, 12)
                            .padding(.vertical, 8)
                            .background(Color.white.opacity(0.05), in: RoundedRectangle(cornerRadius: 14, style: .continuous))
                            .overlay(
                                RoundedRectangle(cornerRadius: 14, style: .continuous)
                                    .stroke(Color.white.opacity(0.08), lineWidth: 1)
                            )
                            .padding(.horizontal, 20)
                        }

                        // Om korat GOTY för året inte ligger i topp 3 på Spelåret-listan, lyft fram det separat
                        if let goty = goty,
                           goty.id != firstPlace?.id && goty.id != secondPlace?.id && goty.id != thirdPlace?.id {
                            HStack(spacing: 6) {
                                Text("👑 GOTY \(String(year)):")
                                    .font(.system(size: 10, weight: .black))
                                    .foregroundStyle(Color.amber)
                                Text(goty.title)
                                    .font(.system(size: 11, weight: .bold))
                                    .foregroundStyle(.white)
                                    .lineLimit(1)
                            }
                            .padding(.horizontal, 12)
                            .padding(.vertical, 5)
                            .background(Color.amber.opacity(0.14), in: Capsule())
                            .overlay(Capsule().stroke(Color.amber.opacity(0.35), lineWidth: 1))
                        }
                    }
                }

                Spacer(minLength: 4)

                // Statistik-ruta i botten
                VStack(spacing: 8) {
                    HStack {
                        miniStat(value: "\(completedCount)", label: "Genomspelade")
                        Divider().background(Color.white.opacity(0.1)).frame(height: 28)
                        miniStat(value: totalHours > 0 ? "\(totalHours)h" : "—", label: "Speltid")
                        Divider().background(Color.white.opacity(0.1)).frame(height: 28)
                        miniStat(value: avgRating.map { String(format: "%.1f", $0) } ?? "—", label: "Snittbetyg")
                    }

                    if let genre = topGenre {
                        Text("Favoritgenre: \(genre)")
                            .font(.system(size: 10, weight: .medium))
                            .foregroundStyle(.white.opacity(0.65))
                    }
                }
                .padding(.horizontal, 14)
                .padding(.vertical, 12)
                .background(Color.white.opacity(0.06), in: RoundedRectangle(cornerRadius: 18, style: .continuous))
                .overlay(
                    RoundedRectangle(cornerRadius: 18, style: .continuous)
                        .stroke(Color.white.opacity(0.1), lineWidth: 1)
                )
                .padding(.horizontal, 20)
                .padding(.bottom, 20)
            }
        }
    }

    private func podiumSideCover(game: Game, rankLabel: String, accent: Color, rotation: Double) -> some View {
        ZStack(alignment: .top) {
            coverImage(for: game, width: 76, height: 104, cornerRadius: 11)
                .overlay(
                    RoundedRectangle(cornerRadius: 11, style: .continuous)
                        .stroke(accent.opacity(0.65), lineWidth: 1.4)
                )
                .shadow(color: .black.opacity(0.45), radius: 8, y: 4)

            Text(rankLabel)
                .font(.system(size: 8.5, weight: .black))
                .foregroundStyle(.black)
                .padding(.horizontal, 6)
                .padding(.vertical, 2)
                .background(accent, in: Capsule())
                .offset(y: -8)
        }
        .rotationEffect(.degrees(rotation))
    }

    private func runnerUpRow(rank: String, game: Game, accent: Color) -> some View {
        HStack(spacing: 8) {
            Text(rank)
                .font(.system(size: 10, weight: .black))
                .foregroundStyle(.black)
                .padding(.horizontal, 6)
                .padding(.vertical, 2)
                .background(accent, in: Capsule())

            Text(game.title)
                .font(.system(size: 12, weight: .semibold))
                .foregroundStyle(.white.opacity(0.92))
                .lineLimit(1)

            Spacer(minLength: 4)

            if let r = game.rating, r > 0 {
                Text("★ \(r)")
                    .font(.system(size: 10.5, weight: .bold))
                    .foregroundStyle(accent)
            }
        }
    }

    private func miniStat(value: String, label: String) -> some View {
        VStack(spacing: 2) {
            Text(value)
                .font(.system(size: 16, weight: .heavy))
                .foregroundStyle(.white)
            Text(label)
                .font(.system(size: 9.5, weight: .medium))
                .foregroundStyle(.white.opacity(0.6))
        }
        .frame(maxWidth: .infinity)
    }
}

// MARK: - Sheet för att lägga till spel i Spelåret (släppta valt år, pågående/ongoing eller alla)
struct YearWrappedAddGamesSheet: View {
    let year: Int
    let excludedGameIDs: Set<UUID>

    @EnvironmentObject var store: LibraryStore
    @EnvironmentObject var profile: ProfileStore
    @Environment(\.dismiss) private var dismiss

    enum FilterMode: String, CaseIterable, Identifiable {
        case releasedInYear = "released"
        case active = "active"
        case all = "all"

        var id: String { rawValue }
    }

    @State private var filterMode: FilterMode
    @State private var searchText: String = ""

    private var isPastYear: Bool {
        year < Calendar.current.component(.year, from: Date())
    }

    init(year: Int, excludedGameIDs: Set<UUID>) {
        self.year = year
        self.excludedGameIDs = excludedGameIDs
        let currentY = Calendar.current.component(.year, from: Date())
        _filterMode = State(initialValue: year < currentY ? .releasedInYear : .active)
    }

    private func releaseYear(for game: Game) -> Int? {
        if game.releaseYear > 1970 { return game.releaseYear }
        if let ts = game.firstReleaseDate {
            let y = Calendar.current.component(.year, from: Date(timeIntervalSince1970: TimeInterval(ts)))
            return y > 1970 ? y : nil
        }
        return nil
    }

    private func isOngoingOrActive(_ game: Game) -> Bool {
        if game.status == .playing || game.status == .paused { return true }
        if game.playTypes.contains(.ongoing) { return true }
        return false
    }

    private var addableBaseGames: [Game] {
        store.games.filter { !excludedGameIDs.contains($0.id) }
    }

    private var releasedInYearGames: [Game] {
        addableBaseGames.filter { releaseYear(for: $0) == year }
    }

    private var unaddedPlayedFromYear: [Game] {
        releasedInYearGames.filter { game in
            game.status != .notStarted && !profile.isWrappedGame(game.id, forYear: year)
        }
    }

    private var activeCount: Int {
        addableBaseGames.filter { isOngoingOrActive($0) }.count
    }

    private var filteredGames: [Game] {
        let base: [Game]
        switch filterMode {
        case .releasedInYear:
            base = releasedInYearGames
        case .active:
            base = addableBaseGames.filter { isOngoingOrActive($0) }
        case .all:
            base = addableBaseGames
        }

        let query = searchText.trimmingCharacters(in: .whitespacesAndNewlines).lowercased()
        let matched = query.isEmpty
            ? base
            : base.filter { $0.title.lowercased().contains(query) }

        let gotyID = profile.getGoty(forYear: year)

        return matched.sorted { a, b in
            let aAdded = profile.isWrappedGame(a.id, forYear: year)
            let bAdded = profile.isWrappedGame(b.id, forYear: year)
            if aAdded != bAdded { return aAdded }

            if a.id == gotyID { return true }
            if b.id == gotyID { return false }

            if filterMode == .releasedInYear {
                // Spelade/klara spel före ej påbörjade, sedan högst betyg
                let playedA = a.status != .notStarted ? 0 : 1
                let playedB = b.status != .notStarted ? 0 : 1
                if playedA != playedB { return playedA < playedB }

                let ratingA = a.rating ?? 0
                let ratingB = b.rating ?? 0
                if ratingA != ratingB { return ratingA > ratingB }

                return a.title.localizedCaseInsensitiveCompare(b.title) == .orderedAscending
            }

            func rank(_ g: Game) -> Int {
                if g.status == .playing { return 0 }
                if g.playTypes.contains(.ongoing) { return 1 }
                if g.status == .paused { return 2 }
                if g.status == .abandoned { return 3 }
                return 4
            }
            let rA = rank(a)
            let rB = rank(b)
            if rA != rB { return rA < rB }

            let ratingA = a.rating ?? 0
            let ratingB = b.rating ?? 0
            if ratingA != ratingB { return ratingA > ratingB }

            return a.title.localizedCaseInsensitiveCompare(b.title) == .orderedAscending
        }
    }

    private var addedCountForYear: Int {
        let addedSet = Set(profile.getWrappedGameIDs(forYear: year))
        return addableBaseGames.filter { addedSet.contains($0.id) }.count
    }

    var body: some View {
        NavigationStack {
            VStack(spacing: 0) {
                VStack(alignment: .leading, spacing: 10) {
                    Text(
                        isPastYear
                        ? "Välj spel släppta \(String(year)) (eller valfria spel ur biblioteket) för att bygga din topplista för \(String(year))."
                        : "Välj pågående, löpande (ongoing) eller spel släppta \(String(year)) som du vill ha med i din topplista."
                    )
                        .font(.caption)
                        .foregroundStyle(.secondary)

                    Picker("Filter", selection: $filterMode) {
                        Text("Släppta \(String(year)) (\(releasedInYearGames.count))").tag(FilterMode.releasedInYear)
                        Text("Pågående (\(activeCount))").tag(FilterMode.active)
                        Text("Alla (\(addableBaseGames.count))").tag(FilterMode.all)
                    }
                    .pickerStyle(.segmented)

                    if filterMode == .releasedInYear && !unaddedPlayedFromYear.isEmpty {
                        Button {
                            UIImpactFeedbackGenerator(style: .medium).impactOccurred()
                            withAnimation(.spring(response: 0.25, dampingFraction: 0.8)) {
                                profile.addWrappedGames(unaddedPlayedFromYear.map(\.id), forYear: year)
                            }
                        } label: {
                            HStack(spacing: 6) {
                                Image(systemName: "sparkles")
                                    .font(.caption2.weight(.bold))
                                Text("Lägg till alla spelade från \(String(year)) (\(unaddedPlayedFromYear.count))")
                                    .font(.caption.weight(.bold))
                            }
                            .frame(maxWidth: .infinity)
                            .padding(.vertical, 8)
                            .background(Color.amber.opacity(0.16), in: RoundedRectangle(cornerRadius: 10, style: .continuous))
                            .overlay(
                                RoundedRectangle(cornerRadius: 10, style: .continuous)
                                    .stroke(Color.amber.opacity(0.35), lineWidth: 1)
                            )
                            .foregroundStyle(Color.amber)
                        }
                        .buttonStyle(.plain)
                    }
                }
                .padding(.horizontal, 16)
                .padding(.vertical, 12)
                .background(Color(.systemGroupedBackground))

                if filteredGames.isEmpty {
                    VStack(spacing: 12) {
                        Spacer()
                        Image(systemName: "gamecontroller")
                            .font(.system(size: 36))
                            .foregroundStyle(.secondary.opacity(0.6))

                        Text(
                            !searchText.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty
                            ? "Inga spel matchade \"\(searchText)\""
                            : filterMode == .releasedInYear
                            ? "Inga fler spel släppta \(String(year)) hittades i biblioteket"
                            : filterMode == .active
                            ? "Inga pågående eller ongoing-spel hittades"
                            : "Inga fler spel att lägga till"
                        )
                        .font(.subheadline.weight(.semibold))
                        .foregroundStyle(.secondary)
                        .multilineTextAlignment(.center)

                        if filterMode != .all && !addableBaseGames.isEmpty {
                            Button("Visa alla spel i biblioteket (\(addableBaseGames.count))") {
                                withAnimation {
                                    filterMode = .all
                                }
                            }
                            .font(.caption.weight(.bold))
                            .foregroundStyle(Color.amber)
                        }
                        Spacer()
                    }
                    .padding(.horizontal, 24)
                    .frame(maxWidth: .infinity, maxHeight: .infinity)
                    .background(Color(.systemGroupedBackground))
                } else {
                    List {
                        ForEach(filteredGames) { game in
                            let isAdded = profile.isWrappedGame(game.id, forYear: year)
                            let isGoty = profile.getGoty(forYear: year) == game.id
                            let relYear = releaseYear(for: game)

                            Button {
                                UIImpactFeedbackGenerator(style: .light).impactOccurred()
                                withAnimation(.spring(response: 0.25, dampingFraction: 0.8)) {
                                    profile.toggleWrappedGame(game.id, forYear: year)
                                }
                            } label: {
                                HStack(spacing: 12) {
                                    if let url = game.coverURL {
                                        AsyncImage(url: url) { phase in
                                            switch phase {
                                            case .success(let image):
                                                image.resizable().aspectRatio(contentMode: .fill)
                                            default:
                                                Color.zinc800
                                            }
                                        }
                                        .frame(width: 40, height: 54)
                                        .clipShape(RoundedRectangle(cornerRadius: 8, style: .continuous))
                                    } else {
                                        RoundedRectangle(cornerRadius: 8, style: .continuous)
                                            .fill(Color.zinc800)
                                            .frame(width: 40, height: 54)
                                            .overlay(
                                                Image(systemName: "gamecontroller.fill")
                                                    .font(.caption)
                                                    .foregroundStyle(.white.opacity(0.3))
                                            )
                                    }

                                    VStack(alignment: .leading, spacing: 4) {
                                        HStack(spacing: 5) {
                                            Text(game.title)
                                                .font(.subheadline.weight(.semibold))
                                                .foregroundStyle(.primary)
                                                .lineLimit(1)

                                            if isGoty {
                                                Text("👑 GOTY")
                                                    .font(.system(size: 8.5, weight: .black))
                                                    .foregroundStyle(.black)
                                                    .padding(.horizontal, 5)
                                                    .padding(.vertical, 1.5)
                                                    .background(Color.amber, in: Capsule())
                                            }
                                        }

                                        HStack(spacing: 6) {
                                            HStack(spacing: 3) {
                                                Circle()
                                                    .fill(game.status.color)
                                                    .frame(width: 5, height: 5)
                                                Text(game.statusDisplayTitle)
                                                    .font(.system(size: 10, weight: .bold))
                                                    .foregroundStyle(game.status.color)
                                            }
                                            .padding(.horizontal, 6)
                                            .padding(.vertical, 2)
                                            .background(game.status.color.opacity(0.14), in: Capsule())

                                            if game.playTypes.contains(.ongoing) {
                                                HStack(spacing: 2) {
                                                    Image(systemName: "infinity")
                                                        .font(.system(size: 8, weight: .bold))
                                                    Text("Ongoing")
                                                        .font(.system(size: 9.5, weight: .bold))
                                                }
                                                .foregroundStyle(Color.indigo)
                                                .padding(.horizontal, 5.5)
                                                .padding(.vertical, 2)
                                                .background(Color.indigo.opacity(0.14), in: Capsule())
                                            }

                                            if filterMode != .releasedInYear, let ry = relYear {
                                                Text(String(ry))
                                                    .font(.system(size: 10, weight: .semibold))
                                                    .foregroundStyle(.secondary)
                                            }

                                            if let r = game.rating, r > 0 {
                                                Text("★ \(r)")
                                                    .font(.system(size: 10, weight: .bold))
                                                    .foregroundStyle(Color.amber)
                                            }

                                            if game.effectiveHoursPlayed > 0 {
                                                Text("\(Int(game.effectiveHoursPlayed))h")
                                                    .font(.system(size: 10, weight: .medium))
                                                    .foregroundStyle(.secondary)
                                            }
                                        }
                                    }

                                    Spacer(minLength: 4)

                                    HStack(spacing: 4) {
                                        Image(systemName: isAdded ? "checkmark" : "plus")
                                            .font(.system(size: 11, weight: .bold))
                                        Text(isAdded ? "Tillagd" : "Lägg till")
                                            .font(.caption.weight(.bold))
                                    }
                                    .padding(.horizontal, 10)
                                    .padding(.vertical, 6)
                                    .background(
                                        isAdded ? Color.amber : Color(.tertiarySystemGroupedBackground),
                                        in: Capsule()
                                    )
                                    .foregroundStyle(isAdded ? Color.black : Color.primary)
                                }
                                .contentShape(Rectangle())
                            }
                            .buttonStyle(.plain)
                        }
                    }
                    .listStyle(.insetGrouped)
                }
            }
            .searchable(text: $searchText, placement: .navigationBarDrawer(displayMode: .always), prompt: "Sök spel i biblioteket...")
            .navigationTitle("Lägg till i \(String(year))")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .confirmationAction) {
                    Button(addedCountForYear > 0 ? "Klar (\(addedCountForYear))" : "Klar") {
                        dismiss()
                    }
                    .fontWeight(.bold)
                    .foregroundStyle(Color.amber)
                }
            }
        }
    }
}

// MARK: - Sheet för manuell rangordning av årets spel (#1 blir automatiskt GOTY)
struct YearWrappedReorderSheet: View {
    let year: Int
    let yearCompletedIDs: Set<UUID>

    @EnvironmentObject var profile: ProfileStore
    @Environment(\.dismiss) private var dismiss

    @State private var orderedGames: [Game]

    init(year: Int, initialGames: [Game], yearCompletedIDs: Set<UUID>) {
        self.year = year
        self.yearCompletedIDs = yearCompletedIDs
        _orderedGames = State(initialValue: initialGames)
    }

    private func releaseYear(for game: Game) -> Int? {
        if game.releaseYear > 1970 { return game.releaseYear }
        if let ts = game.firstReleaseDate {
            let y = Calendar.current.component(.year, from: Date(timeIntervalSince1970: TimeInterval(ts)))
            return y > 1970 ? y : nil
        }
        return nil
    }

    private func moveGames(from source: IndexSet, to destination: Int) {
        let previousFirstID = orderedGames.first?.id
        orderedGames.move(fromOffsets: source, toOffset: destination)
        let newFirst = orderedGames.first

        let generator = UIImpactFeedbackGenerator(style: previousFirstID != newFirst?.id ? .medium : .light)
        generator.impactOccurred()

        // Om det nya #1-spelet släpptes under `year` blir det automatiskt GOTY för året;
        // äldre spel behåller #1 på Spelåret-topplistan utan att skriva över årets GOTY.
        let shouldSyncGoty = newFirst.map { releaseYear(for: $0) == year } ?? false
        profile.setWrappedOrder(orderedGames.map(\.id), forYear: year, syncGotyWithFirst: shouldSyncGoty)
    }

    private func resetToDefaultOrder() {
        profile.clearWrappedOrder(forYear: year)
        let gotyID = profile.getGoty(forYear: year)
        withAnimation(.spring(response: 0.3, dampingFraction: 0.8)) {
            orderedGames.sort { a, b in
                if a.id == gotyID { return true }
                if b.id == gotyID { return false }
                let rA = a.rating ?? 0
                let rB = b.rating ?? 0
                if rA != rB { return rA > rB }
                return a.title.localizedCaseInsensitiveCompare(b.title) == .orderedAscending
            }
        }
    }

    var body: some View {
        NavigationStack {
            VStack(spacing: 0) {
                HStack(spacing: 10) {
                    Text("🏆")
                        .font(.title3)
                    Text("Dra i handtagen till höger för att rangordna årets topplista. Om plats #1 släpptes \(String(year)) blir det automatiskt ditt GOTY.")
                        .font(.caption)
                        .foregroundStyle(.secondary)
                }
                .frame(maxWidth: .infinity, alignment: .leading)
                .padding(.horizontal, 16)
                .padding(.vertical, 12)
                .background(Color.amber.opacity(0.1))

                List {
                    ForEach(orderedGames) { game in
                        let index = orderedGames.firstIndex(where: { $0.id == game.id }) ?? 0
                        let isFirst = index == 0
                        let isGoty = profile.getGoty(forYear: year) == game.id
                        let relYear = releaseYear(for: game)
                        let isCompletedThisYear = yearCompletedIDs.contains(game.id)
                        let statusColor: Color = isCompletedThisYear ? .teal : game.status.color
                        let statusTitle: String = isCompletedThisYear ? game.status.title(for: game.playTypes) : game.statusDisplayTitle

                        HStack(spacing: 10) {
                            Text("#\(index + 1)")
                                .font(.caption.weight(.black))
                                .foregroundStyle((isFirst || isGoty) ? Color.amber : Color.secondary)
                                .frame(width: 24, alignment: .leading)

                            if let url = game.coverURL {
                                AsyncImage(url: url) { phase in
                                    switch phase {
                                    case .success(let image):
                                        image.resizable().aspectRatio(contentMode: .fill)
                                    default:
                                        Color.zinc800
                                    }
                                }
                                .frame(width: 36, height: 48)
                                .clipShape(RoundedRectangle(cornerRadius: 7, style: .continuous))
                            } else {
                                RoundedRectangle(cornerRadius: 7, style: .continuous)
                                    .fill(Color.zinc800)
                                    .frame(width: 36, height: 48)
                                    .overlay(
                                        Image(systemName: "gamecontroller.fill")
                                            .font(.caption2)
                                            .foregroundStyle(.white.opacity(0.3))
                                    )
                            }

                            VStack(alignment: .leading, spacing: 3) {
                                HStack(spacing: 5) {
                                    Text(game.title)
                                        .font(.subheadline.weight(.semibold))
                                        .foregroundStyle(.primary)
                                        .lineLimit(1)

                                    if isGoty {
                                        Text("👑 GOTY")
                                            .font(.system(size: 8.5, weight: .black))
                                            .foregroundStyle(.black)
                                            .padding(.horizontal, 5)
                                            .padding(.vertical, 1.5)
                                            .background(Color.amber, in: Capsule())
                                    }
                                }

                                HStack(spacing: 6) {
                                    HStack(spacing: 3) {
                                        Circle()
                                            .fill(statusColor)
                                            .frame(width: 5, height: 5)
                                        Text(statusTitle)
                                            .font(.system(size: 9.5, weight: .bold))
                                            .foregroundStyle(statusColor)
                                    }
                                    .padding(.horizontal, 6)
                                    .padding(.vertical, 2)
                                    .background(statusColor.opacity(0.14), in: Capsule())

                                    if let ry = relYear, ry != year {
                                        Text("Släppt \(String(ry))")
                                            .font(.system(size: 9.5, weight: .semibold))
                                            .foregroundStyle(.secondary)
                                    }

                                    if let r = game.rating, r > 0 {
                                        Text("★ \(r)")
                                            .font(.system(size: 10, weight: .bold))
                                            .foregroundStyle(Color.amber)
                                    }
                                }
                            }

                            Spacer(minLength: 4)
                        }
                        .padding(.vertical, 2)
                        .deleteDisabled(true)
                    }
                    .onMove(perform: moveGames)
                }
                .listStyle(.insetGrouped)
                .environment(\.editMode, .constant(.active))
            }
            .navigationTitle("Rangordna \(String(year))")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                if profile.hasWrappedOrder(forYear: year) {
                    ToolbarItem(placement: .cancellationAction) {
                        Button("Återställ") {
                            resetToDefaultOrder()
                        }
                        .font(.subheadline)
                        .foregroundStyle(.secondary)
                    }
                }

                ToolbarItem(placement: .confirmationAction) {
                    Button("Klar") {
                        dismiss()
                    }
                    .fontWeight(.bold)
                    .foregroundStyle(Color.amber)
                }
            }
        }
    }
}

// Helper Color extension for amber if not present
private extension Color {
    static let zinc800 = Color(red: 0.15, green: 0.15, blue: 0.18)
    static let amber = Color(red: 0.96, green: 0.62, blue: 0.04)
}
