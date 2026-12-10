'use client';

import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import {
  Game,
  GameCollection,
  PlayStatus,
  GameTodoItem,
  GamePlayType,
  GameStoryProgress,
} from '@/types/game';
import { supabase, updateUserGameInSupabase } from '@/lib/supabase';
import { inferPlayTypes, isMultiplayerOrOngoing } from '@/lib/statusHelper';
import {
  Timer,
  Pencil,
  BookOpen,
  Trophy,
  Flame,
  ExternalLink,
  Check,
} from 'lucide-react';
import { GameShareModal } from './GameShareModal';
import { ReleaseCountdownBanner } from './ReleaseCountdownBanner';
import { GameWalkthroughSection } from './GameWalkthroughSection';
import {
  fetchGameDeal,
  getStoreLinks,
  GameDeal,
  StoreQuickLink,
} from '@/services/priceWatcherService';
import {
  RemoteDetails,
  SteamData,
  MetacriticData,
  LightboxImage,
  STORY_MILESTONES,
  COMMON_PLATFORMS,
  formatRelativeTime,
} from './game-detail/types';
import { GameDetailTopBar } from './game-detail/GameDetailTopBar';
import { GameDetailHero } from './game-detail/GameDetailHero';
import { GameControlSidebar } from './game-detail/GameControlSidebar';
import { GameMediaAndInfo } from './game-detail/GameMediaAndInfo';
import {
  LightboxModal,
  MoveToLibraryModal,
  CollectionPickerModal,
  PlatformPickerModal,
  RatingsDetailModal,
  DeleteConfirmModal,
} from './game-detail/GameDetailModals';

interface GameDetailModalProps {
  game: Game | null;
  isOpen: boolean;
  onClose: () => void;
  onUpdateGame?: (updated: Game) => void;
  onDeleteGame?: (id: string) => void;
  collections?: GameCollection[];
  onToggleCollection?: (gameId: string, collectionId: string) => void;
  onCreateCollection?: (name: string, gameId: string) => Promise<void> | void;
  onOpenCompany?: (companyId: number, companyName: string, role: 'developer' | 'publisher') => void;
  isTargetGoal?: boolean;
  onToggleTargetGoal?: (gameId: string) => void;
  libraryGames?: Game[];
  onAddGame?: (game: Game) => void;
  backLabel?: string;
  onSelectGame?: (game: Game) => void;
}

export function GameDetailModal(props: GameDetailModalProps) {
  if (!props.isOpen || !props.game) return null;
  return <GameDetailModalContent {...props} game={props.game} />;
}

