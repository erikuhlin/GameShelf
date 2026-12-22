'use client';

import React from 'react';
import { Game } from '@/types/game';
import { UserProfile } from '@/types/profile';
import { AVATAR_PRESETS } from '@/lib/profileStore';
import { getStatusDisplayTitle, isMultiplayerOrOngoing } from '@/lib/statusHelper';
import { normalizeIgdbRating } from '@/lib/supabase';
import { StatusBadge } from '../StatusBadge';
import { ToplistView } from '../ToplistView';
import { NewsImage } from './NewsImage';
import {
  Sparkles,
  Flame,
  Calendar,
  Newspaper,
  Trophy,
  Layers,
  Target,
  Search,
  Star,
  Clock,
  Gamepad,
  ArrowRight,
  Plus,
  Check,
  Bookmark,
  BookmarkCheck,
  Heart,
  ExternalLink,
  Hourglass,
} from 'lucide-react';
import {
  DiscoverTab,
  NewsItem,
  FocusOrPlayingItem,
  GENRE_LIST,
  getPrimaryGenre,
  getBadgeStyle,
  cleanArticleTitle,
  getReleaseCountdown,
  toReleaseMs,
} from './types';

interface DiscoverOverviewProps {
  games: Game[];
  isLoggedIn: boolean;
  userProfile?: UserProfile;
  completedGamesCount: number;
  annualGoal: number;
  goalProgressPct: number;
  targetGames: Game[];
  completedTargetCount: number;
  currentlyPlaying: Game[];
  activeFocusAndPlayingGames: FocusOrPlayingItem[];
  nextWishlistRelease: Game | null;
  nextWishlistDays: number | null;
  trendingGames: Game[];
  trendingSort: 'popularity' | 'rating' | 'newest';
  onTrendingSortChange: (sort: 'popularity' | 'rating' | 'newest') => void;
  onRetryTrending: () => void;
  upcomingGames: Game[];
  curatedOverviewNews: NewsItem[];
  savedNewsIds: string[];
  onToggleSaveArticle: (e: React.MouseEvent, id: string) => void;
  findMatchingLibraryGame: (title: string) => Game | undefined;
  isLoadingDiscover: boolean;
  isLoadingNews: boolean;
  onSelectGame: (game: Game) => void;
  onAddGame: (game: Game) => void;
  onOpenGoalModal: () => void;
  onOpenLoginModal?: () => void;
  onOpenSearchWithQuery?: (query: string) => void;
  onNavigateTab: (tab: DiscoverTab) => void;
  onSelectGenreAndNavigate: (genreId: string) => void;
}

