'use client';

import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { Game } from '@/types/game';
import { UserProfile } from '@/types/profile';
import { Sparkles, Newspaper, Calendar, Trophy, Layers, Dices } from 'lucide-react';
import { GamingGoalModal } from './GamingGoalModal';
import { NewsSourcesModal } from './NewsSourcesModal';
import { ToplistView } from './ToplistView';
import { DiscoverOverview } from './discover/DiscoverOverview';
import { DiscoverNewsTab } from './discover/DiscoverNewsTab';
import { DiscoverCalendarTab } from './discover/DiscoverCalendarTab';
import { DiscoverGenresTab } from './discover/DiscoverGenresTab';
import {
  DiscoverTab,
  NewsItem,
  NewsCategory,
  NewsTimeRange,
  MonthOption,
  CalendarDateGroup,
  FocusOrPlayingItem,
  CALENDAR_PLATFORMS,
  getPrimaryGenre,
  getBadgeStyle,
  toReleaseMs,
} from './discover/types';
import { upgradeNewsImageUrl, isLikelyLowResImageUrl } from '@/lib/newsImage';

export type { DiscoverTab, MonthOption };
export { CALENDAR_PLATFORMS, getPrimaryGenre, getBadgeStyle };

interface DiscoverViewProps {
  games: Game[];
  onSelectGame: (game: Game) => void;
  onAddGame: (game: Game) => void;
  onOpenRouletteModal?: () => void;
  onOpenSearchWithQuery?: (query: string) => void;
  userProfile?: UserProfile;
  onOpenProfileModal?: () => void;
  onUpdateProfile?: (updated: UserProfile) => void;
  onToggleTargetGoal?: (gameId: string) => void;
  isLoggedIn?: boolean;
  onOpenLoginModal?: () => void;
  activeTab?: DiscoverTab;
  onTabChange?: (tab: DiscoverTab) => void;
}

