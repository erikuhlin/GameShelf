//
//  ForYouRecommendationRanker.swift
//  gameshelf
//

import Foundation

nonisolated enum ForYouGenreMapper {
    static func toIGDBGenres(_ raw: String) -> [String] {
        let trimmed = raw.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !trimmed.isEmpty else { return [] }
        let lower = trimmed.lowercased()

        if lower == "skräck" || lower.contains("horror") {
            return ["Horror"]
        }
        if lower == "rpg" || lower == "jrpg" || lower.contains("action-rpg") || lower.contains("soulslike") || lower.contains("role-playing") {
            return ["Role-playing (RPG)"]
        }
        if lower == "äventyr" || lower == "adventure" || lower.contains("öppen värld") || lower.contains("berättelsedrivet") || lower.contains("story") {
            return ["Adventure"]
        }
        if lower == "skjutspel" || lower == "fps" || lower.contains("shooter") {
            return ["Shooter"]
        }
        if lower == "strategi" || lower.contains("strategy") {
            return ["Strategy"]
        }
        if lower == "taktik" || lower.contains("tactical") {
            return ["Tactical"]
        }
        if lower == "plattform" || lower.contains("platform") || lower.contains("metroidvania") {
            return ["Platform"]
        }
        if lower == "pussel" || lower.contains("puzzle") {
            return ["Puzzle"]
        }
        if lower.contains("hack & slash") || lower.contains("hack and slash") || lower.contains("beat 'em up") {
            return ["Hack and slash/Beat 'em up"]
        }
        if lower == "indie" || lower.contains("roguelike") || lower.contains("cozy") || lower.contains("life sim") {
            return ["Indie"]
        }
        if lower == "simulator" || lower.contains("simulation") {
            return ["Simulator"]
        }
        if lower == "sport" {
            return ["Sport"]
        }
        if lower == "racing" {
            return ["Racing"]
        }
        if lower == "fighting" {
            return ["Fighting"]
        }
        if lower == "action" || lower.contains("action") {
            return ["Action"]
        }
        if lower == "arkad" || lower == "arcade" {
            return ["Arcade"]
        }
        return [trimmed]
    }

    static func swedishDisplayName(for igdbGenre: String) -> String {
        let lower = igdbGenre.trimmingCharacters(in: .whitespacesAndNewlines).lowercased()
        switch lower {
        case "role-playing (rpg)", "rpg": return "RPG"
        case "adventure": return "Äventyr"
        case "shooter": return "Skjutspel"
        case "horror": return "Skräck"
        case "strategy": return "Strategi"
        case "real time strategy (rts)": return "RTS"
        case "turn-based strategy (tbs)": return "Turbaserat"
        case "tactical": return "Taktik"
        case "platform": return "Plattform"
        case "puzzle": return "Pussel"
        case "hack and slash/beat 'em up": return "Action"
        case "simulator": return "Simulator"
        case "arcade": return "Arkad"
        case "indie": return "Indie"
        case "racing": return "Racing"
        case "fighting": return "Fighting"
        case "sport": return "Sport"
        case "action": return "Action"
        default: return igdbGenre
        }
    }
}

nonisolated struct SimilarMatchRef: Sendable, Equatable {
    let referenceTitle: String
    let badgePrefix: String
    let weight: Double
    let referenceGenres: Set<String>
}

nonisolated struct ForYouCandidateInput: Sendable {
    let id: Int
    let name: String
    let canonicalTitle: String
    let releaseYear: Int?
    let isUnreleased: Bool
    let isDLCOrBundle: Bool
    let hasCover: Bool
    let genres: [String]
    let themes: [String]
    let developer: String?
    let totalRating: Double?
    let totalRatingCount: Int?
    let franchiseKey: String?
    let isPlayableOnUserPlatforms: Bool
    let similarMatches: [SimilarMatchRef]
    let matchedMoodLabel: String?
}

nonisolated struct ForYouRankingContext: Sendable {
    let currentYear: Int
    let hasModernPlatform: Bool
    let libraryIDs: Set<Int>
    let libraryTitles: Set<String>
    let libraryCanonicalTitles: Set<String>
    let dismissedIDs: Set<Int>
    let dismissedCanonicalTitles: Set<String>
    let genreAffinity: [String: Double]
    let developerAffinity: [String: Double]
    let spelDNAGenres: Set<String>
    let moodGenres: Set<String>
    let activeMoodShortTitle: String?
    let recentlyShownIDs: Set<Int>
    let rotationEpoch: Int
    var visibleLimit: Int = 16
    var reserveLimit: Int = 40
    var maxModernClassicsInVisible: Int = 5
}

