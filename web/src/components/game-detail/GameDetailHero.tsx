'use client';

import React, { useState, useEffect } from 'react';
import { Game, GamePlayType } from '@/types/game';
import {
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
  coverUrl?: string | null;
  displayGenres: string[];
  displayReleaseYear?: number | null;
  remoteDetails: RemoteDetails | null;
  steamData: SteamData | null;
  metacriticData: MetacriticData | null;
  playerRating: number | null;
  criticRating: number | null;
  userRating: number | null;
  playTypes: GamePlayType[];
  toplistBadge: { title: string; genre?: string } | null;
  onOpenRatings: () => void;
  onOpenCoverLightbox: () => void;
  onOpenCompany?: (companyId: number, companyName: string, role: 'developer' | 'publisher') => void;
}

export function GameDetailHero({
  game,
  coverUrl,
  displayGenres,
  displayReleaseYear,
  remoteDetails,
  steamData,
  metacriticData,
  playerRating,
  criticRating,
  userRating,
  playTypes,
  toplistBadge,
  onOpenRatings,
  onOpenCoverLightbox,
  onOpenCompany,
}: GameDetailHeroProps) {
  const [coverImgFailed, setCoverImgFailed] = useState(false);

  useEffect(() => {
    setCoverImgFailed(false);
  }, [coverUrl]);

  // Välj bästa hero-bakgrund: 1) IGDB artwork, 2) IGDB screenshot, 3) suddat omslag
  const heroArtworkUrl =
    remoteDetails?.artworks?.[0]?.fullUrl ||
    remoteDetails?.artworks?.[0]?.url ||
    remoteDetails?.screenshots?.[0]?.fullUrl ||
    remoteDetails?.screenshots?.[0]?.url ||
    null;
  const isFallbackCoverBackdrop = !heroArtworkUrl && Boolean(coverUrl && !coverImgFailed);
  const backdropUrl = heroArtworkUrl || (!coverImgFailed ? coverUrl : null) || null;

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

  const cleanedGenres = displayGenres.slice(0, 3).map(cleanGenreName);
  const hasValidCover = Boolean(coverUrl && !coverImgFailed);

  return (
    <section className="relative border-b border-white/[0.08] bg-[#11131a]">
      {/* Stämningsfull Artwork Backdrop (endast bakgrundslagret har overflow-hidden) */}
      <div className="absolute inset-0 pointer-events-none select-none overflow-hidden">
        {backdropUrl ? (
          <>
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
            <div className="absolute inset-0 bg-gradient-to-t from-[#0d0e12] via-[#0d0e12]/70 to-black/35" />
            <div className="absolute inset-0 bg-gradient-to-r from-[#0d0e12]/80 via-transparent to-[#0d0e12]/45" />
          </>
        ) : (
          <div
            className="w-full h-full"
            style={{
              background:
                'radial-gradient(ellipse 70% 80% at 75% 20%, rgba(229,62,62,0.16), transparent 60%), linear-gradient(180deg, #161822 0%, #0d0e12 100%)',
            }}
          />
        )}
      </div>

      {/* Hero Main Content: Omslag + Editorial Titel + Betyg */}
      <div className="relative z-10 px-4 sm:px-7 py-6 sm:py-8 flex flex-col sm:flex-row items-center sm:items-end gap-5 sm:gap-7">
        {/* Omslag med garanterad 3:4-storlek */}
        <div
          role={hasValidCover ? 'button' : undefined}
          tabIndex={hasValidCover ? 0 : undefined}
          onClick={() => hasValidCover && onOpenCoverLightbox()}
          onKeyDown={(e) => {
            if (hasValidCover && (e.key === 'Enter' || e.key === ' ')) {
              e.preventDefault();
              onOpenCoverLightbox();
            }
          }}
          className={`w-36 sm:w-40 md:w-44 aspect-[3/4] shrink-0 rounded-2xl overflow-hidden bg-zinc-900 border border-white/15 shadow-[0_20px_50px_rgba(0,0,0,0.75)] relative group ${
            hasValidCover ? 'cursor-zoom-in focus:outline-none focus:ring-2 focus:ring-brand-red' : ''
          }`}
        >
          {hasValidCover ? (
            <img
              src={coverUrl!}
              alt={game.title}
              onError={() => setCoverImgFailed(true)}
              className="w-full h-full object-cover group-hover:scale-105 transition duration-300 block"
            />
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center p-3 text-zinc-500 bg-zinc-900/90">
              <Gamepad2 className="w-9 h-9 mb-1.5" />
              <span className="text-xs text-center font-medium">Inget omslag</span>
            </div>
          )}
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

            {displayReleaseYear && (
              <span className="font-semibold text-zinc-200">{displayReleaseYear}</span>
            )}

            {remoteDetails?.developerCompanies && remoteDetails.developerCompanies.length > 0 ? (
              <>
                {displayReleaseYear && <span className="text-zinc-500">·</span>}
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
                {displayReleaseYear && <span className="text-zinc-500">·</span>}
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
            <div className="flex flex-wrap items-center justify-center sm:justify-start gap-x-2 gap-y-1.5 text-xs text-zinc-300">
              {cleanedGenres.length > 0 && (
                <span className="font-medium text-zinc-200">{cleanedGenres.join(' · ')}</span>
              )}
              {cleanedGenres.length > 0 && playTypes.length > 0 && (
                <span className="text-zinc-500">·</span>
              )}
              {playTypes.map((pt) => (
                <span
                  key={pt}
                  className="inline-flex items-center gap-1 text-zinc-300 bg-white/[0.07] px-2 py-0.5 rounded-md border border-white/[0.08]"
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
    </section>
  );
}
