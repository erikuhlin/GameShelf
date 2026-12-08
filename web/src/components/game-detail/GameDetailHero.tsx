'use client';

import React, { useState, useRef, useEffect } from 'react';
import { Game, GamePlayType } from '@/types/game';
import {
  X,
  ArrowLeft,
  Target,
  Share2,
  MoreHorizontal,
  Heart,
  Trash2,
  Gamepad2,
  Trophy,
  Star,
  Check,
  ThumbsUp,
  User,
  Users,
  Handshake,
} from 'lucide-react';
import {
  RemoteDetails,
  SteamData,
  MetacriticData,
  cleanGenreName,
  getMatchedMetascore,
} from './types';

interface GameDetailHeroProps {
  game: Game;
  remoteDetails: RemoteDetails | null;
  steamData: SteamData | null;
  metacriticData: MetacriticData | null;
  playerRating: number | null;
  criticRating: number | null;
  userRating: number | null;
  playTypes: GamePlayType[];
  toplistBadge: { title: string; genre?: string } | null;
  isOwned: boolean;
  isWishlist: boolean;
  isTargetGoal?: boolean;
  navHistory: Game[];
  backLabel?: string;
  onBack: () => void;
  onClose: () => void;
  onToggleTargetGoal?: () => void;
  onOpenShare: () => void;
  onOpenRatings: () => void;
  onOpenCoverLightbox: () => void;
  onOpenCompany?: (companyId: number, companyName: string, role: 'developer' | 'publisher') => void;
  onMoveToWishlist: () => void;
  onRequestDelete: () => void;
}

