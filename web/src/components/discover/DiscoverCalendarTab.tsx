'use client';

import React from 'react';
import { Game } from '@/types/game';
import {
  Calendar,
  Sparkles,
  Flame,
  RefreshCw,
  Gamepad,
  Heart,
  Check,
} from 'lucide-react';
import {
  MonthOption,
  CalendarDateGroup,
  CALENDAR_PLATFORMS,
  getReleaseCountdown,
} from './types';

interface DiscoverCalendarTabProps {
  monthOptions: MonthOption[];
  selectedMonthID: string;
  onSelectMonth: (id: string) => void;
  currentMonthOption: MonthOption;
  selectedPlatform: string;
  onSelectPlatform: (id: string) => void;
  showAllInMonth: boolean;
  onToggleShowAllInMonth: () => void;
  displayedCalendarGames: Game[];
  groupedCalendarReleases: CalendarDateGroup[];
  isLoadingCalendar: boolean;
  onRefresh: () => void;
  games: Game[];
  onSelectGame: (game: Game) => void;
  onAddGame: (game: Game) => void;
}

export function DiscoverCalendarTab({
  monthOptions,
  selectedMonthID,
  onSelectMonth,
  currentMonthOption,
  selectedPlatform,
  onSelectPlatform,
  showAllInMonth,
  onToggleShowAllInMonth,
  displayedCalendarGames,
  groupedCalendarReleases,
  isLoadingCalendar,
  onRefresh,
  games,
  onSelectGame,
  onAddGame,
}: DiscoverCalendarTabProps) {
  const getMatchingGame = (igdbId?: number | string | null, title?: string) => {
    return games.find(
      (g) =>
        (igdbId && g.igdb_id === Number(igdbId)) ||
        (title && g.title.toLowerCase() === title.toLowerCase())
    );
  };

  return (
    <div className="space-y-5 animate-in fade-in duration-200">
      {/* Unified 2-row Toolbar */}
      <div className="space-y-3">
        {/* Row 1: Period / Month Pills */}
        <div className="flex items-center gap-1 overflow-x-auto pb-1 sm:pb-0 scrollbar-none">
          {monthOptions.map((opt) => {
            const isActive = selectedMonthID === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => onSelectMonth(opt.id)}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs whitespace-nowrap transition cursor-pointer ${
                  isActive
                    ? 'bg-zinc-100 text-zinc-950 font-semibold shadow-sm'
                    : 'text-zinc-400 hover:text-zinc-200 hover:bg-white/[0.05] font-medium'
                }`}
              >
                {opt.isRecent && (
                  <Sparkles className={`w-3.5 h-3.5 ${isActive ? 'text-zinc-800' : 'text-sky-400'}`} />
                )}
                {opt.isMostHyped && (
                  <Flame className={`w-3.5 h-3.5 ${isActive ? 'text-brand-red' : 'text-brand-red'}`} />
                )}
                <span>{opt.title}</span>
              </button>
            );
          })}
        </div>

        {/* Row 2: Platform Pills + Controls */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 text-xs">
          <div className="flex items-center gap-1 overflow-x-auto pb-1 sm:pb-0 scrollbar-none">
            {CALENDAR_PLATFORMS.map((p) => {
              const isActive = selectedPlatform === p.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => onSelectPlatform(p.id)}
                  className={`px-2.5 py-1 rounded-lg text-xs whitespace-nowrap transition cursor-pointer border ${
                    isActive
                      ? 'bg-zinc-800 text-white border-white/[0.16] font-semibold'
                      : 'bg-zinc-900/60 text-zinc-400 hover:text-zinc-200 border-white/[0.07] font-medium'
                  }`}
                >
                  {p.label}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            {!currentMonthOption.isMostHyped && (
              <button
                type="button"
                onClick={onToggleShowAllInMonth}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-medium border transition cursor-pointer ${
                  showAllInMonth
                    ? 'bg-zinc-900/75 border-white/[0.08] text-zinc-300 hover:text-white'
                    : 'bg-amber-500/15 border-amber-500/30 text-amber-300'
                }`}
              >
                {showAllInMonth ? 'Visa endast större släpp' : 'Endast större släpp'}
              </button>
            )}

            <span className="text-zinc-500 hidden sm:inline tabular-nums">
              {displayedCalendarGames.length} spel
            </span>

            <button
              type="button"
              onClick={onRefresh}
              disabled={isLoadingCalendar}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-zinc-900/75 hover:bg-zinc-800 border border-white/[0.08] text-xs font-medium text-zinc-300 hover:text-white transition disabled:opacity-50 cursor-pointer"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${isLoadingCalendar ? 'animate-spin text-brand-red' : ''}`}
              />
              <span className="hidden sm:inline">Uppdatera</span>
            </button>
          </div>
        </div>
      </div>

      {/* Content */}
      {isLoadingCalendar && displayedCalendarGames.length === 0 ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4, 5, 6, 7, 8].map((i) => (
            <div
              key={i}
              className="rounded-2xl bg-zinc-900/60 border border-white/[0.07] animate-pulse p-3 space-y-2.5"
            >
              <div className="w-full aspect-[3/4] rounded-xl bg-zinc-800/60" />
              <div className="w-3/4 h-3.5 bg-zinc-800 rounded" />
              <div className="w-1/2 h-3 bg-zinc-800/60 rounded" />
            </div>
          ))}
        </div>
      ) : displayedCalendarGames.length === 0 ? (
        <div className="text-center py-16 text-zinc-400 border border-dashed border-white/[0.08] rounded-2xl p-8 space-y-2">
          <Calendar className="w-8 h-8 mx-auto opacity-40 text-zinc-400" />
          <p className="text-sm font-semibold text-zinc-200">
            Inga spelsläpp hittades för det valda filtret.
          </p>
          <p className="text-xs text-zinc-500">
            Prova att byta plattform eller välja en annan period.
          </p>
        </div>
      ) : currentMonthOption.isMostHyped ? (
        /* Mest hypade: 4-kolumners rankat rutnät */
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
          {displayedCalendarGames.map((game, idx) => {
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

                    <div className="absolute top-2 left-2 px-1.5 py-0.5 rounded-md text-[10px] font-bold tabular-nums bg-black/75 backdrop-blur-md text-amber-300 border border-amber-500/30">
                      #{idx + 1}
                    </div>

                    {badge && (
                      <div
                        className={`absolute top-2 right-2 px-1.5 py-0.5 rounded-md text-[10px] font-semibold backdrop-blur-md tabular-nums ${
                          tone === 'today'
                            ? 'bg-emerald-600/90 text-white'
                            : tone === 'soon'
                            ? 'bg-brand-red/90 text-white'
                            : 'bg-black/75 text-zinc-200 border border-white/10'
                        }`}
                      >
                        {badge}
                      </div>
                    )}

                    {game.hypes && game.hypes > 0 ? (
                      <div className="absolute bottom-2 right-2 px-1.5 py-0.5 rounded-md text-[10px] font-semibold bg-black/75 backdrop-blur-md text-rose-300 border border-rose-500/25 flex items-center gap-1 tabular-nums">
                        <Flame className="w-2.5 h-2.5 text-brand-red fill-current" />
                        <span>{game.hypes}</span>
                      </div>
                    ) : null}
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
        /* Datum-grupperad tidslinje för vald månad eller senaste 30 dagarna */
        <div className="space-y-6">
          {groupedCalendarReleases.map(({ dateKey, displayDate, countdown, games: dateGames }) => (
            <div key={dateKey} className="space-y-3">
              <div className="flex items-center gap-2 pb-1.5 border-b border-white/[0.06]">
                <span className="w-1.5 h-1.5 rounded-full bg-brand-red shrink-0" />
                <h4 className="text-xs sm:text-sm font-semibold text-white">{displayDate}</h4>
                {countdown && (
                  <span className="px-2 py-0.5 rounded-md text-[10px] font-medium bg-white/[0.06] text-zinc-300 tabular-nums">
                    {countdown}
                  </span>
                )}
                <span className="text-xs text-zinc-500 ml-auto tabular-nums">
                  {dateGames.length} {dateGames.length === 1 ? 'spel' : 'spel'}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {dateGames.map((game) => {
                  const matching = getMatchingGame(game.igdb_id, game.title);
                  const inLibrary = Boolean(matching);
                  const inWishlist = Boolean(matching && matching.is_owned === false);

                  return (
                    <div
                      key={game.id}
                      className="flex items-center gap-3 bg-zinc-900/60 border border-white/[0.07] hover:border-white/[0.15] rounded-2xl p-2.5 group transition"
                    >
                      <div
                        onClick={() => onSelectGame(game)}
                        className="w-12 h-16 rounded-xl overflow-hidden bg-zinc-950 shrink-0 cursor-pointer border border-white/[0.06]"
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
                            <Gamepad className="w-4 h-4 text-zinc-600" />
                          </div>
                        )}
                      </div>

                      <div className="flex-1 min-w-0">
                        <h5
                          onClick={() => onSelectGame(game)}
                          className="text-sm font-semibold text-white group-hover:text-rose-300 transition cursor-pointer line-clamp-1"
                        >
                          {game.title}
                        </h5>
                        <p className="text-[11px] text-zinc-400 truncate mt-0.5">
                          {game.platforms?.slice(0, 2).join(', ') || 'Okänd plattform'}
                        </p>
                        {game.hypes && game.hypes > 0 ? (
                          <span className="text-[10px] text-rose-400 font-medium inline-flex items-center gap-1 mt-0.5 tabular-nums">
                            <Flame className="w-2.5 h-2.5 text-brand-red fill-current" />
                            <span>{game.hypes} hypes</span>
                          </span>
                        ) : null}
                      </div>

                      <button
                        type="button"
                        onClick={() =>
                          onAddGame({
                            ...game,
                            status: 'notStarted',
                            is_owned: false,
                            is_backlog: false,
                          })
                        }
                        disabled={inLibrary}
                        title={
                          inLibrary
                            ? inWishlist
                              ? 'På önskelistan'
                              : 'I samlingen'
                            : 'Lägg till på önskelistan'
                        }
                        className={`p-2 rounded-xl border transition cursor-pointer shrink-0 ${
                          inLibrary
                            ? 'bg-white/[0.04] border-white/[0.06] cursor-default'
                            : 'bg-zinc-800/90 hover:bg-brand-red text-zinc-300 hover:text-white border-white/[0.08] hover:border-brand-red'
                        }`}
                      >
                        {inLibrary ? (
                          inWishlist ? (
                            <Heart className="w-3.5 h-3.5 fill-current text-brand-red" />
                          ) : (
                            <Check className="w-3.5 h-3.5 text-emerald-400" />
                          )
                        ) : (
                          <Heart className="w-3.5 h-3.5" />
                        )}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
