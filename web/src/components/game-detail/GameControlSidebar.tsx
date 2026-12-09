'use client';

import React, { useState } from 'react';
import { Game, GameCollection, PlayStatus } from '@/types/game';
import { GameDeal, StoreQuickLink } from '@/services/priceWatcherService';
import {
  Plus,
  Trophy,
  Heart,
  ArrowRight,
  Gamepad2,
  Clock,
  Bookmark,
  ExternalLink,
  Flame,
  Calendar,
  ChevronDown,
  Building2,
  Layers,
  BookOpen,
  Map as MapIcon,
  MessageSquare,
} from 'lucide-react';
import { RemoteDetails } from './types';

interface GameControlSidebarProps {
  game: Game;
  remoteDetails: RemoteDetails | null;
  liveReleaseDate: number | null;
  displayGenres: string[];
  displayPlatforms: string[];
  displayReleaseYear?: number | null;
  isPreview: boolean;
  isWishlist: boolean;
  isOwned: boolean;
  isMultiplayer: boolean;
  status: PlayStatus;
  rating: number | null;
  platforms: string[];
  completedYear: number | null;
  completedDate: string | null;
  gameBelongsToCollections: GameCollection[];
  deal: GameDeal | null;
  storeLinks: StoreQuickLink[];
  mainHours: number;
  extraHours: number;
  compHours: number;
  hasHLTB: boolean;
  onStatusChange: (status: PlayStatus) => void;
  onRatingChange: (rating: number | null) => void;
  onCompletedYearChange: (year: number | null) => void;
  onCompletedDateChange: (dateStr: string) => void;
  onOpenMovePicker: () => void;
  onQuickCompleted: () => void;
  onAddToWishlist: () => void;
  onDeleteWishlist: () => void;
  onOpenPlatformModal: () => void;
  onOpenCollectionPicker: () => void;
  onOpenCompany?: (companyId: number, companyName: string, role: 'developer' | 'publisher') => void;
}