export function DiscoverOverview({
  games,
  isLoggedIn,
  userProfile,
  completedGamesCount,
  annualGoal,
  goalProgressPct,
  targetGames,
  completedTargetCount,
  currentlyPlaying,
  activeFocusAndPlayingGames,
  nextWishlistRelease,
  nextWishlistDays,
  trendingGames,
  trendingSort,
  onTrendingSortChange,
  onRetryTrending,
  upcomingGames,
  curatedOverviewNews,
  savedNewsIds,
  onToggleSaveArticle,
  findMatchingLibraryGame,
  isLoadingDiscover,
  isLoadingNews,
  onSelectGame,
  onAddGame,
  onOpenGoalModal,
  onOpenLoginModal,
  onOpenSearchWithQuery,
  onNavigateTab,
  onSelectGenreAndNavigate,
}: DiscoverOverviewProps) {
  const currentYear = new Date().getFullYear();

  const avatarPreset = userProfile?.avatarType?.startsWith('preset:')
    ? AVATAR_PRESETS.find((p) => p.id === userProfile.avatarType)
    : null;

  const isGameInLibrary = (igdbId?: number | string | null, title?: string) => {
    return games.some(
      (g) =>
        (igdbId && g.igdb_id === Number(igdbId)) ||
        (title && g.title.toLowerCase() === title.toLowerCase())
    );
  };

  const getMatchingGame = (igdbId?: number | string | null, title?: string) => {
    return games.find(
      (g) =>
        (igdbId && g.igdb_id === Number(igdbId)) ||
        (title && g.title.toLowerCase() === title.toLowerCase())
    );
  };

  const leadStory = curatedOverviewNews[0] || null;
  const secondaryStories = curatedOverviewNews.slice(1, 4);
  const previewUpcoming = upcomingGames.slice(0, 4);

  return (
    <div className="space-y-10 animate-in fade-in duration-200">
      {/* 1. Personlig topp (Inloggad) eller Välkomsthälsning (Utloggad) */}
      {!isLoggedIn ? (
        <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-zinc-900 via-zinc-950 to-[#0d0e12] border border-white/[0.08] p-6 sm:p-7">
          <div className="absolute -top-24 -right-24 w-72 h-72 bg-brand-red/10 rounded-full blur-3xl pointer-events-none" />
          <div className="relative z-10 max-w-2xl space-y-4">
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-rose-300">
              <Sparkles className="w-3.5 h-3.5 text-brand-red" />
              <span>Gameshelf</span>
            </div>

            <div className="space-y-2">
              <h1 className="text-2xl sm:text-3xl font-bold text-white tracking-tight leading-tight">
                Upptäck ditt nästa spel och håll koll på din hylla.
              </h1>
              <p className="text-sm text-zinc-400 leading-relaxed">
                Följ nyheter, releasekalender och topplistor — eller synka hela ditt spelbibliotek sömlöst med iPhone-appen.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              {onOpenLoginModal && (
                <button
                  type="button"
                  onClick={onOpenLoginModal}
                  className="flex items-center gap-2 px-4 py-2 rounded-xl bg-brand-red hover:bg-brand-redPressed text-white text-xs sm:text-sm font-semibold transition cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Skapa gratis konto</span>
                </button>
              )}

              {onOpenSearchWithQuery && (
                <button
                  type="button"
                  onClick={() => onOpenSearchWithQuery('')}
                  className="flex items-center gap-2 px-4 py-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-zinc-200 text-xs sm:text-sm font-medium border border-white/[0.08] transition cursor-pointer"
                >
                  <Search className="w-3.5 h-3.5 text-zinc-400" />
                  <span>Sök spel (⌘K)</span>
                </button>
              )}

              {onOpenLoginModal && (
                <button
                  type="button"
                  onClick={onOpenLoginModal}
                  className="text-xs sm:text-sm text-zinc-400 hover:text-white px-2.5 py-2 font-medium transition cursor-pointer"
                >
                  Logga in
                </button>
              )}
            </div>

            {games.length > 0 && (
              <div className="px-3.5 py-2.5 rounded-xl bg-amber-500/[0.08] border border-amber-500/20 text-xs text-amber-300 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <span>
                  <strong className="font-semibold">Gästläge aktivt:</strong> Du har {games.length}{' '}
                  {games.length === 1 ? 'spel sparat' : 'spel sparade'} lokalt i webbläsaren.
                </span>
                {onOpenLoginModal && (
                  <button
                    type="button"
                    onClick={onOpenLoginModal}
                    className="font-semibold underline text-amber-200 hover:text-white transition whitespace-nowrap self-start sm:self-auto cursor-pointer"
                  >
                    Spara permanent →
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          {/* Samlad hälsningsrad + inline Spelmål */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3.5 min-w-0">
              <div className="w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 overflow-hidden border border-white/[0.08] bg-zinc-900">
                {userProfile?.avatarCustomImage ? (
                  <img
                    src={userProfile.avatarCustomImage}
                    alt="Avatar"
                    className="w-full h-full object-cover"
                  />
                ) : avatarPreset ? (
                  <div
                    className="w-full h-full flex items-center justify-center text-xl"
                    style={{
                      background: `linear-gradient(135deg, ${avatarPreset.gradientColors[0]}, ${avatarPreset.gradientColors[1]})`,
                    }}
                  >
                    <span>{avatarPreset.icon}</span>
                  </div>
                ) : (
                  <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-brand-red to-rose-700 text-white font-bold text-base">
                    {userProfile?.username ? userProfile.username.charAt(0).toUpperCase() : 'G'}
                  </div>
                )}
              </div>

              <div className="min-w-0">
                <h2 className="text-xl sm:text-2xl font-bold text-white tracking-tight truncate">
                  Hej {userProfile?.username || 'Gamer'}
                </h2>
                <p className="text-xs sm:text-sm text-zinc-400">
                  Ditt spelande, nyheter och kommande släpp
                </p>
              </div>
            </div>

            {/* Kompakt klickbart Spelmål */}
            <button
              type="button"
              onClick={onOpenGoalModal}
              className="self-start sm:self-auto bg-zinc-900/75 hover:bg-zinc-900 border border-white/[0.08] hover:border-amber-500/35 rounded-2xl px-4 py-2.5 flex items-center gap-3.5 transition cursor-pointer"
              title={`Spelmål ${currentYear}: ${completedGamesCount} av ${annualGoal} klara`}
            >
              <div className="flex items-center gap-2 shrink-0">
                <Trophy className="w-4 h-4 text-amber-400" />
                <span className="text-xs font-semibold text-zinc-200 whitespace-nowrap">
                  Spelmål {currentYear}
                </span>
              </div>

              <div className="w-24 h-1.5 rounded-full bg-zinc-800 overflow-hidden shrink-0">
                <div
                  className={`h-full rounded-full transition-all duration-500 ${
                    completedGamesCount >= annualGoal ? 'bg-emerald-400' : 'bg-amber-400'
                  }`}
                  style={{ width: `${goalProgressPct}%` }}
                />
              </div>

              <div className="flex items-center gap-1.5 text-xs tabular-nums shrink-0">
                <span className="font-semibold text-white">
                  {completedGamesCount}/{annualGoal}
                </span>
                <span className="text-zinc-500">({goalProgressPct}%)</span>
              </div>
            </button>
          </div>

          {/* Spelar nu & fokusmål */}
          {activeFocusAndPlayingGames.length > 0 && (
            <div className="space-y-3 pt-1">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2 min-w-0">
                  <h3 className="text-sm font-semibold text-white tracking-tight">
                    {targetGames.length > 0 && currentlyPlaying.length > 0
                      ? 'Spelar nu & fokusmål'
                      : targetGames.length > 0
                      ? 'Aktiva fokusmål'
                      : 'Spelar just nu'}
                  </h3>
                  <span className="px-1.5 py-0.5 rounded-md text-[11px] font-medium bg-white/[0.06] text-zinc-400 tabular-nums">
                    {activeFocusAndPlayingGames.length}
                  </span>
                  {targetGames.length > 0 && (
                    <span className="hidden sm:inline text-xs text-zinc-500">
                      · {completedTargetCount}/{targetGames.length} mål klara
                    </span>
                  )}
                </div>

                <button
                  type="button"
                  onClick={onOpenGoalModal}
                  className="text-xs font-medium text-zinc-400 hover:text-white transition cursor-pointer shrink-0"
                >
                  Hantera mål →
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {activeFocusAndPlayingGames.map(({ game, isTarget, isPlaying }) => {
                  const isDone = game.status === 'completed' || (game.status as string) === 'Klar';
                  const totalTodos = game.todos?.length || 0;
                  const doneTodos = game.todos?.filter((t) => t.isDone).length || 0;

                  return (
                    <div
                      key={game.id}
                      onClick={() => onSelectGame(game)}
                      className={`group rounded-2xl p-3 flex items-center gap-3 cursor-pointer transition border ${
                        isDone
                          ? 'bg-emerald-950/15 border-emerald-500/25 hover:border-emerald-500/45'
                          : isTarget
                          ? 'bg-zinc-900/70 border-amber-500/20 hover:border-amber-500/40 hover:bg-zinc-900'
                          : 'bg-zinc-900/60 border-white/[0.07] hover:border-white/[0.15] hover:bg-zinc-900'
                      }`}
                    >
                      <div className="w-12 h-16 rounded-xl overflow-hidden bg-zinc-950 shrink-0 relative border border-white/[0.07]">
                        {game.cover_url ? (
                          <img
                            src={game.cover_url}
                            alt={game.title}
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                            loading="lazy"
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center text-zinc-600">
                            <Gamepad className="w-5 h-5" />
                          </div>
                        )}
                      </div>

                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          {isTarget && (
                            <span className="inline-flex items-center gap-1 text-[10px] font-semibold px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-300 border border-amber-500/25">
                              <Target className="w-2.5 h-2.5" />
                              <span>Mål</span>
                            </span>
                          )}
                          {isPlaying && !isDone && (
                            <span className="inline-flex items-center gap-1 text-[10px] font-semibold px-1.5 py-0.5 rounded bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                              <span>Spelar nu</span>
                            </span>
                          )}
                          {isDone ? (
                            <span className="inline-flex items-center gap-1 text-[10px] font-semibold px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-300 border border-emerald-500/25">
                              <Check className="w-2.5 h-2.5" />
                              <span>Klarat</span>
                            </span>
                          ) : !isPlaying ? (
                            <StatusBadge game={game} />
                          ) : null}
                        </div>

                        <h4 className="text-sm font-semibold text-white line-clamp-1 leading-snug group-hover:text-zinc-100">
                          {game.title}
                        </h4>

                        <div className="flex items-center gap-2 text-[11px] text-zinc-400 truncate">
                          <span className="truncate">{game.platforms?.[0] || 'Aktivt spel'}</span>
                          {game.rating ? (
                            <span className="inline-flex items-center gap-1 text-amber-400 font-medium shrink-0 tabular-nums">
                              <Star className="w-3 h-3 fill-amber-400 text-amber-400" />
                              {game.rating}
                            </span>
                          ) : game.hours_played ? (
                            <span className="inline-flex items-center gap-1 text-zinc-400 shrink-0 tabular-nums">
                              <Clock className="w-3 h-3" />
                              {game.hours_played}h
                            </span>
                          ) : null}
                        </div>

                        {isTarget && totalTodos > 0 && (
                          <div className="pt-0.5 space-y-1">
                            <div className="w-full h-1 rounded-full bg-zinc-800 overflow-hidden">
                              <div
                                className="h-full bg-amber-400 rounded-full transition-all duration-300"
                                style={{ width: `${Math.round((doneTodos / totalTodos) * 100)}%` }}
                              />
                            </div>
                          </div>
                        )}
                      </div>

                      <ArrowRight className="w-4 h-4 text-zinc-600 group-hover:text-zinc-300 group-hover:translate-x-0.5 transition shrink-0" />
                    </div>
                  );
                })}

                {targetGames.length > 0 && targetGames.length < 3 && (
                  <button
                    type="button"
                    onClick={onOpenGoalModal}
                    className="rounded-2xl p-3 flex items-center justify-center gap-3 cursor-pointer transition border border-dashed border-white/[0.1] hover:border-amber-500/40 bg-zinc-900/30 hover:bg-zinc-900/60 min-h-[88px]"
                  >
                    <div className="w-9 h-9 rounded-xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-400 shrink-0">
                      <Plus className="w-4 h-4" />
                    </div>
                    <div className="text-left">
                      <span className="text-xs font-semibold text-zinc-200 block">
                        Lägg till fokusmål
                      </span>
                      <span className="text-[11px] text-zinc-500 block">
                        {3 - targetGames.length}{' '}
                        {3 - targetGames.length === 1 ? 'plats kvar' : 'platser kvar'}
                      </span>
                    </div>
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Slimmad önskeliste-remsa */}
          {nextWishlistRelease && (
            <div
              onClick={() => onSelectGame(nextWishlistRelease)}
              className="group bg-zinc-900/70 hover:bg-zinc-900 border border-white/[0.08] hover:border-brand-red/40 rounded-2xl px-4 py-3 flex items-center justify-between gap-4 cursor-pointer transition"
            >
              <div className="flex items-center gap-3.5 min-w-0">
                <div className="w-10 h-14 rounded-lg overflow-hidden bg-zinc-950 shrink-0 border border-white/[0.08]">
                  {nextWishlistRelease.cover_url ? (
                    <img
                      src={nextWishlistRelease.cover_url}
                      alt={nextWishlistRelease.title}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center">
                      <Gamepad className="w-4 h-4 text-zinc-600" />
                    </div>
                  )}
                </div>

                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 text-[11px] font-semibold text-rose-400">
                    <Hourglass className="w-3 h-3" />
                    <span>Nästa i önskelistan</span>
                  </div>
                  <p className="text-sm font-semibold text-white truncate mt-0.5">
                    {nextWishlistRelease.title}
                  </p>
                  <p className="text-xs text-zinc-400 truncate">
                    {(() => {
                      const ms = toReleaseMs(nextWishlistRelease.first_release_date);
                      return ms
                        ? new Date(ms).toLocaleDateString('sv-SE', {
                            year: 'numeric',
                            month: 'short',
                            day: 'numeric',
                          })
                        : nextWishlistRelease.release_year || 'Kommande';
                    })()}
                    {nextWishlistRelease.platforms?.[0]
                      ? ` · ${nextWishlistRelease.platforms[0]}`
                      : ''}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-3 shrink-0">
                {nextWishlistDays !== null ? (
                  <span className="px-2.5 py-1 rounded-lg bg-brand-red/15 border border-brand-red/30 text-rose-300 text-xs font-semibold tabular-nums">
                    {nextWishlistDays === 0
                      ? 'Idag'
                      : `${nextWishlistDays} ${nextWishlistDays === 1 ? 'dag' : 'dagar'}`}
                  </span>
                ) : nextWishlistRelease.release_year ? (
                  <span className="px-2.5 py-1 rounded-lg bg-white/[0.06] text-zinc-300 text-xs font-semibold tabular-nums">
                    {nextWishlistRelease.release_year}
                  </span>
                ) : null}
                <ArrowRight className="w-4 h-4 text-zinc-500 group-hover:text-white group-hover:translate-x-0.5 transition" />
              </div>
            </div>
          )}
        </div>
      )}

      {/* 2. Trendar just nu */}
      <section className="space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <Flame className="w-4 h-4 text-brand-red shrink-0" />
              <h3 className="text-base font-bold text-white tracking-tight">Trendar just nu</h3>
            </div>
            <p className="text-xs text-zinc-400 mt-0.5">Mest omtalade spelen just nu</p>
          </div>

          <select
            value={trendingSort}
            onChange={(e) =>
              onTrendingSortChange(e.target.value as 'popularity' | 'rating' | 'newest')
            }
            className="bg-zinc-900/75 border border-white/[0.08] hover:border-white/[0.16] text-zinc-200 text-xs rounded-lg px-2.5 py-1.5 focus:outline-none focus:border-brand-red cursor-pointer font-medium transition"
          >
            <option value="popularity">Mest omtalade</option>
            <option value="rating">Högst betyg</option>
            <option value="newest">Senast släppta</option>
          </select>
        </div>

        {isLoadingDiscover && trendingGames.length === 0 ? (
          <div className="flex gap-3.5 overflow-x-auto pb-2 scrollbar-none">
            {[1, 2, 3, 4, 5, 6].map((i) => (
              <div
                key={i}
                className="shrink-0 w-36 sm:w-40 rounded-2xl bg-zinc-900/60 border border-white/[0.07] animate-pulse p-2 space-y-2"
              >
                <div className="w-full aspect-[3/4] rounded-xl bg-zinc-800/60" />
                <div className="w-3/4 h-3 bg-zinc-800 rounded" />
                <div className="w-1/2 h-2.5 bg-zinc-800/60 rounded" />
              </div>
            ))}
          </div>
        ) : trendingGames.length > 0 ? (
          <div className="flex gap-3.5 overflow-x-auto pb-2 scrollbar-thin scrollbar-thumb-zinc-800">
            {trendingGames.map((game, idx) => {
              const inLibrary = isGameInLibrary(game.igdb_id, game.title);
              const rating = normalizeIgdbRating(game.igdb_rating);

              return (
                <div
                  key={game.id}
                  className="shrink-0 w-36 sm:w-40 flex flex-col group bg-zinc-900/60 border border-white/[0.07] hover:border-white/[0.16] rounded-2xl p-2 transition relative"
                >
                  <div
                    className={`absolute top-3.5 left-3.5 z-10 px-1.5 py-0.5 rounded-md text-[10px] font-bold tabular-nums backdrop-blur-md border ${
                      idx === 0
                        ? 'bg-amber-400/90 text-zinc-950 border-amber-300'
                        : idx === 1
                        ? 'bg-zinc-300/90 text-zinc-950 border-white'
                        : idx === 2
                        ? 'bg-amber-700/90 text-white border-amber-500'
                        : 'bg-black/75 text-zinc-200 border-white/10'
                    }`}
                  >
                    #{idx + 1}
                  </div>

                  <div
                    onClick={() => onSelectGame(game)}
                    className="w-full aspect-[3/4] rounded-xl overflow-hidden bg-zinc-950 mb-2 relative cursor-pointer"
                  >
                    {game.cover_url ? (
                      <img
                        src={game.cover_url}
                        alt={game.title}
                        className="w-full h-full object-cover group-hover:scale-105 transition duration-300"
                        loading="lazy"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center">
                        <Gamepad className="w-6 h-6 text-zinc-600" />
                      </div>
                    )}
                    {rating && (
                      <div className="absolute top-1.5 right-1.5 px-1.5 py-0.5 rounded bg-black/75 backdrop-blur-md text-[10px] font-semibold text-amber-300 border border-amber-500/25 flex items-center gap-1 tabular-nums">
                        <Star className="w-2.5 h-2.5 fill-amber-400 text-amber-400" />
                        <span>{rating}</span>
                      </div>
                    )}
                  </div>

                  <h4
                    onClick={() => onSelectGame(game)}
                    className="text-xs font-semibold text-zinc-100 line-clamp-2 leading-snug min-h-[2rem] cursor-pointer hover:text-white transition"
                  >
                    {game.title}
                  </h4>

                  {game.badge_text && (
                    <div
                      className={`my-1 px-1.5 py-0.5 rounded text-[9px] font-bold border truncate text-center ${getBadgeStyle(
                        game.badge_text
                      )}`}
                    >
                      {game.badge_text}
                    </div>
                  )}

                  <span className="text-[10px] text-zinc-400 mt-0.5 truncate block">
                    {game.release_year ? `${game.release_year} · ` : ''}
                    {getPrimaryGenre(game.genres)}
                  </span>

                  <button
                    type="button"
                    onClick={() =>
                      onAddGame({ ...game, is_owned: true, is_backlog: true, status: 'notStarted' })
                    }
                    disabled={inLibrary}
                    className={`mt-2 w-full py-1.5 rounded-xl text-[11px] font-semibold flex items-center justify-center gap-1 transition cursor-pointer ${
                      inLibrary
                        ? 'bg-white/[0.04] text-zinc-400 border border-white/[0.06] cursor-default'
                        : 'bg-zinc-800/90 hover:bg-brand-red text-zinc-200 hover:text-white border border-white/[0.08] hover:border-brand-red'
                    }`}
                  >
                    {inLibrary ? (
                      <>
                        <Check className="w-3 h-3 text-emerald-400" />
                        <span>Sparat</span>
                      </>
                    ) : (
                      <>
                        <Plus className="w-3 h-3" />
                        <span>Lägg till</span>
                      </>
                    )}
                  </button>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="py-8 px-4 rounded-2xl bg-zinc-900/40 border border-dashed border-white/[0.08] text-center space-y-2">
            <p className="text-xs text-zinc-400">Inga trendande spel kunde hämtas just nu.</p>
            <button
              type="button"
              onClick={onRetryTrending}
              className="px-3 py-1.5 rounded-lg bg-zinc-800 text-xs font-semibold text-white hover:bg-zinc-700 transition cursor-pointer"
            >
              Försök igen
            </button>
          </div>
        )}
      </section>

      {/* 3. Spelvärlden idag — Preview */}
      <section className="space-y-4 pt-6 border-t border-white/[0.06]">
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <Newspaper className="w-4 h-4 text-brand-red shrink-0" />
              <h3 className="text-base font-bold text-white tracking-tight">Spelvärlden idag</h3>
            </div>
            <p className="text-xs text-zinc-400 mt-0.5">Utvalda nyheter och recensioner</p>
          </div>

          <button
            type="button"
            onClick={() => onNavigateTab('news')}
            className="text-xs font-semibold text-zinc-300 hover:text-white flex items-center gap-1 transition cursor-pointer shrink-0"
          >
            <span>Alla nyheter</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {isLoadingNews && curatedOverviewNews.length === 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {[1, 2, 3].map((i) => (
              <div
                key={i}
                className="h-56 rounded-2xl bg-zinc-900/60 border border-white/[0.07] animate-pulse"
              />
            ))}
          </div>
        ) : !leadStory ? (
          <div className="py-8 px-4 rounded-2xl bg-zinc-900/40 border border-dashed border-white/[0.08] text-center text-xs text-zinc-400">
            Inga nyheter kunde laddas just nu.
          </div>
        ) : (
          <div className="space-y-4">
            {/* Lead Story */}
            <div className="overflow-hidden rounded-2xl bg-zinc-900/60 border border-white/[0.07] hover:border-white/[0.15] transition group">
              <div className="grid grid-cols-1 lg:grid-cols-12">
                {leadStory.image && (
                  <a
                    href={leadStory.link}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="lg:col-span-6 h-52 sm:h-64 lg:h-full relative overflow-hidden bg-zinc-950 block"
                  >
                    <NewsImage
                      src={leadStory.image}
                      alt={leadStory.title}
                      className="w-full h-full"
                      imgClassName="w-full h-full object-cover group-hover:scale-105 transition duration-500"
                    />
                  </a>
                )}

                <div className={`${leadStory.image ? 'lg:col-span-6' : 'lg:col-span-12'} p-5 sm:p-6 flex flex-col justify-between`}>
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-3">
                      <div className="flex items-center gap-2">
                        <span className="px-2 py-0.5 rounded-md text-[11px] font-semibold bg-brand-red text-white">
                          {leadStory.source}
                        </span>
                        {leadStory.category && (
                          <span
                            className={`px-2 py-0.5 rounded-md text-[11px] font-medium ${
                              leadStory.category === 'Recension'
                                ? 'bg-amber-500/15 text-amber-300 border border-amber-500/30'
                                : 'bg-white/[0.06] text-zinc-300'
                            }`}
                          >
                            {leadStory.category}
                          </span>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={(e) => onToggleSaveArticle(e, leadStory.id)}
                        className="p-1.5 rounded-lg bg-white/[0.05] hover:bg-white/[0.1] text-zinc-400 hover:text-white transition cursor-pointer"
                        title={savedNewsIds.includes(leadStory.id) ? 'Ta bort bokmärke' : 'Spara artikel'}
                      >
                        {savedNewsIds.includes(leadStory.id) ? (
                          <BookmarkCheck className="w-4 h-4 text-emerald-400" />
                        ) : (
                          <Bookmark className="w-4 h-4" />
                        )}
                      </button>
                    </div>

                    {(() => {
                      const matched = findMatchingLibraryGame(leadStory.title);
                      if (!matched) return null;
                      return (
                        <button
                          type="button"
                          onClick={() => onSelectGame(matched)}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-500/10 border border-emerald-500/25 text-emerald-300 text-[11px] font-medium mb-2.5 cursor-pointer hover:bg-emerald-500/20 transition"
                        >
                          <Gamepad className="w-3 h-3" />
                          <span>
                            I ditt bibliotek (
                            {getStatusDisplayTitle(matched.status, isMultiplayerOrOngoing(matched))})
                          </span>
                        </button>
                      );
                    })()}

                    <a href={leadStory.link} target="_blank" rel="noopener noreferrer" className="block">
                      <h4 className="text-lg sm:text-xl font-bold text-white leading-snug group-hover:text-rose-300 transition">
                        {cleanArticleTitle(leadStory.title)}
                      </h4>
                    </a>

                    {leadStory.summary && (
                      <p className="text-xs sm:text-sm text-zinc-400 mt-2.5 line-clamp-2 leading-relaxed">
                        {leadStory.summary}
                      </p>
                    )}
                  </div>

                  <div className="flex items-center justify-between pt-4 mt-4 border-t border-white/[0.06] text-xs">
                    <span className="text-zinc-500">
                      {new Date(leadStory.published).toLocaleDateString('sv-SE', {
                        month: 'short',
                        day: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </span>
                    <a
                      href={leadStory.link}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center gap-1 font-semibold text-rose-400 hover:text-rose-300 transition"
                    >
                      <span>Läs artikel</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>
                </div>
              </div>
            </div>

            {/* 3 Secondary Stories */}
            {secondaryStories.length > 0 && (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                {secondaryStories.map((item) => {
                  const matched = findMatchingLibraryGame(item.title);
                  const isSaved = savedNewsIds.includes(item.id);
                  return (
                    <div
                      key={item.id}
                      className="flex flex-col bg-zinc-900/60 border border-white/[0.07] hover:border-white/[0.15] rounded-2xl overflow-hidden group transition"
                    >
                      {item.image && (
                        <a
                          href={item.link}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="aspect-video w-full overflow-hidden bg-zinc-950 relative block"
                        >
                          <NewsImage
                            src={item.image}
                            alt={item.title}
                            className="w-full h-full"
                            imgClassName="w-full h-full object-cover group-hover:scale-105 transition duration-300"
                          />
                          <span className="absolute top-2 left-2 z-20 px-2 py-0.5 rounded-md bg-black/75 backdrop-blur-md text-[10px] font-semibold text-zinc-200 border border-white/10">
                            {item.source}
                          </span>
                        </a>
                      )}

                      <div className="p-3.5 flex-1 flex flex-col justify-between gap-2">
                        <div className="space-y-1.5">
                          <div className="flex items-center justify-between gap-2 text-[11px] text-zinc-500">
                            <span>
                              {!item.image && `${item.source} · `}
                              {new Date(item.published).toLocaleDateString('sv-SE', {
                                month: 'short',
                                day: 'numeric',
                              })}
                            </span>
                            <button
                              type="button"
                              onClick={(e) => onToggleSaveArticle(e, item.id)}
                              className="p-1 rounded-md text-zinc-500 hover:text-white transition cursor-pointer"
                              title={isSaved ? 'Ta bort bokmärke' : 'Spara artikel'}
                            >
                              {isSaved ? (
                                <BookmarkCheck className="w-3.5 h-3.5 text-emerald-400" />
                              ) : (
                                <Bookmark className="w-3.5 h-3.5" />
                              )}
                            </button>
                          </div>

                          {matched && (
                            <button
                              type="button"
                              onClick={() => onSelectGame(matched)}
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-500/10 border border-emerald-500/25 text-emerald-300 text-[10px] font-medium cursor-pointer hover:bg-emerald-500/20 transition"
                            >
                              <Gamepad className="w-3 h-3" />
                              <span className="truncate">{matched.title}</span>
                            </button>
                          )}

                          <a href={item.link} target="_blank" rel="noopener noreferrer" className="block">
                            <h4 className="text-sm font-semibold text-zinc-100 group-hover:text-rose-300 transition leading-snug line-clamp-2">
                              {cleanArticleTitle(item.title)}
                            </h4>
                          </a>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </section>

      {/* 4. Kommande spelsläpp — Preview */}
      <section className="space-y-4 pt-6 border-t border-white/[0.06]">
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <Calendar className="w-4 h-4 text-brand-red shrink-0" />
              <h3 className="text-base font-bold text-white tracking-tight">Kommande spelsläpp</h3>
            </div>
            <p className="text-xs text-zinc-400 mt-0.5">Mest efterlängtade releaser framöver</p>
          </div>

          <button
            type="button"
            onClick={() => onNavigateTab('calendar')}
            className="text-xs font-semibold text-zinc-300 hover:text-white flex items-center gap-1 transition cursor-pointer shrink-0"
          >
            <span>Hela kalendern</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {isLoadingDiscover && previewUpcoming.length === 0 ? (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {[1, 2, 3, 4].map((i) => (
              <div
                key={i}
                className="rounded-2xl bg-zinc-900/60 border border-white/[0.07] animate-pulse p-3 space-y-2"
              >
                <div className="w-full aspect-[3/4] rounded-xl bg-zinc-800/60" />
                <div className="w-3/4 h-3.5 bg-zinc-800 rounded" />
                <div className="w-1/2 h-3 bg-zinc-800/60 rounded" />
              </div>
            ))}
          </div>
        ) : previewUpcoming.length > 0 ? (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {previewUpcoming.map((game) => {
              const matching = getMatchingGame(game.igdb_id, game.title);
              const inLibrary = Boolean(matching);
              const inWishlist = Boolean(matching && matching.is_owned === false);
              const { badge, dateLabel, tone } = getReleaseCountdown(game);

              return (
                <div
                  key={game.id}
                  className="flex flex-col justify-between bg-zinc-900/60 border border-white/[0.07] hover:border-white/[0.15] rounded-2xl p-3 group transition"
                >
                  <div>
                    <div
                      onClick={() => onSelectGame(game)}
                      className="w-full aspect-[3/4] rounded-xl overflow-hidden bg-zinc-950 mb-2.5 relative cursor-pointer"
                    >
                      {game.cover_url ? (
                        <img
                          src={game.cover_url}
                          alt={game.title}
                          className="w-full h-full object-cover group-hover:scale-105 transition duration-300"
                          loading="lazy"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center">
                          <Gamepad className="w-6 h-6 text-zinc-600" />
                        </div>
                      )}
                      <span
                        className={`absolute top-2 left-2 px-2 py-0.5 rounded-md text-[10px] font-bold backdrop-blur-md tabular-nums ${
                          tone === 'today'
                            ? 'bg-emerald-600/90 text-white'
                            : tone === 'past'
                            ? 'bg-sky-600/90 text-white'
                            : tone === 'soon'
                            ? 'bg-brand-red/90 text-white'
                            : 'bg-black/75 text-zinc-200 border border-white/10'
                        }`}
                      >
                        {badge || dateLabel}
                      </span>
                    </div>

                    <h4
                      onClick={() => onSelectGame(game)}
                      className="text-sm font-semibold text-white group-hover:text-rose-300 transition cursor-pointer line-clamp-1 leading-snug"
                      title={game.title}
                    >
                      {game.title}
                    </h4>

                    <div className="flex items-center justify-between gap-2 text-[11px] text-zinc-400 mt-1">
                      <span className="truncate">
                        {game.platforms?.slice(0, 2).join(', ') || 'Okänd plattform'}
                      </span>
                      <span className="text-zinc-500 shrink-0 tabular-nums">{dateLabel}</span>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      onAddGame({ ...game, status: 'notStarted', is_owned: false, is_backlog: false })
                    }
                    disabled={inLibrary}
                    className={`mt-3 w-full py-1.5 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition cursor-pointer ${
                      inLibrary
                        ? 'bg-white/[0.04] text-zinc-400 border border-white/[0.06] cursor-default'
                        : 'bg-zinc-800/90 hover:bg-zinc-700 text-zinc-200 hover:text-white border border-white/[0.08]'
                    }`}
                  >
                    {inLibrary ? (
                      <>
                        {inWishlist ? (
                          <Heart className="w-3.5 h-3.5 fill-current text-brand-red" />
                        ) : (
                          <Check className="w-3.5 h-3.5 text-emerald-400" />
                        )}
                        <span>{inWishlist ? 'På önskelistan' : 'I samlingen'}</span>
                      </>
                    ) : (
                      <>
                        <Heart className="w-3.5 h-3.5 text-zinc-400" />
                        <span>Önskelista</span>
                      </>
                    )}
                  </button>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="py-8 px-4 rounded-2xl bg-zinc-900/40 border border-dashed border-white/[0.08] text-center text-xs text-zinc-400">
            Inga kommande spelsläpp kunde hämtas just nu.
          </div>
        )}
      </section>

      {/* 5. Topplistor — Preview */}
      <section className="space-y-4 pt-6 border-t border-white/[0.06]">
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <Trophy className="w-4 h-4 text-amber-400 shrink-0" />
              <h3 className="text-base font-bold text-white tracking-tight">
                Högst betygsatta genom tiderna
              </h3>
            </div>
            <p className="text-xs text-zinc-400 mt-0.5">
              Spelarnas och kritikernas favoriter från IGDB
            </p>
          </div>

          <button
            type="button"
            onClick={() => onNavigateTab('toplist')}
            className="text-xs font-semibold text-zinc-300 hover:text-white flex items-center gap-1 transition cursor-pointer shrink-0"
          >
            <span>Alla topplistor</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <ToplistView
          onSelectGame={onSelectGame}
          onAddGame={onAddGame}
          libraryGames={games}
          mode="preview"
        />
      </section>

      {/* 6. Utforska per genre — Quick Jump */}
      <section className="space-y-3.5 pt-6 border-t border-white/[0.06]">
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <Layers className="w-4 h-4 text-brand-red shrink-0" />
              <h3 className="text-base font-bold text-white tracking-tight">Utforska per genre</h3>
            </div>
            <p className="text-xs text-zinc-400 mt-0.5">
              Välj en genre för att bläddra bland spel
            </p>
          </div>

          <button
            type="button"
            onClick={() => onNavigateTab('genres')}
            className="text-xs font-semibold text-zinc-300 hover:text-white flex items-center gap-1 transition cursor-pointer shrink-0"
          >
            <span>Alla genrer</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="flex flex-wrap gap-2">
          {GENRE_LIST.map((g) => (
            <button
              key={g.id}
              type="button"
              onClick={() => onSelectGenreAndNavigate(g.id)}
              className="px-3.5 py-2 rounded-xl text-xs font-semibold bg-zinc-900/75 hover:bg-zinc-800 border border-white/[0.08] hover:border-brand-red/40 text-zinc-200 hover:text-white transition cursor-pointer"
            >
              {g.label}
            </button>
          ))}
        </div>
      </section>
    </div>
  );
}
