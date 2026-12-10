'use client';

import React, { useEffect } from 'react';
import { Game, GameCollection, PlayStatus } from '@/types/game';
import {
  X,
  ChevronLeft,
  ChevronRight,
  Bookmark,
  Check,
  Plus,
  Gamepad2,
  Trophy,
  Package,
  Play,
  Star,
  ThumbsUp,
  AlertTriangle,
  Info,
  Trash2,
  ExternalLink,
} from 'lucide-react';
import {
  LightboxImage,
  MetacriticData,
  SteamData,
  RemoteDetails,
  getMatchedMetascore,
} from './types';

/* ============ 1. Lightbox med pilnavigering & räknare ============ */
interface LightboxModalProps {
  images: LightboxImage[];
  index: number;
  onChangeIndex: (next: number) => void;
  onClose: () => void;
}

export function LightboxModal({
  images,
  index,
  onChangeIndex,
  onClose,
}: LightboxModalProps) {
  const total = images.length;
  const current = images[index];

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      } else if (e.key === 'ArrowRight' && total > 1) {
        onChangeIndex((index + 1) % total);
      } else if (e.key === 'ArrowLeft' && total > 1) {
        onChangeIndex((index - 1 + total) % total);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [index, total, onChangeIndex, onClose]);

  if (!current) return null;

  return (
    <div
      className="fixed inset-0 z-[95] bg-black/95 backdrop-blur-md flex flex-col items-center justify-center p-4 sm:p-8"
      onClick={onClose}
    >
      {/* Top bar */}
      <div
        className="w-full max-w-6xl flex items-center justify-between mb-3 text-xs text-zinc-300"
        onClick={(e) => e.stopPropagation()}
      >
        <span className="truncate font-medium">
          {current.caption || (total > 1 ? `Bild ${index + 1} av ${total}` : 'Förhandsvisning')}
        </span>
        <div className="flex items-center gap-3 shrink-0">
          {total > 1 && (
            <span className="px-2.5 py-1 rounded-full bg-white/10 text-zinc-200 font-semibold">
              {index + 1} / {total}
            </span>
          )}
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-full bg-white/10 hover:bg-white/20 text-white transition cursor-pointer"
            title="Stäng (Esc)"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Image + arrows */}
      <div
        className="relative flex-1 w-full max-w-6xl flex items-center justify-center min-h-0"
        onClick={(e) => e.stopPropagation()}
      >
        {total > 1 && (
          <button
            type="button"
            onClick={() => onChangeIndex((index - 1 + total) % total)}
            className="absolute left-2 sm:left-4 z-10 p-2.5 rounded-full bg-black/70 hover:bg-black/90 border border-white/15 text-white transition cursor-pointer"
            title="Föregående bild (←)"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
        )}

        <img
          src={current.url}
          alt={current.caption || 'Fullscreen preview'}
          className="max-w-full max-h-[82vh] object-contain rounded-xl shadow-2xl border border-white/10"
        />

        {total > 1 && (
          <button
            type="button"
            onClick={() => onChangeIndex((index + 1) % total)}
            className="absolute right-2 sm:right-4 z-10 p-2.5 rounded-full bg-black/70 hover:bg-black/90 border border-white/15 text-white transition cursor-pointer"
            title="Nästa bild (→)"
          >
            <ChevronRight className="w-5 h-5" />
          </button>
        )}
      </div>
    </div>
  );
}

/* ============ 2. Flytta till Biblioteket Modal ============ */
interface MoveToLibraryModalProps {
  gameTitle: string;
  onChoose: (choice: 'playing' | 'backlog' | 'completed') => void;
  onClose: () => void;
}