export function GameDetailHero({
  game,
  remoteDetails,
  steamData,
  metacriticData,
  playerRating,
  criticRating,
  userRating,
  playTypes,
  toplistBadge,
  isOwned,
  isWishlist,
  isTargetGoal,
  navHistory,
  backLabel,
  onBack,
  onClose,
  onToggleTargetGoal,
  onOpenShare,
  onOpenRatings,
  onOpenCoverLightbox,
  onOpenCompany,
  onMoveToWishlist,
  onRequestDelete,
}: GameDetailHeroProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!menuOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [menuOpen]);

  // Välj bästa hero-bakgrund: 1) IGDB artwork, 2) IGDB screenshot, 3) suddat omslag
  const heroArtworkUrl =
    remoteDetails?.artworks?.[0]?.fullUrl ||
    remoteDetails?.artworks?.[0]?.url ||
    remoteDetails?.screenshots?.[0]?.fullUrl ||
    remoteDetails?.screenshots?.[0]?.url ||
    null;
  const isFallbackCoverBackdrop = !heroArtworkUrl && Boolean(game.cover_url);
  const backdropUrl = heroArtworkUrl || game.cover_url || null;

  // Betygslogik (max 3-4 rena piller)
  const metascore = getMatchedMetascore(metacriticData, game.platforms?.[0]);
  const hasMetascore = metascore !== null;
  const hasSteam = Boolean(steamData?.query_summary && steamData.query_summary.total_reviews > 0);
  const commVotes = remoteDetails?.ratingCount ?? null;
  const critCount = remoteDetails?.aggregatedRatingCount ?? null;
  const isCommReliable = commVotes !== null ? commVotes >= 5 : false;
  const isCritReliable = critCount !== null ? critCount >= 3 : false;
  const hasAnyReliable =
    hasMetascore ||
    hasSteam ||
    (Boolean(criticRating) && isCritReliable) ||
    (Boolean(playerRating) && isCommReliable);

  const showMetascore = hasMetascore;
  const showIGDBCritic = !hasMetascore && Boolean(criticRating) && (isCritReliable || !hasAnyReliable);
  const showSteam = hasSteam;
  const showIGDBCommunity = !hasSteam && Boolean(playerRating) && (isCommReliable || !hasAnyReliable);

  const cleanedGenres = game.genres?.slice(0, 3).map(cleanGenreName) || [];
  const hasBackAction = navHistory.length > 0 || Boolean(backLabel);
  const backButtonText =
    navHistory.length > 0
      ? `Tillbaka till ${navHistory[navHistory.length - 1].title}`
      : backLabel || 'Tillbaka';

  return (
    <div className="relative overflow-hidden border-b border-white/[0.08] bg-[#11131a]">
      {/* Stämningsfull Artwork Backdrop */}
      {backdropUrl ? (
        <div className="absolute inset-0 pointer-events-none select-none overflow-hidden">
          <img
            src={backdropUrl}
            alt=""
            aria-hidden="true"
            className={`w-full h-full object-cover object-center transition-opacity duration-500 ${
              isFallbackCoverBackdrop
                ? 'scale-125 blur-3xl opacity-35 saturate-150'
                : 'scale-105 opacity-45'
            }`}
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#0d0e12] via-[#0d0e12]/75 to-black/40" />
          <div className="absolute inset-0 bg-gradient-to-r from-[#0d0e12]/80 via-transparent to-[#0d0e12]/50" />
        </div>
      ) : (
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            background:
              'radial-gradient(ellipse 70% 80% at 75% 20%, rgba(229,62,62,0.16), transparent 60%), linear-gradient(180deg, #161822 0%, #0d0e12 100%)',
          }}
        />
      )}

      {/* Top Navigation Bar */}
      <div className="relative z-20 flex items-center justify-between gap-3 px-4 sm:px-7 pt-4 pb-2">
        {hasBackAction ? (
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-black/45 hover:bg-black/65 backdrop-blur-md border border-white/10 text-xs font-semibold text-zinc-200 hover:text-white transition cursor-pointer max-w-[65%]"
            title={backButtonText}
          >
            <ArrowLeft className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">{backButtonText}</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-black/45 hover:bg-black/65 backdrop-blur-md border border-white/10 text-xs font-semibold text-zinc-300 hover:text-white transition cursor-pointer"
            title="Stäng (Esc)"
          >
            <X className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Stäng</span>
          </button>
        )}

        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          {isOwned && onToggleTargetGoal && (
            <button
              type="button"
              onClick={onToggleTargetGoal}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl backdrop-blur-md border text-xs font-semibold transition cursor-pointer ${
                isTargetGoal
                  ? 'bg-amber-500/20 text-amber-300 border-amber-400/40 shadow-sm'
                  : 'bg-black/45 hover:bg-black/65 text-zinc-300 hover:text-white border-white/10'
              }`}
              title={isTargetGoal ? 'Aktivt fokusmål' : 'Sätt som fokusmål'}
            >
              <Target className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">
                {isTargetGoal ? 'Fokusmål' : 'Sätt mål'}
              </span>
            </button>
          )}

          <button
            type="button"
            onClick={onOpenShare}
            className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-xl bg-black/45 hover:bg-black/65 backdrop-blur-md border border-white/10 text-xs font-semibold text-zinc-300 hover:text-white transition cursor-pointer"
            title="Dela spelkort"
          >
            <Share2 className="w-3.5 h-3.5" />
            <span className="hidden md:inline">Dela</span>
          </button>

          {/* Overflow-meny för sekundära åtgärder (Flytta till önskelista / Ta bort) */}
          {(isOwned || isWishlist) && (
            <div className="relative" ref={menuRef}>
              <button
                type="button"
                onClick={() => setMenuOpen((prev) => !prev)}
                className="p-2 rounded-xl bg-black/45 hover:bg-black/65 backdrop-blur-md border border-white/10 text-zinc-300 hover:text-white transition cursor-pointer"
                title="Fler åtgärder"
                aria-expanded={menuOpen}
              >
                <MoreHorizontal className="w-4 h-4" />
              </button>

              {menuOpen && (
                <div className="absolute right-0 mt-2 w-52 rounded-xl bg-[#161822] border border-white/15 shadow-2xl py-1.5 z-50">
                  {isOwned && (
                    <button
                      type="button"
                      onClick={() => {
                        setMenuOpen(false);
                        onMoveToWishlist();
                      }}
                      className="w-full flex items-center gap-2.5 px-3.5 py-2 text-xs font-medium text-zinc-200 hover:bg-white/5 hover:text-white transition cursor-pointer text-left"
                    >
                      <Heart className="w-3.5 h-3.5 text-rose-400" />
                      <span>Flytta till önskelistan</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      onRequestDelete();
                    }}
                    className="w-full flex items-center gap-2.5 px-3.5 py-2 text-xs font-medium text-rose-400 hover:bg-rose-500/10 hover:text-rose-300 transition cursor-pointer text-left"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>
                      {isWishlist ? 'Ta bort från önskelistan' : 'Ta bort från biblioteket'}
                    </span>
                  </button>
                </div>
              )}
            </div>
          )}

          {hasBackAction && (
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-xl bg-black/45 hover:bg-black/65 backdrop-blur-md border border-white/10 text-zinc-300 hover:text-white transition cursor-pointer"
              title="Stäng"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Hero Main Content: Omslag + Editorial Titel + Betyg */}
      <div className="relative z-10 px-4 sm:px-7 pt-5 pb-7 flex flex-col sm:flex-row items-center sm:items-end gap-5 sm:gap-7">
        {/* Omslag */}
        <div className="w-32 sm:w-40 md:w-44 shrink-0">
          <button
            type="button"
            onClick={onOpenCoverLightbox}
            disabled={!game.cover_url}
            className="block w-full aspect-[3/4] rounded-2xl overflow-hidden bg-zinc-900 border border-white/15 shadow-[0_20px_50px_rgba(0,0,0,0.75)] group relative cursor-pointer disabled:cursor-default focus:outline-none focus:ring-2 focus:ring-brand-red"
          >
            {game.cover_url ? (
              <img
                src={game.cover_url}
                alt={game.title}
                className="w-full h-full object-cover group-hover:scale-105 transition duration-300"
              />
            ) : (
              <div className="w-full h-full flex flex-col items-center justify-center p-3 text-zinc-600">
                <Gamepad2 className="w-9 h-9 mb-1.5" />
                <span className="text-xs text-center font-medium">Inget omslag</span>
              </div>
            )}
          </button>
        </div>

        {/* Titel, metadata & betyg */}
        <div className="flex-1 min-w-0 text-center sm:text-left space-y-3">
          {/* Övre raden: Topplist-badge + år + utvecklare */}
          <div className="flex flex-wrap items-center justify-center sm:justify-start gap-x-2.5 gap-y-1.5 text-xs">
            {toplistBadge && (
              <span
                className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-amber-500/20 border border-amber-400/35 text-amber-300 font-bold shadow-sm"
                title="IGDB Weighted Rating Topplista"
              >
                <Trophy className="w-3.5 h-3.5 text-amber-400" />
                <span>{toplistBadge.title}</span>
              </span>
            )}

            {game.release_year && (
              <span className="font-semibold text-zinc-200">{game.release_year}</span>
            )}

            {remoteDetails?.developerCompanies && remoteDetails.developerCompanies.length > 0 ? (
              <>
                {game.release_year && <span className="text-zinc-500">·</span>}
                <span className="inline-flex flex-wrap items-center gap-1">
                  {remoteDetails.developerCompanies.slice(0, 2).map((c, idx) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => onOpenCompany?.(c.id, c.name, 'developer')}
                      className="text-zinc-200 hover:text-brand-red font-medium transition cursor-pointer hover:underline"
                    >
                      {c.name}
                      {idx < Math.min(remoteDetails.developerCompanies!.length, 2) - 1 ? ',' : ''}
                    </button>
                  ))}
                </span>
              </>
            ) : game.developers && game.developers.length > 0 ? (
              <>
                {game.release_year && <span className="text-zinc-500">·</span>}
                <span className="text-zinc-300 font-medium">{game.developers.join(', ')}</span>
              </>
            ) : null}
          </div>

          {/* Titel */}
          <h1 className="text-2xl sm:text-3xl md:text-4xl font-black text-white tracking-tight leading-[1.1] drop-shadow-sm">
            {game.title}
          </h1>

          {/* Genrer & Spellägen (rena Lucide-ikoner) */}
          {(cleanedGenres.length > 0 || playTypes.length > 0) && (
            <div className="flex flex-wrap items-center justify-center sm:justify-start gap-x-2 gap-y-1 text-xs text-zinc-300">
              {cleanedGenres.length > 0 && (
                <span className="font-medium text-zinc-200">{cleanedGenres.join(' · ')}</span>
              )}
              {cleanedGenres.length > 0 && playTypes.length > 0 && (
                <span className="text-zinc-500">·</span>
              )}
              {playTypes.map((pt) => (
                <span
                  key={pt}
                  className="inline-flex items-center gap-1 text-zinc-300 bg-white/[0.06] px-2 py-0.5 rounded-md border border-white/[0.06]"
                >
                  {pt === 'singlePlayer' ? (
                    <>
                      <User className="w-3 h-3 text-zinc-400" />
                      <span>Enspelare</span>
                    </>
                  ) : pt === 'multiplayer' ? (
                    <>
                      <Users className="w-3 h-3 text-zinc-400" />
                      <span>Flerspelare</span>
                    </>
                  ) : pt === 'coOp' ? (
                    <>
                      <Handshake className="w-3 h-3 text-zinc-400" />
                      <span>Co-op</span>
                    </>
                  ) : (
                    <span>{pt}</span>
                  )}
                </span>
              ))}
            </div>
          )}

          {/* Betygsbrickor (Klickbara för full betygsöversikt) */}
          {(showMetascore || showIGDBCritic || showSteam || showIGDBCommunity || userRating) && (
            <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2 pt-1">
              {showMetascore && (
                <button
                  type="button"
                  onClick={onOpenRatings}
                  className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-black/55 hover:bg-black/75 backdrop-blur-md border border-emerald-500/35 transition cursor-pointer"
                  title={
                    metacriticData?.reviewCount
                      ? `Metascore: ${metascore}/100 baserat på ${metacriticData.reviewCount} recensioner`
                      : `Metascore: ${metascore}/100`
                  }
                >
                  <span
                    className={`text-[11px] font-black text-white px-1.5 py-0.5 rounded ${
                      metascore >= 75
                        ? 'bg-emerald-600'
                        : metascore >= 50
                        ? 'bg-amber-600'
                        : 'bg-red-600'
                    }`}
                  >
                    {metascore}
                  </span>
                  <span className="text-xs font-semibold text-zinc-200">Metascore</span>
                </button>
              )}

              {showIGDBCritic && (
                <button
                  type="button"
                  onClick={onOpenRatings}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-black/55 hover:bg-black/75 backdrop-blur-md border border-blue-500/35 transition cursor-pointer"
                  title="IGDB Kritikerbetyg (klicka för detaljer)"
                >
                  <Check className="w-3.5 h-3.5 text-blue-400" />
                  <span className="text-xs font-bold text-blue-300">{criticRating}%</span>
                  <span className="text-xs text-zinc-400">
                    {isCritReliable ? 'Kritiker' : 'Få rec.'}
                  </span>
                </button>
              )}

              {showSteam && steamData?.query_summary && (
                <button
                  type="button"
                  onClick={onOpenRatings}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-black/55 hover:bg-black/75 backdrop-blur-md border border-sky-500/35 transition cursor-pointer"
                  title={`${steamData.query_summary.total_positive.toLocaleString('sv-SE')} av ${steamData.query_summary.total_reviews.toLocaleString('sv-SE')} positiva på Steam`}
                >
                  <ThumbsUp className="w-3.5 h-3.5 text-sky-400" />
                  <span className="text-xs font-bold text-sky-200">
                    {Math.round(
                      (steamData.query_summary.total_positive /
                        steamData.query_summary.total_reviews) *
                        100
                    )}
                    %
                  </span>
                  <span className="text-xs text-zinc-400">Steam</span>
                </button>
              )}

              {showIGDBCommunity && (
                <button
                  type="button"
                  onClick={onOpenRatings}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-black/55 hover:bg-black/75 backdrop-blur-md border border-white/15 transition cursor-pointer"
                  title="IGDB Spelarbetyg (klicka för detaljer)"
                >
                  <Star className="w-3.5 h-3.5 text-amber-400 fill-amber-400" />
                  <span className="text-xs font-bold text-zinc-100">{playerRating}%</span>
                  <span className="text-xs text-zinc-400">
                    {isCommReliable ? 'Spelare' : 'Få röster'}
                  </span>
                </button>
              )}

              {userRating && (
                <button
                  type="button"
                  onClick={onOpenRatings}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 backdrop-blur-md border border-amber-400/40 transition cursor-pointer"
                  title="Ditt personliga betyg"
                >
                  <Star className="w-3.5 h-3.5 text-amber-400 fill-amber-400" />
                  <span className="text-xs font-black text-amber-300">{userRating}/10</span>
                  <span className="text-xs text-amber-200/80">Ditt betyg</span>
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
