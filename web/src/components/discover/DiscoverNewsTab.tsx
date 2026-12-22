'use client';

import React from 'react';
import { Game } from '@/types/game';
import { getStatusDisplayTitle, isMultiplayerOrOngoing } from '@/lib/statusHelper';
import {
  Search,
  SlidersHorizontal,
  RefreshCw,
  Newspaper,
  Bookmark,
  BookmarkCheck,
  Gamepad,
  ExternalLink,
  ChevronDown,
} from 'lucide-react';
import {
  NewsItem,
  NewsCategory,
  NewsTimeRange,
  NEWS_PLATFORMS,
  cleanArticleTitle,
} from './types';
import { isLikelyLowResImageUrl } from '@/lib/newsImage';
import { NewsImage } from './NewsImage';

interface DiscoverNewsTabProps {
  filteredNews: NewsItem[];
  isLoadingNews: boolean;
  newsSearch: string;
  onNewsSearchChange: (q: string) => void;
  selectedNewsCategory: NewsCategory;
  onCategoryChange: (cat: NewsCategory) => void;
  selectedNewsPlatform: string;
  onPlatformChange: (p: string) => void;
  selectedNewsSource: string;
  onSourceChange: (s: string) => void;
  selectedNewsTimeRange: NewsTimeRange;
  onTimeRangeChange: (r: NewsTimeRange) => void;
  newsSources: string[];
  rawNewsSourcesCount: number;
  enabledNewsSourcesCount: number;
  onOpenSourcesModal: () => void;
  onRefreshNews: () => void;
  savedNewsIds: string[];
  onToggleSaveArticle: (e: React.MouseEvent, id: string) => void;
  visibleNewsCount: number;
  onShowMore: () => void;
  findMatchingLibraryGame: (title: string) => Game | undefined;
  onSelectGame: (game: Game) => void;
}

