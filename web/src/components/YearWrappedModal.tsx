'use client';

import React, { useState, useMemo, useEffect } from 'react';
import { Game } from '@/types/game';
import { UserProfile } from '@/types/profile';
import {
  isMultiplayerOrOngoing,
  getStatusDisplayTitle,
  getStatusColor,
} from '@/lib/statusHelper';
import {
  X,
  Crown,
  Star,
  Share2,
  Check,
  Plus,
  Search,
  ArrowLeft,
  Infinity as InfinityIcon,
  Trash2,
  GripVertical,
  ChevronUp,
  ChevronDown,
  ArrowUpDown,
  RotateCcw,
} from 'lucide-react';

interface YearWrappedModalProps {
  isOpen: boolean;
  onClose: () => void;
  games: Game[];
  profile: UserProfile | null;
  onUpdateProfile: (updated: UserProfile) => void;
  initialYear?: number;
}

function isOngoingOrActive(game: Game): boolean {
  if (game.status === 'playing' || game.status === 'paused') return true;
  if (game.play_types?.includes('ongoing')) return true;
  return false;
}

function getEffectiveReleaseYear(game: Game): number | null {
  if (game.release_year && game.release_year > 1970) return game.release_year;
  if (game.first_release_date) {
    const y = new Date(game.first_release_date * 1000).getFullYear();
    if (!isNaN(y) && y > 1970) return y;
  }
  return null;
}