export function DiscoverView({
  games,
  onSelectGame,
  onAddGame,
  onOpenRouletteModal,
  onOpenSearchWithQuery,
  userProfile,
  onUpdateProfile,
  onToggleTargetGoal,
  isLoggedIn = false,
  onOpenLoginModal,
  activeTab: controlledActiveTab,
  onTabChange,
}: DiscoverViewProps) {
  const [internalActiveTab, setInternalActiveTab] = useState<DiscoverTab>('discover');
  const activeTab = controlledActiveTab !== undefined ? controlledActiveTab : internalActiveTab;

  const handleTabChange = (tab: DiscoverTab) => {
    setInternalActiveTab(tab);
    onTabChange?.(tab);
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  // Spelmål modal state
  const [isGoalModalOpen, setIsGoalModalOpen] = useState(false);

  // --- Overview / Discover State ---
  const [trendingGames, setTrendingGames] = useState<Game[]>([]);
  const [trendingSort, setTrendingSort] = useState<'popularity' | 'rating' | 'newest'>('popularity');
  const [upcomingGames, setUpcomingGames] = useState<Game[]>([]);
  const [isLoadingDiscover, setIsLoadingDiscover] = useState(true);

  // --- Genres State (lazy loaded when tab === 'genres') ---
  const [selectedGenre, setSelectedGenre] = useState<string>('Action');
  const [genreGames, setGenreGames] = useState<Game[]>([]);
  const [genreSort, setGenreSort] = useState<'popularity' | 'rating' | 'newest'>('popularity');
  const [genreLimit, setGenreLimit] = useState<number>(12);
  const [isLoadingGenre, setIsLoadingGenre] = useState(false);
  const [isLoadingMoreGenre, setIsLoadingMoreGenre] = useState(false);

  // --- Calendar State (lazy loaded when tab === 'calendar') ---
  const [selectedMonthID, setSelectedMonthID] = useState<string>('most_hyped');
  const [selectedCalendarPlatform, setSelectedCalendarPlatform] = useState<string>('all');
  const [showAllInMonth, setShowAllInMonth] = useState<boolean>(true);
  const [calendarGames, setCalendarGames] = useState<Game[]>([]);
  const [isLoadingCalendar, setIsLoadingCalendar] = useState<boolean>(false);

  // --- News State ---
  const [newsItems, setNewsItems] = useState<NewsItem[]>([]);
  const [isLoadingNews, setIsLoadingNews] = useState(false);
  const [newsSearch, setNewsSearch] = useState('');
  const [selectedNewsCategory, setSelectedNewsCategory] = useState<NewsCategory>('all');
  const [selectedNewsPlatform, setSelectedNewsPlatform] = useState<string>('Alla plattformar');
  const [selectedNewsSource, setSelectedNewsSource] = useState<string>('Alla källor');
  const [selectedNewsTimeRange, setSelectedNewsTimeRange] = useState<NewsTimeRange>('all');
  const [visibleNewsCount, setVisibleNewsCount] = useState<number>(12);
  const [savedNewsIds, setSavedNewsIds] = useState<string[]>([]);
  const [isSourcesModalOpen, setIsSourcesModalOpen] = useState(false);
  const [enabledNewsSources, setEnabledNewsSources] = useState<string[]>([]);

  // Month options (clean, emoji-free labels)
  const monthOptions: MonthOption[] = useMemo(() => {
    const now = new Date();
    const startOfToday = Math.floor(
      Date.UTC(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0) / 1000
    );
    const endOfToday = Math.floor(
      Date.UTC(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59) / 1000
    );
    const thirtyDaysAgo = startOfToday - 30 * 24 * 3600;

    const options: MonthOption[] = [
      {
        id: 'recent_releases',
        title: 'Senaste månaden',
        startDate: thirtyDaysAgo,
        endDate: endOfToday,
        isMostHyped: false,
        isRecent: true,
      },
      {
        id: 'most_hyped',
        title: 'Mest hypade',
        startDate: startOfToday,
        isMostHyped: true,
      },
    ];

    const formatter = new Intl.DateTimeFormat('sv-SE', { month: 'short', year: 'numeric' });
    for (let offset = 0; offset < 6; offset++) {
      const d = new Date(now.getFullYear(), now.getMonth() + offset, 1);
      const year = d.getFullYear();
      const month = d.getMonth();
      const startOfMonth =
        offset === 0 ? startOfToday : Math.floor(Date.UTC(year, month, 1, 0, 0, 0) / 1000);
      const endOfMonth = Math.floor(Date.UTC(year, month + 1, 0, 23, 59, 59) / 1000);

      const rawTitle = formatter.format(d);
      const title = rawTitle.charAt(0).toUpperCase() + rawTitle.slice(1);
      options.push({
        id: `month_${year}_${month + 1}`,
        title,
        startDate: startOfMonth,
        endDate: endOfMonth,
        isMostHyped: false,
      });
    }

    return options;
  }, []);

  const currentMonthOption = useMemo(() => {
    return monthOptions.find((m) => m.id === selectedMonthID) || monthOptions[0];
  }, [monthOptions, selectedMonthID]);

  // Fetch calendar games (only while calendar tab is active)
  const loadCalendarGames = useCallback(async () => {
    const opt = currentMonthOption;
    let url = `/api/games/discover?category=upcoming&platform=${selectedCalendarPlatform}`;
    if (opt.isMostHyped) {
      url += '&is_hyped=true&limit=40';
    } else if (opt.isRecent) {
      url += `&is_recent=true&start_date=${opt.startDate}&end_date=${opt.endDate}&limit=60`;
    } else {
      if (opt.startDate) url += `&start_date=${opt.startDate}`;
      if (opt.endDate) url += `&end_date=${opt.endDate}`;
      url += '&limit=150';
    }

    setIsLoadingCalendar(true);
    try {
      const res = await fetch(url);
      const data = await res.json();
      if (Array.isArray(data.results)) {
        setCalendarGames(data.results);
      }
    } catch (err) {
      console.error('Failed to load release calendar games:', err);
    } finally {
      setIsLoadingCalendar(false);
    }
  }, [currentMonthOption, selectedCalendarPlatform]);

  useEffect(() => {
    if (activeTab !== 'calendar') return;
    loadCalendarGames();
  }, [activeTab, loadCalendarGames]);

  const displayedCalendarGames = useMemo(() => {
    if (currentMonthOption.isMostHyped || showAllInMonth || calendarGames.length <= 15) {
      return calendarGames;
    }
    const withHypes = calendarGames.filter((g) => (g.hypes || 0) > 0 || (g.rating || 0) > 0);
    return withHypes.length > 0 ? withHypes : calendarGames.slice(0, 15);
  }, [calendarGames, currentMonthOption.isMostHyped, showAllInMonth]);

  const groupedCalendarReleases: CalendarDateGroup[] = useMemo(() => {
    const groups: Record<string, Game[]> = {};
    const orderMap: Record<string, number> = {};

    const now = new Date();
    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();

    for (const game of displayedCalendarGames) {
      const ms = toReleaseMs(game.first_release_date);
      if (!ms) {
        const yearKey = game.release_year ? `Kommande ${game.release_year}` : 'Kommande';
        if (!groups[yearKey]) {
          groups[yearKey] = [];
          orderMap[yearKey] = 9999999999999;
        }
        groups[yearKey].push(game);
        continue;
      }

      const dateObj = new Date(ms);
      const key = `${dateObj.getFullYear()}-${String(dateObj.getMonth() + 1).padStart(
        2,
        '0'
      )}-${String(dateObj.getDate()).padStart(2, '0')}`;

      if (!groups[key]) {
        groups[key] = [];
        orderMap[key] = ms;
      }
      groups[key].push(game);
    }

    const isRecent = currentMonthOption.isRecent;
    const sortedKeys = Object.keys(groups).sort((a, b) => {
      const diff = (orderMap[a] || 0) - (orderMap[b] || 0);
      return isRecent ? -diff : diff;
    });

    const dateFormatter = new Intl.DateTimeFormat('sv-SE', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });

    return sortedKeys.map((key) => {
      const gamesInGroup = groups[key];
      const ms = orderMap[key];

      if (ms >= 9999999999999) {
        return {
          dateKey: key,
          displayDate: key,
          countdown: '',
          games: gamesInGroup,
        };
      }

      const groupDate = new Date(ms);
      const groupStart = new Date(
        groupDate.getFullYear(),
        groupDate.getMonth(),
        groupDate.getDate()
      ).getTime();
      const diffDays = Math.round((groupStart - todayStart) / (1000 * 60 * 60 * 24));

      let countdown = '';
      if (diffDays < -1) countdown = `${Math.abs(diffDays)} d sen`;
      else if (diffDays === -1) countdown = 'Igår';
      else if (diffDays === 0) countdown = 'Idag';
      else if (diffDays === 1) countdown = 'Imorgon';
      else if (diffDays > 1 && diffDays <= 30) countdown = `Om ${diffDays} d`;
      else if (diffDays > 30) {
        const months = Math.max(1, Math.round(diffDays / 30.4));
        countdown = `Om ca ${months} mån`;
      }

      const rawStr = dateFormatter.format(groupDate);
      const displayDate = rawStr.charAt(0).toUpperCase() + rawStr.slice(1);

      return {
        dateKey: key,
        displayDate,
        countdown,
        games: gamesInGroup,
      };
    });
  }, [displayedCalendarGames, currentMonthOption.isRecent]);

  // Load saved news bookmarks and sources
  useEffect(() => {
    if (typeof window !== 'undefined') {
      try {
        const saved = localStorage.getItem('gameshelf_saved_news_ids');
        if (saved) setSavedNewsIds(JSON.parse(saved));
        const savedSources = localStorage.getItem('gameshelf_enabled_news_sources');
        if (savedSources) {
          const parsed = JSON.parse(savedSources);
          if (Array.isArray(parsed)) setEnabledNewsSources(parsed);
        }
      } catch {}
    }
  }, []);

  const handleUpdateEnabledSources = (sources: string[]) => {
    setEnabledNewsSources(sources);
    if (typeof window !== 'undefined') {
      try {
        localStorage.setItem('gameshelf_enabled_news_sources', JSON.stringify(sources));
      } catch {}
    }
  };

  const toggleSaveArticle = (e: React.MouseEvent, id: string) => {
    e.preventDefault();
    e.stopPropagation();
    const updated = savedNewsIds.includes(id)
      ? savedNewsIds.filter((item) => item !== id)
      : [id, ...savedNewsIds];
    setSavedNewsIds(updated);
    if (typeof window !== 'undefined') {
      localStorage.setItem('gameshelf_saved_news_ids', JSON.stringify(updated));
    }
  };

  // Personal overview data
  const currentlyPlaying = useMemo(() => {
    return games.filter(
      (g) => (g.status === 'playing' || (g.status as string) === 'Spelar nu') && g.is_owned
    );
  }, [games]);

  const nextWishlistRelease = useMemo(() => {
    const now = Date.now();
    const currentYear = new Date().getFullYear();

    const candidates = games.filter((g) => {
      if (g.is_owned) return false;
      const ms = toReleaseMs(g.first_release_date);
      if (ms !== null) return ms > now;
      return Boolean(g.release_year && g.release_year >= currentYear);
    });

    const getEffectiveDate = (g: Game): number => {
      const ms = toReleaseMs(g.first_release_date);
      if (ms !== null) return ms;
      if (g.release_year) return new Date(g.release_year, 11, 31).getTime();
      return Infinity;
    };

    return (
      candidates.sort((a, b) => {
        const diff = getEffectiveDate(a) - getEffectiveDate(b);
        return diff !== 0 ? diff : a.title.localeCompare(b.title);
      })[0] || null
    );
  }, [games]);

  const nextWishlistDays = useMemo(() => {
    const ms = toReleaseMs(nextWishlistRelease?.first_release_date);
    if (ms === null) return null;
    return Math.max(0, Math.ceil((ms - Date.now()) / (1000 * 60 * 60 * 24)));
  }, [nextWishlistRelease]);

  const currentYear = new Date().getFullYear();
  const completedGamesCount = useMemo(() => {
    return games.filter(
      (g) =>
        (g.status === 'completed' || (g.status as string) === 'Klar') &&
        g.is_owned !== false &&
        Number(g.completed_year) === currentYear
    ).length;
  }, [games, currentYear]);

  const targetGames = useMemo(() => {
    const targetIDs = userProfile?.targetGameIDs || [];
    if (targetIDs.length === 0) return [];

    const gameById = new Map(games.map((g) => [g.id.toLowerCase(), g]));
    const gameByIgdb = new Map(
      games
        .filter((g) => g.igdb_id !== undefined && g.igdb_id !== null)
        .map((g) => [String(g.igdb_id).toLowerCase(), g])
    );

    const result: Game[] = [];
    const seen = new Set<string>();
    for (const rawId of targetIDs) {
      const lower = rawId.toLowerCase();
      const g = gameById.get(lower) || gameByIgdb.get(lower);
      if (g && !seen.has(g.id.toLowerCase())) {
        seen.add(g.id.toLowerCase());
        result.push(g);
      }
    }
    return result;
  }, [games, userProfile?.targetGameIDs]);

  const completedTargetCount = useMemo(() => {
    return targetGames.filter(
      (g) => g.status === 'completed' || (g.status as string) === 'Klar'
    ).length;
  }, [targetGames]);

  const activeFocusAndPlayingGames: FocusOrPlayingItem[] = useMemo(() => {
    const targetIDsSet = new Set(
      (userProfile?.targetGameIDs || []).map((id) => String(id).toLowerCase())
    );

    const isGameTarget = (g: Game) => {
      const gId = String(g.id).toLowerCase();
      const igdbId =
        g.igdb_id !== undefined && g.igdb_id !== null ? String(g.igdb_id).toLowerCase() : null;
      return targetIDsSet.has(gId) || (igdbId ? targetIDsSet.has(igdbId) : false);
    };

    const isGamePlaying = (g: Game) =>
      (g.status === 'playing' || (g.status as string) === 'Spelar nu') && g.is_owned !== false;

    const map = new Map<string, FocusOrPlayingItem>();
    for (const g of targetGames) {
      map.set(String(g.id).toLowerCase(), {
        game: g,
        isTarget: true,
        isPlaying: isGamePlaying(g),
      });
    }
    for (const g of currentlyPlaying) {
      const key = String(g.id).toLowerCase();
      if (map.has(key)) {
        map.get(key)!.isPlaying = true;
      } else {
        map.set(key, {
          game: g,
          isTarget: isGameTarget(g),
          isPlaying: true,
        });
      }
    }

    return Array.from(map.values()).sort((a, b) => {
      const aBoth = a.isTarget && a.isPlaying;
      const bBoth = b.isTarget && b.isPlaying;
      if (aBoth !== bBoth) return aBoth ? -1 : 1;
      if (a.isTarget !== b.isTarget) return a.isTarget ? -1 : 1;
      if (a.isPlaying !== b.isPlaying) return a.isPlaying ? -1 : 1;
      return 0;
    });
  }, [targetGames, currentlyPlaying, userProfile?.targetGameIDs]);

  const annualGoal =
    userProfile?.annualGamingGoal !== undefined && userProfile?.annualGamingGoal !== null
      ? userProfile.annualGamingGoal
      : 12;
  const goalProgressPct = Math.min(100, Math.round((completedGamesCount / annualGoal) * 100));

  // Fetch trending & upcoming for Overview
  const fetchDiscoverFeed = useCallback(
    async (useCache = true) => {
      const cacheKey = `gameshelf_discover_${trendingSort}`;
      if (useCache && typeof window !== 'undefined') {
        try {
          const cached = localStorage.getItem(cacheKey) || sessionStorage.getItem(cacheKey);
          if (cached) {
            const parsed = JSON.parse(cached);
            const hasTrending = Array.isArray(parsed.trending) && parsed.trending.length > 0;
            const hasUpcoming = Array.isArray(parsed.upcoming) && parsed.upcoming.length > 0;
            if (hasTrending) setTrendingGames(parsed.trending);
            if (hasUpcoming) setUpcomingGames(parsed.upcoming);
            if (hasTrending && hasUpcoming) setIsLoadingDiscover(false);
          }
        } catch {}
      } else {
        setIsLoadingDiscover(true);
      }

      try {
        const [trendRes, upRes] = await Promise.allSettled([
          fetch(`/api/games/discover?category=trending&sort=${trendingSort}&era=recent&limit=25`).then(
            (r) => {
              if (!r.ok) throw new Error(`HTTP ${r.status}`);
              return r.json();
            }
          ),
          fetch('/api/games/discover?category=upcoming&limit=20').then((r) => {
            if (!r.ok) throw new Error(`HTTP ${r.status}`);
            return r.json();
          }),
        ]);

        let freshTrending: Game[] = [];
        let freshUpcoming: Game[] = [];

        if (
          trendRes.status === 'fulfilled' &&
          Array.isArray(trendRes.value?.results) &&
          trendRes.value.results.length > 0
        ) {
          freshTrending = trendRes.value.results;
          setTrendingGames(freshTrending);
        }
        if (
          upRes.status === 'fulfilled' &&
          Array.isArray(upRes.value?.results) &&
          upRes.value.results.length > 0
        ) {
          freshUpcoming = upRes.value.results;
          setUpcomingGames(freshUpcoming);
        }

        if (
          typeof window !== 'undefined' &&
          (freshTrending.length > 0 || freshUpcoming.length > 0)
        ) {
          try {
            const dataToSave = JSON.stringify({
              trending: freshTrending.length > 0 ? freshTrending : trendingGames,
              upcoming: freshUpcoming.length > 0 ? freshUpcoming : upcomingGames,
            });
            localStorage.setItem(cacheKey, dataToSave);
            sessionStorage.setItem(cacheKey, dataToSave);
          } catch {}
        }
      } catch (err) {
        console.error('Error loading discover feed:', err);
      } finally {
        setIsLoadingDiscover(false);
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [trendingSort]
  );

  useEffect(() => {
    fetchDiscoverFeed(true);
  }, [fetchDiscoverFeed]);

  // Fetch genre games (lazy loaded when tab === 'genres')
  const fetchGenreGames = useCallback(async () => {
    setGenreLimit(12);
    setIsLoadingGenre(true);

    const cacheKey = `gameshelf_genre_${selectedGenre}_${genreSort}`;
    if (typeof window !== 'undefined') {
      try {
        const cached = localStorage.getItem(cacheKey) || sessionStorage.getItem(cacheKey);
        if (cached) {
          const parsed = JSON.parse(cached);
          if (Array.isArray(parsed) && parsed.length > 0) {
            setGenreGames(parsed);
            setIsLoadingGenre(false);
          }
        }
      } catch {}
    }

    try {
      const res = await fetch(
        `/api/games/discover?genre=${encodeURIComponent(selectedGenre)}&sort=${genreSort}&era=recent&limit=12`
      );
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      if (Array.isArray(data?.results) && data.results.length > 0) {
        setGenreGames(data.results);
        if (typeof window !== 'undefined') {
          try {
            const str = JSON.stringify(data.results);
            localStorage.setItem(cacheKey, str);
            sessionStorage.setItem(cacheKey, str);
          } catch {}
        }
      }
    } catch (e) {
      console.error('Error loading genre games:', e);
    } finally {
      setIsLoadingGenre(false);
    }
  }, [selectedGenre, genreSort]);

  useEffect(() => {
    if (activeTab !== 'genres') return;
    fetchGenreGames();
  }, [activeTab, fetchGenreGames]);

  const handleLoadMoreGenre = async () => {
    const nextLimit = genreLimit + 12;
    setIsLoadingMoreGenre(true);
    try {
      const res = await fetch(
        `/api/games/discover?genre=${encodeURIComponent(selectedGenre)}&sort=${genreSort}&era=recent&limit=${nextLimit}`
      );
      const data = await res.json();
      if (data.results) {
        setGenreGames(data.results);
        setGenreLimit(nextLimit);
      }
    } catch (e) {
      console.error('Failed to load more genre games:', e);
    } finally {
      setIsLoadingMoreGenre(false);
    }
  };

  // Fetch news (mounted for Overview preview + News tab)
  const handleFetchNews = async (forceRefresh = false) => {
    setIsLoadingNews(true);
    try {
      const res = await fetch(`/api/news?t=${Date.now()}`, { cache: 'no-store' });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      if (data.news && Array.isArray(data.news) && data.news.length > 0) {
        let existingArchive: NewsItem[] = [];
        if (!forceRefresh && typeof window !== 'undefined') {
          try {
            const raw = localStorage.getItem('gameshelf_news_archive');
            if (raw) existingArchive = JSON.parse(raw);
          } catch {}
        }

        const merged = [...data.news, ...existingArchive].map((item: NewsItem) => ({
          ...item,
          image: upgradeNewsImageUrl(item.image),
        }));
        const seen = new Set<string>();
        const unique = merged.filter((item) => {
          const key = item.link || item.title.toLowerCase().replace(/[^a-z0-9]/g, '');
          if (seen.has(key)) return false;
          seen.add(key);
          return true;
        });

        unique.sort((a, b) => b.publishedTimestamp - a.publishedTimestamp);
        const finalArchive = unique.slice(0, 1000);

        setNewsItems(finalArchive);
        if (typeof window !== 'undefined') {
          try {
            localStorage.setItem('gameshelf_news_archive', JSON.stringify(finalArchive));
          } catch {}
        }
      }
    } catch (e) {
      console.error('Error loading news:', e);
    } finally {
      setIsLoadingNews(false);
    }
  };

  useEffect(() => {
    if (typeof window !== 'undefined') {
      try {
        const cached = localStorage.getItem('gameshelf_news_archive');
        if (cached) {
          const parsed = JSON.parse(cached);
          if (Array.isArray(parsed) && parsed.length > 0) {
            setNewsItems(
              parsed.map((item: NewsItem) => ({
                ...item,
                image: upgradeNewsImageUrl(item.image),
              }))
            );
          }
        }
      } catch {}
    }
    handleFetchNews(false);
  }, []);

  const findMatchingLibraryGame = useCallback(
    (title: string): Game | undefined => {
      const cleanTitle = title.toLowerCase();
      return games.find((g) => {
        const t = g.title.toLowerCase();
        return t.length >= 4 && cleanTitle.includes(t);
      });
    },
    [games]
  );

  const rawNewsSources = useMemo(() => {
    return Array.from(new Set(newsItems.map((n) => n.source))).filter(Boolean);
  }, [newsItems]);

  const newsSources = useMemo(() => ['Alla källor', ...rawNewsSources], [rawNewsSources]);

  const enabledNewsSourcesSet = useMemo(() => {
    if (enabledNewsSources.length === 0) return null;
    return new Set(enabledNewsSources);
  }, [enabledNewsSources]);

  const curatedOverviewNews = useMemo(() => {
    let pool = newsItems;
    if (enabledNewsSourcesSet) {
      pool = pool.filter((n) => enabledNewsSourcesSet.has(n.source));
    }
    const withImages = pool.filter((n) => !!n.image && !!n.link);
    if (withImages.length === 0) return pool.slice(0, 4);

    const now = Date.now();
    const scored = withImages.map((item) => {
      let score = 0;
      const pubTime =
        toReleaseMs(item.publishedTimestamp) ?? new Date(item.published).getTime();
      const ageHours = Math.max(0, (now - pubTime) / (1000 * 3600));
      score += Math.max(0, 100 - ageHours * 2);

      if (findMatchingLibraryGame(item.title)) score += 60;
      if (item.category === 'Recension') score += 35;
      else if (item.category === 'Förhandstitt') score += 20;
      else if (item.category === 'Nyhet') score += 10;

      if (isLikelyLowResImageUrl(item.image)) score -= 90;

      return { item, score };
    });

    scored.sort((a, b) => b.score - a.score);

    const result: NewsItem[] = [];
    const sourceCounts: Record<string, number> = {};
    for (const { item } of scored) {
      const count = sourceCounts[item.source] || 0;
      if (count < 2) {
        result.push(item);
        sourceCounts[item.source] = count + 1;
      }
      if (result.length >= 4) break;
    }

    if (result.length < 4) {
      for (const { item } of scored) {
        if (!result.some((r) => r.id === item.id)) {
          result.push(item);
        }
        if (result.length >= 4) break;
      }
    }

    return result;
  }, [newsItems, enabledNewsSourcesSet, findMatchingLibraryGame]);

  const filteredNews = useMemo(() => {
    let result = newsItems;

    if (enabledNewsSourcesSet) {
      result = result.filter((n) => enabledNewsSourcesSet.has(n.source));
    }

    if (newsSearch.trim()) {
      const q = newsSearch.toLowerCase();
      result = result.filter(
        (n) =>
          n.title.toLowerCase().includes(q) ||
          n.source.toLowerCase().includes(q) ||
          (n.summary && n.summary.toLowerCase().includes(q))
      );
    }

    if (selectedNewsCategory === 'my_games') {
      result = result.filter((n) => findMatchingLibraryGame(n.title) !== undefined);
    } else if (selectedNewsCategory === 'reviews') {
      result = result.filter((n) => {
        const lower = n.title.toLowerCase();
        const isPreview =
          n.category === 'Förhandstitt' ||
          lower.includes('preview') ||
          lower.includes('förhandstitt') ||
          lower.includes('hands-on') ||
          lower.includes('handson') ||
          lower.includes('first look') ||
          lower.includes('sneak peek') ||
          lower.includes('impressions');
        if (isPreview) return false;
        return (
          n.category === 'Recension' ||
          lower.startsWith('review:') ||
          lower.startsWith('recension:') ||
          lower.includes(' review') ||
          lower.includes('recension') ||
          lower.includes('verdict')
        );
      });
    } else if (selectedNewsCategory === 'updates') {
      result = result.filter(
        (n) =>
          n.category === 'Uppdatering' ||
          n.title.toLowerCase().includes('patch') ||
          n.title.toLowerCase().includes('update') ||
          n.title.toLowerCase().includes('uppdatering') ||
          n.title.toLowerCase().includes('hotfix')
      );
    } else if (selectedNewsCategory === 'trailers') {
      result = result.filter(
        (n) =>
          n.category === 'Trailer' ||
          n.title.toLowerCase().includes('trailer') ||
          n.title.toLowerCase().includes('gameplay')
      );
    } else if (selectedNewsCategory === 'previews') {
      result = result.filter((n) => {
        const lower = n.title.toLowerCase();
        return (
          n.category === 'Förhandstitt' ||
          lower.includes('preview') ||
          lower.includes('förhandstitt') ||
          lower.includes('hands-on') ||
          lower.includes('handson') ||
          lower.includes('first look') ||
          lower.includes('sneak peek') ||
          lower.includes('impressions')
        );
      });
    } else if (selectedNewsCategory === 'saved') {
      result = result.filter((n) => savedNewsIds.includes(n.id));
    }

    if (selectedNewsPlatform !== 'Alla plattformar') {
      result = result.filter((n) => {
        const lower = n.title.toLowerCase();
        if (selectedNewsPlatform === 'PlayStation') {
          return n.platform === 'PlayStation' || lower.includes('ps5') || lower.includes('playstation');
        }
        if (selectedNewsPlatform === 'Xbox') {
          return n.platform === 'Xbox' || lower.includes('xbox') || lower.includes('series');
        }
        if (selectedNewsPlatform === 'Nintendo') {
          return n.platform === 'Nintendo' || lower.includes('switch') || lower.includes('nintendo');
        }
        if (selectedNewsPlatform === 'PC') {
          return n.platform === 'PC' || lower.includes('pc') || lower.includes('steam');
        }
        return true;
      });
    }

    if (selectedNewsSource !== 'Alla källor') {
      result = result.filter((n) => n.source === selectedNewsSource);
    }

    if (selectedNewsTimeRange !== 'all') {
      const now = Date.now();
      const h24 = 24 * 60 * 60 * 1000;
      const d7 = 7 * 24 * 60 * 60 * 1000;
      const d30 = 30 * 24 * 60 * 60 * 1000;

      result = result.filter((n) => {
        const normalizedTs =
          toReleaseMs(n.publishedTimestamp) ?? (n.published ? new Date(n.published).getTime() : 0);
        if (!normalizedTs) return false;
        const age = now - normalizedTs;
        if (selectedNewsTimeRange === '24h') return age <= h24;
        if (selectedNewsTimeRange === '7d') return age <= d7;
        if (selectedNewsTimeRange === '30d') return age <= d30;
        if (selectedNewsTimeRange === 'older') return age > d30;
        return true;
      });
    }

    return result;
  }, [
    newsItems,
    enabledNewsSourcesSet,
    newsSearch,
    selectedNewsCategory,
    selectedNewsPlatform,
    selectedNewsSource,
    selectedNewsTimeRange,
    savedNewsIds,
    findMatchingLibraryGame,
  ]);

  const tabs: Array<{
    id: DiscoverTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    count?: number;
  }> = [
    { id: 'discover', label: 'Översikt', icon: Sparkles },
    { id: 'news', label: 'Nyheter', icon: Newspaper, count: newsItems.length || undefined },
    { id: 'calendar', label: 'Kalender', icon: Calendar },
    { id: 'toplist', label: 'Topplistor', icon: Trophy },
    { id: 'genres', label: 'Genrer', icon: Layers },
  ];

  return (
    <div className="space-y-6 pb-12 animate-in fade-in duration-200">
      {/* Level 2: Underline Sub-tab Bar (matching Bibliotek) + Roulette Trigger */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-white/[0.07]">
        <div className="flex items-center gap-1 -mb-px overflow-x-auto scrollbar-none">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => handleTabChange(tab.id)}
                className={`relative flex items-center gap-2 px-3 pb-3 pt-1 text-sm font-semibold whitespace-nowrap transition cursor-pointer ${
                  isActive ? 'text-white' : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{tab.label}</span>
                {tab.count !== undefined && (
                  <span
                    className={`px-1.5 py-0.5 rounded-md text-[11px] font-medium tabular-nums ${
                      isActive ? 'bg-white/[0.08] text-zinc-200' : 'bg-white/[0.04] text-zinc-500'
                    }`}
                  >
                    {tab.count}
                  </span>
                )}
                {isActive && (
                  <span className="absolute bottom-0 left-2 right-2 h-0.5 rounded-full bg-brand-red" />
                )}
              </button>
            );
          })}
        </div>

        {onOpenRouletteModal && (
          <div className="pb-2 sm:pb-2.5 self-end sm:self-auto shrink-0">
            <button
              type="button"
              onClick={onOpenRouletteModal}
              className="flex items-center gap-1.5 h-8 px-3 rounded-lg text-xs font-medium whitespace-nowrap bg-white/[0.04] hover:bg-white/[0.08] text-zinc-200 hover:text-white border border-white/[0.08] transition cursor-pointer"
            >
              <Dices className="w-3.5 h-3.5 text-brand-red" />
              <span>Vad ska jag spela?</span>
            </button>
          </div>
        )}
      </div>

      {/* Active Tab Content */}
      {activeTab === 'discover' && (
        <DiscoverOverview
          games={games}
          isLoggedIn={isLoggedIn}
          userProfile={userProfile}
          completedGamesCount={completedGamesCount}
          annualGoal={annualGoal}
          goalProgressPct={goalProgressPct}
          targetGames={targetGames}
          completedTargetCount={completedTargetCount}
          currentlyPlaying={currentlyPlaying}
          activeFocusAndPlayingGames={activeFocusAndPlayingGames}
          nextWishlistRelease={nextWishlistRelease}
          nextWishlistDays={nextWishlistDays}
          trendingGames={trendingGames}
          trendingSort={trendingSort}
          onTrendingSortChange={setTrendingSort}
          onRetryTrending={() => fetchDiscoverFeed(false)}
          upcomingGames={upcomingGames}
          curatedOverviewNews={curatedOverviewNews}
          savedNewsIds={savedNewsIds}
          onToggleSaveArticle={toggleSaveArticle}
          findMatchingLibraryGame={findMatchingLibraryGame}
          isLoadingDiscover={isLoadingDiscover}
          isLoadingNews={isLoadingNews}
          onSelectGame={onSelectGame}
          onAddGame={onAddGame}
          onOpenGoalModal={() => setIsGoalModalOpen(true)}
          onOpenLoginModal={onOpenLoginModal}
          onOpenSearchWithQuery={onOpenSearchWithQuery}
          onNavigateTab={handleTabChange}
          onSelectGenreAndNavigate={(genreId) => {
            setSelectedGenre(genreId);
            handleTabChange('genres');
          }}
        />
      )}

      {activeTab === 'news' && (
        <DiscoverNewsTab
          filteredNews={filteredNews}
          isLoadingNews={isLoadingNews}
          newsSearch={newsSearch}
          onNewsSearchChange={setNewsSearch}
          selectedNewsCategory={selectedNewsCategory}
          onCategoryChange={setSelectedNewsCategory}
          selectedNewsPlatform={selectedNewsPlatform}
          onPlatformChange={setSelectedNewsPlatform}
          selectedNewsSource={selectedNewsSource}
          onSourceChange={setSelectedNewsSource}
          selectedNewsTimeRange={selectedNewsTimeRange}
          onTimeRangeChange={setSelectedNewsTimeRange}
          newsSources={newsSources}
          rawNewsSourcesCount={rawNewsSources.length}
          enabledNewsSourcesCount={enabledNewsSources.length}
          onOpenSourcesModal={() => setIsSourcesModalOpen(true)}
          onRefreshNews={() => handleFetchNews(true)}
          savedNewsIds={savedNewsIds}
          onToggleSaveArticle={toggleSaveArticle}
          visibleNewsCount={visibleNewsCount}
          onShowMore={() => setVisibleNewsCount((prev) => prev + 12)}
          findMatchingLibraryGame={findMatchingLibraryGame}
          onSelectGame={onSelectGame}
        />
      )}

      {activeTab === 'calendar' && (
        <DiscoverCalendarTab
          monthOptions={monthOptions}
          selectedMonthID={selectedMonthID}
          onSelectMonth={setSelectedMonthID}
          currentMonthOption={currentMonthOption}
          selectedPlatform={selectedCalendarPlatform}
          onSelectPlatform={setSelectedCalendarPlatform}
          showAllInMonth={showAllInMonth}
          onToggleShowAllInMonth={() => setShowAllInMonth((prev) => !prev)}
          displayedCalendarGames={displayedCalendarGames}
          groupedCalendarReleases={groupedCalendarReleases}
          isLoadingCalendar={isLoadingCalendar}
          onRefresh={() => loadCalendarGames()}
          games={games}
          onSelectGame={onSelectGame}
          onAddGame={onAddGame}
        />
      )}

      {activeTab === 'toplist' && (
        <ToplistView
          onSelectGame={onSelectGame}
          onAddGame={onAddGame}
          libraryGames={games}
          mode="full"
        />
      )}

      {activeTab === 'genres' && (
        <DiscoverGenresTab
          selectedGenre={selectedGenre}
          onSelectGenre={setSelectedGenre}
          genreSort={genreSort}
          onGenreSortChange={setGenreSort}
          genreGames={genreGames}
          genreLimit={genreLimit}
          isLoadingGenre={isLoadingGenre}
          isLoadingMoreGenre={isLoadingMoreGenre}
          onLoadMore={handleLoadMoreGenre}
          onRetry={fetchGenreGames}
          games={games}
          onSelectGame={onSelectGame}
          onAddGame={onAddGame}
        />
      )}

      {/* Modals */}
      <GamingGoalModal
        isOpen={isGoalModalOpen}
        onClose={() => setIsGoalModalOpen(false)}
        annualGoal={userProfile?.annualGamingGoal || 12}
        onUpdateAnnualGoal={(newGoal) => {
          if (userProfile && onUpdateProfile) {
            onUpdateProfile({ ...userProfile, annualGamingGoal: newGoal });
          }
        }}
        targetGameIds={userProfile?.targetGameIDs || []}
        onToggleTargetGoal={(id) => {
          if (onToggleTargetGoal) {
            onToggleTargetGoal(id);
          }
        }}
        libraryGames={games}
        completedGamesCount={completedGamesCount}
      />

      <NewsSourcesModal
        isOpen={isSourcesModalOpen}
        onClose={() => setIsSourcesModalOpen(false)}
        allSources={rawNewsSources}
        enabledSources={enabledNewsSources.length > 0 ? enabledNewsSources : rawNewsSources}
        onChangeEnabledSources={handleUpdateEnabledSources}
      />
    </div>
  );
}
