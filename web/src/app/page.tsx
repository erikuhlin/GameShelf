'use client';

import React, { useState, useEffect, useMemo, useRef } from 'react';
import { Game, GameCollection, PlayStatus, PLAY_STATUSES } from '@/types/game';
import {
  supabase,
  mapSupabaseGame,
  mapSupabaseCollection,
  normalizeIgdbRating,
  sanitizeUserGamePayload,
  buildCoreUserGamePayload,
  updateUserGameInSupabase,
  normalizeLocalGame,
  filterGuestGamesForMigration,
} from '@/lib/supabase';
import { getStatusDisplayTitle, inferPlayTypes, isMultiplayerOrOngoing } from '@/lib/statusHelper';
import { Header, ViewMode } from '@/components/Header';
import { ShelfView } from '@/components/ShelfView';
import { GridView } from '@/components/GridView';
import { ListView } from '@/components/ListView';
import { CollectionsView } from '@/components/CollectionsView';
import { StatsDashboardView } from '@/components/StatsDashboardView';
import { AddGameModal } from '@/components/AddGameModal';
import { GameDetailModal } from '@/components/GameDetailModal';
import { CollectionsModal } from '@/components/CollectionsModal';
import { PairingModal } from '@/components/PairingModal';
import { GameRouletteModal } from '@/components/GameRouletteModal';
import { DiscoverView } from '@/components/DiscoverView';
import { UniversalSearchModal } from '@/components/UniversalSearchModal';
import { ProfileModal } from '@/components/ProfileModal';
import { CompanyModal } from '@/components/CompanyModal';
import { YearWrappedModal } from '@/components/YearWrappedModal';
import { GamingGoalModal } from '@/components/GamingGoalModal';
import { GamingGoalEngine } from '@/lib/gamingGoalEngine';
import { parseStoryProgressPercent } from '@/lib/storyProgress';
import { UserProfile } from '@/types/profile';
import { loadUserProfile, saveUserProfile, DEFAULT_PROFILE, isGotySeason } from '@/lib/profileStore';
import { StatusBadge } from '@/components/StatusBadge';
import {
  Layers,
  Sparkles,
  TrendingUp,
  Filter,
  CheckCircle2,
  FolderKanban,
  X,
  Smartphone,
  Trash2,
  Plus,
  Library,
  LayoutGrid,
  List,
  ArrowUpDown,
  Flame,
  Clock,
  Crown,
  Trophy,
  Gamepad2,
  Gamepad,
  ChevronDown,
  Target,
  Heart,
} from 'lucide-react';
import { fetchDealsForGames, normalizeTitle, GameDeal } from '@/services/priceWatcherService';

type LibrarySection = 'owned' | 'wishlist' | 'collections';

const STATUS_DOT_COLORS: Record<PlayStatus, string> = {
  playing: 'bg-emerald-400',
  paused: 'bg-amber-400',
  notStarted: 'bg-sky-400',
  completed: 'bg-teal-400',
  abandoned: 'bg-purple-400',
};

type LibrarySortOption =
  | 'dateAdded'
  | 'closestToFinish'
  | 'shortestPlaytime'
  | 'longestPlaytime'
  | 'titleAsc'
  | 'titleDesc'
  | 'rating'
  | 'releaseYearDesc'
  | 'releaseYearAsc'
  | 'hours';

const DEFAULT_TAB_SORTS: Record<string, LibrarySortOption> = {
  Alla: 'dateAdded',
  playing: 'closestToFinish',
  paused: 'closestToFinish',
  notStarted: 'dateAdded',
  completed: 'dateAdded',
  abandoned: 'dateAdded',
  wishlist: 'dateAdded',
};