export function YearWrappedModal({
  isOpen,
  onClose,
  games,
  profile,
  onUpdateProfile,
  initialYear,
}: YearWrappedModalProps) {
  const currentYear = new Date().getFullYear();
  const defaultYear = new Date().getMonth() === 0 ? currentYear - 1 : currentYear;
  const [selectedYear, setSelectedYear] = useState<number>(initialYear || defaultYear);
  const [copiedLink, setCopiedLink] = useState(false);
  const [showShareCardPreview, setShowShareCardPreview] = useState(false);

  // Lägg till spel-väljare (släppta valt år, pågående/ongoing eller alla)
  const [showAddGamesPicker, setShowAddGamesPicker] = useState(false);
  const [pickerSearch, setPickerSearch] = useState('');
  const [pickerFilter, setPickerFilter] = useState<'released' | 'active' | 'all'>('active');

  const isPastYear = selectedYear < currentYear;

  const openAddGamesPicker = () => {
    setPickerSearch('');
    setPickerFilter(selectedYear < currentYear ? 'released' : 'active');
    setShowAddGamesPicker(true);
  };

  // Manuell rangordning av årets spel (plats #1 blir automatiskt GOTY)
  const [isReordering, setIsReordering] = useState(false);
  const [draggedGameId, setDraggedGameId] = useState<string | null>(null);
  const [dragOverGameId, setDragOverGameId] = useState<string | null>(null);

  useEffect(() => {
    if (initialYear) {
      setSelectedYear(initialYear);
    }
  }, [initialYear, isOpen]);

  useEffect(() => {
    if (!isOpen) {
      setShowAddGamesPicker(false);
      setPickerSearch('');
      setPickerFilter('active');
      setIsReordering(false);
      setDraggedGameId(null);
      setDragOverGameId(null);
    }
  }, [isOpen]);

  useEffect(() => {
    setIsReordering(false);
    setDraggedGameId(null);
    setDragOverGameId(null);
  }, [selectedYear]);

  // Samla alla tillgängliga år (inkl. utgivningsår för spel användaren spelat/klarat så man kan kora GOTY bakåt i tiden)
  const availableYears = useMemo(() => {
    const years = new Set<number>([currentYear, currentYear - 1, currentYear - 2]);
    games.forEach((g) => {
      if (g.status === 'completed') {
        if (g.completed_year && g.completed_year > 1970) {
          years.add(g.completed_year);
        } else if (g.completed_year === undefined && g.completed_date) {
          const y = new Date(g.completed_date).getFullYear();
          if (!isNaN(y) && y > 1970) years.add(y);
        }
      }
      if (g.status !== 'notStarted') {
        const ry = getEffectiveReleaseYear(g);
        if (ry && ry <= currentYear) years.add(ry);
      }
    });
    Object.keys(profile?.gotyByYear || {}).forEach((k) => {
      const y = Number(k);
      if (!isNaN(y) && y > 1970) years.add(y);
    });
    Object.keys(profile?.wrappedGamesByYear || {}).forEach((k) => {
      const y = Number(k);
      if (!isNaN(y) && y > 1970) years.add(y);
    });
    return Array.from(years).sort((a, b) => b - a);
  }, [games, currentYear, profile?.gotyByYear, profile?.wrappedGamesByYear]);

  // Spel som avklarats under det valda året (respektera uttryckligt completed_year och undvik Spelminnen utan år)
  const yearCompletedGames = useMemo(() => {
    return games.filter((g) => {
      if (g.status !== 'completed') return false;
      if (g.completed_year !== undefined) {
        if (g.completed_year === null || g.completed_year <= 0) return false;
        return g.completed_year === selectedYear;
      }
      if (g.completed_date) {
        const y = new Date(g.completed_date).getFullYear();
        return y === selectedYear;
      }
      return false;
    });
  }, [games, selectedYear]);

  const yearCompletedIdSet = useMemo(() => {
    return new Set(yearCompletedGames.map((g) => g.id.toLowerCase()));
  }, [yearCompletedGames]);

  // Manuellt tillagda spel (pågående / ongoing / oavslutade) för det valda året
  const addedIdsForYear = useMemo(() => {
    const raw = profile?.wrappedGamesByYear?.[String(selectedYear)] || [];
    return new Set(raw.map((id) => id.toLowerCase()));
  }, [profile?.wrappedGamesByYear, selectedYear]);

  const yearAddedGames = useMemo(() => {
    return games.filter(
      (g) =>
        !yearCompletedIdSet.has(g.id.toLowerCase()) &&
        (addedIdsForYear.has(g.id.toLowerCase()) ||
          (g.igdb_id && addedIdsForYear.has(String(g.igdb_id))))
    );
  }, [games, yearCompletedIdSet, addedIdsForYear]);

  // Alla spel i årets Spelår (enbart avklarade detta år + manuellt tillagda)
  const yearAllGames = useMemo(() => {
    return [...yearCompletedGames, ...yearAddedGames];
  }, [yearCompletedGames, yearAddedGames]);

  // Historiskt år utan egen dagboksaktivitet (rent GOTY Hall of Fame-läge)
  const isHistoricalGotyOnlyYear = selectedYear < currentYear && yearAllGames.length === 0;

  // Krönt GOTY för valt år (skiftlägesokänslig matchning för synk med iOS)
  const crownedGotyGame = useMemo(() => {
    const gotyId = profile?.gotyByYear?.[String(selectedYear)];
    if (!gotyId) return null;
    const lower = gotyId.toLowerCase();
    return (
      games.find(
        (g) => g.id.toLowerCase() === lower || (g.igdb_id && String(g.igdb_id) === gotyId)
      ) || null
    );
  }, [profile, selectedYear, games]);

  // Manuellt sparad rangordning för valt år
  const customOrderForYear = useMemo(() => {
    return profile?.wrappedOrderByYear?.[String(selectedYear)] || [];
  }, [profile?.wrappedOrderByYear, selectedYear]);

  const hasCustomOrder = customOrderForYear.length > 0;

  // Sorterad lista över alla spel i Spelåret (manuell ordning om satt, annars GOTY först -> betyg -> titel)
  const sortedYearGames = useMemo(() => {
    if (customOrderForYear.length > 0) {
      const orderIndex = new Map<string, number>();
      customOrderForYear.forEach((id, idx) => {
        const lower = id.toLowerCase();
        if (!orderIndex.has(lower)) {
          orderIndex.set(lower, idx);
        }
      });

      return [...yearAllGames].sort((a, b) => {
        const idxA = orderIndex.get(a.id.toLowerCase());
        const idxB = orderIndex.get(b.id.toLowerCase());
        if (idxA !== undefined && idxB !== undefined) return idxA - idxB;
        if (idxA !== undefined) return -1;
        if (idxB !== undefined) return 1;

        const rA = a.rating || 0;
        const rB = b.rating || 0;
        if (rA !== rB) return rB - rA;

        return a.title.localeCompare(b.title, 'sv');
      });
    }

    return [...yearAllGames].sort((a, b) => {
      const aGoty = crownedGotyGame && a.id.toLowerCase() === crownedGotyGame.id.toLowerCase() ? 1 : 0;
      const bGoty = crownedGotyGame && b.id.toLowerCase() === crownedGotyGame.id.toLowerCase() ? 1 : 0;
      if (aGoty !== bGoty) return bGoty - aGoty;

      const rA = a.rating || 0;
      const rB = b.rating || 0;
      if (rA !== rB) return rB - rA;

      return a.title.localeCompare(b.title, 'sv');
    });
  }, [yearAllGames, crownedGotyGame, customOrderForYear]);

  // Kandidater för Game of the Year: ENDAST spel som faktiskt släpptes under `selectedYear`
  // och som användaren spelat/klarat (eller lagt till i årets Spelår)
  const gotyCandidateGames = useMemo(() => {
    const yearOrderIndex = new Map<string, number>();
    sortedYearGames.forEach((g, idx) => yearOrderIndex.set(g.id.toLowerCase(), idx));
    const yearAllIdSet = new Set(yearAllGames.map((g) => g.id.toLowerCase()));

    return games
      .filter((g) => {
        if (getEffectiveReleaseYear(g) !== selectedYear) return false;
        return g.status !== 'notStarted' || yearAllIdSet.has(g.id.toLowerCase());
      })
      .sort((a, b) => {
        const idxA = yearOrderIndex.get(a.id.toLowerCase());
        const idxB = yearOrderIndex.get(b.id.toLowerCase());
        if (idxA !== undefined && idxB !== undefined) return idxA - idxB;
        if (idxA !== undefined) return -1;
        if (idxB !== undefined) return 1;

        const rDiff = (b.rating || 0) - (a.rating || 0);
        if (rDiff !== 0) return rDiff;

        const cA = a.status === 'completed' ? 1 : 0;
        const cB = b.status === 'completed' ? 1 : 0;
        if (cA !== cB) return cB - cA;

        return a.title.localeCompare(b.title, 'sv');
      });
  }, [games, selectedYear, sortedYearGames, yearAllGames]);

  // Valbara spel för "Lägg till i topplistan" (exkluderar redan klara detta år)
  const addableBaseGames = useMemo(() => {
    return games.filter((g) => !yearCompletedIdSet.has(g.id.toLowerCase()));
  }, [games, yearCompletedIdSet]);

  const releasedInYearAddableGames = useMemo(() => {
    return addableBaseGames.filter((g) => getEffectiveReleaseYear(g) === selectedYear);
  }, [addableBaseGames, selectedYear]);

  const unaddedPlayedFromYear = useMemo(() => {
    return releasedInYearAddableGames.filter(
      (g) => g.status !== 'notStarted' && !addedIdsForYear.has(g.id.toLowerCase())
    );
  }, [releasedInYearAddableGames, addedIdsForYear]);

  const activeAddableCount = useMemo(() => {
    return addableBaseGames.filter(isOngoingOrActive).length;
  }, [addableBaseGames]);

  const pickerGames = useMemo(() => {
    const q = pickerSearch.trim().toLowerCase();
    const base =
      pickerFilter === 'released'
        ? releasedInYearAddableGames
        : pickerFilter === 'active'
        ? addableBaseGames.filter(isOngoingOrActive)
        : addableBaseGames;

    const filtered = q
      ? base.filter((g) => g.title.toLowerCase().includes(q))
      : base;

    const gotyLower = crownedGotyGame?.id.toLowerCase();

    return [...filtered].sort((a, b) => {
      // Redan tillagda längst upp
      const aAdded = addedIdsForYear.has(a.id.toLowerCase()) ? 1 : 0;
      const bAdded = addedIdsForYear.has(b.id.toLowerCase()) ? 1 : 0;
      if (aAdded !== bAdded) return bAdded - aAdded;

      if (gotyLower) {
        if (a.id.toLowerCase() === gotyLower) return -1;
        if (b.id.toLowerCase() === gotyLower) return 1;
      }

      if (pickerFilter === 'released') {
        const playedA = a.status !== 'notStarted' ? 0 : 1;
        const playedB = b.status !== 'notStarted' ? 0 : 1;
        if (playedA !== playedB) return playedA - playedB;

        const rDiff = (b.rating || 0) - (a.rating || 0);
        if (rDiff !== 0) return rDiff;

        return a.title.localeCompare(b.title, 'sv');
      }

      // Prioritera Spelar nu > Ongoing > Pausat > Övriga
      const rank = (g: Game) => {
        if (g.status === 'playing') return 0;
        if (g.play_types?.includes('ongoing')) return 1;
        if (g.status === 'paused') return 2;
        if (g.status === 'abandoned') return 3;
        return 4;
      };
      const rankDiff = rank(a) - rank(b);
      if (rankDiff !== 0) return rankDiff;

      const rDiff = (b.rating || 0) - (a.rating || 0);
      if (rDiff !== 0) return rDiff;

      return a.title.localeCompare(b.title, 'sv');
    });
  }, [
    addableBaseGames,
    releasedInYearAddableGames,
    pickerFilter,
    pickerSearch,
    addedIdsForYear,
    crownedGotyGame,
  ]);

  // Total speltid (timmar): klara spel räknar max(loggat, estimerat), tillagda räknar endast loggad tid
  const totalYearHours = useMemo(() => {
    const completedHours = yearCompletedGames.reduce((acc, g) => {
      const hours = Math.max(g.hours_played || 0, g.estimated_hours || 0);
      return acc + hours;
    }, 0);
    const addedHours = yearAddedGames.reduce((acc, g) => {
      return acc + (g.hours_played || 0);
    }, 0);
    return Math.round(completedHours + addedHours);
  }, [yearCompletedGames, yearAddedGames]);

  // Snittbetyg över alla betygsatta spel i Spelåret
  const averageYearRating = useMemo(() => {
    const rated = yearAllGames.filter((g) => g.rating && g.rating > 0);
    if (rated.length === 0) return null;
    const sum = rated.reduce((acc, g) => acc + (g.rating || 0), 0);
    return (sum / rated.length).toFixed(1);
  }, [yearAllGames]);

  // Toppgenre
  const topGenre = useMemo(() => {
    const counts: Record<string, number> = {};
    yearAllGames.forEach((g) => {
      g.genres?.forEach((genre) => {
        counts[genre] = (counts[genre] || 0) + 1;
      });
    });
    const sorted = Object.entries(counts).sort((a, b) => b[1] - a[1]);
    return sorted[0]?.[0] || null;
  }, [yearAllGames]);

  // Topp-plattform
  const topPlatform = useMemo(() => {
    const counts: Record<string, number> = {};
    yearAllGames.forEach((g) => {
      g.platforms?.forEach((p) => {
        counts[p] = (counts[p] || 0) + 1;
      });
    });
    const sorted = Object.entries(counts).sort((a, b) => b[1] - a[1]);
    return sorted[0]?.[0] || null;
  }, [yearAllGames]);

  if (!isOpen) return null;

  const yearKey = String(selectedYear);

  const applyCustomOrder = (orderedGames: Game[]) => {
    if (!profile) return;
    const ids = orderedGames.map((g) => g.id);
    const nextOrderMap: Record<string, string[]> = { ...(profile.wrappedOrderByYear || {}) };
    const nextGotyMap: Record<string, string> = { ...(profile.gotyByYear || {}) };

    if (ids.length > 0) {
      nextOrderMap[yearKey] = ids;
      // Om det nya #1-spelet släpptes under `selectedYear` blir det automatiskt GOTY för året;
      // äldre spel behåller #1 på Spelåret-topplistan utan att skriva över årets GOTY.
      if (getEffectiveReleaseYear(orderedGames[0]) === selectedYear) {
        nextGotyMap[yearKey] = ids[0];
      }
    } else {
      delete nextOrderMap[yearKey];
    }

    onUpdateProfile({
      ...profile,
      wrappedOrderByYear: nextOrderMap,
      gotyByYear: nextGotyMap,
    });
  };

  const handleMoveGame = (fromIndex: number, toIndex: number) => {
    if (
      fromIndex === toIndex ||
      fromIndex < 0 ||
      toIndex < 0 ||
      fromIndex >= sortedYearGames.length ||
      toIndex >= sortedYearGames.length
    ) {
      return;
    }
    const next = [...sortedYearGames];
    const [moved] = next.splice(fromIndex, 1);
    next.splice(toIndex, 0, moved);
    applyCustomOrder(next);
  };

  const handleResetOrder = () => {
    if (!profile) return;
    const nextOrderMap: Record<string, string[]> = { ...(profile.wrappedOrderByYear || {}) };
    delete nextOrderMap[yearKey];
    onUpdateProfile({
      ...profile,
      wrappedOrderByYear: nextOrderMap,
    });
  };

  const handleAddMultipleWrappedGames = (gamesToAdd: Game[]) => {
    if (!profile || gamesToAdd.length === 0) return;
    const currentMap: Record<string, string[]> = { ...(profile.wrappedGamesByYear || {}) };
    const existing = currentMap[yearKey] ? [...currentMap[yearKey]] : [];
    const existingLower = new Set(existing.map((id) => id.toLowerCase()));
    let changed = false;

    gamesToAdd.forEach((g) => {
      const lower = g.id.toLowerCase();
      if (!existingLower.has(lower)) {
        existing.push(g.id);
        existingLower.add(lower);
        changed = true;
      }
    });

    if (!changed) return;
    currentMap[yearKey] = existing;
    onUpdateProfile({
      ...profile,
      wrappedGamesByYear: currentMap,
    });
  };

  const handleToggleWrappedGame = (game: Game) => {
    if (!profile) return;
    const currentMap: Record<string, string[]> = { ...(profile.wrappedGamesByYear || {}) };
    const existing = currentMap[yearKey] ? [...currentMap[yearKey]] : [];
    const lower = game.id.toLowerCase();
    const idx = existing.findIndex((id) => id.toLowerCase() === lower);
    const isRemoving = idx >= 0;

    if (isRemoving) {
      existing.splice(idx, 1);
    } else {
      existing.push(game.id);
    }

    if (existing.length > 0) {
      currentMap[yearKey] = existing;
    } else {
      delete currentMap[yearKey];
    }

    let nextOrderMap = profile.wrappedOrderByYear;

    if (isRemoving && profile.wrappedOrderByYear?.[yearKey]) {
      nextOrderMap = { ...(profile.wrappedOrderByYear || {}) };
      const filteredOrder = nextOrderMap[yearKey].filter((id) => id.toLowerCase() !== lower);
      if (filteredOrder.length > 0) {
        nextOrderMap[yearKey] = filteredOrder;
      } else {
        delete nextOrderMap[yearKey];
      }
    }

    onUpdateProfile({
      ...profile,
      wrappedGamesByYear: currentMap,
      wrappedOrderByYear: nextOrderMap,
    });
  };

  const handleSelectGoty = (game: Game) => {
    if (!profile) return;
    const currentGotyMap = { ...(profile.gotyByYear || {}) };
    currentGotyMap[yearKey] = game.id;

    onUpdateProfile({
      ...profile,
      gotyByYear: currentGotyMap,
    });
  };

  const handleRemoveGoty = () => {
    if (!profile) return;
    const currentMap = { ...(profile.gotyByYear || {}) };
    delete currentMap[yearKey];
    onUpdateProfile({
      ...profile,
      gotyByYear: currentMap,
    });
  };

  const handleCopyStoryText = () => {
    const top3 = sortedYearGames.length > 0
      ? sortedYearGames.slice(0, 3)
      : crownedGotyGame
      ? [crownedGotyGame]
      : [];
    const addedSuffix =
      yearAddedGames.length > 0 ? ` (+${yearAddedGames.length} pågående/ongoing)` : '';
    const podiumLines: string[] = [];
    if (top3[0]) {
      const label = crownedGotyGame && top3[0].id.toLowerCase() === crownedGotyGame.id.toLowerCase()
        ? '👑 #1 GOTY'
        : '👑 #1';
      podiumLines.push(`${label}: ${top3[0].title}`);
    } else {
      podiumLines.push('👑 Årets Spel (GOTY): Ej vald än');
    }
    if (top3[1]) podiumLines.push(`🥈 #2: ${top3[1].title}`);
    if (top3[2]) podiumLines.push(`🥉 #3: ${top3[2].title}`);

    const text = `🏆 Mitt Spelår ${selectedYear} Wrapped på Gameshelf!\n${podiumLines.join('\n')}\n🎮 Genomspelade: ${yearCompletedGames.length} spel${addedSuffix}\n⏱️ Total speltid: ${
      totalYearHours > 0 ? totalYearHours + ' timmar' : '—'
    }\n⭐ Snittbetyg: ${averageYearRating ? averageYearRating + '/10' : '—'}\n#Gameshelf #GOTY #SpelåretWrapped`;

    navigator.clipboard.writeText(text);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2500);
  };

  const renderStatusPill = (game: Game, compact = false) => {
    const isCompletedThisYear = yearCompletedIdSet.has(game.id.toLowerCase());
    const isMulti = isMultiplayerOrOngoing(game);
    const label = isCompletedThisYear
      ? getStatusDisplayTitle('completed', isMulti)
      : getStatusDisplayTitle(game.status, isMulti);
    const colors = getStatusColor(isCompletedThisYear ? 'completed' : game.status);
    const isOngoing = Boolean(game.play_types?.includes('ongoing'));

    return (
      <div className="flex items-center gap-1 flex-wrap">
        <span
          className={`inline-flex items-center gap-1 rounded-md border font-bold ${colors.bg} ${colors.border} ${colors.text} ${
            compact ? 'px-1.5 py-0.5 text-[9px]' : 'px-2 py-0.5 text-[10px]'
          }`}
        >
          <span className={`w-1.5 h-1.5 rounded-full ${colors.indicator}`} />
          {label}
        </span>
        {isOngoing && !isCompletedThisYear && (
          <span
            className={`inline-flex items-center gap-0.5 rounded-md bg-indigo-950/80 border border-indigo-500/40 text-indigo-300 font-bold ${
              compact ? 'px-1.5 py-0.5 text-[9px]' : 'px-1.5 py-0.5 text-[10px]'
            }`}
          >
            <InfinityIcon className="w-2.5 h-2.5" />
            <span>Ongoing</span>
          </span>
        )}
      </div>
    );
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/80 backdrop-blur-md overflow-y-auto">
      <div className="relative w-full max-w-2xl bg-[#121318] border border-amber-500/30 rounded-3xl shadow-2xl overflow-hidden my-auto max-h-[92vh] flex flex-col">
        {/* Header med årsväljare */}
        <div className="flex items-center justify-between p-4 sm:p-5 border-b border-white/10 bg-gradient-to-r from-amber-500/15 via-transparent to-amber-500/10 shrink-0">
          {showAddGamesPicker ? (
            <div className="flex items-center gap-2.5 min-w-0">
              <button
                type="button"
                onClick={() => setShowAddGamesPicker(false)}
                className="w-9 h-9 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-200 flex items-center justify-center transition shrink-0 cursor-pointer"
                title="Tillbaka till Spelåret"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
              <div className="min-w-0">
                <div className="text-[10px] font-black tracking-widest text-amber-400 uppercase">
                  Spelåret {selectedYear}
                </div>
                <h2 className="text-base sm:text-lg font-extrabold text-white truncate">
                  {isPastYear
                    ? `Lägg till spel i topplistan ${selectedYear}`
                    : 'Lägg till pågående & ongoing spel'}
                </h2>
              </div>
            </div>
          ) : (
            <div className="flex items-center gap-2.5">
              <div className="w-10 h-10 rounded-2xl bg-amber-500/20 border border-amber-500/40 flex items-center justify-center text-xl shadow-md">
                👑
              </div>
              <div>
                <div className="text-[10px] font-black tracking-widest text-amber-400 uppercase">
                  Spelåret Wrapped
                </div>
                <h2 className="text-lg sm:text-xl font-extrabold text-white">
                  Game of the Year & Sammanfattning
                </h2>
              </div>
            </div>
          )}

          <div className="flex items-center gap-2 shrink-0">
            {!showAddGamesPicker && (
              <select
                value={selectedYear}
                onChange={(e) => setSelectedYear(Number(e.target.value))}
                className="bg-zinc-900 border border-amber-500/40 text-amber-300 font-bold text-xs rounded-xl px-3 py-1.5 focus:outline-none focus:border-amber-400 cursor-pointer"
              >
                {availableYears.map((y) => {
                  const hasGoty = Boolean(profile?.gotyByYear?.[String(y)]);
                  return (
                    <option key={y} value={y}>
                      År {y}{hasGoty ? ' 👑' : ''}
                    </option>
                  );
                })}
              </select>
            )}

            <button
              type="button"
              onClick={onClose}
              className="w-8 h-8 rounded-full bg-zinc-800 hover:bg-zinc-700 text-zinc-400 hover:text-white flex items-center justify-center transition cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {showAddGamesPicker ? (
          /* VÄLJARE FÖR ATT LÄGGA TILL SPEL I SPELÅRETS TOPPLISTA */
          <div className="flex flex-col flex-1 min-h-0">
            <div className="p-4 sm:px-6 border-b border-white/10 space-y-3 bg-zinc-950/40 shrink-0">
              <p className="text-xs text-zinc-300">
                {isPastYear ? (
                  <>
                    Välj spel släppta <span className="font-bold text-amber-300">{selectedYear}</span>{' '}
                    (eller valfria spel ur biblioteket) för att bygga din topplista för{' '}
                    <span className="font-bold text-amber-300">{selectedYear}</span>.
                  </>
                ) : (
                  <>
                    Välj pågående, löpande (ongoing) eller spel släppta{' '}
                    <span className="font-bold text-amber-300">{selectedYear}</span> som du vill ha
                    med i årets topplista.
                  </>
                )}
              </p>

              <div className="flex flex-col gap-2">
                <div className="relative">
                  <Search className="w-4 h-4 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={pickerSearch}
                    onChange={(e) => setPickerSearch(e.target.value)}
                    placeholder="Sök spel i ditt bibliotek..."
                    className="w-full pl-9 pr-3 py-2 rounded-xl bg-zinc-900 border border-zinc-800 text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-amber-500/50"
                  />
                </div>

                <div className="flex items-center gap-1.5 flex-wrap">
                  <button
                    type="button"
                    onClick={() => setPickerFilter('released')}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                      pickerFilter === 'released'
                        ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                        : 'bg-zinc-900 text-zinc-400 border border-zinc-800 hover:text-zinc-200'
                    }`}
                  >
                    Släppta {selectedYear} ({releasedInYearAddableGames.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setPickerFilter('active')}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                      pickerFilter === 'active'
                        ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                        : 'bg-zinc-900 text-zinc-400 border border-zinc-800 hover:text-zinc-200'
                    }`}
                  >
                    Pågående & Ongoing ({activeAddableCount})
                  </button>
                  <button
                    type="button"
                    onClick={() => setPickerFilter('all')}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                      pickerFilter === 'all'
                        ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                        : 'bg-zinc-900 text-zinc-400 border border-zinc-800 hover:text-zinc-200'
                    }`}
                  >
                    Alla spel ({addableBaseGames.length})
                  </button>
                </div>

                {pickerFilter === 'released' && unaddedPlayedFromYear.length > 0 && (
                  <button
                    type="button"
                    onClick={() => handleAddMultipleWrappedGames(unaddedPlayedFromYear)}
                    className="w-full py-2 px-3 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/35 text-xs font-bold text-amber-300 transition flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>
                      Lägg till alla spelade från {selectedYear} ({unaddedPlayedFromYear.length})
                    </span>
                  </button>
                )}
              </div>
            </div>

            <div className="p-4 sm:px-6 overflow-y-auto flex-1 space-y-2">
              {pickerGames.length === 0 ? (
                <div className="p-6 rounded-2xl bg-zinc-900/60 border border-zinc-800 text-center space-y-2">
                  <p className="text-xs text-zinc-400">
                    {pickerSearch.trim()
                      ? `Inga spel matchade "${pickerSearch}".`
                      : pickerFilter === 'released'
                      ? `Inga fler spel släppta ${selectedYear} hittades i ditt bibliotek.`
                      : pickerFilter === 'active'
                      ? 'Inga pågående, pausade eller ongoing-spel hittades i ditt bibliotek.'
                      : 'Inga fler spel att lägga till.'}
                  </p>
                  {pickerFilter !== 'all' && addableBaseGames.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setPickerFilter('all')}
                      className="text-xs font-bold text-amber-400 hover:text-amber-300 underline cursor-pointer"
                    >
                      Visa alla spel i biblioteket ({addableBaseGames.length})
                    </button>
                  )}
                </div>
              ) : (
                pickerGames.map((game) => {
                  const isAdded = addedIdsForYear.has(game.id.toLowerCase());
                  const isGoty = Boolean(
                    crownedGotyGame && game.id.toLowerCase() === crownedGotyGame.id.toLowerCase()
                  );
                  const relYear = getEffectiveReleaseYear(game);
                  return (
                    <div
                      key={game.id}
                      onClick={() => handleToggleWrappedGame(game)}
                      className={`flex items-center gap-3 p-2.5 rounded-xl border transition cursor-pointer ${
                        isAdded
                          ? 'bg-amber-500/10 border-amber-500/40'
                          : 'bg-zinc-900/70 border-zinc-800/80 hover:border-zinc-700 hover:bg-zinc-900'
                      }`}
                    >
                      <div className="w-10 h-14 rounded-lg overflow-hidden bg-zinc-800 shrink-0">
                        {game.cover_url ? (
                          <img
                            src={game.cover_url}
                            alt={game.title}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center text-zinc-600 text-sm">
                            🎮
                          </div>
                        )}
                      </div>

                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <div className="font-bold text-sm text-white truncate">{game.title}</div>
                          {isGoty && (
                            <span className="px-1.5 py-0.5 rounded bg-amber-400 text-black text-[9px] font-black shrink-0">
                              👑 GOTY
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-2 flex-wrap">
                          {renderStatusPill(game, true)}
                          {pickerFilter !== 'released' && relYear && (
                            <span className="text-[10px] font-semibold text-zinc-400">
                              {relYear}
                            </span>
                          )}
                          {game.rating && game.rating > 0 ? (
                            <span className="text-[11px] font-bold text-amber-400 flex items-center gap-0.5">
                              <Star className="w-3 h-3 fill-amber-400 text-amber-400" />
                              {game.rating}/10
                            </span>
                          ) : null}
                          {game.hours_played && game.hours_played > 0 ? (
                            <span className="text-[11px] text-zinc-400">
                              {Math.round(game.hours_played)}h spelat
                            </span>
                          ) : null}
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleToggleWrappedGame(game);
                        }}
                        className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 shrink-0 transition cursor-pointer ${
                          isAdded
                            ? 'bg-amber-500 text-zinc-950 hover:bg-amber-400'
                            : 'bg-zinc-800 text-zinc-200 hover:bg-zinc-700 border border-zinc-700'
                        }`}
                      >
                        {isAdded ? (
                          <>
                            <Check className="w-3.5 h-3.5" />
                            <span>Tillagd</span>
                          </>
                        ) : (
                          <>
                            <Plus className="w-3.5 h-3.5" />
                            <span>Lägg till</span>
                          </>
                        )}
                      </button>
                    </div>
                  );
                })
              )}
            </div>

            <div className="p-4 sm:px-6 border-t border-white/10 bg-zinc-950/60 flex items-center justify-between gap-3 shrink-0">
              <span className="text-xs text-zinc-400">
                {yearAddedGames.length === 0
                  ? `Inga extra spel tillagda för ${selectedYear}`
                  : yearAddedGames.length === 1
                  ? `1 tillagt spel i Spelåret ${selectedYear}`
                  : `${yearAddedGames.length} tillagda spel i Spelåret ${selectedYear}`}
              </span>
              <button
                type="button"
                onClick={() => setShowAddGamesPicker(false)}
                className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-zinc-950 font-bold text-xs transition cursor-pointer"
              >
                Klar
              </button>
            </div>
          </div>
        ) : (
          /* HUVUDVY: SPELÅRET WRAPPED */
          <div className="p-4 sm:p-6 space-y-6 overflow-y-auto">
            {/* 1. KORA GOTY KORT (ENDAST SPEL SLÄPPTA VALT ÅR) */}
            <div className="rounded-2xl p-4 sm:p-5 bg-gradient-to-r from-amber-500/10 via-zinc-900/90 to-amber-950/20 border border-amber-500/30 relative">
              <div className="flex items-center justify-between gap-2 mb-3">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="text-base">👑</span>
                  <div className="min-w-0">
                    <h3 className="font-extrabold text-sm sm:text-base text-white truncate">
                      Ditt Game of the Year {selectedYear}
                    </h3>
                    <p className="text-[11px] text-zinc-400">
                      Endast spel släppta {selectedYear} • Sparas i din GOTY Hall of Fame
                    </p>
                  </div>
                </div>
                {crownedGotyGame && (
                  <button
                    type="button"
                    onClick={handleRemoveGoty}
                    className="text-[11px] font-bold text-amber-400 hover:text-amber-300 transition shrink-0 cursor-pointer"
                  >
                    Byt vinnare
                  </button>
                )}
              </div>

              {crownedGotyGame ? (
                // Krönt vinnare
                <div className="flex items-center gap-4 bg-zinc-950/60 p-3.5 rounded-xl border border-amber-500/40">
                  <div className="relative w-16 h-22 rounded-lg overflow-hidden bg-zinc-800 shrink-0 border border-amber-500/40 shadow-lg">
                    {crownedGotyGame.cover_url ? (
                      <img
                        src={crownedGotyGame.cover_url}
                        alt={crownedGotyGame.title}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-zinc-600">
                        🎮
                      </div>
                    )}
                    <span className="absolute top-1 left-1 px-1.5 py-0.5 bg-amber-400 text-black text-[9px] font-black rounded shadow">
                      GOTY 👑
                    </span>
                  </div>

                  <div className="min-w-0 flex-1 space-y-1">
                    <span className="text-[10px] font-black uppercase text-amber-400 tracking-wider block">
                      Årets Spel {selectedYear}
                    </span>
                    <h4 className="font-bold text-base text-white truncate">
                      {crownedGotyGame.title}
                    </h4>
                    <div className="flex items-center gap-2.5 flex-wrap text-xs">
                      {crownedGotyGame.rating && (
                        <span className="text-amber-400 font-bold flex items-center gap-1">
                          <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                          {crownedGotyGame.rating} / 10
                        </span>
                      )}
                      {crownedGotyGame.status !== 'completed' &&
                        renderStatusPill(crownedGotyGame, true)}
                      <span className="text-zinc-400 truncate">
                        {crownedGotyGame.platforms?.slice(0, 2).join(', ')}
                      </span>
                    </div>
                  </div>
                </div>
              ) : (
                // Väljare (endast spel släppta selectedYear)
                <div className="space-y-3">
                  <p className="text-xs text-zinc-300">
                    Klicka på ett spel nedan för att kora din vinnare bland spel du spelat som
                    släpptes {selectedYear}:
                  </p>

                  {gotyCandidateGames.length === 0 ? (
                    <div className="p-4 rounded-xl bg-zinc-900/60 border border-zinc-800 text-center">
                      <p className="text-xs text-zinc-400">
                        Inga spelade spel släppta {selectedYear} hittades i biblioteket än. Markera
                        ett {selectedYear}-spel som påbörjat eller klart för att kora GOTY{' '}
                        {selectedYear}.
                      </p>
                    </div>
                  ) : (
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 max-h-60 overflow-y-auto p-1">
                      {gotyCandidateGames.map((game) => {
                        const isNonCompleted = game.status !== 'completed';
                        const isMulti = isMultiplayerOrOngoing(game);
                        const statusLabel = getStatusDisplayTitle(game.status, isMulti);
                        const statusColors = getStatusColor(game.status);

                        return (
                          <button
                            key={game.id}
                            type="button"
                            onClick={() => handleSelectGoty(game)}
                            className="group text-left p-2 rounded-xl bg-zinc-900/80 hover:bg-amber-500/10 border border-white/5 hover:border-amber-500/40 transition flex flex-col cursor-pointer"
                          >
                            <div className="aspect-[3/4] rounded-lg overflow-hidden bg-zinc-800 mb-1.5 relative w-full">
                              {game.cover_url ? (
                                <img
                                  src={game.cover_url}
                                  alt={game.title}
                                  className="w-full h-full object-cover group-hover:scale-105 transition"
                                />
                              ) : (
                                <div className="w-full h-full flex items-center justify-center text-zinc-600">
                                  🎮
                                </div>
                              )}
                              {isNonCompleted && (
                                <span
                                  className={`absolute top-1 left-1 px-1.5 py-0.5 rounded border font-bold text-[8.5px] backdrop-blur-sm ${statusColors.bg} ${statusColors.border} ${statusColors.text}`}
                                >
                                  {game.play_types?.includes('ongoing') && game.status !== 'playing'
                                    ? 'Ongoing'
                                    : statusLabel}
                                </span>
                              )}
                              {game.rating && (
                                <span className="absolute top-1 right-1 px-1.5 py-0.5 rounded bg-black/80 text-white font-bold text-[9px]">
                                  ★ {game.rating}
                                </span>
                              )}
                            </div>
                            <span className="text-xs font-bold text-white truncate w-full">
                              {game.title}
                            </span>
                            <span className="text-[10px] text-amber-400 font-semibold group-hover:underline">
                              Välj som GOTY 👑
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* 2. SPELÅRET I SIFFROR (KPI GRID - döljs för historiska år utan loggade spel) */}
            {!isHistoricalGotyOnlyYear && (
              <div className="space-y-3">
                <h3 className="font-extrabold text-sm text-zinc-300 uppercase tracking-wider">
                  Spelåret i siffror
                </h3>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div className="p-3.5 rounded-2xl bg-zinc-900/60 border border-zinc-800 flex flex-col justify-between">
                    <span className="text-[11px] font-semibold text-zinc-400">Genomspelade</span>
                    <div className="text-2xl font-black text-white mt-1">
                      {yearCompletedGames.length}{' '}
                      <span className="text-xs font-normal text-zinc-400">spel</span>
                    </div>
                    <span className="text-[10px] text-emerald-400 font-medium mt-1">
                      {yearAddedGames.length > 0
                        ? `+ ${yearAddedGames.length} tillagda i spelåret`
                        : `Klara under ${selectedYear}`}
                    </span>
                  </div>

                  <div className="p-3.5 rounded-2xl bg-zinc-900/60 border border-zinc-800 flex flex-col justify-between">
                    <span className="text-[11px] font-semibold text-zinc-400">Speltid</span>
                    <div className="text-2xl font-black text-white mt-1">
                      {totalYearHours > 0 ? `${totalYearHours}h` : '—'}
                    </div>
                    <span className="text-[10px] text-zinc-400 mt-1">Main Story & loggat</span>
                  </div>

                  <div className="p-3.5 rounded-2xl bg-zinc-900/60 border border-zinc-800 flex flex-col justify-between">
                    <span className="text-[11px] font-semibold text-zinc-400">Snittbetyg</span>
                    <div className="text-2xl font-black text-amber-400 mt-1">
                      {averageYearRating ? `${averageYearRating}` : '—'}
                    </div>
                    <span className="text-[10px] text-zinc-400 mt-1">Personligt snitt</span>
                  </div>

                  <div className="p-3.5 rounded-2xl bg-zinc-900/60 border border-zinc-800 flex flex-col justify-between">
                    <span className="text-[11px] font-semibold text-zinc-400">Toppgenre</span>
                    <div className="text-lg font-black text-white mt-1 truncate">
                      {topGenre || '—'}
                    </div>
                    <span className="text-[10px] text-zinc-400 mt-1 truncate">
                      {topPlatform || 'Olika plattformar'}
                    </span>
                  </div>
                </div>
              </div>
            )}

            {/* 3. SPEL I DITT SPELÅR (LISTA MED KLARA + TILLAGDA PÅGÅENDE/ONGOING) */}
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-2">
                  <h3 className="font-extrabold text-sm text-zinc-300 uppercase tracking-wider">
                    Spel i ditt Spelår {selectedYear}
                  </h3>
                  {sortedYearGames.length > 0 && (
                    <span className="px-2 py-0.5 rounded-full bg-zinc-800 text-zinc-300 text-[11px] font-bold">
                      {sortedYearGames.length}
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-1.5">
                  {isReordering && hasCustomOrder && (
                    <button
                      type="button"
                      onClick={handleResetOrder}
                      title="Återställ till betygssortering"
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-xs font-semibold text-zinc-400 hover:text-zinc-200 transition cursor-pointer"
                    >
                      <RotateCcw className="w-3 h-3" />
                      <span>Återställ</span>
                    </button>
                  )}

                  {sortedYearGames.length > 1 && (
                    <button
                      type="button"
                      onClick={() => {
                        setIsReordering((prev) => !prev);
                        setDraggedGameId(null);
                        setDragOverGameId(null);
                      }}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-bold transition cursor-pointer ${
                        isReordering
                          ? 'bg-amber-500 text-zinc-950 border-amber-400 hover:bg-amber-400'
                          : 'bg-zinc-800 hover:bg-zinc-700 border-zinc-700 text-zinc-200'
                      }`}
                    >
                      {isReordering ? (
                        <>
                          <Check className="w-3.5 h-3.5" />
                          <span>Klar</span>
                        </>
                      ) : (
                        <>
                          <ArrowUpDown className="w-3.5 h-3.5 text-amber-400" />
                          <span>Ändra ordning</span>
                        </>
                      )}
                    </button>
                  )}

                  {!isReordering && (
                    <button
                      type="button"
                      onClick={openAddGamesPicker}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 border border-zinc-700 text-xs font-bold text-amber-300 transition cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>{isPastYear ? `Lägg till från ${selectedYear}` : 'Lägg till pågående'}</span>
                    </button>
                  )}
                </div>
              </div>

              {isReordering && sortedYearGames.length > 1 && (
                <div className="px-3 py-2 rounded-xl bg-amber-500/10 border border-amber-500/30 text-[11px] text-amber-200 flex items-center gap-2">
                  <span>🏆</span>
                  <span>
                    Dra spelen eller använd pilarna för att rangordna årets topplista.{' '}
                    <strong className="text-amber-300">
                      Om plats #1 släpptes {selectedYear} blir det automatiskt ditt GOTY.
                    </strong>
                  </span>
                </div>
              )}

              {sortedYearGames.length === 0 ? (
                <div className="p-5 rounded-2xl bg-zinc-900/50 border border-zinc-800 text-center space-y-2.5">
                  <p className="text-xs text-zinc-400">
                    {isHistoricalGotyOnlyYear
                      ? `Inga spel loggade som avklarade under ${selectedYear}. Du kan ändå kora ditt Game of the Year ${selectedYear} ovan för din GOTY Hall of Fame, eller lägga till spel nedan.`
                      : `Inga klara eller tillagda spel för ${selectedYear} än. Du kan lägga till pågående eller ongoing-spel för att bygga din topplista.`}
                  </p>
                  <button
                    type="button"
                    onClick={openAddGamesPicker}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-amber-300 font-bold text-xs transition cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>
                      {isPastYear
                        ? `Bygg topplista med spel från ${selectedYear}`
                        : 'Lägg till pågående / ongoing spel'}
                    </span>
                  </button>
                </div>
              ) : (
                <div className="space-y-2 max-h-80 overflow-y-auto pr-0.5">
                  {sortedYearGames.map((game, index) => {
                    const isGoty =
                      crownedGotyGame &&
                      game.id.toLowerCase() === crownedGotyGame.id.toLowerCase();
                    const isManuallyAdded = !yearCompletedIdSet.has(game.id.toLowerCase());
                    const relYear = getEffectiveReleaseYear(game);
                    const isEligibleForGoty = relYear === selectedYear;
                    const isDragged = draggedGameId === game.id;
                    const isDragOver = dragOverGameId === game.id && draggedGameId !== game.id;

                    return (
                      <div
                        key={game.id}
                        draggable={isReordering}
                        onDragStart={(e) => {
                          if (!isReordering) return;
                          setDraggedGameId(game.id);
                          e.dataTransfer.effectAllowed = 'move';
                          e.dataTransfer.setData('text/plain', game.id);
                        }}
                        onDragOver={(e) => {
                          if (!isReordering || !draggedGameId) return;
                          e.preventDefault();
                          e.dataTransfer.dropEffect = 'move';
                          if (dragOverGameId !== game.id) {
                            setDragOverGameId(game.id);
                          }
                        }}
                        onDragLeave={() => {
                          if (dragOverGameId === game.id) {
                            setDragOverGameId(null);
                          }
                        }}
                        onDrop={(e) => {
                          if (!isReordering || !draggedGameId) return;
                          e.preventDefault();
                          const fromIdx = sortedYearGames.findIndex((g) => g.id === draggedGameId);
                          if (fromIdx >= 0 && fromIdx !== index) {
                            handleMoveGame(fromIdx, index);
                          }
                          setDraggedGameId(null);
                          setDragOverGameId(null);
                        }}
                        onDragEnd={() => {
                          setDraggedGameId(null);
                          setDragOverGameId(null);
                        }}
                        className={`flex items-center gap-2.5 sm:gap-3 p-2.5 rounded-xl border transition ${
                          isDragOver
                            ? 'bg-amber-500/20 border-amber-400 scale-[1.01]'
                            : isGoty
                            ? 'bg-amber-500/10 border-amber-500/40'
                            : 'bg-zinc-900/60 border-zinc-800/80'
                        } ${isDragged ? 'opacity-40' : ''} ${isReordering ? 'cursor-grab active:cursor-grabbing select-none' : ''}`}
                      >
                        {isReordering && (
                          <GripVertical className="w-4 h-4 text-zinc-500 shrink-0" />
                        )}

                        <span
                          className={`text-xs font-black w-6 text-center shrink-0 ${
                            index === 0 || isGoty ? 'text-amber-400' : 'text-zinc-500'
                          }`}
                        >
                          #{index + 1}
                        </span>

                        <div className="w-9 h-12 rounded-lg overflow-hidden bg-zinc-800 shrink-0">
                          {game.cover_url ? (
                            <img
                              src={game.cover_url}
                              alt={game.title}
                              className="w-full h-full object-cover pointer-events-none"
                            />
                          ) : (
                            <div className="w-full h-full flex items-center justify-center text-zinc-600 text-xs">
                              🎮
                            </div>
                          )}
                        </div>

                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex items-center gap-1.5 min-w-0">
                            <span className="font-bold text-xs sm:text-sm text-white truncate">
                              {game.title}
                            </span>
                            {isGoty && (
                              <span className="px-1.5 py-0.5 rounded bg-amber-400 text-black text-[9px] font-black shrink-0">
                                👑 GOTY
                              </span>
                            )}
                          </div>
                          <div className="flex items-center gap-2 flex-wrap">
                            {renderStatusPill(game, true)}
                            {relYear && relYear !== selectedYear ? (
                              <span className="px-1.5 py-0.5 rounded-md bg-zinc-800 text-zinc-400 text-[9px] font-semibold">
                                Släppt {relYear}
                              </span>
                            ) : game.platforms && game.platforms.length > 0 ? (
                              <span className="text-[10px] text-zinc-500 truncate">
                                {game.platforms[0]}
                              </span>
                            ) : null}
                          </div>
                        </div>

                        {isReordering ? (
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              disabled={index === 0}
                              onClick={() => handleMoveGame(index, index - 1)}
                              title="Flytta upp"
                              className="p-1.5 rounded-lg bg-zinc-800 hover:bg-amber-500/20 text-zinc-200 hover:text-amber-300 disabled:opacity-30 disabled:pointer-events-none transition cursor-pointer"
                            >
                              <ChevronUp className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              disabled={index === sortedYearGames.length - 1}
                              onClick={() => handleMoveGame(index, index + 1)}
                              title="Flytta ner"
                              className="p-1.5 rounded-lg bg-zinc-800 hover:bg-amber-500/20 text-zinc-200 hover:text-amber-300 disabled:opacity-30 disabled:pointer-events-none transition cursor-pointer"
                            >
                              <ChevronDown className="w-4 h-4" />
                            </button>
                          </div>
                        ) : (
                          <div className="flex items-center gap-1.5 shrink-0">
                            {game.rating && game.rating > 0 ? (
                              <span className="px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-400 font-bold text-xs flex items-center gap-1">
                                <Star className="w-3 h-3 fill-amber-400 text-amber-400" />
                                {game.rating}
                              </span>
                            ) : null}

                            {!isGoty && isEligibleForGoty && (
                              <button
                                type="button"
                                onClick={() => handleSelectGoty(game)}
                                title={`Kora till Game of the Year ${selectedYear}`}
                                className="p-1.5 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 text-amber-400 transition cursor-pointer"
                              >
                                <Crown className="w-3.5 h-3.5" />
                              </button>
                            )}

                            {isManuallyAdded && (
                              <button
                                type="button"
                                onClick={() => handleToggleWrappedGame(game)}
                                title="Ta bort från Spelåret"
                                className="p-1.5 rounded-lg bg-zinc-800/90 hover:bg-red-500/20 text-zinc-400 hover:text-red-400 transition cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* 4. STORY CARD PREVIEW & DELA */}
            <div className="p-4 rounded-2xl bg-zinc-950 border border-zinc-800 space-y-4">
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                <div>
                  <h4 className="font-bold text-sm text-white flex items-center gap-1.5">
                    <Share2 className="w-4 h-4 text-amber-400" />
                    <span>Dela ditt Spelår Wrapped</span>
                  </h4>
                  <p className="text-xs text-zinc-400 mt-0.5">
                    Visa upp din Topp 3-podium, GOTY och dina siffror för vänner!
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0 flex-wrap">
                  <button
                    type="button"
                    onClick={() => setShowShareCardPreview((v) => !v)}
                    className="px-3.5 py-2 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/35 text-xs font-bold text-amber-300 transition flex items-center gap-1.5 cursor-pointer"
                  >
                    <Crown className="w-3.5 h-3.5" />
                    <span>{showShareCardPreview ? 'Dölj delningskort' : 'Visa delningskort'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleCopyStoryText}
                    className="px-3.5 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-xs font-bold text-zinc-200 transition flex items-center gap-1.5 cursor-pointer"
                  >
                    {copiedLink ? (
                      <Check className="w-3.5 h-3.5 text-emerald-400" />
                    ) : (
                      <Share2 className="w-3.5 h-3.5" />
                    )}
                    <span>{copiedLink ? 'Kopierat!' : 'Kopiera text'}</span>
                  </button>
                </div>
              </div>

              {showShareCardPreview && (() => {
                const top3 =
                  sortedYearGames.length > 0
                    ? sortedYearGames.slice(0, 3)
                    : crownedGotyGame
                    ? [crownedGotyGame]
                    : [];
                const first = top3[0] || null;
                const second = top3[1] || null;
                const third = top3[2] || null;
                const isFirstGoty = Boolean(
                  first && crownedGotyGame && first.id.toLowerCase() === crownedGotyGame.id.toLowerCase()
                );
                const isSecondGoty = Boolean(
                  second && crownedGotyGame && second.id.toLowerCase() === crownedGotyGame.id.toLowerCase()
                );
                const isThirdGoty = Boolean(
                  third && crownedGotyGame && third.id.toLowerCase() === crownedGotyGame.id.toLowerCase()
                );
                const isGotyOutsideTop3 = Boolean(
                  crownedGotyGame && !isFirstGoty && !isSecondGoty && !isThirdGoty
                );

                return (
                  <div className="flex justify-center pt-1">
                    <div className="relative w-full max-w-[340px] rounded-[28px] overflow-hidden border border-amber-500/30 bg-gradient-to-br from-[#1a1306] via-[#0d0e12] to-[#17090b] p-5 shadow-2xl flex flex-col gap-3.5">
                      {/* Subtil glöd */}
                      <div className="pointer-events-none absolute -top-12 left-1/2 -translate-x-1/2 w-60 h-60 rounded-full bg-amber-500/15 blur-3xl" />

                      {/* Header */}
                      <div className="relative flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <span className="w-6 h-6 rounded-full bg-white/10 flex items-center justify-center text-xs">
                            🎮
                          </span>
                          <span className="text-xs font-bold text-white">
                            {profile?.username || 'Spelare'}
                          </span>
                        </div>
                        <span className="text-[9.5px] font-black tracking-widest text-white/80 uppercase">
                          GAMESHELF
                        </span>
                      </div>

                      {/* Titel */}
                      <div className="relative text-center">
                        <div className="text-2xl font-black bg-gradient-to-r from-white to-amber-400 bg-clip-text text-transparent">
                          SPELÅRET {selectedYear}
                        </div>
                        <div className="text-[10px] font-extrabold tracking-[0.28em] text-amber-400 uppercase mt-0.5">
                          {second ? `WRAPPED • TOPP ${third ? '3' : '2'}` : 'WRAPPED'}
                        </div>
                      </div>

                      {/* Podium Topp 3 */}
                      {first && (
                        <div className="relative flex flex-col items-center gap-2.5 pt-2">
                          <div className="flex items-end justify-center gap-2.5">
                            {second && (
                              <div
                                className={`relative flex flex-col items-center ${
                                  third ? '-rotate-3' : ''
                                }`}
                              >
                                <span
                                  className={`absolute -top-2.5 z-10 px-1.5 py-0.5 rounded-full text-black text-[8.5px] font-black shadow whitespace-nowrap ${
                                    isSecondGoty ? 'bg-amber-400' : 'bg-slate-300'
                                  }`}
                                >
                                  {isSecondGoty ? '👑 #2' : '#2'}
                                </span>
                                <div
                                  className={`w-[74px] h-[102px] rounded-xl overflow-hidden bg-zinc-800 border shadow-lg ${
                                    isSecondGoty ? 'border-amber-400/80' : 'border-slate-300/60'
                                  }`}
                                >
                                  {second.cover_url ? (
                                    <img
                                      src={second.cover_url}
                                      alt={second.title}
                                      className="w-full h-full object-cover"
                                    />
                                  ) : (
                                    <div className="w-full h-full flex items-center justify-center text-zinc-500">
                                      🎮
                                    </div>
                                  )}
                                </div>
                              </div>
                            )}

                            {/* #1 störst i mitten */}
                            <div className={`relative flex flex-col items-center ${second ? 'mb-3' : ''}`}>
                              <span className="absolute -top-3 z-10 px-2 py-0.5 rounded-full bg-amber-400 text-black text-[9px] font-black shadow-md whitespace-nowrap">
                                {isFirstGoty ? '👑 GOTY' : '🏆 #1'}
                              </span>
                              <div className="w-[108px] h-[148px] rounded-2xl overflow-hidden bg-zinc-800 border-2 border-amber-400 shadow-[0_8px_24px_rgba(245,158,11,0.4)]">
                                {first.cover_url ? (
                                  <img
                                    src={first.cover_url}
                                    alt={first.title}
                                    className="w-full h-full object-cover"
                                  />
                                ) : (
                                  <div className="w-full h-full flex items-center justify-center text-zinc-500 text-xl">
                                    🎮
                                  </div>
                                )}
                              </div>
                            </div>

                            {third && (
                              <div className="relative flex flex-col items-center rotate-3">
                                <span
                                  className={`absolute -top-2.5 z-10 px-1.5 py-0.5 rounded-full text-black text-[8.5px] font-black shadow whitespace-nowrap ${
                                    isThirdGoty ? 'bg-amber-400' : 'bg-amber-600'
                                  }`}
                                >
                                  {isThirdGoty ? '👑 #3' : '#3'}
                                </span>
                                <div
                                  className={`w-[74px] h-[102px] rounded-xl overflow-hidden bg-zinc-800 border shadow-lg ${
                                    isThirdGoty ? 'border-amber-400/80' : 'border-amber-600/70'
                                  }`}
                                >
                                  {third.cover_url ? (
                                    <img
                                      src={third.cover_url}
                                      alt={third.title}
                                      className="w-full h-full object-cover"
                                    />
                                  ) : (
                                    <div className="w-full h-full flex items-center justify-center text-zinc-500">
                                      🎮
                                    </div>
                                  )}
                                </div>
                              </div>
                            )}
                          </div>

                          {/* #1 Titel & betyg */}
                          <div className="text-center max-w-full px-1">
                            <div className="text-sm font-extrabold text-white truncate">
                              {first.title}
                            </div>
                            {first.rating && first.rating > 0 ? (
                              <div className="text-[11px] font-bold text-amber-400">
                                ★ {first.rating} / 10
                              </div>
                            ) : null}
                          </div>

                          {/* #2 & #3 Kompakt lista */}
                          {(second || third) && (
                            <div className="w-full rounded-xl bg-white/5 border border-white/10 px-3 py-2 space-y-1.5">
                              {second && (
                                <div className="flex items-center gap-2 text-xs">
                                  <span
                                    className={`px-1.5 py-0.5 rounded-full text-black text-[9px] font-black shrink-0 ${
                                      isSecondGoty ? 'bg-amber-400' : 'bg-slate-300'
                                    }`}
                                  >
                                    {isSecondGoty ? '👑 #2' : '#2'}
                                  </span>
                                  <span className="font-semibold text-white/90 truncate flex-1">
                                    {second.title}
                                  </span>
                                  {second.rating && second.rating > 0 ? (
                                    <span className="text-[10.5px] font-bold text-slate-300 shrink-0">
                                      ★ {second.rating}
                                    </span>
                                  ) : null}
                                </div>
                              )}
                              {second && third && <div className="h-px bg-white/10" />}
                              {third && (
                                <div className="flex items-center gap-2 text-xs">
                                  <span
                                    className={`px-1.5 py-0.5 rounded-full text-black text-[9px] font-black shrink-0 ${
                                      isThirdGoty ? 'bg-amber-400' : 'bg-amber-600'
                                    }`}
                                  >
                                    {isThirdGoty ? '👑 #3' : '#3'}
                                  </span>
                                  <span className="font-semibold text-white/90 truncate flex-1">
                                    {third.title}
                                  </span>
                                  {third.rating && third.rating > 0 ? (
                                    <span className="text-[10.5px] font-bold text-amber-500 shrink-0">
                                      ★ {third.rating}
                                    </span>
                                  ) : null}
                                </div>
                              )}
                            </div>
                          )}

                          {isGotyOutsideTop3 && crownedGotyGame && (
                            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500/15 border border-amber-500/35 text-[11px] max-w-full">
                              <span className="font-black text-amber-400 shrink-0">
                                👑 GOTY {selectedYear}:
                              </span>
                              <span className="font-bold text-white truncate">
                                {crownedGotyGame.title}
                              </span>
                            </div>
                          )}
                        </div>
                      )}

                      {/* Botten-statistik */}
                      <div className="relative rounded-2xl bg-white/5 border border-white/10 p-3 space-y-2 mt-1">
                        <div className="grid grid-cols-3 divide-x divide-white/10 text-center">
                          <div>
                            <div className="text-base font-black text-white">
                              {yearCompletedGames.length}
                            </div>
                            <div className="text-[9.5px] text-white/60">Genomspelade</div>
                          </div>
                          <div>
                            <div className="text-base font-black text-white">
                              {totalYearHours > 0 ? `${totalYearHours}h` : '—'}
                            </div>
                            <div className="text-[9.5px] text-white/60">Speltid</div>
                          </div>
                          <div>
                            <div className="text-base font-black text-white">
                              {averageYearRating || '—'}
                            </div>
                            <div className="text-[9.5px] text-white/60">Snittbetyg</div>
                          </div>
                        </div>
                        {topGenre && (
                          <div className="text-center text-[10px] text-white/65">
                            Favoritgenre: {topGenre}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })()}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