nonisolated struct ForYouRankedItem: Sendable, Equatable {
    let id: Int
    let score: Double
    let matchedReason: String
}

nonisolated struct ForYouRankedSelection: Sendable, Equatable {
    let visible: [ForYouRankedItem]
    let reserve: [ForYouRankedItem]
}

nonisolated struct ForYouRecommendationRanker {
    static let weeklyRefreshInterval: TimeInterval = 7 * 24 * 3600

    static func shouldRefresh(
        lastUpdatedAt: Date?,
        now: Date = Date(),
        visibleCount: Int,
        cachedPlatforms: Set<String>,
        currentPlatforms: Set<String>,
        cachedLibraryCount: Int,
        currentLibraryCount: Int
    ) -> Bool {
        guard let lastUpdatedAt else { return true }
        if visibleCount < 8 { return true }
        let elapsed = now.timeIntervalSince(lastUpdatedAt)
        if elapsed >= weeklyRefreshInterval { return true }
        if cachedPlatforms != currentPlatforms { return true }
        if abs(currentLibraryCount - cachedLibraryCount) >= 3 && elapsed >= 3600 {
            return true
        }
        return false
    }

    static func rank(candidates: [ForYouCandidateInput], context: ForYouRankingContext) -> ForYouRankedSelection {
        let lowerGenreAffinity = Dictionary(
            context.genreAffinity.map { ($0.key.lowercased().trimmingCharacters(in: .whitespacesAndNewlines), $0.value) },
            uniquingKeysWith: { max($0, $1) }
        )
        let lowerDevAffinity = Dictionary(
            context.developerAffinity.map { ($0.key.lowercased().trimmingCharacters(in: .whitespacesAndNewlines), $0.value) },
            uniquingKeysWith: { max($0, $1) }
        )
        let lowerSpelDNAGenres = Set(context.spelDNAGenres.map { $0.lowercased().trimmingCharacters(in: .whitespacesAndNewlines) })
        let lowerMoodGenres = Set(context.moodGenres.map { $0.lowercased().trimmingCharacters(in: .whitespacesAndNewlines) })

        struct ScoredCandidate {
            let candidate: ForYouCandidateInput
            let score: Double
            let reason: String
            let primaryRefTitle: String?
            let isModernClassic: Bool
        }

        var scored: [ScoredCandidate] = []
        var seenInputIDs = Set<Int>()

        for candidate in candidates {
            guard !seenInputIDs.contains(candidate.id) else { continue }
            seenInputIDs.insert(candidate.id)

            // 1. Grundläggande exkluderingar
            if candidate.isDLCOrBundle { continue }
            if !candidate.hasCover { continue }
            if candidate.isUnreleased { continue }
            if !candidate.isPlayableOnUserPlatforms { continue }
            if context.libraryIDs.contains(candidate.id) { continue }
            if context.dismissedIDs.contains(candidate.id) { continue }

            let lowerName = candidate.name.lowercased().trimmingCharacters(in: .whitespacesAndNewlines)
            if context.libraryTitles.contains(lowerName) { continue }

            let canonical = candidate.canonicalTitle.trimmingCharacters(in: .whitespacesAndNewlines)
            if !canonical.isEmpty && (context.libraryCanonicalTitles.contains(canonical) || context.dismissedCanonicalTitles.contains(canonical)) {
                continue
            }

            // 2. Ålder & kvalitetsfilter
            guard let rating = candidate.totalRating else { continue }
            let ratingCount = candidate.totalRatingCount ?? 0

            let isModernClassic: Bool
            if context.hasModernPlatform {
                guard let year = candidate.releaseYear else { continue }
                if year >= 2020 {
                    guard rating >= 72 && ratingCount >= 15 else { continue }
                    isModernClassic = false
                } else if (2015...2019).contains(year) {
                    guard rating >= 80 && ratingCount >= 40 else { continue }
                    isModernClassic = true
                } else {
                    continue
                }
            } else {
                if let year = candidate.releaseYear, year < 1985 { continue }
                guard rating >= 74 && ratingCount >= 15 else { continue }
                isModernClassic = false
            }

            // Normalisera genrer + teman
            let candGenresLower = Set(candidate.genres.map { $0.lowercased().trimmingCharacters(in: .whitespacesAndNewlines) })
            let candThemesLower = Set(candidate.themes.map { $0.lowercased().trimmingCharacters(in: .whitespacesAndNewlines) })
            let candAllTagsLower = candGenresLower.union(candThemesLower)

            // 3. Genrepoäng för att kunna filtrera irrelevanta similar_games-länkar
            var genreScore: Double = 0
            var bestGenreName: String? = nil
            var bestGenreWeight: Double = 0
            for genre in candidate.genres {
                let gLower = genre.lowercased().trimmingCharacters(in: .whitespacesAndNewlines)
                if let w = lowerGenreAffinity[gLower] {
                    genreScore += w
                    if w > bestGenreWeight {
                        bestGenreWeight = w
                        bestGenreName = genre
                    }
                }
            }
            for theme in candidate.themes {
                let tLower = theme.lowercased().trimmingCharacters(in: .whitespacesAndNewlines)
                if let w = lowerGenreAffinity[tLower] {
                    genreScore += w
                    if w > bestGenreWeight {
                        bestGenreWeight = w
                        bestGenreName = theme
                    }
                }
            }

            // Om kandidaten enbart kom från similar_games och har låg genreaffinitet, kräv genreöverlapp med minst en referens
            if !candidate.similarMatches.isEmpty && genreScore < 2.0 {
                let hasOverlap = candidate.similarMatches.contains { ref in
                    let refLower = Set(ref.referenceGenres.map { $0.lowercased().trimmingCharacters(in: .whitespacesAndNewlines) })
                    if refLower.isEmpty || candGenresLower.isEmpty {
                        return true
                    }
                    return !refLower.isDisjoint(with: candGenresLower)
                }
                if !hasOverlap { continue }
            }

            // 4. Multisignal poängsättning
            let ratingNorm = min(1.0, max(0.0, (rating - 65.0) / 35.0))
            let confidence = min(1.0, log10(Double(max(ratingCount, 1))) / 2.6)
            let qualityPoints = ratingNorm * (0.55 + 0.45 * confidence) * 28.0

            let sortedRefs = candidate.similarMatches.sorted { $0.weight > $1.weight }
            let primaryRef = sortedRefs.first
            let refPoints: Double
            if let strongest = primaryRef {
                let extraCount = max(0, sortedRefs.count - 1)
                refPoints = min(32.0, strongest.weight * 10.0 + Double(extraCount) * 6.0)
            } else {
                refPoints = 0.0
            }

            let matchesMood = (candidate.matchedMoodLabel != nil) || (!lowerMoodGenres.isEmpty && !lowerMoodGenres.isDisjoint(with: candAllTagsLower))
            let matchesDNA = !lowerSpelDNAGenres.isEmpty && !lowerSpelDNAGenres.isDisjoint(with: candAllTagsLower)
            let moodPoints = matchesMood ? 6.0 : 0.0
            let dnaPoints = matchesDNA ? 2.5 : 0.0
            let genrePoints = min(16.0, genreScore) + moodPoints + dnaPoints

            let devName = candidate.developer?.trimmingCharacters(in: .whitespacesAndNewlines)
            let devAffinity: Double
            if let dev = devName, !dev.isEmpty {
                devAffinity = lowerDevAffinity[dev.lowercased()] ?? 0.0
            } else {
                devAffinity = 0.0
            }
            let devPoints = min(10.0, devAffinity * 3.5)

            let recencyPoints: Double
            if let year = candidate.releaseYear {
                if year >= 2023 {
                    recencyPoints = 10.0
                } else if year >= 2020 {
                    recencyPoints = 6.0
                } else {
                    recencyPoints = 0.0
                }
            } else {
                recencyPoints = 0.0
            }

            let rotationPenalty = context.recentlyShownIDs.contains(candidate.id) ? -28.0 : 0.0
            let tieBreaker = stableTieBreaker(gameID: candidate.id, epoch: context.rotationEpoch)

            let totalScore = qualityPoints + refPoints + genrePoints + devPoints + recencyPoints + rotationPenalty + tieBreaker

            // 5. Kort, tydlig anledning på svenska för 136pt-kort
            let reason: String
            if let ref = primaryRef, ref.weight >= 1.0 {
                let shortTitle = shortenTitle(ref.referenceTitle)
                reason = "Liknar \(shortTitle)"
            } else if let dev = devName, !dev.isEmpty, devAffinity >= 1.0 {
                reason = "Från \(dev)"
            } else if matchesMood, let moodShort = candidate.matchedMoodLabel ?? context.activeMoodShortTitle, !moodShort.isEmpty {
                reason = "Passar: \(moodShort)"
            } else if isModernClassic {
                reason = "Modern klassiker"
            } else if let genreName = bestGenreName, bestGenreWeight > 0 {
                let swedish = ForYouGenreMapper.swedishDisplayName(for: genreName)
                reason = "Toppval • \(swedish)"
            } else {
                reason = "Utvalt för dig"
            }

            scored.append(ScoredCandidate(
                candidate: candidate,
                score: totalScore,
                reason: reason,
                primaryRefTitle: primaryRef?.referenceTitle,
                isModernClassic: isModernClassic
            ))
        }

        // Sortera deterministiskt
        scored.sort { lhs, rhs in
            if lhs.score != rhs.score {
                return lhs.score > rhs.score
            }
            return lhs.candidate.id < rhs.candidate.id
        }

        // 6. Mångfaldsurval för visible (16) och reserve (40)
        var visible: [ForYouRankedItem] = []
        var reserve: [ForYouRankedItem] = []
        var deferredForVisible: [ScoredCandidate] = []

        var seenIDs = Set<Int>()
        var seenCanonicals = Set<String>()
        var visibleFranchiseCounts: [String: Int] = [:]
        var visibleRefCounts: [String: Int] = [:]
        var visibleClassicCount = 0

        for item in scored {
            let id = item.candidate.id
            let canonical = item.candidate.canonicalTitle.trimmingCharacters(in: .whitespacesAndNewlines)
            if seenIDs.contains(id) { continue }
            if !canonical.isEmpty && seenCanonicals.contains(canonical) { continue }

            let franchiseKey = item.candidate.franchiseKey?.lowercased().trimmingCharacters(in: .whitespacesAndNewlines)
            let refKey = item.primaryRefTitle?.lowercased().trimmingCharacters(in: .whitespacesAndNewlines)

            var blockedFromVisible = visible.count >= context.visibleLimit
            if !blockedFromVisible, let fk = franchiseKey, !fk.isEmpty, (visibleFranchiseCounts[fk] ?? 0) >= 1 {
                blockedFromVisible = true
            }
            if !blockedFromVisible, let rk = refKey, !rk.isEmpty, (visibleRefCounts[rk] ?? 0) >= 3 {
                blockedFromVisible = true
            }
            if !blockedFromVisible, context.hasModernPlatform, item.isModernClassic, visibleClassicCount >= context.maxModernClassicsInVisible {
                blockedFromVisible = true
            }

            if !blockedFromVisible {
                seenIDs.insert(id)
                if !canonical.isEmpty { seenCanonicals.insert(canonical) }
                if let fk = franchiseKey, !fk.isEmpty {
                    visibleFranchiseCounts[fk, default: 0] += 1
                }
                if let rk = refKey, !rk.isEmpty {
                    visibleRefCounts[rk, default: 0] += 1
                }
                if item.isModernClassic {
                    visibleClassicCount += 1
                }
                visible.append(ForYouRankedItem(id: id, score: item.score, matchedReason: item.reason))
            } else {
                deferredForVisible.append(item)
            }
        }

        for item in deferredForVisible {
            guard reserve.count < context.reserveLimit else { break }
            let id = item.candidate.id
            let canonical = item.candidate.canonicalTitle.trimmingCharacters(in: .whitespacesAndNewlines)
            if seenIDs.contains(id) { continue }
            if !canonical.isEmpty && seenCanonicals.contains(canonical) { continue }

            seenIDs.insert(id)
            if !canonical.isEmpty { seenCanonicals.insert(canonical) }
            reserve.append(ForYouRankedItem(id: id, score: item.score, matchedReason: item.reason))
        }

        return ForYouRankedSelection(visible: visible, reserve: reserve)
    }

    private static func shortenTitle(_ raw: String) -> String {
        let base = raw.components(separatedBy: ":").first?.trimmingCharacters(in: .whitespacesAndNewlines) ?? raw
        if base.count <= 22 {
            return base
        }
        return String(base.prefix(20)).trimmingCharacters(in: .whitespacesAndNewlines) + "…"
    }

    /// Stabil tie-breaker i intervallet [-2.5, +2.5] baserad på spel-ID och rotations-epoch
    private static func stableTieBreaker(gameID: Int, epoch: Int) -> Double {
        var x = UInt64(bitPattern: Int64(gameID)) &* 6364136223846793005
        x &+= UInt64(bitPattern: Int64(epoch)) &* 1442695040888963407
        x ^= x >> 33
        x &*= 0xff51afd7ed558ccd
        x ^= x >> 33
        let unit = Double(x % 1001) / 1000.0 // 0.0 ... 1.0
        return (unit - 0.5) * 5.0
    }
}