export function GameControlSidebar({
  game,
  remoteDetails,
  liveReleaseDate,
  displayGenres,
  displayPlatforms,
  displayReleaseYear,
  isPreview,
  isWishlist,
  isOwned,
  isMultiplayer,
  status,
  rating,
  platforms,
  completedYear,
  completedDate,
  gameBelongsToCollections,
  deal,
  storeLinks,
  mainHours,
  extraHours,
  compHours,
  hasHLTB,
  onStatusChange,
  onRatingChange,
  onCompletedYearChange,
  onCompletedDateChange,
  onOpenMovePicker,
  onQuickCompleted,
  onAddToWishlist,
  onDeleteWishlist,
  onOpenPlatformModal,
  onOpenCollectionPicker,
  onOpenCompany,
}: GameControlSidebarProps) {
  const [hoveredRating, setHoveredRating] = useState<number | null>(null);
  const currentYear = new Date().getFullYear();

  const statusOptions: Array<{ id: PlayStatus; label: string; dotClass: string }> = [
    { id: 'playing', label: isMultiplayer ? 'Aktiv' : 'Spelar nu', dotClass: 'bg-emerald-400' },
    { id: 'notStarted', label: isMultiplayer ? 'Inte spelat' : 'Backlog', dotClass: 'bg-zinc-400' },
    { id: 'paused', label: 'Pausat', dotClass: 'bg-amber-400' },
    { id: 'completed', label: isMultiplayer ? 'Arkiverad' : 'Genomspelat', dotClass: 'bg-sky-400' },
    { id: 'abandoned', label: 'Avslutat', dotClass: 'bg-rose-400' },
  ];

  const guideItems = [
    {
      title: 'IGN Walkthrough',
      subtitle: 'Kapitel & guide',
      href: `https://www.google.com/search?q=${encodeURIComponent(game.title + ' walkthrough ign')}`,
      icon: BookOpen,
      iconColor: 'text-brand-red bg-red-500/10 border-red-500/20',
      hoverColor: 'group-hover:text-brand-red',
    },
    {
      title: 'PowerPyx Trophy Guide',
      subtitle: 'Troféer & 100%-tips',
      href: `https://www.google.com/search?q=${encodeURIComponent(game.title + ' trophy guide powerpyx')}`,
      icon: Trophy,
      iconColor: 'text-amber-400 bg-amber-500/10 border-amber-500/20',
      hoverColor: 'group-hover:text-amber-400',
    },
    {
      title: 'Interaktiv Karta',
      subtitle: 'Samlarobjekt & bossar',
      href: `https://www.google.com/search?q=${encodeURIComponent(game.title + ' interactive map')}`,
      icon: MapIcon,
      iconColor: 'text-emerald-400 bg-emerald-500/10 border-emerald-500/20',
      hoverColor: 'group-hover:text-emerald-400',
    },
    {
      title: 'Reddit Community',
      subtitle: 'Diskussioner & builds',
      href: `https://www.reddit.com/r/${encodeURIComponent(game.title.replace(/[^a-zA-Z0-9]/g, ''))}`,
      icon: MessageSquare,
      iconColor: 'text-orange-400 bg-orange-500/10 border-orange-500/20',
      hoverColor: 'group-hover:text-orange-400',
    },
  ];

  const activePreviewRating = hoveredRating ?? rating ?? 0;

  return (
    <aside className="space-y-4">
      {/* Primär kontrollpanel */}
      <div className="bg-[#14161d] border border-white/[0.08] rounded-2xl p-4 sm:p-5 space-y-5 shadow-lg">
        {/* 1. Preview-läge */}
        {isPreview && (
          <div className="space-y-3">
            <div className="flex items-center gap-2 text-xs text-zinc-400">
              <Bookmark className="w-3.5 h-3.5 text-zinc-500" />
              <span>Inte i din samling än</span>
            </div>

            <button
              type="button"
              onClick={onOpenMovePicker}
              className="w-full py-2.5 px-4 bg-brand-red hover:bg-brand-redPressed text-white font-bold text-xs sm:text-sm rounded-xl transition shadow-lg shadow-brand-red/25 flex items-center justify-center gap-2 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Lägg till i biblioteket</span>
            </button>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={onQuickCompleted}
                className="py-2.5 px-3 bg-amber-500/10 hover:bg-amber-500/20 text-amber-300 border border-amber-500/30 rounded-xl transition cursor-pointer flex items-center justify-center gap-1.5 font-semibold text-xs"
                title="Lägg till som redan genomspelat (Spelminne)"
              >
                <Trophy className="w-3.5 h-3.5" />
                <span>Har klarat</span>
              </button>

              <button
                type="button"
                onClick={onAddToWishlist}
                className="py-2.5 px-3 bg-white/[0.04] hover:bg-white/[0.08] text-zinc-200 hover:text-rose-300 border border-white/10 rounded-xl transition cursor-pointer flex items-center justify-center gap-1.5 font-semibold text-xs"
                title="Lägg till i önskelistan"
              >
                <Heart className="w-3.5 h-3.5 text-brand-red" />
                <span>Önskelista</span>
              </button>
            </div>
          </div>
        )}

        {/* 2. Önskelista-läge */}
        {isWishlist && (
          <div className="space-y-3">
            <div className="flex items-center justify-between px-3 py-2 rounded-xl bg-rose-500/10 border border-rose-500/25 text-xs">
              <div className="flex items-center gap-2 text-rose-300 font-semibold">
                <Heart className="w-3.5 h-3.5 fill-current text-brand-red" />
                <span>På önskelistan</span>
              </div>
              {game.created_at && (
                <span className="text-[11px] text-zinc-400">
                  {new Date(game.created_at).toLocaleDateString('sv-SE')}
                </span>
              )}
            </div>

            <button
              type="button"
              onClick={onOpenMovePicker}
              className="w-full py-2.5 px-4 bg-brand-red hover:bg-brand-redPressed text-white font-bold text-xs sm:text-sm rounded-xl transition shadow-lg shadow-brand-red/25 flex items-center justify-center gap-2 cursor-pointer"
            >
              <ArrowRight className="w-4 h-4" />
              <span>Flytta till Biblioteket</span>
            </button>

            <button
              type="button"
              onClick={onDeleteWishlist}
              className="w-full py-2 px-3 bg-white/[0.03] hover:bg-rose-500/10 text-zinc-400 hover:text-rose-300 border border-white/[0.07] hover:border-rose-500/25 rounded-xl transition cursor-pointer text-xs font-medium"
            >
              Ta bort från önskelistan
            </button>
          </div>
        )}

        {/* 3. Äger i biblioteket */}
        {isOwned && (
          <>
            {/* Status-pills (ersätter native <select>) */}
            <div className="space-y-2.5">
              <div className="text-xs font-semibold text-zinc-400">Status i hyllan</div>
              <div className="flex flex-wrap gap-1.5">
                {statusOptions.map((opt) => {
                  const isActive = status === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => onStatusChange(opt.id)}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold transition cursor-pointer border ${
                        isActive
                          ? 'bg-brand-red text-white border-brand-red shadow-md shadow-brand-red/25'
                          : 'bg-white/[0.04] text-zinc-300 border-white/[0.08] hover:bg-white/[0.08] hover:text-white'
                      }`}
                    >
                      <span
                        className={`w-1.5 h-1.5 rounded-full ${isActive ? 'bg-white' : opt.dotClass}`}
                      />
                      <span>{opt.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Klarat år & datum (ENDAST här — noll duplicering!) */}
            {status === 'completed' && (
              <div className="pt-4 border-t border-white/[0.07] space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-teal-300 inline-flex items-center gap-1.5">
                    <Trophy className="w-3.5 h-3.5 text-teal-400" />
                    <span>Klarat år (Spelmål)</span>
                  </span>
                </div>

                <div className="relative">
                  <select
                    value={completedYear !== null && completedYear !== undefined ? completedYear : ''}
                    onChange={(e) => {
                      const val = e.target.value === '' ? null : Number(e.target.value);
                      onCompletedYearChange(val);
                    }}
                    className="w-full appearance-none bg-[#0d0e12] border border-teal-500/35 hover:border-teal-400/60 rounded-xl pl-3 pr-8 py-2 text-xs font-semibold text-teal-200 focus:outline-none focus:border-teal-400 cursor-pointer transition"
                  >
                    <option value="">Ej angivet (Spelminne)</option>
                    <option value={currentYear}>{currentYear} (I år)</option>
                    {Array.from({ length: 25 }, (_, i) => currentYear - 1 - i).map((y) => (
                      <option key={y} value={y}>
                        {y}
                      </option>
                    ))}
                  </select>
                  <ChevronDown className="w-3.5 h-3.5 text-teal-400 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                </div>

                <div className="flex items-center justify-between gap-2 pt-0.5">
                  <label className="text-[11px] text-zinc-400 inline-flex items-center gap-1.5">
                    <Calendar className="w-3 h-3 text-zinc-500" />
                    <span>Exakt datum</span>
                  </label>
                  <input
                    type="date"
                    value={completedDate ? completedDate.slice(0, 10) : ''}
                    onChange={(e) => onCompletedDateChange(e.target.value)}
                    className="bg-[#0d0e12] border border-white/10 hover:border-white/20 rounded-lg px-2 py-1 text-xs text-zinc-200 focus:outline-none focus:border-teal-400 cursor-pointer"
                  />
                </div>
              </div>
            )}

            {/* Ditt betyg: Interaktiv 1-10 skala */}
            <div className="pt-4 border-t border-white/[0.07] space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-zinc-400">Ditt betyg</span>
                <div className="flex items-center gap-2">
                  <span className="font-bold text-amber-400">
                    {hoveredRating
                      ? `${hoveredRating} / 10`
                      : rating
                      ? `${rating} / 10`
                      : 'Ej betygsatt'}
                  </span>
                  {rating && (
                    <button
                      type="button"
                      onClick={() => onRatingChange(null)}
                      className="text-[11px] text-zinc-500 hover:text-zinc-300 transition cursor-pointer"
                      title="Ta bort betyg"
                    >
                      Rensa
                    </button>
                  )}
                </div>
              </div>

              <div
                className="grid grid-cols-10 gap-1"
                onMouseLeave={() => setHoveredRating(null)}
              >
                {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => {
                  const isExact = rating === n;
                  const isFilled = n <= activePreviewRating;
                  return (
                    <button
                      key={n}
                      type="button"
                      onMouseEnter={() => setHoveredRating(n)}
                      onClick={() => onRatingChange(rating === n ? null : n)}
                      className={`h-8 rounded-lg text-xs font-bold transition cursor-pointer border ${
                        isExact
                          ? 'bg-amber-400 text-zinc-950 border-amber-300 shadow-sm'
                          : isFilled
                          ? 'bg-amber-500/20 text-amber-300 border-amber-500/35'
                          : 'bg-white/[0.04] text-zinc-400 border-white/[0.08] hover:bg-white/[0.08] hover:text-white'
                      }`}
                      title={`Sätt betyg ${n}/10`}
                    >
                      {n}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Plattformar */}
            <div className="pt-4 border-t border-white/[0.07] space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-zinc-400 inline-flex items-center gap-1.5">
                  <Gamepad2 className="w-3.5 h-3.5 text-purple-400" />
                  <span>{status === 'completed' ? 'Spelade på' : 'Plattform'}</span>
                </span>
                <button
                  type="button"
                  onClick={onOpenPlatformModal}
                  className="text-xs font-semibold text-purple-400 hover:text-purple-300 transition cursor-pointer"
                >
                  {platforms.length > 0 ? 'Ändra' : '+ Välj'}
                </button>
              </div>

              {platforms.length === 0 ? (
                <button
                  type="button"
                  onClick={onOpenPlatformModal}
                  className="w-full py-2 px-3 rounded-xl bg-white/[0.03] hover:bg-white/[0.06] border border-dashed border-white/15 text-xs text-zinc-400 hover:text-zinc-200 transition text-left cursor-pointer"
                >
                  Välj plattform...
                </button>
              ) : (
                <div className="flex flex-wrap gap-1.5">
                  {platforms.map((plat, idx) => (
                    <button
                      key={plat}
                      type="button"
                      onClick={onOpenPlatformModal}
                      className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition cursor-pointer border ${
                        idx === 0
                          ? 'bg-purple-500/20 text-purple-200 border-purple-500/35 hover:bg-purple-500/30'
                          : 'bg-white/[0.04] text-zinc-300 border-white/[0.08] hover:bg-white/[0.08]'
                      }`}
                      title="Hantera plattformar"
                    >
                      {plat}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Samlingar */}
            <div className="pt-4 border-t border-white/[0.07] space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-zinc-400 inline-flex items-center gap-1.5">
                  <Bookmark className="w-3.5 h-3.5 text-brand-red" />
                  <span>Samlingar</span>
                </span>
                <button
                  type="button"
                  onClick={onOpenCollectionPicker}
                  className="text-xs font-semibold text-brand-red hover:text-red-400 transition cursor-pointer"
                >
                  {gameBelongsToCollections.length > 0 ? 'Hantera' : '+ Lägg till'}
                </button>
              </div>

              {gameBelongsToCollections.length === 0 ? (
                <p className="text-xs text-zinc-500">Inte tillagd i någon samling än.</p>
              ) : (
                <div className="flex flex-wrap gap-1.5">
                  {gameBelongsToCollections.map((col) => (
                    <button
                      key={col.id}
                      type="button"
                      onClick={onOpenCollectionPicker}
                      className="px-2.5 py-1 rounded-lg text-xs font-semibold bg-white/[0.05] hover:bg-white/[0.09] border border-white/10 text-zinc-200 transition cursor-pointer"
                    >
                      {col.name}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </>
        )}

        {/* HowLongToBeat (Speltid — visas EN gång, aldrig duplicerad!) */}
        {hasHLTB && (
          <div className="pt-4 border-t border-white/[0.07] space-y-2.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-zinc-400 inline-flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-zinc-400" />
                <span>Speltid</span>
              </span>
              <span className="text-[11px] text-zinc-500">HowLongToBeat</span>
            </div>

            <div className="grid grid-cols-3 gap-2">
              {mainHours > 0 && (
                <div className="bg-[#0d0e12] border border-white/[0.07] rounded-xl py-2.5 px-2 text-center">
                  <div className="text-[11px] text-zinc-400 truncate">Main</div>
                  <div className="text-base font-black text-white mt-0.5">{mainHours}h</div>
                </div>
              )}
              {extraHours > 0 && (
                <div className="bg-[#0d0e12] border border-white/[0.07] rounded-xl py-2.5 px-2 text-center">
                  <div className="text-[11px] text-zinc-400 truncate">+ Extra</div>
                  <div className="text-base font-black text-white mt-0.5">{extraHours}h</div>
                </div>
              )}
              {compHours > 0 && (
                <div className="bg-[#0d0e12] border border-white/[0.07] rounded-xl py-2.5 px-2 text-center">
                  <div className="text-[11px] text-zinc-400 truncate">100%</div>
                  <div className="text-base font-black text-white mt-0.5">{compHours}h</div>
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Pris & Butiker (kompakt i sidopanelen när spelet redan ägs) */}
      {isOwned && ((deal && deal.isOnSale) || storeLinks.length > 0) && (
        <div className="bg-[#14161d] border border-white/[0.08] rounded-2xl p-4 sm:p-5 space-y-3">
          <div className="text-xs font-bold text-zinc-400 uppercase tracking-wider">
            Pris & butiker
          </div>

          {deal && deal.isOnSale && (
            <div className="p-3 rounded-xl bg-gradient-to-br from-orange-950/35 to-[#0d0e12] border border-orange-500/30 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-orange-400">
                  <Flame className="w-3.5 h-3.5 fill-current" />
                  <span>{deal.storeName}</span>
                </span>
                <span className="px-2 py-0.5 rounded-full text-[11px] font-extrabold bg-orange-500 text-zinc-950">
                  -{Math.round(deal.savingsPercent)}%
                </span>
              </div>
              <div className="flex items-baseline gap-2">
                <span className="text-base font-black text-white">${deal.salePrice.toFixed(2)}</span>
                <span className="text-xs text-zinc-500 line-through">
                  ${deal.normalPrice.toFixed(2)}
                </span>
              </div>
              {deal.dealURL && (
                <a
                  href={deal.dealURL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-orange-300 hover:text-orange-200 transition"
                >
                  <span>Visa erbjudande</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              )}
            </div>
          )}

          {storeLinks.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {storeLinks.map((link) => (
                <a
                  key={link.id}
                  href={link.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition cursor-pointer ${link.badgeColor}`}
                >
                  <span>{link.name}</span>
                  <ExternalLink className="w-3 h-3 opacity-70" />
                </a>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Spelfakta */}
      <div className="bg-[#14161d] border border-white/[0.08] rounded-2xl p-4 sm:p-5 space-y-3">
        <div className="flex items-center gap-2 text-xs font-bold text-zinc-400 uppercase tracking-wider">
          <Building2 className="w-3.5 h-3.5 text-brand-red" />
          <span>Spelfakta</span>
        </div>

        <dl className="divide-y divide-white/[0.06] text-xs">
          {/* Lanseringsdatum */}
          <div className="py-2 flex items-start justify-between gap-3">
            <dt className="text-zinc-500 shrink-0">Släpptes</dt>
            <dd className="font-medium text-zinc-200 text-right">
              {liveReleaseDate
                ? new Date(liveReleaseDate * 1000).toLocaleDateString('sv-SE', {
                    day: 'numeric',
                    month: 'short',
                    year: 'numeric',
                  })
                : displayReleaseYear || 'Okänt'}
            </dd>
          </div>

          {/* Utvecklare */}
          <div className="py-2 flex items-start justify-between gap-3">
            <dt className="text-zinc-500 shrink-0">Utvecklare</dt>
            <dd className="font-medium text-right">
              {remoteDetails?.developerCompanies && remoteDetails.developerCompanies.length > 0 ? (
                remoteDetails.developerCompanies.map((c, idx) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => onOpenCompany?.(c.id, c.name, 'developer')}
                    className="text-brand-red hover:underline ml-1 cursor-pointer font-semibold"
                  >
                    {c.name}
                    {idx < remoteDetails.developerCompanies!.length - 1 ? ',' : ''}
                  </button>
                ))
              ) : game.developers && game.developers.length > 0 ? (
                <span className="text-zinc-200">{game.developers.join(', ')}</span>
              ) : (
                <span className="text-zinc-500">N/A</span>
              )}
            </dd>
          </div>

          {/* Utgivare */}
          {remoteDetails?.publisherCompanies && remoteDetails.publisherCompanies.length > 0 && (
            <div className="py-2 flex items-start justify-between gap-3">
              <dt className="text-zinc-500 shrink-0">Utgivare</dt>
              <dd className="font-medium text-right">
                {remoteDetails.publisherCompanies.map((c, idx) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => onOpenCompany?.(c.id, c.name, 'publisher')}
                    className="text-brand-red hover:underline ml-1 cursor-pointer font-semibold"
                  >
                    {c.name}
                    {idx < remoteDetails.publisherCompanies!.length - 1 ? ',' : ''}
                  </button>
                ))}
              </dd>
            </div>
          )}

          {/* Spelserie */}
          {remoteDetails?.collectionName && (
            <div className="py-2 flex items-start justify-between gap-3">
              <dt className="text-zinc-500 shrink-0 inline-flex items-center gap-1">
                <Layers className="w-3 h-3" />
                <span>Serie</span>
              </dt>
              <dd className="font-semibold text-zinc-200 text-right">
                {remoteDetails.collectionName}
              </dd>
            </div>
          )}

          {/* Genrer */}
          {displayGenres.length > 0 && (
            <div className="py-2 flex items-start justify-between gap-3">
              <dt className="text-zinc-500 shrink-0">Genre</dt>
              <dd className="font-medium text-zinc-200 text-right">{displayGenres.join(', ')}</dd>
            </div>
          )}

          {/* Plattformar */}
          {displayPlatforms.length > 0 && (
            <div className="py-2 flex items-start justify-between gap-3">
              <dt className="text-zinc-500 shrink-0">Plattformar</dt>
              <dd className="font-medium text-zinc-200 text-right">
                {displayPlatforms.join(', ')}
              </dd>
            </div>
          )}
        </dl>
      </div>

      {/* Guider & Resurser (kompakt i sidopanelen för bra 2-kolumnsbalans) */}
      <div className="bg-[#14161d] border border-white/[0.08] rounded-2xl p-4 sm:p-5 space-y-3">
        <div className="text-xs font-bold text-zinc-400 uppercase tracking-wider">
          Guider & resurser
        </div>
        <div className="space-y-1.5">
          {guideItems.map((item) => {
            const Icon = item.icon;
            return (
              <a
                key={item.title}
                href={item.href}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center justify-between gap-2.5 px-3 py-2 bg-[#0d0e12] hover:bg-white/[0.04] border border-white/[0.07] hover:border-white/15 rounded-xl transition group cursor-pointer"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    className={`w-7 h-7 rounded-lg border flex items-center justify-center shrink-0 ${item.iconColor}`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                  </span>
                  <div className="min-w-0">
                    <div
                      className={`text-xs font-semibold text-zinc-100 truncate transition ${item.hoverColor}`}
                    >
                      {item.title}
                    </div>
                    <div className="text-[11px] text-zinc-500 truncate">{item.subtitle}</div>
                  </div>
                </div>
                <ExternalLink className="w-3.5 h-3.5 text-zinc-600 group-hover:text-zinc-300 shrink-0 transition" />
              </a>
            );
          })}
        </div>
      </div>
    </aside>
  );
}