export default function HomePage() {
  const [games, setGames] = useState<Game[]>([]);
  const [collections, setCollections] = useState<GameCollection[]>([]);
  const [viewMode, setViewMode] = useState<ViewMode>('discover');
  const [discoverTab, setDiscoverTab] = useState<'discover' | 'calendar' | 'toplist' | 'news'>('discover');
  const [librarySection, setLibrarySection] = useState<LibrarySection>('owned');
  const [selectedStatus, setSelectedStatus] = useState<PlayStatus | 'Alla'>('Alla');
  const [lastLibraryDisplayMode, setLastLibraryDisplayMode] = useState<'shelf' | 'grid' | 'list'>('shelf');
  const [isWrappedBannerDismissed, setIsWrappedBannerDismissed] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCollectionId, setSelectedCollectionId] = useState<string | null>(null);
  const [profileName, setProfileName] = useState<string>('');
  const [pairedUserId, setPairedUserId] = useState<string | null>(null);
  const [userProfile, setUserProfile] = useState<UserProfile>(DEFAULT_PROFILE);

  // Library Sorting & Filtering state (med separat sortering per flik)
  const [tabSorts, setTabSorts] = useState<Record<string, LibrarySortOption>>(DEFAULT_TAB_SORTS);
  const activeSortKey = librarySection === 'wishlist' ? 'wishlist' : selectedStatus;
  const librarySort = tabSorts[activeSortKey] || DEFAULT_TAB_SORTS[activeSortKey] || 'dateAdded';
  const [libraryPlatformFilter, setLibraryPlatformFilter] = useState<string>('Alla');
  const [libraryPlaytimeFilter, setLibraryPlaytimeFilter] = useState<'all' | 'short' | 'medium' | 'long' | 'epic'>('all');
  const [filterOnlyOnSale, setFilterOnlyOnSale] = useState(false);
  const [dealsMap, setDealsMap] = useState<Record<string, GameDeal>>({});

  // Modals
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isSearchModalOpen, setIsSearchModalOpen] = useState(false);
  const [isCollectionsModalOpen, setIsCollectionsModalOpen] = useState(false);
  const [isPairingModalOpen, setIsPairingModalOpen] = useState(false);
  const [isRouletteModalOpen, setIsRouletteModalOpen] = useState(false);
  const [isProfileModalOpen, setIsProfileModalOpen] = useState(false);
  const [isGamingGoalModalOpen, setIsGamingGoalModalOpen] = useState(false);
  const [isWrappedModalOpen, setIsWrappedModalOpen] = useState(false);
  const [wrappedInitialYear, setWrappedInitialYear] = useState<number | undefined>(undefined);
  const [activeCompanyModal, setActiveCompanyModal] = useState<{
    id: number;
    name: string;
    role: 'developer' | 'publisher';
  } | null>(null);
  const [selectedGame, setSelectedGame] = useState<Game | null>(null);
  const [isSyncing, setIsSyncing] = useState(false);
  const lastSyncRef = useRef<number>(0);
  const isMergingGuestGamesRef = useRef<boolean>(false);

  // Global snabbtangent: ⌘K / Ctrl+K för Spotlight
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault();
        setIsSearchModalOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  // 1. Initialisera sessionsdata vid första rendering
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const savedUserId = localStorage.getItem('gameshelf_paired_user_id');
      const cachedGames = localStorage.getItem('gameshelf_local_games');
      const cachedCols = localStorage.getItem('gameshelf_local_collections');

      if (cachedGames) {
        try {
          const parsed = JSON.parse(cachedGames);
          if (Array.isArray(parsed) && parsed.length > 0) {
            const normalized = parsed.map(normalizeLocalGame);
            setGames(normalized);
            localStorage.setItem('gameshelf_local_games', JSON.stringify(normalized));
          }
        } catch (e) {}
      }

      if (cachedCols) {
        try {
          const parsedCols = JSON.parse(cachedCols);
          if (Array.isArray(parsedCols) && parsedCols.length > 0) {
            setCollections(parsedCols);
          }
        } catch (e) {}
      }

      try {
        const savedTabSorts = localStorage.getItem('gameshelf_tab_sorts');
        if (savedTabSorts) {
          setTabSorts((prev) => ({ ...prev, ...JSON.parse(savedTabSorts) }));
        } else {
          const oldSavedSort = localStorage.getItem('gameshelf_library_sort') as LibrarySortOption;
          if (oldSavedSort) {
            setTabSorts((prev) => ({ ...prev, Alla: oldSavedSort }));
          }
        }
      } catch {}
      const savedPlatform = localStorage.getItem('gameshelf_library_platform');
      if (savedPlatform) setLibraryPlatformFilter(savedPlatform);
      const savedOwnership = localStorage.getItem('gameshelf_library_ownership');
      if (savedOwnership === 'wishlist' || savedOwnership === 'memories') {
        setLibrarySection('wishlist');
      } else if (savedOwnership === 'collections') {
        setLibrarySection('collections');
      } else {
        setLibrarySection('owned');
      }

      const wrappedDismissKey = `gameshelf_wrapped_banner_dismissed_${new Date().getFullYear()}`;
      if (localStorage.getItem(wrappedDismissKey) === '1') {
        setIsWrappedBannerDismissed(true);
      }

      const savedDisplayMode = localStorage.getItem('gameshelf_library_display_mode');
      const legacySavedView = localStorage.getItem('gameshelf_view_mode');
      const preferredLibraryMode = savedDisplayMode || legacySavedView;
      if (
        preferredLibraryMode === 'shelf' ||
        preferredLibraryMode === 'grid' ||
        preferredLibraryMode === 'list'
      ) {
        setLastLibraryDisplayMode(preferredLibraryMode);
      } else if (!savedOwnership && legacySavedView === 'collections') {
        setLibrarySection('collections');
      }

      const loaded = loadUserProfile();
      setUserProfile(loaded);

      // Koppla ihop Supabase Auth med Gameshelf-tillståndet
      supabase.auth.getSession().then(({ data: { session } }) => {
        if (session?.user) {
          const uid = session.user.id;
          const email = session.user.email || '';
          const name = session.user.user_metadata?.username || email.split('@')[0] || 'Spelare';
          const isNewPairing = !savedUserId || savedUserId !== uid;
          if (isNewPairing) {
            handlePairedAndMerge(uid, name);
          } else {
            setPairedUserId(uid);
            localStorage.setItem('gameshelf_paired_user_id', uid);
            localStorage.setItem('gameshelf_profile_name', name);
            setProfileName(name);
            fetchRemoteProfile(uid);
          }
        } else if (savedUserId) {
          setPairedUserId(savedUserId);
          const storedName = localStorage.getItem('gameshelf_profile_name') || loaded.username;
          setProfileName(storedName);
          fetchRemoteProfile(savedUserId);
        } else {
          setPairedUserId(null);
          setProfileName('');
        }
      });

      const { data: authListener } = supabase.auth.onAuthStateChange((event, session) => {
        if (event === 'TOKEN_REFRESHED') {
          return;
        }
        if (session?.user) {
          const uid = session.user.id;
          const email = session.user.email || '';
          const name = session.user.user_metadata?.username || email.split('@')[0] || 'Spelare';
          const existingPairedId = localStorage.getItem('gameshelf_paired_user_id');
          const isNewPairing = !existingPairedId || existingPairedId !== uid;
          if (event === 'SIGNED_IN' && isNewPairing) {
            handlePairedAndMerge(uid, name);
          } else {
            setPairedUserId(uid);
            localStorage.setItem('gameshelf_paired_user_id', uid);
            localStorage.setItem('gameshelf_profile_name', name);
            setProfileName(name);
            fetchRemoteProfile(uid);
          }
        } else if (event === 'SIGNED_OUT') {
          handleLogout();
        }
      });

      const handleProfileUpdate = () => {
        const p = loadUserProfile();
        setUserProfile(p);
        const currentPairId = localStorage.getItem('gameshelf_paired_user_id');
        if (currentPairId) {
          setProfileName(p.username);
        } else {
          setProfileName('');
        }
      };
      window.addEventListener('gameshelf_profile_updated', handleProfileUpdate);
      return () => {
        window.removeEventListener('gameshelf_profile_updated', handleProfileUpdate);
        authListener.subscription.unsubscribe();
      };
    }
  }, []);

  // Hämta aktiva deals för spel på önskelistan via CheapShark
  useEffect(() => {
    const unowned = games.filter((g) => !g.is_owned);
    if (unowned.length > 0) {
      fetchDealsForGames(unowned).then((deals) => {
        setDealsMap((prev) => ({ ...prev, ...deals }));
      });
    }
  }, [games]);

  const fetchRemoteProfile = async (userId: string) => {
    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', userId)
        .single();

      if (!error && data) {
        let prefs: any = {};
        if (data.full_name) {
          try {
            prefs = JSON.parse(data.full_name);
          } catch {}
        }
        const updated: UserProfile = {
          username: data.username || 'Spelare',
          age: prefs.age || 27,
          platforms: Array.isArray(prefs.platforms) ? prefs.platforms : ['PlayStation 5', 'PC'],
          favoriteGenres: Array.isArray(prefs.favoriteGenres) ? prefs.favoriteGenres : ['RPG', 'Action', 'Skräck'],
          playFor: Array.isArray(prefs.playFor) ? prefs.playFor : ['Story', 'Utforskning'],
          favoriteGameIDs: Array.isArray(prefs.favoriteGameIDs) ? prefs.favoriteGameIDs : [],
          targetGameIDs:
            Array.isArray(prefs.targetGameIDs)
              ? prefs.targetGameIDs
              : Array.isArray(data.target_game_ids)
              ? data.target_game_ids
              : [],
          annualGamingGoal:
            prefs.annualGamingGoal !== undefined && prefs.annualGamingGoal !== null
              ? Number(prefs.annualGamingGoal)
              : data.annual_gaming_goal !== undefined && data.annual_gaming_goal !== null
              ? Number(data.annual_gaming_goal)
              : 12,
          avatarType: data.avatar_url || prefs.avatarType || 'initial',
          avatarCustomImage: data.avatar_url?.startsWith('data:') ? data.avatar_url : undefined,
          playingMood: prefs.playingMood || 'Utforska nya världar',
          gamerBio: prefs.gamerBio || '',
          playstyle: Array.isArray(prefs.playstyle) ? prefs.playstyle : ['Singleplayer'],
          gotyByYear: prefs.gotyByYear && typeof prefs.gotyByYear === 'object' ? prefs.gotyByYear : {},
          wrappedGamesByYear:
            prefs.wrappedGamesByYear && typeof prefs.wrappedGamesByYear === 'object'
              ? prefs.wrappedGamesByYear
              : {},
          wrappedOrderByYear:
            prefs.wrappedOrderByYear && typeof prefs.wrappedOrderByYear === 'object'
              ? prefs.wrappedOrderByYear
              : {},
          dismissedRecommendationIDs: Array.isArray(prefs.dismissedRecommendationIDs)
            ? prefs.dismissedRecommendationIDs.filter((n: unknown): n is number => typeof n === 'number')
            : [],
          dismissedRecommendationTitles:
            prefs.dismissedRecommendationTitles && typeof prefs.dismissedRecommendationTitles === 'object'
              ? prefs.dismissedRecommendationTitles
              : {},
        };
        setUserProfile(updated);
        setProfileName(updated.username);
        saveUserProfile(updated);
      }
    } catch (e) {
      console.error('Kunde inte läsa in profil från Supabase:', e);
    }
  };

  const handleUpdateProfile = async (updated: Partial<UserProfile>) => {
    const full: UserProfile = { ...userProfile, ...updated };
    setUserProfile(full);
    setProfileName(full.username);
    saveUserProfile(full);

    const activeUserId =
      pairedUserId ||
      (typeof window !== 'undefined' ? localStorage.getItem('gameshelf_paired_user_id') : null);

    if (activeUserId) {
      const prefs = {
        age: full.age,
        platforms: full.platforms,
        favoriteGenres: full.favoriteGenres,
        playFor: full.playFor,
        favoriteGameIDs: full.favoriteGameIDs,
        targetGameIDs: full.targetGameIDs || [],
        annualGamingGoal: full.annualGamingGoal,
        avatarType: full.avatarType,
        playingMood: full.playingMood,
        gamerBio: full.gamerBio,
        playstyle: full.playstyle,
        gotyByYear: full.gotyByYear || {},
        wrappedGamesByYear: full.wrappedGamesByYear || {},
        wrappedOrderByYear: full.wrappedOrderByYear || {},
        dismissedRecommendationIDs: full.dismissedRecommendationIDs || [],
        dismissedRecommendationTitles: full.dismissedRecommendationTitles || {},
      };

      const basePayload: Record<string, any> = {
        id: activeUserId,
        username: full.username,
        full_name: JSON.stringify(prefs),
        avatar_url: full.avatarCustomImage || full.avatarType,
        updated_at: new Date().toISOString(),
      };

      try {
        const extendedPayload = {
          ...basePayload,
          annual_gaming_goal: full.annualGamingGoal,
          target_game_ids: full.targetGameIDs || [],
        };

        const { error } = await supabase.from('profiles').upsert(extendedPayload);
        if (error) {
          // Om databasschemat saknar de dedikerade kolumnerna (t.ex. PGRST204 eller 42703),
          // gör en fallback till basePayload där preferenserna ligger säkert packade i full_name JSON (som iOS läser)
          if (
            error.code === 'PGRST204' ||
            error.code === '42703' ||
            error.message?.includes('column') ||
            error.message?.includes('schema cache')
          ) {
            const { error: retryError } = await supabase.from('profiles').upsert(basePayload);
            if (retryError) {
              console.error('Kunde inte synka profil till Supabase (basePayload fallback):', retryError);
            }
          } else {
            console.error('Kunde inte synka profil till Supabase:', error);
          }
        }
      } catch (err) {
        console.error('Exception vid synkning av profil till Supabase:', err);
      }
    }
  };

  // Realtidssynk för profilen
  useEffect(() => {
    if (!pairedUserId) return;

    fetchRemoteProfile(pairedUserId);

    const profileChannel = supabase
      .channel(`profile:${pairedUserId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'profiles',
          filter: `id=eq.${pairedUserId}`,
        },
        (payload: any) => {
          if (payload.new) {
            const data = payload.new;
            let prefs: any = {};
            if (data.full_name) {
              try {
                prefs = JSON.parse(data.full_name);
              } catch {}
            }
            const updated: UserProfile = {
              username: data.username || 'Spelare',
              age: prefs.age || 27,
              platforms: Array.isArray(prefs.platforms) ? prefs.platforms : ['PlayStation 5', 'PC'],
              favoriteGenres: Array.isArray(prefs.favoriteGenres) ? prefs.favoriteGenres : ['RPG', 'Action', 'Skräck'],
              playFor: Array.isArray(prefs.playFor) ? prefs.playFor : ['Story', 'Utforskning'],
              favoriteGameIDs: Array.isArray(prefs.favoriteGameIDs) ? prefs.favoriteGameIDs : [],
              targetGameIDs:
                Array.isArray(prefs.targetGameIDs)
                  ? prefs.targetGameIDs
                  : Array.isArray(data.target_game_ids)
                  ? data.target_game_ids
                  : [],
              annualGamingGoal:
                prefs.annualGamingGoal !== undefined && prefs.annualGamingGoal !== null
                  ? Number(prefs.annualGamingGoal)
                  : data.annual_gaming_goal !== undefined && data.annual_gaming_goal !== null
                  ? Number(data.annual_gaming_goal)
                  : 12,
              avatarType: data.avatar_url || prefs.avatarType || 'initial',
              avatarCustomImage: data.avatar_url?.startsWith('data:') ? data.avatar_url : undefined,
              playingMood: prefs.playingMood || 'Utforska nya världar',
              gamerBio: prefs.gamerBio || '',
              playstyle: Array.isArray(prefs.playstyle) ? prefs.playstyle : ['Singleplayer'],
              gotyByYear: prefs.gotyByYear && typeof prefs.gotyByYear === 'object' ? prefs.gotyByYear : {},
              wrappedGamesByYear:
                prefs.wrappedGamesByYear && typeof prefs.wrappedGamesByYear === 'object'
                  ? prefs.wrappedGamesByYear
                  : {},
              wrappedOrderByYear:
                prefs.wrappedOrderByYear && typeof prefs.wrappedOrderByYear === 'object'
                  ? prefs.wrappedOrderByYear
                  : {},
              dismissedRecommendationIDs: Array.isArray(prefs.dismissedRecommendationIDs)
                ? prefs.dismissedRecommendationIDs.filter((n: unknown): n is number => typeof n === 'number')
                : [],
              dismissedRecommendationTitles:
                prefs.dismissedRecommendationTitles && typeof prefs.dismissedRecommendationTitles === 'object'
                  ? prefs.dismissedRecommendationTitles
                  : {},
            };
            setUserProfile(updated);
            setProfileName(updated.username);
            saveUserProfile(updated);
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(profileChannel);
    };
  }, [pairedUserId]);

  // Hjälpfunktion för att berika spel med IGDB releasedatum i bakgrunden
  const enrichGamesWithReleaseDates = (
    gameList: Game[],
    currentUserId?: string | null
  ) => {
    const gamesNeedingDates = gameList.filter((g) => !g.first_release_date);
    if (gamesNeedingDates.length === 0) return;

    gamesNeedingDates.forEach(async (g) => {
      try {
        let date: number | null = null;
        let igdbId: number | null = g.igdb_id ? Number(g.igdb_id) : null;
        const currentYear = new Date().getFullYear();

        if (igdbId) {
          const res = await fetch(`/api/igdb/games/${igdbId}`);
          if (res.ok) {
            const data = await res.json();
            const fetchedDate = data?.game?.first_release_date || null;
            const fetchedYear = fetchedDate
              ? new Date(fetchedDate * 1000).getFullYear()
              : data?.game?.release_year;

            if (
              g.release_year &&
              g.release_year >= currentYear &&
              fetchedYear &&
              fetchedYear < currentYear
            ) {
              date = null;
              igdbId = null;
            } else {
              date = fetchedDate;
            }
          }
        }

        if (!date && g.title) {
          const res = await fetch(`/api/igdb/search?q=${encodeURIComponent(g.title)}`);
          if (res.ok) {
            const data = await res.json();
            const results = data?.results || data?.games || [];
            const targetTitle = g.title.toLowerCase().trim();

            let bestMatch = g.release_year
              ? results.find((r: any) => {
                  const y = r.first_release_date
                    ? new Date(r.first_release_date * 1000).getFullYear()
                    : r.release_year;
                  return r.name?.toLowerCase().trim() === targetTitle && y === g.release_year;
                })
              : null;

            if (!bestMatch && g.release_year && g.release_year >= currentYear) {
              bestMatch = results.find((r: any) => {
                const y = r.first_release_date
                  ? new Date(r.first_release_date * 1000).getFullYear()
                  : r.release_year;
                return r.name?.toLowerCase().trim() === targetTitle && y && y >= currentYear;
              });
            }

            if (!bestMatch) {
              bestMatch = results.find((r: any) => r.name?.toLowerCase().trim() === targetTitle);
            }

            if (!bestMatch) {
              bestMatch = results.find((r: any) => r.name?.toLowerCase().trim().startsWith(targetTitle));
            }

            if (!bestMatch && results.length > 0) {
              bestMatch = results[0];
            }

            if (bestMatch?.first_release_date) {
              date = bestMatch.first_release_date;
              if (bestMatch.id) {
                igdbId = bestMatch.id;
              }
            }
          }
        }

        if (date) {

          if (currentUserId) {
            supabase
              .from('user_games')
              .update({
                first_release_date: date,
                ...(igdbId ? { igdb_id: igdbId } : {}),
              })
              .eq('id', g.id)
              .then(() => {});
          }

          setGames((prev) => {
            const next = prev.map((item) =>
              item.id === g.id
                ? {
                    ...item,
                    first_release_date: date,
                    ...(igdbId ? { igdb_id: igdbId } : {}),
                  }
                : item
            );
            if (typeof window !== 'undefined') {
              localStorage.setItem('gameshelf_local_games', JSON.stringify(next));
            }
            return next;
          });

          setSelectedGame((curr) =>
            curr?.id === g.id
              ? {
                  ...curr,
                  first_release_date: date,
                  ...(igdbId ? { igdb_id: igdbId } : {}),
                }
              : curr
          );
        }
      } catch (e) {}
    });
  };

  // 2. Hämta bibliotek & prenumerera på Supabase Realtime för den parkopplade användaren
  useEffect(() => {
    // Om ej inloggad / gästläge: Ladda från webbläsarens lokala minne
    if (!pairedUserId) {
      if (typeof window !== 'undefined') {
        const cachedGames = localStorage.getItem('gameshelf_local_games');
        const cachedCols = localStorage.getItem('gameshelf_local_collections');
        if (cachedGames) {
          try {
            const parsed = JSON.parse(cachedGames);
            if (Array.isArray(parsed)) {
              const normalized = parsed.map(normalizeLocalGame);
              setGames(normalized);
              enrichGamesWithReleaseDates(normalized, null);
              localStorage.setItem('gameshelf_local_games', JSON.stringify(normalized));
            }
          } catch (e) {}
        }
        if (cachedCols) {
          try {
            const parsedCols = JSON.parse(cachedCols);
            if (Array.isArray(parsedCols)) setCollections(parsedCols);
          } catch (e) {}
        }
      }
      setIsSyncing(false);
      return;
    }

    setIsSyncing(true);

    async function loadRemoteLibrary() {
      try {
        const [gamesRes, colRes] = await Promise.all([
          supabase
            .from('user_games')
            .select('*')
            .eq('user_id', pairedUserId)
            .order('created_at', { ascending: false }),
          supabase
            .from('collections')
            .select('*')
            .eq('user_id', pairedUserId)
            .order('created_at', { ascending: false }),
        ]);

        if (gamesRes.data) {
          setGames((prev) => {
            const existingMap = new Map(prev.map((g) => [g.id, g]));
            const healedUpdates: { id: string; is_owned: boolean }[] = [];

            const mapped = gamesRes.data.map((row: any) => {
              const game = mapSupabaseGame(row);
              const existing = existingMap.get(game.id);
              if (!game.first_release_date && existing?.first_release_date) {
                game.first_release_date = existing.first_release_date;
              }
              if (!game.igdb_id && existing?.igdb_id) {
                game.igdb_id = existing.igdb_id;
              }

              // Självläkning: Om raden i Supabase hade felaktigt row.is_owned === false, men spelet egentligen är i ägo
              if (row.is_owned === false && game.is_owned === true) {
                healedUpdates.push({ id: game.id, is_owned: true });
              }

              return game;
            });

            if (typeof window !== 'undefined') {
              localStorage.setItem('gameshelf_local_games', JSON.stringify(mapped));
            }

            // Självläkning i bakgrunden till Supabase för felaktiga rader
            if (healedUpdates.length > 0 && pairedUserId) {
              healedUpdates.forEach(({ id, is_owned }) => {
                supabase.from('user_games').update({ is_owned }).eq('id', id).then();
              });
            }

            // Berika saknade spel i bakgrunden
            enrichGamesWithReleaseDates(mapped, pairedUserId);
            return mapped;
          });
        }

        if (colRes.data) {
          const mappedCols = colRes.data.map(mapSupabaseCollection);
          setCollections(mappedCols);
          if (typeof window !== 'undefined') {
            localStorage.setItem('gameshelf_local_collections', JSON.stringify(mappedCols));
          }
        }
      } catch (err) {
        console.warn('Could not fetch from Supabase:', err);
      } finally {
        setIsSyncing(false);
      }
    }

    lastSyncRef.current = Date.now();
    loadRemoteLibrary();

    const handleResumeSync = () => {
      if (document.visibilityState && document.visibilityState !== 'visible') return;
      const now = Date.now();
      if (now - lastSyncRef.current < 5000) return;
      lastSyncRef.current = now;
      loadRemoteLibrary();
      if (pairedUserId) {
        fetchRemoteProfile(pairedUserId);
      }
    };

    document.addEventListener('visibilitychange', handleResumeSync);
    window.addEventListener('online', handleResumeSync);

    // Supabase Realtime Channel för användarens spel
    const gamesChannel = supabase
      .channel(`public:user_games:${pairedUserId}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'user_games',
          filter: `user_id=eq.${pairedUserId}`,
        },
        (payload: any) => {
          const newGame = mapSupabaseGame(payload.new);
          setGames((prev) => {
            const next = [newGame, ...prev.filter((g) => g.id !== newGame.id)];
            if (typeof window !== 'undefined') {
              localStorage.setItem('gameshelf_local_games', JSON.stringify(next));
            }
            return next;
          });
        }
      )
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'user_games',
          filter: `user_id=eq.${pairedUserId}`,
        },
        (payload: any) => {
          const updated = mapSupabaseGame(payload.new);
          setGames((prev) => {
            const next = prev.map((g) => (g.id === updated.id ? updated : g));
            if (typeof window !== 'undefined') {
              localStorage.setItem('gameshelf_local_games', JSON.stringify(next));
            }
            return next;
          });
          setSelectedGame((current) => (current?.id === updated.id ? updated : current));
        }
      )
      .on(
        'postgres_changes',
        {
          event: 'DELETE',
          schema: 'public',
          table: 'user_games',
        },
        (payload: any) => {
          const deletedId = payload.old?.id;
          if (deletedId) {
            setGames((prev) => {
              if (!prev.some((g) => g.id === deletedId)) return prev;
              const next = prev.filter((g) => g.id !== deletedId);
              if (typeof window !== 'undefined') {
                localStorage.setItem('gameshelf_local_games', JSON.stringify(next));
              }
              return next;
            });
            setSelectedGame((current) => (current?.id === deletedId ? null : current));
          }
        }
      )
      .subscribe();

    // Supabase Realtime Channel för användarens samlingar
    const collectionsChannel = supabase
      .channel(`public:collections:${pairedUserId}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'collections',
          filter: `user_id=eq.${pairedUserId}`,
        },
        (payload: any) => {
          const newCol = mapSupabaseCollection(payload.new);
          setCollections((prev) => {
            const next = [newCol, ...prev.filter((c) => c.id !== newCol.id)];
            if (typeof window !== 'undefined') {
              localStorage.setItem('gameshelf_local_collections', JSON.stringify(next));
            }
            return next;
          });
        }
      )
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'collections',
          filter: `user_id=eq.${pairedUserId}`,
        },
        (payload: any) => {
          const updated = mapSupabaseCollection(payload.new);
          setCollections((prev) => {
            const next = prev.map((c) => (c.id === updated.id ? updated : c));
            if (typeof window !== 'undefined') {
              localStorage.setItem('gameshelf_local_collections', JSON.stringify(next));
            }
            return next;
          });
        }
      )
      .on(
        'postgres_changes',
        {
          event: 'DELETE',
          schema: 'public',
          table: 'collections',
        },
        (payload: any) => {
          const deletedId = payload.old?.id;
          if (deletedId) {
            setCollections((prev) => {
              if (!prev.some((c) => c.id === deletedId)) return prev;
              const next = prev.filter((c) => c.id !== deletedId);
              if (typeof window !== 'undefined') {
                localStorage.setItem('gameshelf_local_collections', JSON.stringify(next));
              }
              return next;
            });
            setSelectedCollectionId((current) => (current === deletedId ? null : current));
          }
        }
      )
      .subscribe();

    return () => {
      document.removeEventListener('visibilitychange', handleResumeSync);
      window.removeEventListener('online', handleResumeSync);
      supabase.removeChannel(gamesChannel);
      supabase.removeChannel(collectionsChannel);
    };
  }, [pairedUserId]);

  // Filterändringshandlers med localStorage-persistens (sortering sparas per flik)
  const handleSortChange = (sort: LibrarySortOption) => {
    setTabSorts((prev) => {
      const updated = { ...prev, [activeSortKey]: sort };
      if (typeof window !== 'undefined') {
        try {
          localStorage.setItem('gameshelf_tab_sorts', JSON.stringify(updated));
        } catch {}
      }
      return updated;
    });
  };
  const handlePlatformChange = (p: string) => {
    setLibraryPlatformFilter(p);
    if (typeof window !== 'undefined') localStorage.setItem('gameshelf_library_platform', p);
  };
  const handleLibrarySectionChange = (section: LibrarySection) => {
    setLibrarySection(section);
    if (typeof window !== 'undefined') {
      localStorage.setItem('gameshelf_library_ownership', section);
    }
  };
  const handleStatusChange = (status: PlayStatus | 'Alla') => {
    setSelectedStatus(status);
    setLibrarySection('owned');
    if (typeof window !== 'undefined') {
      localStorage.setItem('gameshelf_library_ownership', 'owned');
    }
  };
  const handleDismissWrappedBanner = () => {
    setIsWrappedBannerDismissed(true);
    if (typeof window !== 'undefined') {
      localStorage.setItem(`gameshelf_wrapped_banner_dismissed_${new Date().getFullYear()}`, '1');
    }
  };

  // Dynamiska plattformar som finns i biblioteket
  const availablePlatforms = useMemo(() => {
    const set = new Set<string>();
    games.forEach((g) => {
      (g.platforms || []).forEach((p) => {
        const lower = p.toLowerCase();
        if (
          lower.includes('playstation') ||
          lower.includes('ps5') ||
          lower.includes('ps4') ||
          lower.includes('ps3') ||
          lower.includes('ps2') ||
          lower.includes('ps1') ||
          lower.includes('psp') ||
          lower.includes('vita')
        ) {
          set.add('PlayStation');
        } else if (lower.includes('xbox')) {
          set.add('Xbox');
        } else if (
          lower.includes('nintendo') ||
          lower.includes('switch') ||
          lower.includes('wii') ||
          lower.includes('ds') ||
          lower.includes('game boy') ||
          lower.includes('nes') ||
          lower.includes('snes') ||
          lower.includes('n64') ||
          lower.includes('gamecube')
        ) {
          set.add('Nintendo');
        } else if (
          lower.includes('pc') ||
          lower.includes('windows') ||
          lower.includes('mac') ||
          lower.includes('linux')
        ) {
          set.add('PC');
        } else {
          set.add(p);
        }
      });
    });
    return ['Alla', ...Array.from(set).sort()];
  }, [games]);

  // Hjälpfunktion för att hämta lanserings-tidsstämpel i millisekunder
  const getReleaseTimestamp = (game: Game): number => {
    if (game.first_release_date) {
      return game.first_release_date < 1e11
        ? game.first_release_date * 1000
        : game.first_release_date;
    }
    if (game.release_year && game.release_year > 0) {
      return new Date(game.release_year, 0, 1).getTime();
    }
    return 0;
  };

  // Spelmålsberäkningar via GamingGoalEngine
  const currentGoalYear = GamingGoalEngine.currentYear();
  const completedGamesThisYear = useMemo(() => {
    return GamingGoalEngine.completedCount(games, currentGoalYear);
  }, [games, currentGoalYear]);

  // Aktiva spel som spelas just nu (äventyr först, senast spelade först)
  const playingNowGames = useMemo(() => {
    return games
      .filter(
        (g) =>
          (g.status === 'playing' || (g.status as string) === 'Spelar nu') &&
          g.is_owned
      )
      .sort((a, b) => {
        const m1 = isMultiplayerOrOngoing(a);
        const m2 = isMultiplayerOrOngoing(b);
        if (m1 !== m2) return !m1 && m2 ? -1 : 1;
        const d1 = a.last_played_date || a.started_playing_date || '';
        const d2 = b.last_played_date || b.started_playing_date || '';
        return d2.localeCompare(d1);
      });
  }, [games]);

  // Filtrerade och sorterade spel
  const filteredGames = useMemo(() => {
    let result = games.filter((game) => {
      // 1. Spelstatus och Önskelista
      if (librarySection === 'wishlist') {
        if (game.is_owned) return false;
        if (filterOnlyOnSale) {
          const deal = dealsMap[normalizeTitle(game.title)];
          if (!deal || !deal.isOnSale) return false;
        }
      } else {
        // Endast ägda spel i biblioteket
        if (!game.is_owned) return false;
        if (selectedStatus !== 'Alla' && game.status !== selectedStatus) {
          return false;
        }
      }

      // 3. Plattformsfilter
      if (libraryPlatformFilter !== 'Alla') {
        const pFilter = libraryPlatformFilter.toLowerCase();
        const hasPlatform = (game.platforms || []).some((p) => {
          const lp = p.toLowerCase();
          if (pFilter === 'playstation') {
            return lp.includes('playstation') || lp.includes('ps');
          }
          if (pFilter === 'xbox') {
            return lp.includes('xbox');
          }
          if (pFilter === 'nintendo') {
            return (
              lp.includes('nintendo') ||
              lp.includes('switch') ||
              lp.includes('wii') ||
              lp.includes('ds')
            );
          }
          if (pFilter === 'pc') {
            return (
              lp.includes('pc') ||
              lp.includes('windows') ||
              lp.includes('mac') ||
              lp.includes('linux')
            );
          }
          return lp.includes(pFilter);
        });
        if (!hasPlatform) return false;
      }

      // 3b. Speltidsfilter (Main story / HLTB)
      if (libraryPlaytimeFilter !== 'all') {
        const hours = game.estimated_hours || (game.hours_played ? Math.round(game.hours_played) : 0);
        if (libraryPlaytimeFilter === 'short') {
          if (!hours || hours >= 5) return false;
        } else if (libraryPlaytimeFilter === 'medium') {
          if (!hours || hours < 5 || hours >= 15) return false;
        } else if (libraryPlaytimeFilter === 'long') {
          if (!hours || hours < 15 || hours >= 40) return false;
        } else if (libraryPlaytimeFilter === 'epic') {
          if (!hours || hours < 40) return false;
        }
      }

      // 4. Samlingsfilter
      if (selectedCollectionId) {
        const col = collections.find((c) => c.id === selectedCollectionId);
        const matchesCol = Boolean(
          col &&
            (col.game_ids?.includes(game.id) ||
              (game.igdb_id && col.game_ids?.includes(String(game.igdb_id))))
        );
        if (!matchesCol) {
          return false;
        }
      }

      // 5. Textsökning
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchesTitle = game.title.toLowerCase().includes(q);
        const matchesDev = game.developers?.some((d) => d.toLowerCase().includes(q));
        const matchesPlatform = game.platforms?.some((p) => p.toLowerCase().includes(q));
        const matchesGenre = game.genres?.some((g) => g.toLowerCase().includes(q));
        if (!matchesTitle && !matchesDev && !matchesPlatform && !matchesGenre) {
          return false;
        }
      }

      return true;
    });

    // 6. Sortering
    switch (librarySort) {
      case 'titleAsc':
        result.sort((a, b) => a.title.localeCompare(b.title, 'sv'));
        break;
      case 'titleDesc':
        result.sort((a, b) => b.title.localeCompare(a.title, 'sv'));
        break;
      case 'rating':
        result.sort((a, b) => {
          const scoreA = a.rating ?? a.igdb_rating ?? 0;
          const scoreB = b.rating ?? b.igdb_rating ?? 0;
          return scoreB - scoreA;
        });
        break;
      case 'releaseYearDesc':
        // Jämför lanseringsdatum kronologiskt fallande (nyast först) baserat på exakt datum
        result.sort((a, b) => {
          const dateA = getReleaseTimestamp(a);
          const dateB = getReleaseTimestamp(b);
          if (dateA !== dateB) {
            if (dateA === 0) return 1;
            if (dateB === 0) return -1;
            return dateB - dateA;
          }
          return a.title.localeCompare(b.title, 'sv');
        });
        break;
      case 'releaseYearAsc':
        // Jämför lanseringsdatum kronologiskt stigande (äldst först) baserat på exakt datum
        result.sort((a, b) => {
          const dateA = getReleaseTimestamp(a);
          const dateB = getReleaseTimestamp(b);
          if (dateA !== dateB) {
            if (dateA === 0) return 1;
            if (dateB === 0) return -1;
            return dateA - dateB;
          }
          return a.title.localeCompare(b.title, 'sv');
        });
        break;
      case 'closestToFinish':
        result.sort((a, b) => {
          // 1. Singleplayer/Story före Multiplayer/Löpande
          const mA = isMultiplayerOrOngoing(a);
          const mB = isMultiplayerOrOngoing(b);
          if (mA !== mB) return !mA && mB ? -1 : 1;

          // Om båda är multiplayer: senast spelat först
          if (mA && mB) {
            const dA = a.last_played_date || a.started_playing_date || a.created_at || '';
            const dB = b.last_played_date || b.started_playing_date || b.created_at || '';
            return dB.localeCompare(dA);
          }

          // 2. För story-spel:
          // Avklarade / avbrutna spel placeras sist om inte båda är det
          const isCompA = a.status === 'completed' || a.status === 'abandoned';
          const isCompB = b.status === 'completed' || b.status === 'abandoned';
          if (isCompA !== isCompB) return !isCompA && isCompB ? -1 : 1;
          if (isCompA && isCompB) {
            const dA = a.completed_date || a.created_at || '';
            const dB = b.completed_date || b.created_at || '';
            return dB.localeCompare(dA);
          }

          // Beräkna progress
          const pA = GamingGoalEngine.calculateProgress(a);
          const pB = GamingGoalEngine.calculateProgress(b);
          const hasProgA = pA.percentage > 0 || pA.hasTasks;
          const hasProgB = pB.percentage > 0 || pB.hasTasks;

          if (hasProgA && hasProgB) {
            if (pA.percentage !== pB.percentage) return pB.percentage - pA.percentage;
            if (pA.hasTasks && pB.hasTasks && pA.remainingTasks !== pB.remainingTasks) {
              return pA.remainingTasks - pB.remainingTasks;
            }
          } else if (hasProgA) {
            return -1;
          } else if (hasProgB) {
            return 1;
          } else {
            // Ospelade / utan progress: kortast speltid först!
            const hA = a.estimated_hours || 0;
            const hB = b.estimated_hours || 0;
            if (hA > 0 && hB > 0) {
              if (hA !== hB) return hA - hB;
            } else if (hA > 0) {
              return -1;
            } else if (hB > 0) {
              return 1;
            }
          }

          return a.title.localeCompare(b.title, 'sv');
        });
        break;
      case 'shortestPlaytime':
        result.sort((a, b) => {
          const hA = a.estimated_hours || 0;
          const hB = b.estimated_hours || 0;
          if (hA > 0 && hB > 0) {
            if (hA !== hB) return hA - hB;
          } else if (hA > 0) return -1;
          else if (hB > 0) return 1;
          return a.title.localeCompare(b.title, 'sv');
        });
        break;
      case 'longestPlaytime':
      case 'hours':
        result.sort((a, b) => {
          const hA = a.estimated_hours || 0;
          const hB = b.estimated_hours || 0;
          if (hA > 0 && hB > 0) {
            if (hA !== hB) return hB - hA;
          } else if (hA > 0) return -1;
          else if (hB > 0) return 1;
          return a.title.localeCompare(b.title, 'sv');
        });
        break;
      case 'dateAdded':
      default:
        // Behåll standardordning (senast tillagda/index)
        break;
    }

    return result;
  }, [
    games,
    librarySection,
    selectedStatus,
    libraryPlatformFilter,
    libraryPlaytimeFilter,
    selectedCollectionId,
    searchQuery,
    collections,
    librarySort,
  ]);

  // Status counts for tab pills (beräknas på ägda spel i biblioteket)
  const statusCounts = useMemo(() => {
    const owned = games.filter((g) => g.is_owned);
    const counts: { [k: string]: number } = { Alla: owned.length };
    PLAY_STATUSES.forEach((s) => {
      counts[s] = owned.filter((g) => g.status === s).length;
    });
    return counts;
  }, [games]);

  const wishlistCount = useMemo(() => {
    return games.filter((g) => !g.is_owned).length;
  }, [games]);

  const wishlistOnSaleCount = useMemo(() => {
    return games.filter((g) => !g.is_owned && dealsMap[normalizeTitle(g.title)]?.isOnSale).length;
  }, [games, dealsMap]);

  // Handlers for game changes
  const handleGameAdded = (newGame: Game) => {
    setGames((prev) => {
      const filtered = prev.filter(
        (g) => g.id !== newGame.id && (!newGame.igdb_id || g.igdb_id !== newGame.igdb_id)
      );
      const next = [newGame, ...filtered];
      if (typeof window !== 'undefined') {
        localStorage.setItem('gameshelf_local_games', JSON.stringify(next));
      }
      return next;
    });
  };

  const handleAddGameToLibraryOrWishlist = async (
    gameToAdd: Game,
    statusOverride?: PlayStatus,
    completedYearOverride?: number | null
  ) => {
    let currentUserId: string | null = pairedUserId;
    if (!currentUserId && typeof window !== 'undefined') {
      currentUserId = localStorage.getItem('gameshelf_paired_user_id');
    }

    const finalStatus: PlayStatus = statusOverride || gameToAdd.status || 'notStarted';
    const isOwned = gameToAdd.is_owned !== undefined ? gameToAdd.is_owned : true;
    const isBacklog =
      gameToAdd.is_backlog !== undefined
        ? gameToAdd.is_backlog
        : (finalStatus === 'notStarted' && isOwned);
    const finalCompletedYear =
      completedYearOverride !== undefined ? completedYearOverride : gameToAdd.completed_year;
    const playTypes = gameToAdd.play_types || inferPlayTypes(gameToAdd);
    const newGameId = gameToAdd.id || crypto.randomUUID();

    const newGamePayload: Game = {
      ...gameToAdd,
      id: newGameId,
      user_id: currentUserId || undefined,
      title: gameToAdd.title,
      cover_url: gameToAdd.cover_url || null,
      platforms: gameToAdd.platforms || [],
      release_year: gameToAdd.release_year || null,
      first_release_date: gameToAdd.first_release_date || null,
      genres: gameToAdd.genres || [],
      developers: gameToAdd.developers || [],
      status: finalStatus,
      rating: gameToAdd.rating ?? null,
      igdb_rating: gameToAdd.igdb_rating ?? null,
      igdb_id: gameToAdd.igdb_id ?? null,
      estimated_hours: gameToAdd.estimated_hours ?? null,
      is_owned: isOwned,
      is_backlog: isBacklog,
      play_types: playTypes,
      notes: gameToAdd.notes || '',
      todos: gameToAdd.todos || [],
      completed_year: finalStatus === 'completed' ? finalCompletedYear : null,
      completed_date:
        finalStatus === 'completed' && finalCompletedYear === new Date().getFullYear()
          ? gameToAdd.completed_date || new Date().toISOString()
          : null,
      story_progress:
        finalStatus === 'completed' ? '100%' : gameToAdd.story_progress || null,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };

    let savedGame = newGamePayload;

    if (currentUserId) {
      try {
        const sanitized = sanitizeUserGamePayload(newGamePayload);
        let { data, error } = await supabase
          .from('user_games')
          .insert([sanitized])
          .select()
          .single();

        if (
          error &&
          (error.code === 'PGRST204' ||
            error.code === '42703' ||
            error.message?.includes('column') ||
            error.message?.includes('schema cache') ||
            error.message?.includes('first_release_date'))
        ) {
          const fallbackPayload = buildCoreUserGamePayload(newGamePayload);
          const retry = await supabase
            .from('user_games')
            .insert([fallbackPayload])
            .select()
            .single();
          data = retry.data;
          error = retry.error;
        }

        if (!error && data) {
          savedGame = mapSupabaseGame(data);
        } else if (error) {
          console.error('Error inserting game into Supabase user_games:', error);
        }
      } catch (err) {
        console.error('Exception inserting game into Supabase:', err);
      }
    }

    handleGameAdded(savedGame);
    setSelectedGame((current) => {
      if (!current) return null;
      if (current.id === savedGame.id || (savedGame.igdb_id && current.igdb_id === savedGame.igdb_id)) {
        return savedGame;
      }
      return current;
    });
    return savedGame;
  };

  const handleUpdateGame = async (updatedGame: Game) => {
    // Om spelet inte finns i listan (t.ex. förhandsgranskades från sökning/utforska och flyttas till biblioteket)
    const exists = games.some(
      (g) => g.id === updatedGame.id || (updatedGame.igdb_id && g.igdb_id === updatedGame.igdb_id)
    );
    if (!exists) {
      await handleAddGameToLibraryOrWishlist(updatedGame);
      setSelectedGame(updatedGame);
      return;
    }

    setGames((prev) => {
      const next = prev.map((g) => (g.id === updatedGame.id ? updatedGame : g));
      if (typeof window !== 'undefined') {
        localStorage.setItem('gameshelf_local_games', JSON.stringify(next));
      }
      return next;
    });
    setSelectedGame(updatedGame);
  };

  const handleUpdateGameStatus = async (gameId: string, newStatus: PlayStatus) => {
    const isPlaying = newStatus === 'playing';
    const isCompleted = newStatus === 'completed';
    const currentYear = new Date().getFullYear();
    const currentGame = games.find((g) => g.id === gameId);

    const updates: Partial<Game> = {
      status: newStatus,
      ...(isPlaying ? { is_backlog: false } : {}),
      ...(isCompleted
        ? {
            completed_year: currentGame?.completed_year ?? null,
            completed_date:
              currentGame?.completed_year === new Date().getFullYear()
                ? (currentGame?.completed_date || new Date().toISOString())
                : (currentGame?.completed_year ? currentGame?.completed_date ?? null : null),
            story_progress: '100%',
          }
        : {
            completed_year: null,
            completed_date: null,
          }),
    };

    setGames((prev) => {
      const next = prev.map((g) =>
        g.id === gameId
          ? {
              ...g,
              ...updates,
              updated_at: new Date().toISOString(),
            }
          : g
      );
      if (typeof window !== 'undefined') {
        localStorage.setItem('gameshelf_local_games', JSON.stringify(next));
      }
      return next;
    });

    try {
      await updateUserGameInSupabase(gameId, updates, currentGame);
    } catch (err) {
      console.error('Failed to update game status:', err);
    }
  };

  const handleAddDiscoveryGameToLibrary = handleAddGameToLibraryOrWishlist;

  const handleDeleteGame = (gameId: string) => {
    const deletedGame = games.find((g) => g.id === gameId);
    const matchIds = new Set<string>([gameId.toLowerCase()]);
    if (deletedGame?.igdb_id !== undefined && deletedGame?.igdb_id !== null) {
      matchIds.add(String(deletedGame.igdb_id).toLowerCase());
    }

    setGames((prev) => {
      const next = prev.filter((g) => g.id !== gameId);
      if (typeof window !== 'undefined') {
        localStorage.setItem('gameshelf_local_games', JSON.stringify(next));
      }
      return next;
    });

    const modifiedCollections = collections
      .map((col) => {
        const currentIds = col.game_ids || [];
        const filteredIds = currentIds.filter((id) => !matchIds.has(id.toLowerCase()));
        return filteredIds.length !== currentIds.length
          ? { ...col, game_ids: filteredIds }
          : null;
      })
      .filter((c): c is GameCollection => Boolean(c));

    if (modifiedCollections.length > 0) {
      const modMap = new Map(modifiedCollections.map((c) => [c.id, c]));
      setCollections((prev) => {
        const next = prev.map((c) => modMap.get(c.id) || c);
        if (typeof window !== 'undefined') {
          localStorage.setItem('gameshelf_local_collections', JSON.stringify(next));
        }
        return next;
      });

      if (pairedUserId) {
        modifiedCollections.forEach((col) => {
          supabase
            .from('collections')
            .update({ game_ids: col.game_ids })
            .eq('id', col.id)
            .eq('user_id', pairedUserId)
            .then(({ error }) => {
              if (error) {
                console.error('Failed to remove deleted game from collection:', error);
              }
            });
        });
      }
    }

    if (userProfile) {
      const currentTargets = userProfile.targetGameIDs || [];
      const currentFavs = userProfile.favoriteGameIDs || [];
      const nextTargets = currentTargets.filter((id) => !matchIds.has(id.toLowerCase()));
      const nextFavs = currentFavs.filter((id) => !matchIds.has(id.toLowerCase()));
      if (nextTargets.length !== currentTargets.length || nextFavs.length !== currentFavs.length) {
        handleUpdateProfile({
          targetGameIDs: nextTargets,
          favoriteGameIDs: nextFavs,
        });
      }
    }
  };

  const handleCollectionCreated = (col: GameCollection) => {
    setCollections((prev) => {
      const next = [col, ...prev.filter((c) => c.id !== col.id)];
      if (typeof window !== 'undefined') {
        localStorage.setItem('gameshelf_local_collections', JSON.stringify(next));
      }
      return next;
    });
  };

  const handleCollectionDeleted = (colId: string) => {
    setCollections((prev) => {
      const next = prev.filter((c) => c.id !== colId);
      if (typeof window !== 'undefined') {
        localStorage.setItem('gameshelf_local_collections', JSON.stringify(next));
      }
      return next;
    });
    setSelectedCollectionId((current) => (current === colId ? null : current));
  };

  const handleToggleTargetGoal = (gameId: string) => {
    if (!userProfile) return;
    const current = userProfile.targetGameIDs || [];
    const lowerInput = gameId.toLowerCase();

    // Hitta spelet i biblioteket för att hantera både dess interna UUID och ev. IGDB-id
    const targetGame = games.find(
      (g) =>
        g.id.toLowerCase() === lowerInput ||
        (g.igdb_id !== undefined && g.igdb_id !== null && String(g.igdb_id).toLowerCase() === lowerInput)
    );

    const matchIds = new Set<string>();
    matchIds.add(lowerInput);
    if (targetGame) {
      matchIds.add(targetGame.id.toLowerCase());
      if (targetGame.igdb_id !== undefined && targetGame.igdb_id !== null) {
        matchIds.add(String(targetGame.igdb_id).toLowerCase());
      }
    }

    const isCurrentlyTarget = current.some((id) => matchIds.has(id.toLowerCase()));

    let next: string[];
    if (isCurrentlyTarget) {
      // Ta bort alla förekomster som matchar detta spel (antingen UUID eller IGDB-id)
      next = current.filter((id) => !matchIds.has(id.toLowerCase()));
    } else {
      // Spara alltid spelets kanoniska UUID (targetGame.id) så att iOS-appen matchar
      const idToStore = targetGame ? targetGame.id.toLowerCase() : lowerInput;
      const trimmed = current.filter((id) => !matchIds.has(id.toLowerCase()));
      while (trimmed.length >= 3) {
        trimmed.shift();
      }
      trimmed.push(idToStore);
      next = trimmed;
    }

    handleUpdateProfile({
      ...userProfile,
      targetGameIDs: next,
    });
  };

  const handleToggleCollection = async (gameId: string, colId: string) => {
    const col = collections.find((c) => c.id === colId);
    if (!col) return;

    const currentIds = col.game_ids || [];
    const nextIds = currentIds.includes(gameId)
      ? currentIds.filter((id) => id !== gameId)
      : [...currentIds, gameId];

    const updatedCol = { ...col, game_ids: nextIds };
    setCollections((prev) => {
      const next = prev.map((c) => (c.id === colId ? updatedCol : c));
      if (typeof window !== 'undefined') {
        localStorage.setItem('gameshelf_local_collections', JSON.stringify(next));
      }
      return next;
    });

    if (pairedUserId) {
      try {
        const { error } = await supabase
          .from('collections')
          .update({ game_ids: nextIds })
          .eq('id', colId)
          .eq('user_id', pairedUserId);
        if (error) {
          console.error('Failed to update collection members:', error);
        }
      } catch (err) {
        console.error('Failed to update collection members:', err);
      }
    }
  };

  const handleCreateCollectionAndAddGame = async (name: string, gameId: string) => {
    const trimmed = name.trim();
    if (!trimmed) return;

    const newColId = crypto.randomUUID();
    const newCol: GameCollection = {
      id: newColId,
      name: trimmed,
      description: '',
      game_ids: [gameId],
      created_at: new Date().toISOString(),
    };

    setCollections((prev) => {
      const next = [newCol, ...prev];
      if (typeof window !== 'undefined') {
        localStorage.setItem('gameshelf_local_collections', JSON.stringify(next));
      }
      return next;
    });

    if (pairedUserId) {
      try {
        await supabase.from('collections').insert({
          id: newColId,
          user_id: pairedUserId,
          name: trimmed,
          game_ids: [gameId],
        });
      } catch (err) {
        console.error('Failed to create collection in Supabase:', err);
      }
    }
  };

  const handleViewModeChange = (mode: ViewMode) => {
    if (mode === 'collections') {
      setLibrarySection('collections');
      setViewMode(lastLibraryDisplayMode);
      if (typeof window !== 'undefined') {
        localStorage.setItem('gameshelf_library_ownership', 'collections');
      }
      return;
    }

    if (mode === 'shelf' || mode === 'grid' || mode === 'list') {
      setLastLibraryDisplayMode(mode);
      if (typeof window !== 'undefined') {
        localStorage.setItem('gameshelf_library_display_mode', mode);
      }
    }

    setViewMode(mode);
  };

  const handleOpenLibrary = () => handleViewModeChange(lastLibraryDisplayMode);

  const handleLogout = async () => {
    try {
      await supabase.auth.signOut();
    } catch (e) {}

    if (typeof window !== 'undefined') {
      localStorage.removeItem('gameshelf_profile_name');
      localStorage.removeItem('gameshelf_paired_user_id');
      localStorage.removeItem('gameshelf_user_profile');
      localStorage.removeItem('gameshelf_local_games');
      localStorage.removeItem('gameshelf_local_collections');
      localStorage.removeItem('gameshelf_view_mode');
      localStorage.removeItem('gameshelf_library_display_mode');
    }
    setProfileName('');
    setUserProfile(DEFAULT_PROFILE);
    setPairedUserId(null);
    setGames([]);
    setCollections([]);
    setSelectedCollectionId(null);
    setViewMode('discover');
    setDiscoverTab('discover');
  };

  const handlePairedAndMerge = async (userId: string, username?: string) => {
    // Snapshot lokala spel synkront innan async/state-uppdateringar så loadRemoteLibrary() inte hinner skriva över localStorage
    let candidateGames = games;
    if (candidateGames.length === 0 && typeof window !== 'undefined') {
      try {
        const cached = localStorage.getItem('gameshelf_local_games');
        if (cached) {
          const parsed = JSON.parse(cached);
          if (Array.isArray(parsed)) {
            candidateGames = parsed.map(normalizeLocalGame);
          }
        }
      } catch {}
    }

    const user = username?.trim() || (userId ? 'Spelare' : '');
    if (typeof window !== 'undefined') {
      if (user) localStorage.setItem('gameshelf_profile_name', user);
      if (userId) localStorage.setItem('gameshelf_paired_user_id', userId);
    }
    setProfileName(user);

    if (!userId) {
      setPairedUserId(null);
      return;
    }

    if (isMergingGuestGamesRef.current) {
      setPairedUserId(userId);
      return;
    }
    isMergingGuestGamesRef.current = true;

    // Identifiera äkta gästspel som skapats lokalt (utan user_id) och migrera dem till användarens konto
    try {
      const guestCandidates = candidateGames.filter((g) => !g.user_id);
      if (guestCandidates.length > 0) {
        const { data: dbGames } = await supabase
          .from('user_games')
          .select('title, igdb_id')
          .eq('user_id', userId);

        const guestGamesToMigrate = filterGuestGamesForMigration(
          guestCandidates,
          dbGames || []
        );

        if (guestGamesToMigrate.length > 0) {
          const payloadToInsert = guestGamesToMigrate.map((g) =>
            sanitizeUserGamePayload({
              id: g.id,
              user_id: userId,
              title: g.title,
              cover_url: g.cover_url || null,
              platforms: g.platforms || [],
              release_year: g.release_year || null,
              first_release_date: g.first_release_date ?? null,
              genres: g.genres || [],
              developers: g.developers || [],
              status: g.status || 'notStarted',
              is_owned: g.is_owned ?? true,
              is_backlog: g.is_backlog ?? false,
              rating: g.rating || null,
              igdb_rating: g.igdb_rating || null,
              igdb_id: g.igdb_id ?? null,
              estimated_hours: g.estimated_hours || null,
              notes: g.notes || '',
              todos: g.todos || [],
              completed_year: g.completed_year,
              completed_date: g.completed_date,
              story_progress: g.story_progress,
            })
          );

          const { data: insertedRows, error: insertError } = await supabase
            .from('user_games')
            .insert(payloadToInsert)
            .select();

          if (!insertError && insertedRows) {
            const mappedInserted = insertedRows.map(mapSupabaseGame);
            setGames((prev) => {
              const insertedById = new Map(mappedInserted.map((m) => [m.id, m]));
              const next = prev.map((item) => insertedById.get(item.id) || item);
              for (const m of mappedInserted) {
                if (!next.some((item) => item.id === m.id)) {
                  next.unshift(m);
                }
              }
              if (typeof window !== 'undefined') {
                localStorage.setItem('gameshelf_local_games', JSON.stringify(next));
              }
              return next;
            });
          }
        }
      }
    } catch (err) {
      console.error('Error merging guest games during pairing:', err);
    } finally {
      isMergingGuestGamesRef.current = false;
    }

    setPairedUserId(userId);
    await fetchRemoteProfile(userId);
  };

  const handleAddFromDiscover = handleAddGameToLibraryOrWishlist;

  const activeCollection = collections.find((c) => c.id === selectedCollectionId);
  const isLibraryView =
    viewMode === 'shelf' ||
    viewMode === 'grid' ||
    viewMode === 'list' ||
    viewMode === 'collections';

  return (
    <div className="min-h-screen bg-[#0d0e12] text-zinc-100 flex flex-col">
      {/* Navigation Header */}
      <Header
        viewMode={viewMode}
        onViewModeChange={handleViewModeChange}
        onOpenLibrary={handleOpenLibrary}
        onOpenSearchModal={() => setIsSearchModalOpen(true)}
        onOpenPairingModal={() => setIsPairingModalOpen(true)}
        onOpenProfileModal={() => setIsProfileModalOpen(true)}
        onOpenGamingGoalModal={() => setIsGamingGoalModalOpen(true)}
        onOpenWrappedModal={() => setIsWrappedModalOpen(true)}
        onLogout={handleLogout}
        collectionsCount={collections.length}
        isSyncing={isSyncing}
        totalGames={games.length}
        profileName={profileName}
        profile={userProfile}
        discoverTab={discoverTab}
        onDiscoverTabChange={setDiscoverTab}
      />

      {/* Main Content Area */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-3 sm:px-6 lg:px-8 py-4 sm:py-6 space-y-4 sm:space-y-5 pb-28 md:pb-12">
        {/* Guest Mode Banner (Visas enbart om man har spel lokalt i biblioteksläge men inte är inloggad) */}
        {!profileName && games.length > 0 && viewMode !== 'discover' && (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-2xl bg-zinc-900/80 border border-zinc-800 shadow-md animate-in fade-in duration-200">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-400 shrink-0">
                <Sparkles className="w-4 h-4" />
              </div>
              <div>
                <h4 className="text-xs sm:text-sm font-bold text-white flex items-center gap-2">
                  <span>Gästläge aktivt</span>
                  <span className="text-[10px] px-2 py-0.5 rounded-full bg-zinc-800 text-zinc-400 font-semibold border border-zinc-700">
                    {games.length} {games.length === 1 ? 'spel sparat' : 'spel sparade'} lokalt
                  </span>
                </h4>
                <p className="text-[11px] text-zinc-400 mt-0.5">
                  Spelen sparas temporärt i din webbläsare. Skapa ett gratis konto eller parkoppla med iPhone för att spara permanent i molnet.
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 self-start sm:self-auto">
              <button
                onClick={() => {
                  if (confirm('Vill du rensa dina lokala gästspel?')) {
                    handleLogout();
                  }
                }}
                className="flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-xl bg-zinc-950 hover:bg-zinc-800 text-zinc-400 hover:text-rose-400 text-xs font-medium border border-zinc-800 transition cursor-pointer"
                title="Rensa lokalt gästbibliotek"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Rensa</span>
              </button>

              <button
                onClick={() => setIsPairingModalOpen(true)}
                className="flex items-center justify-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-brand-red hover:bg-brand-redPressed text-white text-xs font-semibold shadow-md transition whitespace-nowrap cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Skapa konto / Logga in</span>
              </button>
            </div>
          </div>
        )}

        {/* Active Collection Filter Banner */}
        {activeCollection && isLibraryView && librarySection !== 'collections' && (
          <div className="flex items-center justify-between p-3.5 rounded-xl bg-brand-red/10 border border-brand-red/40 text-rose-200">
            <div className="flex items-center gap-2">
              <FolderKanban className="w-4 h-4 text-brand-red" />
              <span className="text-sm font-semibold">
                Filtrerar efter samling: <strong className="text-white">{activeCollection.name}</strong>
              </span>
              <span className="text-xs text-zinc-400">({filteredGames.length} spel)</span>
            </div>
            <button
              onClick={() => setSelectedCollectionId(null)}
              className="flex items-center gap-1 text-xs text-zinc-300 hover:text-white bg-zinc-800 px-2.5 py-1 rounded-lg border border-zinc-700 transition"
            >
              <X className="w-3.5 h-3.5" />
              <span>Återställ filter</span>
            </button>
          </div>
        )}

        {/* Compact Dismissible GOTY & Spelåret Wrapped Ribbon */}
        {isGotySeason() && !isWrappedBannerDismissed && isLibraryView && games.length > 0 && (() => {
          const currentYear = new Date().getFullYear().toString();
          const currentGotyId = userProfile?.gotyByYear?.[currentYear];
          const currentGotyGame = currentGotyId
            ? games.find(
                (g) =>
                  g.id.toLowerCase() === currentGotyId.toLowerCase() ||
                  (g.igdb_id && String(g.igdb_id) === currentGotyId)
              )
            : null;

          return (
            <div className="px-3.5 py-2 rounded-xl bg-amber-500/[0.07] border border-amber-500/20 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <Crown className="w-4 h-4 text-amber-400 shrink-0" />
                <span className="text-xs font-semibold text-amber-300 shrink-0">
                  Spelåret Wrapped {currentYear}
                </span>
                <span className="text-zinc-600 hidden sm:inline">·</span>
                <span className="text-xs text-zinc-300 truncate hidden sm:inline">
                  {currentGotyGame
                    ? `GOTY: ${currentGotyGame.title}`
                    : 'Kora ditt Game of the Year & se din årsstatistik'}
                </span>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => setIsWrappedModalOpen(true)}
                  className="px-2.5 py-1 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 border border-amber-500/30 text-xs font-semibold transition whitespace-nowrap cursor-pointer"
                >
                  {currentGotyGame ? 'Öppna Wrapped' : 'Kora GOTY'}
                </button>
                <button
                  type="button"
                  onClick={handleDismissWrappedBanner}
                  aria-label="Dölj Wrapped-banner"
                  title="Dölj banner"
                  className="p-1 rounded-lg text-zinc-500 hover:text-zinc-200 hover:bg-white/[0.06] transition cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          );
        })()}

        {/* Level 2: Library Section Bar (I ägo | Önskelista | Samlingar) + Mål & View Mode */}
        {isLibraryView && (games.length > 0 || collections.length > 0 || Boolean(profileName)) && (
          <div className="space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-white/[0.07]">
              {/* Left: Section Underline Tabs */}
              <div className="flex items-center gap-1 -mb-px overflow-x-auto scrollbar-none">
                <button
                  type="button"
                  onClick={() => handleLibrarySectionChange('owned')}
                  className={`relative flex items-center gap-2 px-3 pb-3 pt-1 text-sm font-semibold whitespace-nowrap transition cursor-pointer ${
                    librarySection === 'owned' ? 'text-white' : 'text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  <Library className="w-4 h-4" />
                  <span>I ägo</span>
                  <span
                    className={`px-1.5 py-0.5 rounded-md text-[11px] font-medium tabular-nums ${
                      librarySection === 'owned'
                        ? 'bg-white/[0.08] text-zinc-200'
                        : 'bg-white/[0.04] text-zinc-500'
                    }`}
                  >
                    {statusCounts['Alla'] || 0}
                  </span>
                  {librarySection === 'owned' && (
                    <span className="absolute bottom-0 left-2 right-2 h-0.5 rounded-full bg-brand-red" />
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => handleLibrarySectionChange('wishlist')}
                  className={`relative flex items-center gap-2 px-3 pb-3 pt-1 text-sm font-semibold whitespace-nowrap transition cursor-pointer ${
                    librarySection === 'wishlist' ? 'text-white' : 'text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  <Heart className="w-4 h-4" />
                  <span>Önskelista</span>
                  <span
                    className={`px-1.5 py-0.5 rounded-md text-[11px] font-medium tabular-nums ${
                      librarySection === 'wishlist'
                        ? 'bg-white/[0.08] text-zinc-200'
                        : 'bg-white/[0.04] text-zinc-500'
                    }`}
                  >
                    {wishlistCount}
                  </span>
                  {librarySection === 'wishlist' && (
                    <span className="absolute bottom-0 left-2 right-2 h-0.5 rounded-full bg-brand-red" />
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => handleLibrarySectionChange('collections')}
                  className={`relative flex items-center gap-2 px-3 pb-3 pt-1 text-sm font-semibold whitespace-nowrap transition cursor-pointer ${
                    librarySection === 'collections' ? 'text-white' : 'text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  <FolderKanban className="w-4 h-4" />
                  <span>Samlingar</span>
                  <span
                    className={`px-1.5 py-0.5 rounded-md text-[11px] font-medium tabular-nums ${
                      librarySection === 'collections'
                        ? 'bg-white/[0.08] text-zinc-200'
                        : 'bg-white/[0.04] text-zinc-500'
                    }`}
                  >
                    {collections.length}
                  </span>
                  {librarySection === 'collections' && (
                    <span className="absolute bottom-0 left-2 right-2 h-0.5 rounded-full bg-brand-red" />
                  )}
                </button>
              </div>

              {/* Right: Spelmål + View Mode Switcher */}
              <div className="flex items-center gap-2 pb-2 sm:pb-2.5 self-end sm:self-auto shrink-0">
                <button
                  type="button"
                  onClick={() => setIsGamingGoalModalOpen(true)}
                  className="flex items-center gap-1.5 h-8 px-2.5 rounded-lg text-xs font-medium whitespace-nowrap bg-white/[0.04] hover:bg-amber-500/10 text-zinc-300 hover:text-amber-200 border border-white/[0.08] hover:border-amber-500/30 transition cursor-pointer"
                  title={`Spelmål ${currentGoalYear}: ${completedGamesThisYear} av ${userProfile.annualGamingGoal || 12} klara`}
                >
                  <Trophy className="w-3.5 h-3.5 text-amber-400" />
                  <span className="hidden sm:inline">Mål {currentGoalYear}</span>
                  <span className="text-[11px] font-mono font-semibold text-amber-300 tabular-nums">
                    {completedGamesThisYear}/{userProfile.annualGamingGoal || 12}
                  </span>
                </button>

                {librarySection !== 'collections' && games.length > 0 && (
                  <div className="flex items-center bg-zinc-900/90 border border-white/[0.07] rounded-lg p-0.5 h-8">
                    <button
                      type="button"
                      onClick={() => handleViewModeChange('shelf')}
                      className={`flex items-center gap-1.5 px-2.5 h-full rounded-md text-xs font-medium transition cursor-pointer ${
                        viewMode === 'shelf'
                          ? 'bg-zinc-800 text-white shadow-sm'
                          : 'text-zinc-400 hover:text-zinc-200'
                      }`}
                      title="Hyllvy"
                    >
                      <Library className="w-3.5 h-3.5" />
                      <span className="hidden sm:inline">Hylla</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleViewModeChange('grid')}
                      className={`flex items-center gap-1.5 px-2.5 h-full rounded-md text-xs font-medium transition cursor-pointer ${
                        viewMode === 'grid'
                          ? 'bg-zinc-800 text-white shadow-sm'
                          : 'text-zinc-400 hover:text-zinc-200'
                      }`}
                      title="Rutnätsvy"
                    >
                      <LayoutGrid className="w-3.5 h-3.5" />
                      <span className="hidden sm:inline">Rutnät</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleViewModeChange('list')}
                      className={`flex items-center gap-1.5 px-2.5 h-full rounded-md text-xs font-medium transition cursor-pointer ${
                        viewMode === 'list'
                          ? 'bg-zinc-800 text-white shadow-sm'
                          : 'text-zinc-400 hover:text-zinc-200'
                      }`}
                      title="Listvy"
                    >
                      <List className="w-3.5 h-3.5" />
                      <span className="hidden sm:inline">Lista</span>
                    </button>
                  </div>
                )}
              </div>
            </div>

            {/* Level 3: Context-aware Status Chips (only on I ägo) & Filter Strip */}
            {librarySection !== 'collections' && games.length > 0 && (
              <div className="space-y-2.5">
                {librarySection === 'owned' && (
                  <div className="flex items-center gap-1 overflow-x-auto pb-1 sm:pb-0 scrollbar-none">
                    <button
                      type="button"
                      onClick={() => handleStatusChange('Alla')}
                      className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs whitespace-nowrap transition cursor-pointer ${
                        selectedStatus === 'Alla'
                          ? 'bg-zinc-100 text-zinc-950 font-semibold shadow-sm'
                          : 'text-zinc-400 hover:text-zinc-200 hover:bg-white/[0.05] font-medium'
                      }`}
                    >
                      <span>Alla</span>
                      <span
                        className={`px-1.5 py-0.5 rounded-full text-[10px] tabular-nums leading-none ${
                          selectedStatus === 'Alla' ? 'bg-black/10 text-zinc-800' : 'text-zinc-500'
                        }`}
                      >
                        {statusCounts['Alla'] || 0}
                      </span>
                    </button>

                    {PLAY_STATUSES.map((status) => {
                      const isSelected = selectedStatus === status;
                      const count = statusCounts[status] || 0;
                      const label = getStatusDisplayTitle(status, false);
                      return (
                        <button
                          key={status}
                          type="button"
                          onClick={() => handleStatusChange(status)}
                          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs whitespace-nowrap transition cursor-pointer ${
                            isSelected
                              ? 'bg-zinc-100 text-zinc-950 font-semibold shadow-sm'
                              : 'text-zinc-400 hover:text-zinc-200 hover:bg-white/[0.05] font-medium'
                          }`}
                        >
                          <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${STATUS_DOT_COLORS[status]}`} />
                          <span>{label}</span>
                          <span
                            className={`px-1.5 py-0.5 rounded-full text-[10px] tabular-nums leading-none ${
                              isSelected ? 'bg-black/10 text-zinc-800' : 'text-zinc-500'
                            }`}
                          >
                            {count}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}

                {/* Filter & Sort bar */}
                <div className="flex flex-wrap items-center justify-between gap-2.5 text-xs">
                  {/* Vänster: Stilrena filter controls */}
                  <div className="flex items-center gap-2 flex-wrap">
                    {/* Sortering */}
                    <div className="relative flex items-center">
                      <ArrowUpDown className="w-3.5 h-3.5 text-zinc-400 absolute left-2.5 pointer-events-none" />
                      <select
                        value={librarySort}
                        onChange={(e) => handleSortChange(e.target.value as LibrarySortOption)}
                        className="bg-zinc-900/75 border border-white/[0.08] hover:border-white/[0.16] text-zinc-200 text-xs rounded-lg pl-8 pr-7 py-1.5 focus:outline-none focus:border-brand-red cursor-pointer font-medium transition appearance-none"
                      >
                        <option value="dateAdded">Senast tillagda</option>
                        <option value="closestToFinish">Närmast klart 🎯</option>
                        <option value="shortestPlaytime">Kortast speltid ⚡</option>
                        <option value="longestPlaytime">Längst speltid ⌛</option>
                        <option value="rating">Högst betyg ⭐</option>
                        <option value="titleAsc">Titel (A–Ö)</option>
                        <option value="titleDesc">Titel (Ö–A)</option>
                        <option value="releaseYearDesc">Lanseringsdatum (Nyast först)</option>
                        <option value="releaseYearAsc">Lanseringsdatum (Äldst först)</option>
                      </select>
                      <ChevronDown className="w-3 h-3 text-zinc-500 absolute right-2.5 pointer-events-none" />
                    </div>

                    {/* Plattform */}
                    {availablePlatforms.length > 2 && (
                      <div className="relative flex items-center">
                        <Gamepad className="w-3.5 h-3.5 text-zinc-400 absolute left-2.5 pointer-events-none" />
                        <select
                          value={libraryPlatformFilter}
                          onChange={(e) => handlePlatformChange(e.target.value)}
                          className={`border text-xs rounded-lg pl-8 pr-7 py-1.5 focus:outline-none focus:border-brand-red cursor-pointer font-medium transition appearance-none ${
                            libraryPlatformFilter !== 'Alla'
                              ? 'bg-zinc-800 border-white/[0.18] text-white'
                              : 'bg-zinc-900/75 border-white/[0.08] hover:border-white/[0.16] text-zinc-200'
                          }`}
                        >
                          {availablePlatforms.map((p) => (
                            <option key={p} value={p}>
                              {p === 'Alla' ? 'Alla plattformar' : p}
                            </option>
                          ))}
                        </select>
                        <ChevronDown className="w-3 h-3 text-zinc-500 absolute right-2.5 pointer-events-none" />
                      </div>
                    )}

                    {/* Speltid */}
                    <div className="relative flex items-center">
                      <Clock className="w-3.5 h-3.5 text-zinc-400 absolute left-2.5 pointer-events-none" />
                      <select
                        value={libraryPlaytimeFilter}
                        onChange={(e) => setLibraryPlaytimeFilter(e.target.value as any)}
                        className={`border text-xs rounded-lg pl-8 pr-7 py-1.5 focus:outline-none focus:border-brand-red cursor-pointer font-medium transition appearance-none ${
                          libraryPlaytimeFilter !== 'all'
                            ? 'bg-zinc-800 border-white/[0.18] text-white'
                            : 'bg-zinc-900/75 border-white/[0.08] hover:border-white/[0.16] text-zinc-200'
                        }`}
                      >
                        <option value="all">Alla speltider</option>
                        <option value="short">Snabbspel (&lt; 5h)</option>
                        <option value="medium">Mellan (5–15h)</option>
                        <option value="long">Långt (15–40h)</option>
                        <option value="epic">Episkt (40h+)</option>
                      </select>
                      <ChevronDown className="w-3 h-3 text-zinc-500 absolute right-2.5 pointer-events-none" />
                    </div>

                    {/* Önskelista - Endast med rabatt toggle */}
                    {librarySection === 'wishlist' && (
                      <button
                        type="button"
                        onClick={() => setFilterOnlyOnSale((prev) => !prev)}
                        className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                          filterOnlyOnSale
                            ? 'bg-gradient-to-r from-brand-red to-orange-500 text-white shadow-sm'
                            : 'bg-zinc-900/75 border border-white/[0.08] hover:border-white/[0.16] text-zinc-300 hover:text-white'
                        }`}
                        title="Filtrera för att endast visa spel med aktiv rabatt"
                      >
                        <Flame className={`w-3.5 h-3.5 fill-current ${filterOnlyOnSale ? 'text-white' : 'text-orange-400'}`} />
                        <span>Endast rea {wishlistOnSaleCount > 0 ? `(${wishlistOnSaleCount})` : ''}</span>
                      </button>
                    )}

                    {/* Återställ filter om något filter är aktivt */}
                    {(libraryPlatformFilter !== 'Alla' ||
                      libraryPlaytimeFilter !== 'all' ||
                      (librarySection === 'wishlist' && filterOnlyOnSale)) && (
                      <button
                        type="button"
                        onClick={() => {
                          setLibraryPlatformFilter('Alla');
                          setLibraryPlaytimeFilter('all');
                          setFilterOnlyOnSale(false);
                        }}
                        className="text-xs text-zinc-400 hover:text-zinc-200 underline px-1 cursor-pointer"
                      >
                        Rensa filter
                      </button>
                    )}
                  </div>

                  {/* Höger: Diskret resultaträknare */}
                  <div className="text-xs text-zinc-500 hidden sm:block font-medium tabular-nums">
                    Visar {filteredGames.length} {filteredGames.length === 1 ? 'spel' : 'spel'}
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Views Switcher: Discover, Stats, Collections, or Library (Shelf, Grid, List) */}
        {viewMode === 'discover' ? (
          <DiscoverView
            games={games}
            onSelectGame={setSelectedGame}
            onAddGame={handleAddFromDiscover}
            onOpenRouletteModal={() => setIsRouletteModalOpen(true)}
            onOpenSearchWithQuery={(query) => {
              setSearchQuery(query);
              setIsSearchModalOpen(true);
            }}
            userProfile={userProfile}
            onOpenProfileModal={() => setIsProfileModalOpen(true)}
            onUpdateProfile={handleUpdateProfile}
            onToggleTargetGoal={handleToggleTargetGoal}
            isLoggedIn={Boolean(pairedUserId || profileName)}
            onOpenLoginModal={() => setIsPairingModalOpen(true)}
            activeTab={discoverTab}
            onTabChange={setDiscoverTab}
          />
        ) : viewMode === 'stats' ? (
          <StatsDashboardView
            games={games}
            onSelectGame={setSelectedGame}
            onOpenWrapped={() => setIsWrappedModalOpen(true)}
            onOpenGamingGoal={() => setIsGamingGoalModalOpen(true)}
            annualGoal={userProfile.annualGamingGoal}
          />
        ) : librarySection === 'collections' ? (
          <CollectionsView
            collections={collections}
            games={games}
            onCreateCollection={handleCollectionCreated}
            onDeleteCollection={handleCollectionDeleted}
            onSelectGame={setSelectedGame}
            embedded
          />
        ) : games.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-20 sm:py-28 text-center px-4 rounded-3xl border border-zinc-800/80 bg-gradient-to-b from-zinc-900/40 via-zinc-950/60 to-zinc-950/80 shadow-2xl max-w-2xl mx-auto my-6">
            <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl sm:rounded-3xl bg-zinc-900 border border-zinc-800/80 flex items-center justify-center mb-5 shadow-xl shadow-brand-red/15 overflow-hidden">
              <img
                src="/icon.png"
                alt="Gameshelf"
                className="w-full h-full object-contain p-2 select-none"
              />
            </div>
            <h2 className="text-2xl sm:text-3xl font-bold text-white mb-2 tracking-tight">
              Välkommen till Gameshelf
            </h2>
            <p className="text-sm text-zinc-400 max-w-md mb-8 leading-relaxed">
              Ditt personliga spelbibliotek i webben och på mobilen. Synka direkt med din iPhone eller börja utforska och lägga till spel med ett klick.
            </p>
            <div className="flex flex-col sm:flex-row items-center justify-center gap-3 w-full max-w-sm">
              <button
                onClick={() => setIsPairingModalOpen(true)}
                className="w-full sm:w-auto flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-brand-red hover:bg-brand-redPressed text-white text-sm font-semibold transition shadow-lg shadow-brand-red/25 active:scale-95"
              >
                <Smartphone className="w-4 h-4" />
                <span>Logga in med iPhone</span>
              </button>
              <button
                onClick={() => setIsAddModalOpen(true)}
                className="w-full sm:w-auto flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-zinc-200 text-sm font-semibold border border-zinc-700/80 transition active:scale-95"
              >
                <Plus className="w-4 h-4" />
                <span>Lägg till spel</span>
              </button>
            </div>
          </div>
        ) : librarySection === 'wishlist' && wishlistCount === 0 ? (
          <div className="flex flex-col items-center justify-center py-20 text-center px-4 rounded-2xl border border-white/[0.06] bg-zinc-900/40 max-w-lg mx-auto my-6">
            <div className="w-12 h-12 rounded-2xl bg-zinc-900 border border-white/[0.08] flex items-center justify-center mb-4">
              <Heart className="w-5 h-5 text-zinc-400" />
            </div>
            <h3 className="text-base font-semibold text-white mb-1">Önskelistan är tom</h3>
            <p className="text-xs text-zinc-400 max-w-xs mb-5">
              Lägg till spel du ser fram emot eller vill bevaka rea på via sökningen.
            </p>
            <button
              type="button"
              onClick={() => setIsSearchModalOpen(true)}
              className="flex items-center gap-2 px-4 py-2 rounded-xl bg-brand-red hover:bg-brand-redPressed text-white text-xs font-semibold transition cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Sök & lägg till spel</span>
            </button>
          </div>
        ) : filteredGames.length === 0 ? (
          <div className="text-center py-16 text-zinc-400">
            <p className="text-sm">Inga spel matchar det valda filtret eller sökningen.</p>
          </div>
        ) : (
          <>
            {/* Spelar just nu - horisontell strip överst i biblioteket (motsvarande appen) */}
            {librarySection === 'owned' &&
              selectedStatus === 'Alla' &&
              !searchQuery.trim() &&
              playingNowGames.length > 0 && (
                <div className="mb-6 space-y-2.5">
                  <div className="flex items-center gap-2">
                    <span className="relative flex h-2.5 w-2.5">
                      <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                      <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-500" />
                    </span>
                    <h3 className="text-xs font-black text-white uppercase tracking-wider">
                      Spelar just nu
                    </h3>
                    <span className="text-xs text-zinc-500 font-semibold">
                      ({playingNowGames.length})
                    </span>
                  </div>

                  <div className="flex items-center gap-3 overflow-x-auto pb-2 scrollbar-none">
                    {playingNowGames.map((game) => (
                      <div
                        key={`playing-${game.id}`}
                        onClick={() => setSelectedGame(game)}
                        className="flex items-center gap-3 p-2 bg-zinc-900/80 hover:bg-zinc-800/80 border border-zinc-800/80 hover:border-zinc-700 rounded-2xl cursor-pointer transition flex-shrink-0 w-64 sm:w-72 shadow-md group"
                      >
                        <div className="w-12 h-16 rounded-xl overflow-hidden bg-zinc-800 flex-shrink-0 border border-zinc-700/60 aspect-[3/4]">
                          {game.cover_url ? (
                            <img
                              src={game.cover_url}
                              alt={game.title}
                              className="w-full h-full object-cover group-hover:scale-105 transition duration-200"
                            />
                          ) : (
                            <div className="w-full h-full flex items-center justify-center text-zinc-600">
                              🎮
                            </div>
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5 mb-1">
                            {game.platforms && game.platforms[0] && (
                              <span className="text-[10px] font-bold text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded-full">
                                {game.platforms[0]}
                              </span>
                            )}
                            {game.rating ? (
                              <span className="text-[10px] font-bold text-amber-400 ml-auto flex items-center gap-0.5" title="Ditt betyg">
                                ★ {game.rating}
                              </span>
                            ) : game.igdb_rating ? (
                              <span className="text-[10px] font-medium text-zinc-400 ml-auto flex items-center gap-0.5" title="IGDB-betyg">
                                ★ {game.igdb_rating}
                              </span>
                            ) : null}
                          </div>
                          <h4 className="text-xs font-bold text-white line-clamp-2 leading-tight group-hover:text-brand-red transition">
                            {game.title}
                          </h4>
                          <p className="text-[11px] text-zinc-400 mt-0.5 truncate flex items-center gap-1">
                            {isMultiplayerOrOngoing(game) ? (
                              <span className="text-[10px] text-zinc-400 bg-zinc-800 px-1.5 py-0.5 rounded">
                                Löpande spel
                              </span>
                            ) : game.todos && game.todos.length > 0 ? (
                              <span className="text-emerald-400 font-semibold text-[10px]">
                                {game.todos.filter((t) => t.isDone).length}/{game.todos.length} uppdrag (
                                {Math.round(
                                  (game.todos.filter((t) => t.isDone).length / game.todos.length) * 100
                                )}
                                %)
                              </span>
                            ) : parseStoryProgressPercent(game.story_progress) ? (
                              <span className="text-amber-400 font-medium text-[10px]">
                                {parseStoryProgressPercent(game.story_progress)}% av storyn
                              </span>
                            ) : (
                              <span>
                                {game.developers?.[0] ||
                                  (game.estimated_hours ? `${game.estimated_hours}h speltid` : 'Aktiv')}
                              </span>
                            )}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

            {/* Sektionsuppdelning vid Spelar nu eller vid sorterat på Närmast klart: Aktiva äventyr vs Löpande multiplayer med divider */}
            {librarySection === 'owned' && (selectedStatus === 'playing' || librarySort === 'closestToFinish') &&
              (() => {
                const progressGames = filteredGames.filter((g) => !isMultiplayerOrOngoing(g));
                const ongoingGames = filteredGames.filter((g) => isMultiplayerOrOngoing(g));
                const hasBoth = progressGames.length > 0 && ongoingGames.length > 0;

                if (!hasBoth) {
                  return (
                    <>
                      {viewMode === 'shelf' && (
                        <ShelfView games={filteredGames} onSelectGame={setSelectedGame} dealsMap={dealsMap} />
                      )}
                      {viewMode === 'grid' && (
                        <GridView
                          games={filteredGames}
                          onSelectGame={setSelectedGame}
                          groupByYear={librarySort === 'releaseYearDesc' || librarySort === 'releaseYearAsc'}
                          dealsMap={dealsMap}
                        />
                      )}
                      {viewMode === 'list' && (
                        <ListView games={filteredGames} onSelectGame={setSelectedGame} dealsMap={dealsMap} />
                      )}
                    </>
                  );
                }

                return (
                  <div className="space-y-8">
                    {/* 1. Aktiva äventyr (Singleplayer / Story) */}
                    <div className="space-y-3">
                      <div className="flex items-center gap-2">
                        {selectedStatus === 'playing' ? (
                          <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                        ) : (
                          <Target className="w-4 h-4 text-brand-red" />
                        )}
                        <h3 className="text-xs font-bold uppercase tracking-wider text-white">
                          {selectedStatus === 'playing' ? 'Aktiva äventyr' : 'Story & Berättelsespel'} ({progressGames.length})
                        </h3>
                        <span className="text-xs text-zinc-500">
                          {selectedStatus === 'playing'
                            ? 'Berättelsespel med kapitel och uppdrag'
                            : 'Sorterat efter närmast i mål'}
                        </span>
                      </div>
                      {viewMode === 'shelf' && (
                        <ShelfView games={progressGames} onSelectGame={setSelectedGame} dealsMap={dealsMap} />
                      )}
                      {viewMode === 'grid' && (
                        <GridView
                          games={progressGames}
                          onSelectGame={setSelectedGame}
                          groupByYear={false}
                          dealsMap={dealsMap}
                        />
                      )}
                      {viewMode === 'list' && (
                        <ListView games={progressGames} onSelectGame={setSelectedGame} dealsMap={dealsMap} />
                      )}
                    </div>

                    {/* 2. Löpande spel / Multiplayer */}
                    <div className="space-y-3 pt-4 border-t border-zinc-800/80">
                      <div className="flex items-center gap-2">
                        <Gamepad2 className="w-3.5 h-3.5 text-zinc-400" />
                        <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-400">
                          Löpande spel & Multiplayer ({ongoingGames.length})
                        </h3>
                        <span className="text-xs text-zinc-500">
                          Live-service, MMO och återkommande spel
                        </span>
                      </div>
                      {viewMode === 'shelf' && (
                        <ShelfView games={ongoingGames} onSelectGame={setSelectedGame} dealsMap={dealsMap} />
                      )}
                      {viewMode === 'grid' && (
                        <GridView
                          games={ongoingGames}
                          onSelectGame={setSelectedGame}
                          groupByYear={false}
                          dealsMap={dealsMap}
                        />
                      )}
                      {viewMode === 'list' && (
                        <ListView games={ongoingGames} onSelectGame={setSelectedGame} dealsMap={dealsMap} />
                      )}
                    </div>
                  </div>
                );
              })()}

            {!(librarySection === 'owned' && (selectedStatus === 'playing' || librarySort === 'closestToFinish')) && (
              <>
                {viewMode === 'shelf' && (
                  <ShelfView games={filteredGames} onSelectGame={setSelectedGame} dealsMap={dealsMap} />
                )}
                {viewMode === 'grid' && (
                  <GridView
                    games={filteredGames}
                    onSelectGame={setSelectedGame}
                    groupByYear={librarySort === 'releaseYearDesc' || librarySort === 'releaseYearAsc'}
                    dealsMap={dealsMap}
                  />
                )}
                {viewMode === 'list' && (
                  <ListView games={filteredGames} onSelectGame={setSelectedGame} dealsMap={dealsMap} />
                )}
              </>
            )}
          </>
        )}
      </main>

      {/* Modals */}
      <AddGameModal
        isOpen={isAddModalOpen}
        onClose={() => setIsAddModalOpen(false)}
        onGameAdded={handleGameAdded}
        existingGames={games}
        onSelectGame={(g) => setSelectedGame(g)}
      />

      <GameDetailModal
        game={selectedGame}
        isOpen={!!selectedGame}
        onClose={() => setSelectedGame(null)}
        onUpdateGame={handleUpdateGame}
        onDeleteGame={handleDeleteGame}
        collections={collections}
        onToggleCollection={handleToggleCollection}
        onCreateCollection={handleCreateCollectionAndAddGame}
        libraryGames={games}
        onAddGame={handleAddGameToLibraryOrWishlist}
        onOpenCompany={(companyId, companyName, role) => {
          setActiveCompanyModal({ id: companyId, name: companyName, role });
        }}
        isTargetGoal={Boolean(
          selectedGame &&
            userProfile?.targetGameIDs?.some((id) => {
              const lower = id.toLowerCase();
              return (
                lower === selectedGame.id.toLowerCase() ||
                (selectedGame.igdb_id != null && lower === String(selectedGame.igdb_id).toLowerCase())
              );
            })
        )}
        onToggleTargetGoal={handleToggleTargetGoal}
        backLabel={isSearchModalOpen ? 'Tillbaka till sökning' : undefined}
        onSelectGame={setSelectedGame}
      />

      <CollectionsModal
        isOpen={isCollectionsModalOpen}
        onClose={() => setIsCollectionsModalOpen(false)}
        collections={collections}
        games={games}
        onCreateCollection={handleCollectionCreated}
        onDeleteCollection={handleCollectionDeleted}
        selectedCollectionId={selectedCollectionId}
        onSelectCollection={setSelectedCollectionId}
      />

      <PairingModal
        isOpen={isPairingModalOpen}
        onClose={() => setIsPairingModalOpen(false)}
        onPaired={handlePairedAndMerge}
      />

      <GameRouletteModal
        isOpen={isRouletteModalOpen}
        onClose={() => setIsRouletteModalOpen(false)}
        games={games}
        onSelectGame={setSelectedGame}
        onUpdateGameStatus={handleUpdateGameStatus}
        onAddGameToLibrary={handleAddDiscoveryGameToLibrary}
      />

      <UniversalSearchModal
        isOpen={isSearchModalOpen}
        onClose={() => setIsSearchModalOpen(false)}
        games={games}
        onSelectGame={setSelectedGame}
        onAddGame={handleAddFromDiscover}
        onOpenCompany={(companyId, companyName, role) => {
          setActiveCompanyModal({
            id: companyId,
            name: companyName,
            role,
          });
        }}
        userProfile={userProfile}
      />

      <ProfileModal
        isOpen={isProfileModalOpen}
        onClose={() => setIsProfileModalOpen(false)}
        profile={userProfile}
        onUpdateProfile={handleUpdateProfile}
        libraryGames={games}
        onSelectGame={(igdbId) => {
          const local = games.find((g) => g.igdb_id === igdbId);
          if (local) {
            setSelectedGame(local);
          }
        }}
        onOpenWrapped={(year) => {
          setIsProfileModalOpen(false);
          setWrappedInitialYear(year);
          setIsWrappedModalOpen(true);
        }}
      />

      {activeCompanyModal && (
        <CompanyModal
          companyId={activeCompanyModal.id}
          companyName={activeCompanyModal.name}
          role={activeCompanyModal.role}
          isOpen={Boolean(activeCompanyModal)}
          onClose={() => setActiveCompanyModal(null)}
          libraryGames={games}
          onAddGame={async (newGame) => {
            const gameToAdd: Game = {
              id: crypto.randomUUID(),
              title: newGame.title,
              igdb_id: newGame.igdbId,
              cover_url: newGame.coverUrl || null,
              release_year: newGame.releaseYear || null,
              genres: newGame.genres,
              developers: newGame.developers,
              platforms: newGame.platforms,
              status: 'notStarted',
              is_owned: true,
              is_backlog: true,
              play_types: inferPlayTypes({ title: newGame.title, genres: newGame.genres }),
              notes: '',
              todos: [],
            };
            await handleAddGameToLibraryOrWishlist(gameToAdd);
          }}
          onSelectGame={(igdbId, gameItem) => {
            const local = games.find((g) => g.igdb_id === igdbId);
            if (local) {
              setSelectedGame(local);
            } else if (gameItem) {
              setSelectedGame({
                id: `igdb_${gameItem.id}`,
                title: gameItem.name,
                cover_url: gameItem.coverUrl || null,
                release_year: gameItem.releaseYear || null,
                first_release_date: gameItem.firstReleaseDate || null,
                genres: gameItem.genres || [],
                platforms: gameItem.platforms || [],
                developers: activeCompanyModal?.name ? [activeCompanyModal.name] : [],
                igdb_id: gameItem.id,
                igdb_rating: gameItem.totalRating ? Math.round((gameItem.totalRating / 10) * 10) / 10 : null,
                status: 'notStarted',
                is_owned: false,
                is_backlog: false,
                play_types: inferPlayTypes({ title: gameItem.name, genres: gameItem.genres || [] }),
                todos: [],
                notes: '',
                created_at: new Date().toISOString(),
                updated_at: new Date().toISOString(),
              });
            } else {
              setSelectedGame({
                id: `igdb_${igdbId}`,
                title: '',
                igdb_id: igdbId,
                status: 'notStarted',
                is_owned: false,
                is_backlog: false,
                play_types: [],
                genres: [],
                platforms: [],
                developers: [],
                todos: [],
                notes: '',
                created_at: new Date().toISOString(),
                updated_at: new Date().toISOString(),
              });
            }
            setActiveCompanyModal(null);
          }}
        />
      )}

      <YearWrappedModal
        isOpen={isWrappedModalOpen}
        onClose={() => {
          setIsWrappedModalOpen(false);
          setWrappedInitialYear(undefined);
        }}
        games={games}
        profile={userProfile}
        onUpdateProfile={handleUpdateProfile}
        initialYear={wrappedInitialYear}
      />

      <GamingGoalModal
        isOpen={isGamingGoalModalOpen}
        onClose={() => setIsGamingGoalModalOpen(false)}
        annualGoal={userProfile.annualGamingGoal || 12}
        onUpdateAnnualGoal={(val) => handleUpdateProfile({ ...userProfile, annualGamingGoal: val })}
        targetGameIds={userProfile.targetGameIDs || []}
        onToggleTargetGoal={handleToggleTargetGoal}
        libraryGames={games}
        completedGamesCount={completedGamesThisYear}
        onSelectGame={(g) => {
          setIsGamingGoalModalOpen(false);
          setSelectedGame(g);
        }}
      />
    </div>
  );
}