export function MoveToLibraryModal({
  gameTitle,
  onChoose,
  onClose,
}: MoveToLibraryModalProps) {
  return (
    <div
      className="fixed inset-0 z-[90] flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-[#14161d] border border-white/10 rounded-2xl max-w-sm w-full p-5 space-y-4 shadow-2xl">
        <div>
          <h3 className="text-base font-bold text-white">Lägg till i biblioteket</h3>
          <p className="text-xs text-zinc-400 mt-1">
            Välj hur du vill lägga till <strong className="text-zinc-200">{gameTitle}</strong>:
          </p>
        </div>

        <div className="space-y-2">
          <button
            type="button"
            onClick={() => onChoose('playing')}
            className="w-full flex items-center justify-between px-4 py-3 bg-white/[0.04] hover:bg-white/[0.08] text-left rounded-xl transition border border-white/[0.08] group cursor-pointer"
          >
            <div className="flex items-center gap-3">
              <span className="w-9 h-9 rounded-xl bg-brand-red/15 border border-brand-red/30 text-brand-red flex items-center justify-center">
                <Play className="w-4 h-4 fill-current" />
              </span>
              <div>
                <div className="text-sm font-semibold text-white group-hover:text-brand-red transition">
                  Börja spela nu
                </div>
                <div className="text-xs text-zinc-400">Sätter status till Spelar nu</div>
              </div>
            </div>
            <ChevronRight className="w-4 h-4 text-zinc-500 group-hover:text-brand-red transition" />
          </button>

          <button
            type="button"
            onClick={() => onChoose('backlog')}
            className="w-full flex items-center justify-between px-4 py-3 bg-white/[0.04] hover:bg-white/[0.08] text-left rounded-xl transition border border-white/[0.08] group cursor-pointer"
          >
            <div className="flex items-center gap-3">
              <span className="w-9 h-9 rounded-xl bg-zinc-700/30 border border-white/10 text-zinc-300 flex items-center justify-center">
                <Package className="w-4 h-4" />
              </span>
              <div>
                <div className="text-sm font-semibold text-white group-hover:text-zinc-100 transition">
                  Lägg i Backlog
                </div>
                <div className="text-xs text-zinc-400">Sätter status till Ej påbörjat</div>
              </div>
            </div>
            <ChevronRight className="w-4 h-4 text-zinc-500 group-hover:text-white transition" />
          </button>

          <button
            type="button"
            onClick={() => onChoose('completed')}
            className="w-full flex items-center justify-between px-4 py-3 bg-white/[0.04] hover:bg-white/[0.08] text-left rounded-xl transition border border-white/[0.08] group cursor-pointer"
          >
            <div className="flex items-center gap-3">
              <span className="w-9 h-9 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 flex items-center justify-center">
                <Trophy className="w-4 h-4" />
              </span>
              <div>
                <div className="text-sm font-semibold text-white group-hover:text-emerald-400 transition">
                  Har redan klarat
                </div>
                <div className="text-xs text-zinc-400">Sätter status och milstolpe till Klar</div>
              </div>
            </div>
            <ChevronRight className="w-4 h-4 text-zinc-500 group-hover:text-emerald-400 transition" />
          </button>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="w-full py-2 text-xs font-semibold text-zinc-400 hover:text-white transition cursor-pointer"
        >
          Avbryt
        </button>
      </div>
    </div>
  );
}

/* ============ 3. Samlingshanterare Modal ============ */
interface CollectionPickerModalProps {
  game: Game;
  collections: GameCollection[];
  newCollectionName: string;
  isCreatingCollection: boolean;
  onChangeNewName: (val: string) => void;
  onSetIsCreating: (val: boolean) => void;
  onToggleCollection?: (gameId: string, collectionId: string) => void;
  onCreateCollection?: (name: string, gameId: string) => Promise<void> | void;
  onClose: () => void;
}

