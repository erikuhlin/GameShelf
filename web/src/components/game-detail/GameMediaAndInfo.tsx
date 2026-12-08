'use client';

import React, { useState } from 'react';
import { Game } from '@/types/game';
import {
  Play,
  ThumbsUp,
  ThumbsDown,
  BookOpen,
  Trophy,
  Map as MapIcon,
  MessageSquare,
  ExternalLink,
  Layers,
  Gamepad2,
  Check,
  Star,
  Image as ImageIcon,
} from 'lucide-react';
import { RemoteDetails, SteamData, LightboxImage } from './types';

interface GameMediaAndInfoProps {
  game: Game;
  remoteDetails: RemoteDetails | null;
  steamData: SteamData | null;
  isLoadingDetails: boolean;
  libraryGames?: Game[];
  onOpenLightbox: (images: LightboxImage[], startIndex: number) => void;
  onSelectSimilarGame: (sg: {
    id: number;
    title: string;
    coverUrl?: string | null;
    releaseYear?: number | null;
    rating?: number | null;
  }) => void;
}

export function GameMediaAndInfo({
  game,
  remoteDetails,
  steamData,
  isLoadingDetails,
  libraryGames,
  onOpenLightbox,
  onSelectSimilarGame,
}: GameMediaAndInfoProps) {
  const [isExpandedSummary, setIsExpandedSummary] = useState(false);
  const [playingVideoIds, setPlayingVideoIds] = useState<Set<string>>(new Set());

  const summaryText = remoteDetails?.summary || game.summary || '';
  const shouldClampSummary = summaryText.length > 280;

  const screenshots = remoteDetails?.screenshots || [];
  const videos = remoteDetails?.videos?.slice(0, 2) || [];
  const hasMedia = screenshots.length > 0 || videos.length > 0;

  const handleOpenScreenshot = (idx: number) => {
    const imgs: LightboxImage[] = screenshots.map((s, i) => ({
      url: s.fullUrl || s.url,
      caption: `${game.title} — Skärmdump ${i + 1} av ${screenshots.length}`,
    }));
    onOpenLightbox(imgs, idx);
  };

  const activateVideo = (videoId: string) => {
    setPlayingVideoIds((prev) => {
      const next = new Set(prev);
      next.add(videoId);
      return next;
    });
  };

  const guideItems = [
    {
      title: 'IGN Walkthrough',
      subtitle: 'Kapitel & komplett guide',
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

  return (
    <div className="space-y-6">
      {/* Om spelet */}
      {summaryText ? (
        <section className="bg-[#14161d] border border-white/[0.08] rounded-2xl p-4 sm:p-5 space-y-2.5">
          <h3 className="text-xs font-bold text-zinc-400 uppercase tracking-wider">Om spelet</h3>
          <p
            className={`text-sm text-zinc-200 leading-relaxed ${
              shouldClampSummary && !isExpandedSummary ? 'line-clamp-4' : ''
            }`}
          >
            {summaryText}
          </p>
          {shouldClampSummary && (
            <button
              type="button"
              onClick={() => setIsExpandedSummary((prev) => !prev)}
              className="text-xs font-bold text-brand-red hover:text-red-400 transition cursor-pointer pt-0.5"
            >
              {isExpandedSummary ? 'Visa mindre' : 'Läs mer'}
            </button>
          )}
        </section>
      ) : isLoadingDetails ? (
        <div className="bg-[#14161d] border border-white/[0.08] rounded-2xl p-5 space-y-2.5 animate-pulse">
          <div className="h-3 w-24 rounded bg-white/10" />
          <div className="h-3.5 w-full rounded bg-white/10" />
          <div className="h-3.5 w-5/6 rounded bg-white/10" />
        </div>
      ) : null}

      {/* Media & Trailers (Lazy-loaded YouTube thumbnails + galleri med lightbox) */}
      {hasMedia && (
        <section className="bg-[#14161d] border border-white/[0.08] rounded-2xl p-4 sm:p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold text-zinc-400 uppercase tracking-wider inline-flex items-center gap-2">
              <ImageIcon className="w-3.5 h-3.5 text-brand-red" />
              <span>Media & trailers</span>
            </h3>
            <span className="text-xs text-zinc-500">
              {[
                screenshots.length > 0 ? `${screenshots.length} bilder` : null,
                videos.length > 0 ? `${videos.length} ${videos.length === 1 ? 'trailer' : 'trailers'}` : null,
              ]
                .filter(Boolean)
                .join(' · ')}
            </span>
          </div>

          {/* Trailers (klickbara thumbnails → laddar iframe först vid klick) */}
          {videos.length > 0 && (
            <div className={`grid gap-3 ${videos.length > 1 ? 'grid-cols-1 sm:grid-cols-2' : 'grid-cols-1'}`}>
              {videos.map((v) => {
                const isPlaying = playingVideoIds.has(v.videoId);
                return (
                  <div
                    key={v.videoId}
                    className="relative aspect-video rounded-xl overflow-hidden bg-black border border-white/10 shadow-md"
                  >
                    {isPlaying ? (
                      <iframe
                        src={`https://www.youtube.com/embed/${v.videoId}?autoplay=1`}
                        title={v.name}
                        className="w-full h-full"
                        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                        allowFullScreen
                      />
                    ) : (
                      <button
                        type="button"
                        onClick={() => activateVideo(v.videoId)}
                        className="w-full h-full relative group cursor-pointer text-left focus:outline-none"
                        title={`Spela upp ${v.name}`}
                      >
                        <img
                          src={`https://img.youtube.com/vi/${v.videoId}/hqdefault.jpg`}
                          alt={v.name}
                          className="w-full h-full object-cover group-hover:scale-105 transition duration-300 opacity-85 group-hover:opacity-100"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />
                        <div className="absolute inset-0 flex items-center justify-center">
                          <span className="w-12 h-12 rounded-full bg-brand-red/95 group-hover:bg-brand-red text-white flex items-center justify-center shadow-xl group-hover:scale-110 transition">
                            <Play className="w-5 h-5 fill-current ml-0.5" />
                          </span>
                        </div>
                        <div className="absolute bottom-2.5 left-3 right-3 flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-white truncate drop-shadow">
                            {v.name}
                          </span>
                          <span className="text-[10px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded bg-black/60 text-zinc-200 shrink-0">
                            YouTube
                          </span>
                        </div>
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {/* Skärmdumpar */}
          {screenshots.length > 0 && (
            <div className="flex gap-2.5 overflow-x-auto pb-1.5">
              {screenshots.map((s, idx) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => handleOpenScreenshot(idx)}
                  className="w-44 sm:w-52 aspect-video rounded-xl overflow-hidden border border-white/10 hover:border-brand-red/60 transition cursor-zoom-in shrink-0 relative group bg-zinc-900 focus:outline-none"
                >
                  <img
                    src={s.url}
                    alt={`${game.title} skärmdump ${idx + 1}`}
                    className="w-full h-full object-cover group-hover:scale-105 transition duration-300"
                  />
                </button>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Spelaromdömen från Steam */}
      {steamData?.query_summary && steamData.query_summary.total_reviews > 0 && (() => {
        const pct = Math.round(
          (steamData.query_summary.total_positive / steamData.query_summary.total_reviews) * 100
        );
        return (
          <section className="bg-[#14161d] border border-white/[0.08] rounded-2xl p-4 sm:p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold text-zinc-400 uppercase tracking-wider">
                Spelaromdömen
              </h3>
              <span className="text-[11px] font-bold text-sky-300 bg-sky-500/15 border border-sky-500/30 px-2.5 py-0.5 rounded-full">
                Steam
              </span>
            </div>

            <div className="p-3.5 rounded-xl bg-[#0d0e12] border border-white/[0.07] space-y-2.5">
              <div className="flex items-baseline justify-between gap-3">
                <div className="flex items-baseline gap-2.5">
                  <span className="text-2xl font-black text-sky-400">{pct}%</span>
                  <span className="text-xs font-semibold text-zinc-200">
                    {steamData.query_summary.review_score_desc}
                  </span>
                </div>
                <span className="text-xs text-zinc-500">
                  {steamData.query_summary.total_reviews.toLocaleString('sv-SE')} recensioner
                </span>
              </div>
              <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-sky-500 to-emerald-400"
                  style={{ width: `${pct}%` }}
                />
              </div>
            </div>

            {steamData.reviews && steamData.reviews.length > 0 && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {steamData.reviews.slice(0, 2).map((rev, idx) => (
                  <div
                    key={rev.recommendationid || idx}
                    className="p-3.5 bg-[#0d0e12]/80 border border-white/[0.06] rounded-xl text-xs space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2 text-[11px]">
                      <span
                        className={`inline-flex items-center gap-1 font-bold ${
                          rev.voted_up ? 'text-emerald-400' : 'text-rose-400'
                        }`}
                      >
                        {rev.voted_up ? (
                          <ThumbsUp className="w-3 h-3" />
                        ) : (
                          <ThumbsDown className="w-3 h-3" />
                        )}
                        <span>{rev.voted_up ? 'Rekommenderas' : 'Avrådes'}</span>
                      </span>
                      {rev.author?.playtime_forever ? (
                        <span className="text-zinc-500">
                          {Math.round(rev.author.playtime_forever / 60)} tim speltid
                        </span>
                      ) : null}
                    </div>
                    <p className="text-zinc-300 line-clamp-4 leading-relaxed">
                      {rev.review
                        .replace(/\[\/?(b|i|u|h1|h2|h3|url|list|\*)[^\]]*\]/gi, '')
                        .trim()}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </section>
        );
      })()}

      {/* Guider & Resurser (kompakt 2x2 grid med Lucide-ikoner) */}
      <section className="bg-[#14161d] border border-white/[0.08] rounded-2xl p-4 sm:p-5 space-y-3">
        <h3 className="text-xs font-bold text-zinc-400 uppercase tracking-wider">
          Guider & resurser
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {guideItems.map((item) => {
            const Icon = item.icon;
            return (
              <a
                key={item.title}
                href={item.href}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center justify-between gap-3 px-3.5 py-2.5 bg-[#0d0e12] hover:bg-white/[0.04] border border-white/[0.07] hover:border-white/15 rounded-xl transition group cursor-pointer"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span
                    className={`w-8 h-8 rounded-lg border flex items-center justify-center shrink-0 ${item.iconColor}`}
                  >
                    <Icon className="w-4 h-4" />
                  </span>
                  <div className="min-w-0">
                    <div
                      className={`text-xs font-bold text-zinc-100 truncate transition ${item.hoverColor}`}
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
      </section>

      {/* Liknande spel */}
      {remoteDetails?.similarGames && remoteDetails.similarGames.length > 0 && (
        <section className="space-y-3">
          <div className="flex items-center justify-between px-0.5">
            <h3 className="text-xs font-bold text-zinc-400 uppercase tracking-wider inline-flex items-center gap-2">
              <Layers className="w-3.5 h-3.5 text-brand-red" />
              <span>Liknande spel</span>
            </h3>
            <span className="text-xs text-zinc-500">{remoteDetails.similarGames.length} titlar</span>
          </div>

          <div className="flex gap-3 overflow-x-auto pb-2">
            {remoteDetails.similarGames.map((sg) => {
              const inLibrary = libraryGames?.some((g) => g.igdb_id === sg.id);
              return (
                <button
                  key={sg.id}
                  type="button"
                  onClick={() => onSelectSimilarGame(sg)}
                  className="w-28 sm:w-32 shrink-0 space-y-2 group text-left cursor-pointer focus:outline-none"
                  title={`Öppna ${sg.title}`}
                >
                  <div className="aspect-[3/4] rounded-xl overflow-hidden bg-zinc-900 border border-white/10 group-hover:border-white/30 shadow-md relative transition">
                    {sg.coverUrl ? (
                      <img
                        src={sg.coverUrl}
                        alt={sg.title}
                        className="w-full h-full object-cover group-hover:scale-105 transition duration-300"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-zinc-600">
                        <Gamepad2 className="w-6 h-6" />
                      </div>
                    )}
                    {inLibrary && (
                      <div
                        className="absolute top-2 right-2 w-5 h-5 rounded-full bg-emerald-500 text-zinc-950 flex items-center justify-center shadow"
                        title="I ditt bibliotek"
                      >
                        <Check className="w-3 h-3 stroke-[3]" />
                      </div>
                    )}
                  </div>
                  <div>
                    <div className="text-xs font-semibold text-zinc-200 line-clamp-1 group-hover:text-brand-red transition">
                      {sg.title}
                    </div>
                    <div className="flex items-center gap-1.5 text-[11px] text-zinc-500 mt-0.5">
                      {sg.releaseYear ? <span>{sg.releaseYear}</span> : null}
                      {sg.releaseYear && sg.rating ? <span>·</span> : null}
                      {sg.rating ? (
                        <span className="inline-flex items-center gap-0.5 text-amber-400 font-semibold">
                          <Star className="w-2.5 h-2.5 fill-current" />
                          <span>{sg.rating}</span>
                        </span>
                      ) : null}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}
