'use client';

import React from 'react';
import { Game } from '@/types/game';
import { normalizeIgdbRating } from '@/lib/supabase';
import { Star, Gamepad, Plus, Check, RefreshCw, ChevronDown } from 'lucide-react';
import { GENRE_LIST, getPrimaryGenre } from './types';

interface DiscoverGenresTabProps {
  selectedGenre: string;
  onSelectGenre: (genreId: string) => void;
  genreSort: 'popularity' | 'rating' | 'newest';
  onGenreSortChange: (sort: 'popularity' | 'rating' | 'newest') => void;
  genreGames: Game[];
  genreLimit: number;
  isLoadingGenre: boolean;
  isLoadingMoreGenre: boolean;
  onLoadMore: () => void;
  onRetry: () => void;
  games: Game[];
  onSelectGame: (game: Game) => void;
  onAddGame: (game: Game) => void;
}

export function DiscoverGenresTab({
  selectedGenre,
  onSelectGenre,
  genreSort,
  onGenreSortChange,
  genreGames,
  genreLimit,
  isLoadingGenre,
  isLoadingMoreGenre,
  onLoadMore,
  onRetry,
  games,
  onSelectGame,
  onAddGame,
}: DiscoverGenresTabProps) {
  const currentGenreLabel = GENRE_LIST.find((g) => g.id === selectedGenre)?.label || selectedGenre;

  const isGameInLibrary = (igdbId?: number | string | null, title?: string) => {
    return games.some(
      (g) =>
        (igdbId && g.igdb_id === Number(igdbId)) ||
        (title && g.title.toLowerCase() === title.toLowerCase())
    );
  };

  return (
    <div className="space-y-5 animate-in fade-in duration-200">
      {/* Unified Toolbar */}
      <div className="space-y-3">
        {/* Row 1: Genre Pills */}
        <div className="flex items-center gap-1 overflow-x-auto pb-1 sm:pb-0 scrollbar-none">
          {GENRE_LIST.map((g) => {
            const isActive = selectedGenre === g.id;
            return (
              <button
                key={g.id}
                type="button"
                onClick={() => onSelectGenre(g.id)}
                className={`px-3 py-1.5 rounded-full text-xs whitespace-nowrap transition cursor-pointer ${
                  isActive
                    ? 'bg-zinc-100 text-zinc-950 font-semibold shadow-sm'
                    : 'text-zinc-400 hover:text-zinc-200 hover:bg-white/[0.05] font-medium'
                }`}
              >
                {g.label}
              </button>
            );
          })}
        </div>

        {/* Row 2: Selected Genre Info + Sort */}
        <div className="flex items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2">
            <h3 className="text-sm font-semibold text-white">{currentGenreLabel}</h3>
            {genreGames.length > 0 && (
              <span className="text-zinc-500 tabular-nums">{genreGames.length} spel</span>
            )}
          </div>

          <div className="relative flex items-center">
            <select
              value={genreSort}
              onChange={(e) =>
                onGenreSortChange(e.target.value as 'popularity' | 'rating' | 'newest')
              }
              className="bg-zinc-900/75 border border-white/[0.08] hover:border-white/[0.16] text-zinc-200 text-xs rounded-lg pl-2.5 pr-7 py-1.5 focus:outline-none focus:border-brand-red cursor-pointer font-medium transition appearance-none"
            >
              <option value="popularity">Mest populära</option>
              <option value="rating">Högst betyg</option>
              <option value="newest">Nyast först</option>
            </select>
            <ChevronDown className="w-3 h-3 text-zinc-500 absolute right-2 pointer-events-none" />
          </div>
        </div>
      </div>

      {/* Content */}
      {isLoadingGenre && genreGames.length === 0 ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-4">
          {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map((i) => (
            <div
              key={i}
              className="rounded-2xl bg-zinc-900/60 border border-white/[0.07] animate-pulse p-2.5 space-y-2"
            >
              <div className="w-full aspect-[3/4] rounded-xl bg-zinc-800/60" />
              <div className="w-3/4 h-3 bg-zinc-800 rounded" />
              <div className="w-1/2 h-2.5 bg-zinc-800/60 rounded" />
            </div>
          ))}
        </div>
      ) : genreGames.length === 0 ? (
        <div className="text-center py-14 text-zinc-400 border border-dashed border-white/[0.08] rounded-2xl space-y-3">
          <p className="text-sm font-medium text-zinc-300">
            Inga spel hittades inom {currentGenreLabel}.
          </p>
          <button
            type="button"
            onClick={onRetry}
            className="px-3.5 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-xs font-semibold text-white transition cursor-pointer"
          >
            Försök igen
          </button>
        </div>
      ) : (
        <div className="space-y-5">
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-4">
            {genreGames.map((game) => {
              const inLibrary = isGameInLibrary(game.igdb_id, game.title);
              const rating = normalizeIgdbRating(game.igdb_rating);

              return (
                <div
                  key={game.id}
                  className="flex flex-col group bg-zinc-900/60 border border-white/[0.07] hover:border-white/[0.15] rounded-2xl p-2.5 transition"
                >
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

                  <span className="text-[10px] text-zinc-400 mt-0.5 truncate">
                    {game.release_year ? `${game.release_year} · ` : ''}
                    {getPrimaryGenre(game.genres, selectedGenre)}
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

          {genreLimit < 48 && (
            <div className="flex justify-center pt-1">
              <button
                type="button"
                onClick={onLoadMore}
                disabled={isLoadingMoreGenre}
                className="px-5 py-2 rounded-xl bg-zinc-900/75 hover:bg-zinc-800 border border-white/[0.08] text-xs font-semibold text-zinc-200 hover:text-white transition flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
              >
                {isLoadingMoreGenre ? (
                  <>
                    <RefreshCw className="w-3.5 h-3.5 animate-spin text-brand-red" />
                    <span>Laddar fler {currentGenreLabel}-spel…</span>
                  </>
                ) : (
                  <>
                    <span>Visa fler {currentGenreLabel}-spel</span>
                    <ChevronDown className="w-3.5 h-3.5 text-zinc-400" />
                  </>
                )}
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