export function CollectionPickerModal({
  game,
  collections,
  newCollectionName,
  isCreatingCollection,
  onChangeNewName,
  onSetIsCreating,
  onToggleCollection,
  onCreateCollection,
  onClose,
}: CollectionPickerModalProps) {
  return (
    <div
      className="fixed inset-0 z-[90] flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-[#14161d] border border-white/10 rounded-2xl max-w-md w-full p-5 space-y-4 shadow-2xl">
        <div className="flex items-center justify-between border-b border-white/[0.08] pb-3">
          <div className="flex items-center gap-2">
            <Bookmark className="w-4 h-4 text-brand-red" />
            <h3 className="text-base font-bold text-white">Hantera samlingar</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-zinc-400 hover:text-white p-1 rounded-lg hover:bg-white/5 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-1.5 max-h-60 overflow-y-auto pr-1">
          {collections.length === 0 ? (
            <p className="text-xs text-zinc-400 py-3 text-center">
              Du har inte skapat några samlingar än.
            </p>
          ) : (
            collections.map((col) => {
              const isChecked = Boolean(
                col.game_ids?.includes(game.id) ||
                  (game.igdb_id && col.game_ids?.includes(String(game.igdb_id)))
              );
              return (
                <button
                  key={col.id}
                  type="button"
                  onClick={() => onToggleCollection?.(game.id, col.id)}
                  className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm font-medium transition cursor-pointer ${
                    isChecked
                      ? 'bg-brand-red/15 text-white border border-brand-red/40'
                      : 'bg-white/[0.04] text-zinc-300 hover:bg-white/[0.08] border border-transparent'
                  }`}
                >
                  <span className="truncate">{col.name}</span>
                  {isChecked ? (
                    <Check className="w-4 h-4 text-brand-red shrink-0" />
                  ) : (
                    <Plus className="w-4 h-4 text-zinc-500 shrink-0" />
                  )}
                </button>
              );
            })
          )}
        </div>

        <div className="pt-2 border-t border-white/[0.08]">
          {isCreatingCollection ? (
            <div className="space-y-2">
              <input
                type="text"
                value={newCollectionName}
                onChange={(e) => onChangeNewName(e.target.value)}
                placeholder="Namn på samling (t.ex. Nostalgi, Favoriter)..."
                className="w-full bg-[#0d0e12] border border-white/15 rounded-xl px-3 py-2 text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-brand-red"
                autoFocus
              />
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={async () => {
                    if (!newCollectionName.trim()) return;
                    await onCreateCollection?.(newCollectionName.trim(), game.id);
                    onChangeNewName('');
                    onSetIsCreating(false);
                  }}
                  className="px-3 py-1.5 bg-brand-red hover:bg-brand-redPressed text-white rounded-lg text-xs font-bold transition cursor-pointer"
                >
                  Skapa & lägg till
                </button>
                <button
                  type="button"
                  onClick={() => onSetIsCreating(false)}
                  className="px-3 py-1.5 bg-white/5 hover:bg-white/10 text-zinc-300 rounded-lg text-xs transition cursor-pointer"
                >
                  Avbryt
                </button>
              </div>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => onSetIsCreating(true)}
              className="text-xs text-zinc-400 hover:text-brand-red flex items-center gap-1.5 font-semibold transition cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Skapa ny samling...</span>
            </button>
          )}
        </div>

        <button
          type="button"
          onClick={onClose}
          className="w-full py-2.5 bg-white/10 hover:bg-white/15 text-white text-xs font-bold rounded-xl transition cursor-pointer"
        >
          Klar
        </button>
      </div>
    </div>
  );
}

/* ============ 4. Plattformshanterare Modal ============ */
interface PlatformPickerModalProps {
  status: PlayStatus;
  platforms: string[];
  availablePlatformChoices: string[];
  onTogglePlatform: (plat: string) => void;
  onSetPrimaryPlatform: (plat: string) => void;
  onClose: () => void;
}

export function PlatformPickerModal({
  status,
  platforms,
  availablePlatformChoices,
  onTogglePlatform,
  onSetPrimaryPlatform,
  onClose,
}: PlatformPickerModalProps) {
  return (
    <div
      className="fixed inset-0 z-[90] flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-[#14161d] border border-white/10 rounded-2xl max-w-md w-full p-5 space-y-4 shadow-2xl">
        <div className="flex items-center justify-between pb-3 border-b border-white/[0.08]">
          <div>
            <h3 className="text-base font-bold text-white flex items-center gap-2">
              <Gamepad2 className="w-5 h-5 text-purple-400" />
              <span>{status === 'completed' ? 'Spelade på' : 'Spelar på'}</span>
            </h3>
            <p className="text-xs text-zinc-400 mt-0.5">
              Välj en eller flera plattformar du äger eller spelar spelet på.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-zinc-400 hover:text-white p-1 rounded-lg hover:bg-white/5 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="max-h-[360px] overflow-y-auto space-y-1.5 pr-1">
          {availablePlatformChoices.map((plat) => {
            const isSelected = platforms.some((p) => p.toLowerCase() === plat.toLowerCase());
            const isPrimary = platforms[0]?.toLowerCase() === plat.toLowerCase();

            return (
              <div
                key={plat}
                className={`flex items-center justify-between px-3.5 py-2.5 rounded-xl border transition cursor-pointer ${
                  isSelected
                    ? 'bg-purple-500/15 border-purple-500/40 text-white'
                    : 'bg-[#0d0e12]/70 border-white/[0.07] text-zinc-300 hover:bg-white/[0.05] hover:text-white'
                }`}
                onClick={() => onTogglePlatform(plat)}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <div
                    className={`w-5 h-5 rounded-md flex items-center justify-center border transition ${
                      isSelected
                        ? 'bg-purple-600 border-purple-500 text-white'
                        : 'border-zinc-700 bg-zinc-900'
                    }`}
                  >
                    {isSelected && <Check className="w-3.5 h-3.5" />}
                  </div>
                  <span className="text-sm font-medium truncate">{plat}</span>
                  {isSelected && isPrimary && platforms.length > 1 && (
                    <span className="text-[10px] uppercase font-bold px-2 py-0.5 rounded-full bg-purple-500/20 text-purple-300 border border-purple-500/30">
                      {status === 'completed' ? 'Spelade på' : 'Primär'}
                    </span>
                  )}
                </div>

                {isSelected && !isPrimary && platforms.length > 1 && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onSetPrimaryPlatform(plat);
                    }}
                    className="text-[11px] font-semibold text-zinc-400 hover:text-purple-300 px-2 py-1 rounded hover:bg-purple-900/40 transition cursor-pointer"
                  >
                    Sätt som primär
                  </button>
                )}
              </div>
            );
          })}
        </div>

        <div className="pt-2 border-t border-white/[0.08] flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 bg-purple-600 hover:bg-purple-500 text-white text-xs font-bold rounded-xl transition cursor-pointer"
          >
            Klar
          </button>
        </div>
      </div>
    </div>
  );
}

/* ============ 5. Betygsdetaljer Modal ============ */
interface RatingsDetailModalProps {
  game: Game;
  metacriticData: MetacriticData | null;
  steamData: SteamData | null;
  remoteDetails: RemoteDetails | null;
  playerRating: number | null;
  criticRating: number | null;
  userRating: number | null;
  onClose: () => void;
}

export function RatingsDetailModal({
  game,
  metacriticData,
  steamData,
  remoteDetails,
  playerRating,
  criticRating,
  userRating,
  onClose,
}: RatingsDetailModalProps) {
  const preferredPlatform = game.platforms?.[0];
  const activeMetascore = getMatchedMetascore(metacriticData, preferredPlatform);

  return (
    <div
      className="fixed inset-0 z-[90] flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-[#14161d] border border-white/10 rounded-2xl w-full max-w-md p-6 space-y-4 shadow-2xl max-h-[85vh] overflow-y-auto">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-base font-bold text-white">Betyg & Recensioner</h3>
            <p className="text-xs text-zinc-400">{game.title}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-zinc-400 hover:text-white rounded-lg hover:bg-white/5 transition cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-3">
          {metacriticData && activeMetascore !== null && (
            <div className="p-3.5 bg-[#0d0e12] border border-emerald-500/30 rounded-xl space-y-2">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span
                    className={`text-[10px] font-black text-white px-1.5 py-0.5 rounded ${
                      activeMetascore >= 75
                        ? 'bg-emerald-600'
                        : activeMetascore >= 50
                        ? 'bg-amber-600'
                        : 'bg-red-600'
                    }`}
                  >
                    M
                  </span>
                  <span className="text-sm font-bold text-white">Metacritic Metascore</span>
                </div>
                {metacriticData.mustPlay ? (
                  <span className="text-[10px] font-bold text-amber-300 bg-amber-500/20 px-2 py-0.5 rounded-full border border-amber-500/30">
                    Must-Play · {activeMetascore}
                  </span>
                ) : (
                  <span className="text-xs font-extrabold text-emerald-400">
                    {activeMetascore} / 100
                  </span>
                )}
              </div>

              <div className="text-xs text-zinc-400">
                {metacriticData.sentiment && (
                  <span className="text-zinc-200 font-semibold">{metacriticData.sentiment}. </span>
                )}
                {metacriticData.reviewCount ? (
                  <>
                    Baserat på <strong className="text-zinc-200">{metacriticData.reviewCount}</strong>{' '}
                    professionella recensioner.
                  </>
                ) : (
                  <>Officiellt branschsnitt från Metacritic.</>
                )}
              </div>

              {metacriticData.platforms &&
                metacriticData.platforms.filter((p) => p.score).length > 1 && (
                  <div className="pt-2 border-t border-white/[0.07] space-y-1.5">
                    <div className="text-[11px] font-semibold text-zinc-400">
                      Betyg per plattform:
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                      {metacriticData.platforms
                        .filter((p) => p.score)
                        .map((p) => {
                          const isUsers =
                            preferredPlatform &&
                            (p.name.toLowerCase().includes(preferredPlatform.toLowerCase()) ||
                              preferredPlatform.toLowerCase().includes(p.name.toLowerCase()));
                          const pScore = p.score!;
                          return (
                            <div
                              key={p.slug || p.name}
                              className={`flex items-center justify-between px-2.5 py-1 rounded-lg text-xs ${
                                isUsers
                                  ? 'bg-emerald-500/10 border border-emerald-500/30'
                                  : 'bg-white/[0.03] border border-white/[0.06]'
                              }`}
                            >
                              <div className="flex items-center gap-1.5 min-w-0">
                                <span
                                  className={`text-[10px] font-bold px-1.5 py-0.5 rounded text-white ${
                                    pScore >= 75
                                      ? 'bg-emerald-600'
                                      : pScore >= 50
                                      ? 'bg-amber-600'
                                      : 'bg-red-600'
                                  }`}
                                >
                                  {pScore}
                                </span>
                                <span
                                  className={`truncate ${
                                    isUsers ? 'font-bold text-white' : 'text-zinc-300'
                                  }`}
                                >
                                  {p.name}
                                </span>
                              </div>
                              {p.reviewCount && (
                                <span className="text-[10px] text-zinc-500 shrink-0">
                                  {p.reviewCount} rec.
                                </span>
                              )}
                            </div>
                          );
                        })}
                    </div>
                  </div>
                )}

              {metacriticData.url && (
                <a
                  href={metacriticData.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[11px] text-sky-400 hover:text-sky-300 inline-flex items-center gap-1 font-medium pt-1"
                >
                  <span>Läs alla recensioner på Metacritic</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              )}
            </div>
          )}

          {steamData?.query_summary && steamData.query_summary.total_reviews > 0 && (
            <div className="p-3.5 bg-[#0d0e12] border border-sky-500/30 rounded-xl space-y-1.5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <ThumbsUp className="w-4 h-4 text-sky-400" />
                  <span className="text-sm font-bold text-white">Steam Spelaromdömen</span>
                </div>
                <span className="text-xs font-extrabold text-sky-400">
                  {Math.round(
                    (steamData.query_summary.total_positive /
                      steamData.query_summary.total_reviews) *
                      100
                  )}
                  %
                </span>
              </div>
              <div className="text-xs font-semibold text-zinc-300">
                {steamData.query_summary.review_score_desc}
              </div>
              <div className="text-xs text-zinc-400">
                Baserat på{' '}
                <strong className="text-zinc-200">
                  {steamData.query_summary.total_reviews.toLocaleString('sv-SE')}
                </strong>{' '}
                recensioner ({steamData.query_summary.total_positive.toLocaleString('sv-SE')}{' '}
                positiva, {steamData.query_summary.total_negative.toLocaleString('sv-SE')}{' '}
                negativa).
              </div>
            </div>
          )}

          {playerRating && (
            <div className="p-3.5 bg-[#0d0e12] border border-amber-500/30 rounded-xl space-y-2">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Star className="w-4 h-4 text-amber-400 fill-amber-400" />
                  <span className="text-sm font-bold text-white">IGDB Community</span>
                </div>
                <span className="text-xs font-extrabold text-amber-400">{playerRating}%</span>
              </div>
              <div className="text-xs text-zinc-400">
                {remoteDetails?.ratingCount ? (
                  <>
                    Baserat på{' '}
                    <strong className="text-zinc-200">
                      {remoteDetails.ratingCount.toLocaleString('sv-SE')}
                    </strong>{' '}
                    spelarröster på IGDB.
                  </>
                ) : (
                  <>Spelarnas communitybetyg på IGDB.</>
                )}
              </div>
              {typeof remoteDetails?.ratingCount === 'number' && remoteDetails.ratingCount < 5 && (
                <div className="flex items-start gap-2 p-2 bg-amber-500/10 border border-amber-500/25 rounded-lg text-[11px] text-amber-300">
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                  <span>
                    Litet röstunderlag: endast {remoteDetails.ratingCount} spelarröst
                    {remoteDetails.ratingCount === 1 ? '' : 'er'} på IGDB.
                  </span>
                </div>
              )}
            </div>
          )}

          {criticRating && (
            <div className="p-3.5 bg-[#0d0e12] border border-blue-500/30 rounded-xl space-y-2">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Check className="w-4 h-4 text-blue-400" />
                  <span className="text-sm font-bold text-white">IGDB Kritikerbetyg</span>
                </div>
                <span className="text-xs font-extrabold text-blue-300">{criticRating}%</span>
              </div>
              <div className="text-xs text-zinc-400">
                {remoteDetails?.aggregatedRatingCount ? (
                  <>
                    Baserat på{' '}
                    <strong className="text-zinc-200">
                      {remoteDetails.aggregatedRatingCount.toLocaleString('sv-SE')}
                    </strong>{' '}
                    professionella recensioner.
                  </>
                ) : (
                  <>Aggregerat genomsnitt från speltidningar och sajter.</>
                )}
              </div>
              {typeof remoteDetails?.aggregatedRatingCount === 'number' &&
                remoteDetails.aggregatedRatingCount < 3 && (
                  <div className="flex items-start gap-2 p-2 bg-blue-500/10 border border-blue-500/25 rounded-lg text-[11px] text-blue-300">
                    <Info className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                    <span>
                      Endast {remoteDetails.aggregatedRatingCount} kritikerrecension
                      {remoteDetails.aggregatedRatingCount === 1 ? '' : 'er'} på IGDB.
                    </span>
                  </div>
                )}
            </div>
          )}

          {userRating && (
            <div className="p-3.5 bg-[#0d0e12] border border-white/10 rounded-xl flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Star className="w-4 h-4 text-amber-400 fill-amber-400" />
                <span className="text-sm font-bold text-white">Ditt personliga betyg</span>
              </div>
              <span className="text-sm font-black text-amber-400">{userRating} / 10</span>
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={onClose}
          className="w-full py-2.5 bg-white/10 hover:bg-white/15 text-white rounded-xl text-xs font-bold transition cursor-pointer"
        >
          Stäng
        </button>
      </div>
    </div>
  );
}

/* ============ 6. Bekräfta radering Modal ============ */
interface DeleteConfirmModalProps {
  gameTitle: string;
  isWishlist: boolean;
  isDeleting?: boolean;
  errorMessage?: string | null;
  onConfirm: () => void;
  onClose: () => void;
}

export function DeleteConfirmModal({
  gameTitle,
  isWishlist,
  isDeleting = false,
  errorMessage = null,
  onConfirm,
  onClose,
}: DeleteConfirmModalProps) {
  return (
    <div
      className="fixed inset-0 z-[90] flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm"
      onClick={(e) => {
        if (e.target === e.currentTarget && !isDeleting) onClose();
      }}
    >
      <div className="bg-[#14161d] border border-rose-500/30 rounded-2xl max-w-sm w-full p-5 space-y-4 shadow-2xl">
        <div className="flex items-start gap-3">
          <span className="w-10 h-10 rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-400 flex items-center justify-center shrink-0">
            <Trash2 className="w-5 h-5" />
          </span>
          <div>
            <h3 className="text-sm font-bold text-white">
              {isWishlist ? 'Ta bort från önskelistan?' : 'Ta bort från biblioteket?'}
            </h3>
            <p className="text-xs text-zinc-400 mt-1 leading-relaxed">
              Är du säker på att du vill ta bort <strong className="text-zinc-200">{gameTitle}</strong>?
              {!isWishlist && ' Dina anteckningar och framsteg för spelet tas bort.'}
            </p>
          </div>
        </div>

        {errorMessage && (
          <div className="p-2.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-300">
            {errorMessage}
          </div>
        )}

        <div className="flex gap-2 justify-end pt-1">
          <button
            type="button"
            disabled={isDeleting}
            onClick={onClose}
            className="px-4 py-2 bg-white/5 hover:bg-white/10 disabled:opacity-50 text-zinc-300 text-xs font-semibold rounded-xl transition cursor-pointer"
          >
            Avbryt
          </button>
          <button
            type="button"
            disabled={isDeleting}
            onClick={onConfirm}
            className="px-4 py-2 bg-rose-600 hover:bg-rose-500 disabled:opacity-50 text-white text-xs font-bold rounded-xl transition cursor-pointer"
          >
            {isDeleting ? 'Tar bort...' : 'Ja, ta bort'}
          </button>
        </div>
      </div>
    </div>
  );
}