function GameDetailModalContent({
  game: initialGame,
  onClose,
  onUpdateGame,
  onDeleteGame,
  collections = [],
  onToggleCollection,
  onCreateCollection,
  onOpenCompany,
  isTargetGoal,
  onToggleTargetGoal,
  libraryGames,
  onAddGame,
  backLabel,
  onSelectGame,
}: GameDetailModalProps & { game: Game }) {
  const [activeGame, setActiveGame] = useState<Game>(initialGame);
  const [navHistory, setNavHistory] = useState<Game[]>([]);
  const [showCompactTitle, setShowCompactTitle] = useState(false);
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  // Förhindrar att navHistory rensas när onSelectGame uppdaterar initialGame efter intern navigering
  const internalNavTargetIdRef = useRef<string | null>(null);

  // Lås sidans bakgrundsscroll medan modalen är öppen
  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, []);

  useEffect(() => {
    if (internalNavTargetIdRef.current === initialGame.id) {
      internalNavTargetIdRef.current = null;
      setActiveGame(initialGame);
      return;
    }
    setActiveGame(initialGame);
    setNavHistory([]);
  }, [initialGame.id]);

  const game = activeGame;

  // Skrolla upp till toppen och återställ top-bar-titel när spelet byts
  useEffect(() => {
    if (scrollContainerRef.current) {
      scrollContainerRef.current.scrollTop = 0;
    }
    setShowCompactTitle(false);
  }, [game.id]);

  const handleScroll = useCallback((e: React.UIEvent<HTMLDivElement>) => {
    const scrolled = e.currentTarget.scrollTop > 180;
    setShowCompactTitle((prev) => (prev === scrolled ? prev : scrolled));
  }, []);

  const matchingGame = libraryGames?.find(
    (g) => g.id === game.id || (game.igdb_id && g.igdb_id === game.igdb_id)
  );
  const isInLibrary = Boolean(matchingGame);
  const effectiveGame = matchingGame || game;
  const isWishlist = isInLibrary ? effectiveGame.is_owned === false : false;
  const isOwned = isInLibrary ? effectiveGame.is_owned !== false : false;
  const isPreview = !isInLibrary;

  // Formulär & speldata state
  const [status, setStatus] = useState<PlayStatus>(effectiveGame.status);
  const [isBacklog, setIsBacklog] = useState<boolean>(effectiveGame.is_backlog ?? false);
  const [completedYear, setCompletedYear] = useState<number | null>(
    effectiveGame.completed_year ?? null
  );
  const [completedDate, setCompletedDate] = useState<string | null>(
    effectiveGame.completed_date ?? null
  );
  const [platforms, setPlatforms] = useState<string[]>(effectiveGame.platforms || []);
  const [playTypes, setPlayTypes] = useState<GamePlayType[]>(
    effectiveGame.play_types && effectiveGame.play_types.length > 0
      ? effectiveGame.play_types
      : inferPlayTypes({ title: effectiveGame.title, genres: effectiveGame.genres })
  );
  const isMultiplayer = isMultiplayerOrOngoing({ ...effectiveGame, play_types: playTypes });
  const [rating, setRating] = useState<number | null>(effectiveGame.rating || null);
  const [notes, setNotes] = useState<string>(effectiveGame.notes || '');
  const [notesSaved, setNotesSaved] = useState(false);
  const [todos, setTodos] = useState<GameTodoItem[]>(effectiveGame.todos || []);

  // Spelframsteg state
  const [hoursPlayed, setHoursPlayed] = useState<number>(effectiveGame.hours_played ?? 0);
  const [storyProgress, setStoryProgress] = useState<GameStoryProgress | null>(
    effectiveGame.story_progress ??
      (effectiveGame.status === 'completed' ? 'completed' : null)
  );
  const [progressNote, setProgressNote] = useState<string>(effectiveGame.progress_note || '');
  const [noteUpdatedAt, setNoteUpdatedAt] = useState<string | null>(
    effectiveGame.note_updated_at || null
  );

  // Edit states
  const [isEditingProgressNote, setIsEditingProgressNote] = useState(false);
  const [progressNoteDraft, setProgressNoteDraft] = useState('');

  // Sub-modals & UI states
  const [showPlatformModal, setShowPlatformModal] = useState(false);
  const [showMovePicker, setShowMovePicker] = useState(false);
  const [showCollectionPicker, setShowCollectionPicker] = useState(false);
  const [newCollectionName, setNewCollectionName] = useState('');
  const [isCreatingCollection, setIsCreatingCollection] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [isShareModalOpen, setIsShareModalOpen] = useState(false);
  const [showRatingsModal, setShowRatingsModal] = useState(false);
  const [lightboxState, setLightboxState] = useState<{
    images: LightboxImage[];
    index: number;
  } | null>(null);

  // Remote data state
  const [deal, setDeal] = useState<GameDeal | null>(null);
  const [storeLinks, setStoreLinks] = useState<StoreQuickLink[]>([]);
  const [steamData, setSteamData] = useState<SteamData | null>(null);
  const [metacriticData, setMetacriticData] = useState<MetacriticData | null>(null);
  const [remoteDetails, setRemoteDetails] = useState<RemoteDetails | null>(null);
  const [isLoadingDetails, setIsLoadingDetails] = useState(false);
  const [toplistBadge, setToplistBadge] = useState<{ title: string; genre?: string } | null>(null);
  const [liveReleaseDate, setLiveReleaseDate] = useState<number | null>(
    effectiveGame.first_release_date || null
  );

  // Sammanslagna visningsvärden med IGDB-fallbacks (viktigt för bl.a. liknande spel)
  const displayCoverUrl = effectiveGame.cover_url || remoteDetails?.coverUrl || null;
  const displayGenres = useMemo(() => {
    if (effectiveGame.genres && effectiveGame.genres.length > 0) return effectiveGame.genres;
    return remoteDetails?.genres || [];
  }, [effectiveGame.genres, remoteDetails?.genres]);

  const displayPlatforms = useMemo(() => {
    if (platforms.length > 0) return platforms;
    return remoteDetails?.platforms || [];
  }, [platforms, remoteDetails?.platforms]);

  const displayReleaseYear = useMemo(() => {
    if (effectiveGame.release_year) return effectiveGame.release_year;
    if (remoteDetails?.releaseYear) return remoteDetails.releaseYear;
    if (liveReleaseDate) return new Date(liveReleaseDate * 1000).getFullYear();
    return null;
  }, [effectiveGame.release_year, remoteDetails?.releaseYear, liveReleaseDate]);

  const availablePlatformChoices = useMemo(() => {
    const list: string[] = [];
    (platforms || []).forEach((p) => {
      if (p && !list.includes(p)) list.push(p);
    });
    (remoteDetails?.platforms || []).forEach((p) => {
      if (p && !list.includes(p)) list.push(p);
    });
    COMMON_PLATFORMS.forEach((c) => {
      if (!list.includes(c)) list.push(c);
    });
    return list;
  }, [platforms, remoteDetails?.platforms]);

  const fetchSteamReviews = useCallback(
    (appId?: string | null, title?: string | null) => {
      const releaseTimestamp = liveReleaseDate || game.first_release_date;
      if (releaseTimestamp && releaseTimestamp * 1000 > Date.now()) {
        setSteamData(null);
        return;
      }
      let url = '';
      if (appId) {
        url = `/api/steam/reviews?appId=${encodeURIComponent(appId)}`;
      } else if (title) {
        url = `/api/steam/reviews?title=${encodeURIComponent(title)}`;
      } else {
        return;
      }
      fetch(url)
        .then((res) => (res.ok ? res.json() : null))
        .then((data) => {
          if (data && data.success === 1 && data.query_summary) {
            setSteamData(data);
          }
        })
        .catch(() => {});
    },
    [liveReleaseDate, game.first_release_date]
  );

  const fetchMetacritic = useCallback((title?: string | null) => {
    if (!title || !title.trim()) return;
    fetch(`/api/metacritic?title=${encodeURIComponent(title.trim())}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data && data.found && typeof data.metascore === 'number') {
          setMetacriticData(data);
        }
      })
      .catch(() => {});
  }, []);

  // Återställ state vid spelbyte
  useEffect(() => {
    if (!game) return;
    setStatus(effectiveGame.status);
    setIsBacklog(effectiveGame.is_backlog ?? false);
    setCompletedYear(effectiveGame.completed_year ?? null);
    setCompletedDate(effectiveGame.completed_date ?? null);
    setPlatforms(effectiveGame.platforms || []);
    setPlayTypes(
      effectiveGame.play_types && effectiveGame.play_types.length > 0
        ? effectiveGame.play_types
        : inferPlayTypes({ title: effectiveGame.title, genres: effectiveGame.genres })
    );
    setRating(effectiveGame.rating || null);
    setNotes(effectiveGame.notes || '');
    setTodos(effectiveGame.todos || []);
    setHoursPlayed(effectiveGame.hours_played ?? 0);
    setStoryProgress(
      effectiveGame.story_progress ??
        (effectiveGame.status === 'completed' ? 'completed' : null)
    );
    setProgressNote(effectiveGame.progress_note || '');
    setNoteUpdatedAt(effectiveGame.note_updated_at || null);
    setLiveReleaseDate(effectiveGame.first_release_date || null);
    setRemoteDetails(null);
    setSteamData(null);
    setMetacriticData(null);
    setShowMovePicker(false);
    setShowPlatformModal(false);
    setShowCollectionPicker(false);
    setShowDeleteConfirm(false);
    setIsDeleting(false);
    setDeleteError(null);
    setIsEditingProgressNote(false);

    setDeal(null);
    setStoreLinks(getStoreLinks(effectiveGame));
    fetchGameDeal(game.title).then((d) => {
      setDeal(d);
      setStoreLinks(getStoreLinks(effectiveGame, d));
      fetchSteamReviews(d?.steamAppID, game.title);
    });
    fetchMetacritic(game.title);

    setToplistBadge(null);
    if (game.igdb_id) {
      supabase
        .from('game_ratings')
        .select('overall_rank, genre_ranks')
        .eq('igdb_id', game.igdb_id)
        .single()
        .then(({ data }) => {
          if (data) {
            if (data.overall_rank && data.overall_rank > 0 && data.overall_rank <= 100) {
              setToplistBadge({ title: `#${data.overall_rank} på Topp 100 Spel` });
            } else if (data.genre_ranks && typeof data.genre_ranks === 'object') {
              const entries = Object.entries(data.genre_ranks as Record<string, number>);
              entries.sort((a, b) => a[1] - b[1]);
              const best = entries[0];
              if (best && best[1] > 0 && best[1] <= 100) {
                const genreLabel = best[0] === 'Role-playing (RPG)' ? 'RPG' : best[0];
                setToplistBadge({
                  title: `#${best[1]} på Topp 100 ${genreLabel}`,
                  genre: best[0],
                });
              }
            }
          }
        });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [game.id, game.title, game.igdb_id]);

  // Uppdatera butikslänkar när IGDB-plattformar laddats in för t.ex. liknande spel
  useEffect(() => {
    if (displayPlatforms.length > 0) {
      setStoreLinks(getStoreLinks({ ...effectiveGame, platforms: displayPlatforms }, deal));
    }
  }, [displayPlatforms, deal, effectiveGame]);

  // Synka lokal state när spelobjektet uppdateras utifrån (t.ex. Supabase Realtime)
  useEffect(() => {
    setTodos(effectiveGame.todos || []);
    setStatus(effectiveGame.status);
    setIsBacklog(effectiveGame.is_backlog ?? false);
    setCompletedYear(effectiveGame.completed_year ?? null);
    setCompletedDate(effectiveGame.completed_date ?? null);
    setPlatforms(effectiveGame.platforms || []);
    setRating(effectiveGame.rating || null);
    setHoursPlayed(effectiveGame.hours_played ?? 0);
    setStoryProgress(
      effectiveGame.story_progress ??
        (effectiveGame.status === 'completed' ? 'completed' : null)
    );
    if (effectiveGame.progress_note !== undefined) setProgressNote(effectiveGame.progress_note || '');
    if (effectiveGame.note_updated_at !== undefined) {
      setNoteUpdatedAt(effectiveGame.note_updated_at || null);
    }
  }, [
    effectiveGame.todos,
    effectiveGame.status,
    effectiveGame.is_backlog,
    effectiveGame.completed_year,
    effectiveGame.completed_date,
    effectiveGame.platforms,
    effectiveGame.rating,
    effectiveGame.hours_played,
    effectiveGame.story_progress,
    effectiveGame.progress_note,
    effectiveGame.note_updated_at,
  ]);

  // Stäng översta lagret med Escape-tangenten
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (lightboxState) return; // Hanteras av LightboxModal
      if (showMovePicker) return setShowMovePicker(false);
      if (showCollectionPicker) return setShowCollectionPicker(false);
      if (showPlatformModal) return setShowPlatformModal(false);
      if (showRatingsModal) return setShowRatingsModal(false);
      if (showDeleteConfirm) return setShowDeleteConfirm(false);
      if (isShareModalOpen) return setIsShareModalOpen(false);
      onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    onClose,
    lightboxState,
    showMovePicker,
    showCollectionPicker,
    showPlatformModal,
    showRatingsModal,
    showDeleteConfirm,
    isShareModalOpen,
  ]);

  // Hämta utökad IGDB-information
  useEffect(() => {
    if (!game) return;
    let isMounted = true;

    async function loadDetails() {
      setIsLoadingDetails(true);
      try {
        let igdbId: number | null = game?.igdb_id ? Number(game.igdb_id) : null;
        let detailsData: any = null;
        let date: number | null = game?.first_release_date || null;

        if (igdbId) {
          const res = await fetch(`/api/igdb/games/${igdbId}`);
          if (res.ok) {
            const data = await res.json();
            detailsData = data?.game;
            if (detailsData?.first_release_date) {
              date = detailsData.first_release_date;
            }
          }
        }

        if (!detailsData && game?.title) {
          const res = await fetch(`/api/igdb/search?q=${encodeURIComponent(game.title)}`);
          if (res.ok) {
            const data = await res.json();
            const results = data?.results || data?.games || [];
            if (results.length > 0) {
              const best = results[0];
              igdbId = best.id;
              date = best.first_release_date || date;
              const fullRes = await fetch(`/api/igdb/games/${best.id}`);
              if (fullRes.ok) {
                const fullData = await fullRes.json();
                detailsData = fullData?.game;
              }
            }
          }
        }

        if (isMounted && detailsData) {
          const liveRating = detailsData.rating ?? null;
          const liveAggregated = detailsData.aggregated_rating ?? null;
          const liveTotal = detailsData.total_rating ?? null;

          const parsedGenres: string[] = Array.isArray(detailsData.genres)
            ? detailsData.genres
                .map((g: any) => (typeof g === 'string' ? g : g?.name))
                .filter(Boolean)
            : [];
          const parsedPlatforms: string[] = Array.isArray(detailsData.platforms)
            ? detailsData.platforms
                .map((p: any) => (typeof p === 'string' ? p : p?.name))
                .filter(Boolean)
            : [];

          setRemoteDetails({
            coverUrl: detailsData.cover_url || detailsData.cover?.url || null,
            genres: parsedGenres,
            platforms: parsedPlatforms,
            releaseYear: date ? new Date(date * 1000).getFullYear() : null,
            summary: detailsData.summary || detailsData.storyline || '',
            storyline: detailsData.storyline || '',
            screenshots: detailsData.screenshots || [],
            artworks: detailsData.artworks || [],
            developers: detailsData.developers || [],
            publishers: detailsData.publishers || [],
            developerCompanies: detailsData.developerCompanies || [],
            publisherCompanies: detailsData.publisherCompanies || [],
            gameModes: detailsData.gameModes || [],
            themes: detailsData.themes || [],
            videos: detailsData.videos || [],
            collectionName: detailsData.collection?.name || null,
            similarGames: detailsData.similarGames || [],
            timeToBeat: detailsData.timeToBeat || null,
            rating: liveRating,
            aggregatedRating: liveAggregated,
            totalRating: liveTotal,
            ratingCount: detailsData.rating_count ?? null,
            aggregatedRatingCount: detailsData.aggregated_rating_count ?? null,
          });

          if (detailsData?.external_games) {
            const steamMatch = detailsData.external_games.find(
              (eg: any) =>
                eg.external_game_source === 1 ||
                eg.category === 1 ||
                eg.url?.includes('steampowered.com/app/')
            );
            if (steamMatch) {
              const uid =
                steamMatch.uid ||
                steamMatch.url?.split('/app/')[1]?.split('/')[0]?.split('?')[0];
              if (uid) fetchSteamReviews(uid);
            }
          }

          if (date && date !== game?.first_release_date) {
            setLiveReleaseDate(date);
          }

          // Självläkning av saknat IGDB-betyg
          const effectiveScore = liveTotal || liveRating;
          if (effectiveScore && effectiveGame?.id && isInLibrary) {
            const calculatedRating = Math.round((effectiveScore / 10) * 10) / 10;
            const currentRating = effectiveGame.igdb_rating
              ? Number(effectiveGame.igdb_rating)
              : null;
            if (!currentRating || currentRating <= 5.0 || currentRating > 10) {
              const updates: Partial<Game> = {
                igdb_rating: calculatedRating,
                ...(igdbId && !effectiveGame.igdb_id ? { igdb_id: igdbId } : {}),
                updated_at: new Date().toISOString(),
              };
              if (onUpdateGame) onUpdateGame({ ...effectiveGame, ...updates });
              try {
                updateUserGameInSupabase(effectiveGame.id, updates, effectiveGame);
              } catch (_) {}
            }
          }
        }
      } catch (err) {
        console.error('Error fetching extended IGDB details:', err);
      } finally {
        if (isMounted) setIsLoadingDetails(false);
      }
    }

    loadDetails();
    return () => {
      isMounted = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [game.id, game.igdb_id, game.title]);

  // Spara ändringar till Supabase och state
  const saveGameUpdates = async (updates: Partial<Game>) => {
    const currentStateGame: Game = {
      ...effectiveGame,
      cover_url: displayCoverUrl || effectiveGame.cover_url,
      genres: displayGenres,
      status,
      is_backlog: isBacklog,
      completed_year: completedYear,
      completed_date: completedDate,
      platforms,
      play_types: playTypes,
      rating,
      notes,
      todos,
      hours_played: hoursPlayed,
      story_progress: storyProgress,
      progress_note: progressNote,
      note_updated_at: noteUpdatedAt,
    };

    const updatedGame: Game = {
      ...currentStateGame,
      ...updates,
      updated_at: new Date().toISOString(),
    };

    if (isPreview) {
      if (onAddGame) {
        onAddGame(updatedGame);
      } else if (onUpdateGame) {
        onUpdateGame(updatedGame);
      }
      return;
    }

    if (onUpdateGame) onUpdateGame(updatedGame);

    try {
      await updateUserGameInSupabase(effectiveGame.id, updates, currentStateGame);
    } catch (err) {
      console.warn('Failed to persist game updates to Supabase:', err);
    }
  };

  // Statusändring med enkelriktad synk (Status Klar -> storyProgress Klar)
  const handleStatusChange = (newStatus: PlayStatus) => {
    const isPlaying = newStatus === 'playing';
    const isCompleted = newStatus === 'completed';
    const currentYear = new Date().getFullYear();

    setStatus(newStatus);
    if (isPlaying) setIsBacklog(false);

    let nextStoryProgress = storyProgress;
    let targetCompletedYear = completedYear;
    let targetCompletedDate = completedDate;

    if (isCompleted) {
      nextStoryProgress = 'completed';
      setStoryProgress('completed');
      if (targetCompletedYear === currentYear) {
        targetCompletedDate = targetCompletedDate || new Date().toISOString();
      } else if (!targetCompletedYear) {
        targetCompletedDate = null;
      }
    } else {
      targetCompletedDate = null;
      targetCompletedYear = null;
      setCompletedYear(null);
    }

    setCompletedDate(targetCompletedDate);

    saveGameUpdates({
      status: newStatus,
      is_backlog: isPlaying ? false : isBacklog,
      last_played_date: isPlaying
        ? effectiveGame.last_played_date || new Date().toISOString()
        : effectiveGame.last_played_date,
      completed_year: targetCompletedYear ?? null,
      completed_date: targetCompletedDate,
      story_progress: nextStoryProgress,
    });
  };

  const handleCompletedYearChange = (year: number | null) => {
    setCompletedYear(year);
    const currentYear = new Date().getFullYear();
    const newCompletedDate =
      year === currentYear ? completedDate || new Date().toISOString() : null;

    setCompletedDate(newCompletedDate);
    saveGameUpdates({
      completed_year: year,
      completed_date: newCompletedDate,
    });
  };

  const handleCompletedDateChange = (dateString: string) => {
    if (!dateString) {
      setCompletedDate(null);
      saveGameUpdates({ completed_date: null });
      return;
    }
    const year = new Date(dateString).getFullYear();
    const isoDate = new Date(`${dateString}T12:00:00Z`).toISOString();
    setCompletedDate(isoDate);
    setCompletedYear(year);
    saveGameUpdates({ completed_date: isoDate, completed_year: year });
  };

  const handleTogglePlatform = (platform: string) => {
    if (!platform) return;
    const currentPlats = platforms || [];
    const exists = currentPlats.some((p) => p.toLowerCase() === platform.toLowerCase());
    const updated = exists
      ? currentPlats.filter((p) => p.toLowerCase() !== platform.toLowerCase())
      : [...currentPlats, platform];
    setPlatforms(updated);
    saveGameUpdates({ platforms: updated });
  };

  const handleSetPrimaryPlatform = (platform: string) => {
    if (!platform) return;
    const filtered = (platforms || []).filter(
      (p) => p.toLowerCase() !== platform.toLowerCase()
    );
    const updated = [platform, ...filtered];
    setPlatforms(updated);
    saveGameUpdates({ platforms: updated });
  };

  const handleMilestoneClick = (milestone: GameStoryProgress) => {
    setStoryProgress(milestone);
    saveGameUpdates({ story_progress: milestone });
  };

  const handleSaveProgressNote = () => {
    const trimmed = progressNoteDraft.slice(0, 140).trim();
    const nowIso = new Date().toISOString();
    setProgressNote(trimmed);
    setNoteUpdatedAt(nowIso);
    setIsEditingProgressNote(false);
    saveGameUpdates({
      progress_note: trimmed,
      note_updated_at: nowIso,
    });
  };

  const handleMoveToLibraryChoice = (choice: 'playing' | 'backlog' | 'completed') => {
    const nowIso = new Date().toISOString();

    let newStatus: PlayStatus = 'notStarted';
    let newIsBacklog = false;
    let newCompletedYear: number | null = null;
    let newCompletedDate: string | null = null;
    let newLastPlayed: string | null = null;
    let newStoryProg: GameStoryProgress | null = 'justStarted';

    if (choice === 'playing') {
      newStatus = 'playing';
      newLastPlayed = nowIso;
    } else if (choice === 'backlog') {
      newStatus = 'notStarted';
      newIsBacklog = true;
    } else if (choice === 'completed') {
      newStatus = 'completed';
      newCompletedYear = displayReleaseYear ?? null;
      newCompletedDate = null;
      newStoryProg = 'completed';
    }

    const updates: Partial<Game> = {
      is_owned: true,
      status: newStatus,
      is_backlog: newIsBacklog,
      completed_year: newCompletedYear,
      completed_date: newCompletedDate,
      last_played_date: newLastPlayed,
      story_progress: newStoryProg,
      cover_url: displayCoverUrl || game.cover_url,
      genres: displayGenres,
      platforms: displayPlatforms,
    };

    setStatus(newStatus);
    setIsBacklog(newIsBacklog);
    setCompletedYear(newCompletedYear);
    setCompletedDate(newCompletedDate);
    setStoryProgress(newStoryProg);

    if (isPreview) {
      const fullGame: Game = { ...game, ...updates };
      if (onAddGame) {
        onAddGame(fullGame);
      } else if (onUpdateGame) {
        onUpdateGame(fullGame);
      }
    } else {
      saveGameUpdates(updates);
    }
    setShowMovePicker(false);
  };

  const handleMoveToWishlist = () => {
    setStatus('notStarted');
    setIsBacklog(false);
    setStoryProgress(null);
    setCompletedYear(null);
    setCompletedDate(null);
    saveGameUpdates({
      is_owned: false,
      is_backlog: false,
      status: 'notStarted',
      story_progress: null,
      completed_year: null,
      completed_date: null,
    });
    if (isTargetGoal && onToggleTargetGoal) {
      onToggleTargetGoal(effectiveGame.id);
    }
  };

  const handleAddToWishlist = () => {
    const wishlistGame: Game = {
      ...game,
      cover_url: displayCoverUrl || game.cover_url,
      genres: displayGenres,
      platforms: displayPlatforms,
      is_owned: false,
      is_backlog: false,
      status: 'notStarted',
    };
    setStatus('notStarted');
    setIsBacklog(false);
    if (onAddGame) {
      onAddGame(wishlistGame);
    } else if (onUpdateGame) {
      onUpdateGame(wishlistGame);
    }
  };

  const handleDelete = async () => {
    if (isPreview) {
      onClose();
      return;
    }
    setIsDeleting(true);
    setDeleteError(null);
    try {
      const pairedUserId =
        typeof window !== 'undefined' ? localStorage.getItem('gameshelf_paired_user_id') : null;
      if (pairedUserId) {
        const { error } = await supabase
          .from('user_games')
          .delete()
          .eq('id', effectiveGame.id)
          .eq('user_id', pairedUserId);
        if (error) {
          console.error('Failed to delete game from Supabase:', error);
          setDeleteError('Kunde inte ta bort spelet från molnet. Kontrollera anslutningen och försök igen.');
          return;
        }
      }
      if (onDeleteGame) onDeleteGame(effectiveGame.id);
      onClose();
    } catch (err) {
      console.error('Failed to delete game:', err);
      setDeleteError('Kunde inte ta bort spelet från molnet. Försök igen.');
    } finally {
      setIsDeleting(false);
    }
  };

  const handleSelectSimilarGame = (sg: {
    id: number;
    title: string;
    coverUrl?: string | null;
    releaseYear?: number | null;
    rating?: number | null;
  }) => {
    const inLib = libraryGames?.find(
      (g) =>
        (sg.id && g.igdb_id === sg.id) ||
        (sg.title && g.title.toLowerCase() === sg.title.toLowerCase())
    );
    const targetGame: Game = inLib || {
      id: `igdb_${sg.id}`,
      title: sg.title,
      cover_url: sg.coverUrl || undefined,
      release_year: sg.releaseYear || undefined,
      genres: [],
      platforms: [],
      developers: [],
      igdb_id: sg.id,
      igdb_rating: sg.rating ?? null,
      status: 'notStarted',
      is_owned: false,
      is_backlog: false,
      play_types: inferPlayTypes({ title: sg.title, genres: [] }),
      todos: [],
      notes: '',
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };

    // Markera som intern navigering så navHistory inte rensas när onSelectGame propagerar tillbaka
    internalNavTargetIdRef.current = targetGame.id;
    setNavHistory((prev) => [...prev, effectiveGame]);
    setActiveGame(targetGame);
    onSelectGame?.(targetGame);
  };

  const handleBack = () => {
    if (navHistory.length > 0) {
      const prev = navHistory[navHistory.length - 1];
      internalNavTargetIdRef.current = prev.id;
      setNavHistory((h) => h.slice(0, -1));
      setActiveGame(prev);
      onSelectGame?.(prev);
    } else {
      onClose();
    }
  };

  const handleSaveNotes = () => {
    saveGameUpdates({ notes });
    setNotesSaved(true);
    setTimeout(() => setNotesSaved(false), 1800);
  };

  const gameBelongsToCollections = useMemo(() => {
    return collections.filter(
      (c) =>
        c.game_ids?.includes(effectiveGame.id) ||
        (effectiveGame.igdb_id && c.game_ids?.includes(String(effectiveGame.igdb_id)))
    );
  }, [collections, effectiveGame.id, effectiveGame.igdb_id]);

  const playerRating: number | null = useMemo(() => {
    if (remoteDetails?.rating) return Math.round(remoteDetails.rating);
    if (remoteDetails?.totalRating) return Math.round(remoteDetails.totalRating);
    if (game?.igdb_rating !== null && game?.igdb_rating !== undefined) {
      const r = Number(game.igdb_rating);
      if (r > 10) return Math.round(r);
      if (r <= 5.0 && r > 0) return Math.round(r * 20);
      return Math.round(r * 10);
    }
    return null;
  }, [remoteDetails?.rating, remoteDetails?.totalRating, game?.igdb_rating]);

  const criticRating: number | null = useMemo(() => {
    if (remoteDetails?.aggregatedRating) return Math.round(remoteDetails.aggregatedRating);
    return null;
  }, [remoteDetails?.aggregatedRating]);

  const mainHours = remoteDetails?.timeToBeat?.mainStory || 0;
  const extraHours = remoteDetails?.timeToBeat?.mainExtra || 0;
  const compHours = remoteDetails?.timeToBeat?.completionist || 0;
  const hasHLTB = mainHours > 0 || extraHours > 0 || compHours > 0;

  const activeMilestoneIndex = STORY_MILESTONES.findIndex((m) => m.id === storyProgress);

  return (
    <div
      className="fixed inset-0 z-[80] flex items-center justify-center p-0 sm:p-4 md:p-6 bg-black/85 backdrop-blur-md overflow-hidden"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      {/* Huvudcontainer: Fast toppbar + EN enda enhetlig scrollyta */}
      <div className="relative bg-[#0d0e12] sm:border border-white/[0.1] rounded-none sm:rounded-2xl md:rounded-3xl max-w-6xl w-full h-[100dvh] sm:h-auto sm:max-h-[92vh] shadow-[0_30px_100px_rgba(0,0,0,0.85)] flex flex-col overflow-hidden">
        {/* 1. Fast Top Bar (alltid synlig med Tillbaka, titel vid scroll, Fokusmål, Dela, ··· & Stäng) */}
        <GameDetailTopBar
          game={effectiveGame}
          coverUrl={displayCoverUrl}
          showCompactTitle={showCompactTitle}
          isOwned={isOwned}
          isWishlist={isWishlist}
          isTargetGoal={isTargetGoal}
          navHistory={navHistory}
          backLabel={backLabel}
          onBack={handleBack}
          onClose={onClose}
          onToggleTargetGoal={
            onToggleTargetGoal ? () => onToggleTargetGoal(effectiveGame.id) : undefined
          }
          onOpenShare={() => setIsShareModalOpen(true)}
          onMoveToWishlist={handleMoveToWishlist}
          onRequestDelete={() => setShowDeleteConfirm(true)}
        />

        {/* 2. En enda gemensam scrollyta för både Hero och 2-kolumnsinnehållet */}
        <div
          ref={scrollContainerRef}
          onScroll={handleScroll}
          className="flex-1 min-h-0 overflow-y-auto overscroll-contain"
        >
          {/* Stämningsfull Artwork Hero (block-element — kan aldrig klämmas ihop!) */}
          <GameDetailHero
            game={effectiveGame}
            coverUrl={displayCoverUrl}
            displayGenres={displayGenres}
            displayReleaseYear={displayReleaseYear}
            remoteDetails={remoteDetails}
            steamData={steamData}
            metacriticData={metacriticData}
            playerRating={playerRating}
            criticRating={criticRating}
            userRating={rating}
            playTypes={playTypes}
            toplistBadge={toplistBadge}
            onOpenRatings={() => setShowRatingsModal(true)}
            onOpenCoverLightbox={() => {
              if (displayCoverUrl) {
                setLightboxState({
                  images: [{ url: displayCoverUrl, caption: effectiveGame.title }],
                  index: 0,
                });
              }
            }}
            onOpenCompany={onOpenCompany}
          />

          {/* Tvåkolumns Editorial Body — båda kolumnerna scrollar naturligt ihop */}
          <div className="px-4 sm:px-7 py-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* VÄNSTER HUVUDKOLUMN (8 kolumner på desktop) */}
            <div className="lg:col-span-8 space-y-6 order-2 lg:order-1 min-w-0">
              {/* Nedräkning för kommande spel */}
              <ReleaseCountdownBanner
                releaseDate={liveReleaseDate}
                releaseYear={displayReleaseYear}
                isInWishlist={isWishlist}
              />

              {/* Aktiv rea & butiker (framträdande när man överväger köp / på önskelista) */}
              {(isPreview || isWishlist) && ((deal && deal.isOnSale) || storeLinks.length > 0) && (
                <div className="space-y-3">
                  {deal && deal.isOnSale && (
                    <div className="p-4 sm:p-5 bg-gradient-to-r from-orange-950/40 via-[#161519] to-[#14161d] border border-orange-500/30 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-lg">
                      <div className="space-y-1.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="inline-flex items-center gap-1.5 text-xs font-bold text-orange-400">
                            <Flame className="w-4 h-4 fill-current text-orange-500" />
                            <span>Aktiv rea hos {deal.storeName}</span>
                          </span>
                          <span className="px-2 py-0.5 rounded-full text-xs font-extrabold bg-orange-500 text-zinc-950">
                            -{Math.round(deal.savingsPercent)}%
                          </span>
                          {deal.isHistoricalLow && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-amber-500/20 text-amber-300 border border-amber-500/30">
                              <Trophy className="w-3 h-3" />
                              <span>Lägsta någonsin</span>
                            </span>
                          )}
                        </div>
                        <div className="flex items-baseline gap-2.5">
                          <span className="text-2xl font-black text-white">
                            ${deal.salePrice.toFixed(2)}
                          </span>
                          <span className="text-xs text-zinc-500 line-through">
                            ${deal.normalPrice.toFixed(2)}
                          </span>
                        </div>
                      </div>

                      {deal.dealURL && (
                        <a
                          href={deal.dealURL}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 bg-orange-500 hover:bg-orange-400 text-zinc-950 rounded-xl text-xs font-bold transition shrink-0"
                        >
                          <span>Visa erbjudande</span>
                          <ExternalLink className="w-3.5 h-3.5" />
                        </a>
                      )}
                    </div>
                  )}

                  {storeLinks.length > 0 && (
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-semibold text-zinc-500 mr-1">Kolla pris:</span>
                      {storeLinks.map((link) => (
                        <a
                          key={link.id}
                          href={link.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border transition cursor-pointer ${link.badgeColor}`}
                        >
                          <span>{link.name}</span>
                          <ExternalLink className="w-3 h-3 opacity-70" />
                        </a>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* Genomspelat-banner (ren, utan duplicerade formulär) */}
              {isOwned && status === 'completed' && (
                <div className="rounded-2xl p-4 sm:p-5 border border-emerald-500/30 bg-gradient-to-br from-emerald-950/30 via-[#14161d] to-[#14161d] space-y-3">
                  <div className="flex items-center gap-3.5">
                    <div className="w-10 h-10 rounded-xl bg-emerald-500/20 border border-emerald-400/40 text-emerald-300 flex items-center justify-center shrink-0">
                      <Trophy className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-sm font-bold text-white">
                        {completedDate && (completedYear || effectiveGame.completed_year)
                          ? `Genomspelat ${new Date(completedDate).toLocaleDateString('sv-SE', {
                              day: 'numeric',
                              month: 'long',
                              year: 'numeric',
                            })}`
                          : completedYear || effectiveGame.completed_year
                          ? `Genomspelat ${completedYear || effectiveGame.completed_year}`
                          : 'Genomspelat · Spelminne'}
                      </div>
                      <div className="text-xs text-zinc-400 mt-0.5">
                        {[
                          platforms[0] ? `Spelade på ${platforms[0]}` : null,
                          todos.length > 0
                            ? `${todos.filter((t) => t.isDone).length}/${todos.length} uppdrag klara`
                            : null,
                        ]
                          .filter(Boolean)
                          .join(' · ') || 'Justeras i sidopanelen till höger'}
                      </div>
                    </div>
                  </div>

                  {notes && (
                    <p className="text-xs sm:text-sm text-zinc-300 italic border-t border-white/[0.06] pt-3">
                      “{notes}”
                    </p>
                  )}
                </div>
              )}

              {/* Ditt Spelframsteg (Milstolpe-stepper + Lägesanteckning) */}
              {isOwned && (
                <section className="bg-[#14161d] border border-white/[0.08] rounded-2xl p-4 sm:p-5 space-y-5">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-xs font-bold text-zinc-400 uppercase tracking-wider inline-flex items-center gap-2">
                      <Timer className="w-3.5 h-3.5 text-brand-red" />
                      <span>Ditt spelframsteg</span>
                    </h3>
                    {noteUpdatedAt && (
                      <span className="text-xs text-zinc-500">
                        Uppdaterad {formatRelativeTime(noteUpdatedAt)}
                      </span>
                    )}
                  </div>

                  {/* Milstolpe-stepper */}
                  <div className="space-y-2">
                    <div className="text-xs font-medium text-zinc-400">Var är du i spelet?</div>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      {STORY_MILESTONES.map((m, idx) => {
                        const isSelected = storyProgress === m.id;
                        const isPast = activeMilestoneIndex !== -1 && idx < activeMilestoneIndex;
                        return (
                          <button
                            key={m.id}
                            type="button"
                            onClick={() => handleMilestoneClick(m.id)}
                            className={`py-2.5 px-3 rounded-xl text-xs font-semibold transition cursor-pointer border text-center ${
                              isSelected
                                ? m.id === 'completed'
                                  ? 'bg-emerald-600 text-white border-emerald-500 shadow-md shadow-emerald-950/60'
                                  : 'bg-brand-red text-white border-brand-red shadow-md shadow-brand-red/25'
                                : isPast
                                ? 'bg-white/[0.08] text-zinc-200 border-white/15 hover:bg-white/[0.12]'
                                : 'bg-[#0d0e12] text-zinc-400 border-white/[0.07] hover:bg-white/[0.05] hover:text-zinc-200'
                            }`}
                          >
                            <span className="hidden sm:inline">{m.label}</span>
                            <span className="sm:hidden">{m.shortLabel}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Lägesanteckning */}
                  <div className="space-y-2">
                    <div className="text-xs font-medium text-zinc-400">Lägesanteckning</div>

                    {isEditingProgressNote ? (
                      <div className="space-y-2">
                        <textarea
                          value={progressNoteDraft}
                          onChange={(e) => setProgressNoteDraft(e.target.value.slice(0, 140))}
                          placeholder="T.ex. På väg till Skellige, nivå 24..."
                          rows={3}
                          className="w-full bg-[#0d0e12] border border-white/15 rounded-xl p-3 text-xs sm:text-sm text-white placeholder-zinc-500 focus:outline-none focus:border-brand-red"
                          autoFocus
                        />
                        <div className="flex items-center justify-between">
                          <span className="text-xs text-zinc-500">
                            {progressNoteDraft.length}/140
                          </span>
                          <div className="flex gap-2">
                            <button
                              type="button"
                              onClick={() => setIsEditingProgressNote(false)}
                              className="px-3 py-1.5 bg-white/5 hover:bg-white/10 text-zinc-300 rounded-lg text-xs font-medium transition cursor-pointer"
                            >
                              Avbryt
                            </button>
                            <button
                              type="button"
                              onClick={handleSaveProgressNote}
                              className="px-3.5 py-1.5 bg-brand-red hover:bg-brand-redPressed text-white text-xs font-bold rounded-lg transition cursor-pointer"
                            >
                              Spara
                            </button>
                          </div>
                        </div>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setProgressNoteDraft(progressNote);
                          setIsEditingProgressNote(true);
                        }}
                        className="w-full p-3.5 bg-[#0d0e12] hover:bg-white/[0.03] border border-white/[0.07] hover:border-white/15 rounded-xl text-left transition flex items-start gap-2.5 cursor-pointer group"
                      >
                        <Pencil className="w-3.5 h-3.5 text-brand-red shrink-0 mt-0.5" />
                        {progressNote ? (
                          <span className="text-xs sm:text-sm text-zinc-200 leading-relaxed">
                            {progressNote}
                          </span>
                        ) : (
                          <span className="text-xs text-zinc-500 group-hover:text-zinc-400">
                            Lägg till en lägesanteckning (t.ex. kapitel, quest, mål)...
                          </span>
                        )}
                      </button>
                    )}
                  </div>
                </section>
              )}

              {/* Kapitel & Uppdrag */}
              {isOwned && (
                <GameWalkthroughSection
                  game={{ ...effectiveGame, todos }}
                  onUpdateTodos={(updatedTodos) => {
                    setTodos(updatedTodos);

                    const updates: Partial<Game> = { todos: updatedTodos };
                    if (updatedTodos.length === 0) {
                      setProgressNote('');
                      updates.progress_note = null;
                    } else if (status === 'playing') {
                      const doneNum = updatedTodos.filter((t) => t.isDone).length;
                      const ratio = doneNum / updatedTodos.length;
                      let nextProg: GameStoryProgress = 'justStarted';
                      if (doneNum === updatedTodos.length) {
                        nextProg = 'completed';
                      } else if (ratio >= 0.75) {
                        nextProg = 'nearEnd';
                      } else if (ratio >= 0.25) {
                        nextProg = 'midway';
                      }
                      setStoryProgress(nextProg);
                      updates.story_progress = nextProg;

                      const nextTask = updatedTodos.find((t) => !t.isDone);
                      const nextNote = nextTask ? nextTask.title : 'Alla uppdrag klara';
                      const nowIso = new Date().toISOString();
                      setProgressNote(nextNote);
                      setNoteUpdatedAt(nowIso);
                      updates.progress_note = nextNote;
                      updates.note_updated_at = nowIso;
                    }

                    saveGameUpdates(updates);
                  }}
                  onUpdateStoryProgress={(progress) => {
                    setStoryProgress(progress);
                    saveGameUpdates({ story_progress: progress });
                  }}
                />
              )}

              {/* Egna anteckningar */}
              {isOwned && (
                <section className="bg-[#14161d] border border-white/[0.08] rounded-2xl p-4 sm:p-5 space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-bold text-zinc-400 uppercase tracking-wider inline-flex items-center gap-2">
                      <BookOpen className="w-3.5 h-3.5 text-brand-red" />
                      <span>Egna anteckningar</span>
                    </h3>
                    {notesSaved && (
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-400">
                        <Check className="w-3.5 h-3.5" />
                        <span>Sparad</span>
                      </span>
                    )}
                  </div>

                  <textarea
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    onBlur={handleSaveNotes}
                    placeholder="Skriv dina tankar om spelet, builds, minnen..."
                    rows={3}
                    className="w-full bg-[#0d0e12] border border-white/[0.08] focus:border-brand-red rounded-xl p-3.5 text-xs sm:text-sm text-zinc-100 placeholder-zinc-600 focus:outline-none transition resize-y"
                  />
                </section>
              )}

              {/* Om spelet, Media, Trailers, Steam-recensioner & Liknande spel */}
              <GameMediaAndInfo
                key={effectiveGame.id}
                game={effectiveGame}
                remoteDetails={remoteDetails}
                steamData={steamData}
                isLoadingDetails={isLoadingDetails}
                libraryGames={libraryGames}
                onOpenLightbox={(images, startIndex) =>
                  setLightboxState({ images, index: startIndex })
                }
                onSelectSimilarGame={handleSelectSimilarGame}
              />
            </div>

            {/* HÖGER KONTROLL- & FAKTASPALT (4 kolumner på desktop, överst på mobil) */}
            <div className="lg:col-span-4 order-1 lg:order-2 min-w-0">
              <GameControlSidebar
                game={effectiveGame}
                remoteDetails={remoteDetails}
                liveReleaseDate={liveReleaseDate}
                displayGenres={displayGenres}
                displayPlatforms={displayPlatforms}
                displayReleaseYear={displayReleaseYear}
                isPreview={isPreview}
                isWishlist={isWishlist}
                isOwned={isOwned}
                isMultiplayer={isMultiplayer}
                status={status}
                rating={rating}
                platforms={platforms}
                completedYear={completedYear}
                completedDate={completedDate}
                gameBelongsToCollections={gameBelongsToCollections}
                deal={deal}
                storeLinks={storeLinks}
                mainHours={mainHours}
                extraHours={extraHours}
                compHours={compHours}
                hasHLTB={hasHLTB}
                onStatusChange={handleStatusChange}
                onRatingChange={(val) => {
                  setRating(val);
                  saveGameUpdates({ rating: val });
                }}
                onCompletedYearChange={handleCompletedYearChange}
                onCompletedDateChange={handleCompletedDateChange}
                onOpenMovePicker={() => setShowMovePicker(true)}
                onQuickCompleted={() => handleMoveToLibraryChoice('completed')}
                onAddToWishlist={handleAddToWishlist}
                onDeleteWishlist={() => setShowDeleteConfirm(true)}
                onOpenPlatformModal={() => setShowPlatformModal(true)}
                onOpenCollectionPicker={() => setShowCollectionPicker(true)}
                onOpenCompany={onOpenCompany}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Sub-modaler */}
      {lightboxState && (
        <LightboxModal
          images={lightboxState.images}
          index={lightboxState.index}
          onChangeIndex={(next) =>
            setLightboxState((prev) => (prev ? { ...prev, index: next } : null))
          }
          onClose={() => setLightboxState(null)}
        />
      )}

      {showMovePicker && (
        <MoveToLibraryModal
          gameTitle={game.title}
          onChoose={handleMoveToLibraryChoice}
          onClose={() => setShowMovePicker(false)}
        />
      )}

      {showCollectionPicker && (
        <CollectionPickerModal
          game={effectiveGame}
          collections={collections}
          newCollectionName={newCollectionName}
          isCreatingCollection={isCreatingCollection}
          onChangeNewName={setNewCollectionName}
          onSetIsCreating={setIsCreatingCollection}
          onToggleCollection={onToggleCollection}
          onCreateCollection={onCreateCollection}
          onClose={() => setShowCollectionPicker(false)}
        />
      )}

      {showPlatformModal && (
        <PlatformPickerModal
          status={status}
          platforms={platforms}
          availablePlatformChoices={availablePlatformChoices}
          onTogglePlatform={handleTogglePlatform}
          onSetPrimaryPlatform={handleSetPrimaryPlatform}
          onClose={() => setShowPlatformModal(false)}
        />
      )}

      {showRatingsModal && (
        <RatingsDetailModal
          game={effectiveGame}
          metacriticData={metacriticData}
          steamData={steamData}
          remoteDetails={remoteDetails}
          playerRating={playerRating}
          criticRating={criticRating}
          userRating={rating}
          onClose={() => setShowRatingsModal(false)}
        />
      )}

      {showDeleteConfirm && (
        <DeleteConfirmModal
          gameTitle={game.title}
          isWishlist={isWishlist}
          isDeleting={isDeleting}
          errorMessage={deleteError}
          onConfirm={handleDelete}
          onClose={() => {
            if (isDeleting) return;
            setDeleteError(null);
            setShowDeleteConfirm(false);
          }}
        />
      )}

      <GameShareModal
        game={{ ...effectiveGame, cover_url: displayCoverUrl || effectiveGame.cover_url }}
        isOpen={isShareModalOpen}
        onClose={() => setIsShareModalOpen(false)}
      />
    </div>
  );
}