export function DiscoverNewsTab({
  filteredNews,
  isLoadingNews,
  newsSearch,
  onNewsSearchChange,
  selectedNewsCategory,
  onCategoryChange,
  selectedNewsPlatform,
  onPlatformChange,
  selectedNewsSource,
  onSourceChange,
  selectedNewsTimeRange,
  onTimeRangeChange,
  newsSources,
  rawNewsSourcesCount,
  enabledNewsSourcesCount,
  onOpenSourcesModal,
  onRefreshNews,
  savedNewsIds,
  onToggleSaveArticle,
  visibleNewsCount,
  onShowMore,
  findMatchingLibraryGame,
  onSelectGame,
}: DiscoverNewsTabProps) {
  const categories: Array<{ id: NewsCategory; label: string }> = [
    { id: 'all', label: 'Alla' },
    { id: 'reviews', label: 'Recensioner' },
    { id: 'my_games', label: 'Från mina spel' },
    { id: 'updates', label: 'Uppdateringar' },
    { id: 'trailers', label: 'Trailers' },
    { id: 'previews', label: 'Förhandstittar' },
    { id: 'saved', label: `Sparade (${savedNewsIds.length})` },
  ];

  const hasActiveFilters =
    Boolean(newsSearch.trim()) ||
    selectedNewsCategory !== 'all' ||
    selectedNewsPlatform !== 'Alla plattformar' ||
    selectedNewsSource !== 'Alla källor' ||
    selectedNewsTimeRange !== 'all';

  const handleResetFilters = () => {
    onNewsSearchChange('');
    onCategoryChange('all');
    onPlatformChange('Alla plattformar');
    onSourceChange('Alla källor');
    onTimeRangeChange('all');
  };

  const hasCustomSources =
    enabledNewsSourcesCount > 0 && enabledNewsSourcesCount < rawNewsSourcesCount;

  const selectBase =
    'bg-zinc-900/75 border border-white/[0.08] hover:border-white/[0.16] text-zinc-200 text-xs rounded-lg pl-2.5 pr-7 py-1.5 focus:outline-none focus:border-brand-red cursor-pointer font-medium transition appearance-none';

  const featuredLead = !newsSearch.trim()
    ? filteredNews.find((item) => item.image && !isLikelyLowResImageUrl(item.image)) ||
      filteredNews[0] ||
      null
    : null;
  const gridNews = featuredLead
    ? filteredNews.filter((item) => item.id !== featuredLead.id).slice(0, visibleNewsCount - 1)
    : filteredNews.slice(0, visibleNewsCount);

  return (
    <div className="space-y-5 animate-in fade-in duration-200">
      {/* Unified 2-row Toolbar */}
      <div className="space-y-3">
        {/* Row 1: Category Pills */}
        <div className="flex items-center gap-1 overflow-x-auto pb-1 sm:pb-0 scrollbar-none">
          {categories.map((cat) => {
            const isActive = selectedNewsCategory === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => onCategoryChange(cat.id)}
                className={`px-3 py-1.5 rounded-full text-xs whitespace-nowrap transition cursor-pointer ${
                  isActive
                    ? 'bg-zinc-100 text-zinc-950 font-semibold shadow-sm'
                    : 'text-zinc-400 hover:text-zinc-200 hover:bg-white/[0.05] font-medium'
                }`}
              >
                {cat.label}
              </button>
            );
          })}
        </div>

        {/* Row 2: Search + Filters + Refresh */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 text-xs">
          <div className="flex flex-wrap items-center gap-2 flex-1 min-w-0">
            <div className="relative flex-1 min-w-[200px] max-w-xs">
              <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-zinc-500 pointer-events-none" />
              <input
                type="text"
                value={newsSearch}
                onChange={(e) => onNewsSearchChange(e.target.value)}
                placeholder="Sök nyheter och recensioner…"
                className="w-full bg-zinc-900/75 border border-white/[0.08] hover:border-white/[0.16] text-zinc-100 placeholder-zinc-500 rounded-lg pl-8 pr-3 py-1.5 text-xs focus:outline-none focus:border-brand-red transition"
              />
            </div>

            <div className="relative flex items-center">
              <select
                value={selectedNewsPlatform}
                onChange={(e) => onPlatformChange(e.target.value)}
                className={selectBase}
              >
                {NEWS_PLATFORMS.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
              <ChevronDown className="w-3 h-3 text-zinc-500 absolute right-2 pointer-events-none" />
            </div>

            <div className="relative flex items-center">
              <select
                value={selectedNewsSource}
                onChange={(e) => onSourceChange(e.target.value)}
                className={selectBase}
              >
                {newsSources.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
              <ChevronDown className="w-3 h-3 text-zinc-500 absolute right-2 pointer-events-none" />
            </div>

            <div className="relative flex items-center">
              <select
                value={selectedNewsTimeRange}
                onChange={(e) => onTimeRangeChange(e.target.value as NewsTimeRange)}
                className={selectBase}
                title="Välj tidsintervall"
              >
                <option value="all">Alla tider</option>
                <option value="24h">Senaste 24h</option>
                <option value="7d">Senaste veckan</option>
                <option value="30d">Senaste månaden</option>
                <option value="older">Äldre än 30d</option>
              </select>
              <ChevronDown className="w-3 h-3 text-zinc-500 absolute right-2 pointer-events-none" />
            </div>

            <button
              type="button"
              onClick={onOpenSourcesModal}
              className={`flex items-center gap-1.5 px-2.5 py-1.5 border rounded-lg text-xs font-medium transition cursor-pointer ${
                hasCustomSources
                  ? 'bg-zinc-800 text-white border-white/[0.18]'
                  : 'bg-zinc-900/75 hover:bg-zinc-800 text-zinc-300 hover:text-white border-white/[0.08]'
              }`}
              title="Anpassa vilka nyhetskällor du vill följa"
            >
              <SlidersHorizontal className="w-3.5 h-3.5 text-zinc-400" />
              <span>Källor</span>
              {hasCustomSources && (
                <span className="px-1.5 py-0.5 rounded-full bg-brand-red text-[10px] font-bold text-white leading-none tabular-nums">
                  {enabledNewsSourcesCount}
                </span>
              )}
            </button>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={handleResetFilters}
                className="text-xs text-zinc-400 hover:text-zinc-200 underline px-1 cursor-pointer"
              >
                Rensa filter
              </button>
            )}
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <span className="text-zinc-500 hidden sm:inline tabular-nums">
              Visar {filteredNews.length} {filteredNews.length === 1 ? 'artikel' : 'artiklar'}
            </span>
            <button
              type="button"
              onClick={onRefreshNews}
              disabled={isLoadingNews}
              className="flex items-center gap-1.5 px-2.5 py-1.5 bg-zinc-900/75 hover:bg-zinc-800 text-zinc-300 hover:text-white border border-white/[0.08] rounded-lg text-xs font-medium transition disabled:opacity-50 cursor-pointer"
              title="Hämta senaste nyheterna nu"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isLoadingNews ? 'animate-spin text-brand-red' : ''}`} />
              <span className="hidden sm:inline">{isLoadingNews ? 'Hämtar…' : 'Uppdatera'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Content */}
      {isLoadingNews && filteredNews.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 text-zinc-400 gap-3">
          <RefreshCw className="w-5 h-5 animate-spin text-brand-red" />
          <span className="text-sm">Hämtar spelnyheter och recensioner…</span>
        </div>
      ) : filteredNews.length === 0 ? (
        <div className="text-center py-16 text-zinc-400 border border-dashed border-white/[0.08] rounded-2xl p-8 space-y-3">
          <Newspaper className="w-8 h-8 mx-auto opacity-40 text-zinc-400" />
          <div className="space-y-1">
            <p className="text-sm font-semibold text-zinc-200">
              Inga artiklar matchar dina filter.
            </p>
            <p className="text-xs text-zinc-500">
              Prova en annan kategori, plattform eller rensa sökningen.
            </p>
          </div>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={handleResetFilters}
              className="px-3.5 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-xs font-semibold text-white transition cursor-pointer"
            >
              Rensa filter
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-5">
          {/* Featured Lead Story */}
          {featuredLead && (
            <div className="overflow-hidden rounded-2xl bg-zinc-900/60 border border-white/[0.07] hover:border-white/[0.15] group transition">
              <div className="grid grid-cols-1 lg:grid-cols-12">
                {featuredLead.image && (
                  <a
                    href={featuredLead.link}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="lg:col-span-7 h-56 sm:h-72 lg:h-full relative overflow-hidden bg-zinc-950 block"
                  >
                    <NewsImage
                      src={featuredLead.image}
                      alt={featuredLead.title}
                      className="w-full h-full"
                      imgClassName="w-full h-full object-cover group-hover:scale-105 transition duration-500"
                    />
                  </a>
                )}

                <div
                  className={`${
                    featuredLead.image ? 'lg:col-span-5' : 'lg:col-span-12'
                  } p-5 sm:p-6 flex flex-col justify-between`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-3">
                      <div className="flex items-center gap-2">
                        <span className="px-2 py-0.5 rounded-md text-xs font-semibold bg-brand-red text-white">
                          {featuredLead.source}
                        </span>
                        {featuredLead.category && (
                          <span
                            className={`px-2 py-0.5 rounded-md text-xs font-medium ${
                              featuredLead.category === 'Recension'
                                ? 'bg-amber-500/15 text-amber-300 border border-amber-500/30'
                                : 'bg-white/[0.06] text-zinc-300'
                            }`}
                          >
                            {featuredLead.category}
                          </span>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={(e) => onToggleSaveArticle(e, featuredLead.id)}
                        className="p-1.5 rounded-lg bg-white/[0.05] hover:bg-white/[0.1] text-zinc-400 hover:text-white transition cursor-pointer"
                        title="Spara artikel"
                      >
                        {savedNewsIds.includes(featuredLead.id) ? (
                          <BookmarkCheck className="w-4 h-4 text-emerald-400" />
                        ) : (
                          <Bookmark className="w-4 h-4" />
                        )}
                      </button>
                    </div>

                    {(() => {
                      const matched = findMatchingLibraryGame(featuredLead.title);
                      if (!matched) return null;
                      return (
                        <button
                          type="button"
                          onClick={() => onSelectGame(matched)}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-500/10 border border-emerald-500/25 text-emerald-300 text-xs font-medium mb-3 cursor-pointer hover:bg-emerald-500/20 transition"
                        >
                          <Gamepad className="w-3.5 h-3.5" />
                          <span>
                            I ditt bibliotek (
                            {getStatusDisplayTitle(matched.status, isMultiplayerOrOngoing(matched))})
                          </span>
                        </button>
                      );
                    })()}

                    <a
                      href={featuredLead.link}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="block"
                    >
                      <h3 className="text-xl sm:text-2xl font-bold text-white leading-tight group-hover:text-rose-300 transition">
                        {cleanArticleTitle(featuredLead.title)}
                      </h3>
                    </a>

                    {featuredLead.summary && (
                      <p className="text-xs sm:text-sm text-zinc-400 mt-3 line-clamp-3 leading-relaxed">
                        {featuredLead.summary}
                      </p>
                    )}
                  </div>

                  <div className="flex items-center justify-between pt-4 mt-4 border-t border-white/[0.06] text-xs">
                    <span className="text-zinc-500">
                      {new Date(featuredLead.published).toLocaleDateString('sv-SE', {
                        month: 'short',
                        day: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </span>
                    <a
                      href={featuredLead.link}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center gap-1.5 font-semibold text-rose-400 hover:text-rose-300 transition"
                    >
                      <span>Läs hela artikeln</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Article Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {gridNews.map((item) => {
              const matchedLibraryGame = findMatchingLibraryGame(item.title);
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

                      {item.category === 'Recension' && (
                        <span className="absolute top-2 right-2 z-20 px-2 py-0.5 rounded-md bg-amber-500/90 text-zinc-950 font-bold text-[10px]">
                          Recension
                        </span>
                      )}
                    </a>
                  )}

                  <div className="p-4 flex-1 flex flex-col justify-between">
                    <div>
                      <div className="flex items-center justify-between gap-2 mb-2 text-[11px] text-zinc-500">
                        <div className="flex items-center gap-1.5">
                          {!item.image && (
                            <span className="font-semibold text-zinc-300">{item.source} ·</span>
                          )}
                          <span>
                            {new Date(item.published).toLocaleDateString('sv-SE', {
                              month: 'short',
                              day: 'numeric',
                            })}
                          </span>
                          {item.category && (
                            <span
                              className={`px-1.5 py-0.5 rounded text-[10px] font-medium ${
                                item.category === 'Recension'
                                  ? 'bg-amber-500/15 text-amber-300'
                                  : 'bg-white/[0.06] text-zinc-400'
                              }`}
                            >
                              {item.category}
                            </span>
                          )}
                        </div>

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

                      {matchedLibraryGame && (
                        <button
                          type="button"
                          onClick={() => onSelectGame(matchedLibraryGame)}
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-500/10 border border-emerald-500/25 text-emerald-300 text-[11px] font-medium mb-2 cursor-pointer hover:bg-emerald-500/20 transition"
                        >
                          <Gamepad className="w-3 h-3" />
                          <span className="truncate">
                            I bibliotek (
                            {getStatusDisplayTitle(
                              matchedLibraryGame.status,
                              isMultiplayerOrOngoing(matchedLibraryGame)
                            )}
                            )
                          </span>
                        </button>
                      )}

                      <a href={item.link} target="_blank" rel="noopener noreferrer" className="block">
                        <h4 className="text-sm font-semibold text-zinc-100 group-hover:text-rose-300 transition leading-snug line-clamp-2">
                          {cleanArticleTitle(item.title)}
                        </h4>
                      </a>

                      {item.summary && (
                        <p className="text-xs text-zinc-400 mt-2 line-clamp-2 leading-relaxed">
                          {item.summary}
                        </p>
                      )}
                    </div>

                    <div className="flex items-center justify-between pt-3 mt-3 border-t border-white/[0.06] text-[11px]">
                      <a
                        href={item.link}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center gap-1 text-zinc-400 group-hover:text-rose-300 font-medium transition"
                      >
                        <span>Läs artikel</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>

                      {item.platform && item.platform !== 'Multi' && (
                        <span className="text-[10px] text-zinc-500 font-medium">
                          {item.platform}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {filteredNews.length > visibleNewsCount && (
            <div className="flex justify-center pt-2">
              <button
                type="button"
                onClick={onShowMore}
                className="flex items-center gap-2 px-5 py-2 rounded-xl bg-zinc-900/75 hover:bg-zinc-800 text-xs font-semibold text-zinc-200 hover:text-white border border-white/[0.08] transition cursor-pointer"
              >
                <span>Visa fler artiklar ({filteredNews.length - visibleNewsCount} kvar)</span>
                <ChevronDown className="w-3.5 h-3.5 text-zinc-400" />
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
