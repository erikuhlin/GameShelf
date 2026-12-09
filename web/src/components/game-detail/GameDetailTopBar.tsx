'use client';

import React, { useState, useRef, useEffect } from 'react';
import { Game } from '@/types/game';
import {
  X,
  ArrowLeft,
  Target,
  Share2,
  MoreHorizontal,
  Heart,
  Trash2,
} from 'lucide-react';

interface GameDetailTopBarProps {
  game: Game;
  coverUrl?: string | null;
  showCompactTitle: boolean;
  isOwned: boolean;
  isWishlist: boolean;
  isTargetGoal?: boolean;
  navHistory: Game[];
  backLabel?: string;
  onBack: () => void;
  onClose: () => void;
  onToggleTargetGoal?: () => void;
  onOpenShare: () => void;
  onMoveToWishlist: () => void;
  onRequestDelete: () => void;
}

export function GameDetailTopBar({
  game,
  coverUrl,
  showCompactTitle,
  isOwned,
  isWishlist,
  isTargetGoal,
  navHistory,
  backLabel,
  onBack,
  onClose,
  onToggleTargetGoal,
  onOpenShare,
  onMoveToWishlist,
  onRequestDelete,
}: GameDetailTopBarProps) {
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

  const hasStepBack = navHistory.length > 0;
  const backButtonText = hasStepBack
    ? `Tillbaka till ${navHistory[navHistory.length - 1].title}`
    : backLabel || 'Tillbaka';

  return (
    <header className="shrink-0 relative z-30 flex items-center justify-between gap-3 px-4 sm:px-6 py-3 bg-[#101218]/95 backdrop-blur-md border-b border-white/[0.08]">
      {/* Vänster: Alltid en tydlig Tillbaka-knapp */}
      <div className="flex items-center gap-2 min-w-0">
        <button
          type="button"
          onClick={hasStepBack || backLabel ? onBack : onClose}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.09] text-xs font-semibold text-zinc-200 hover:text-white transition cursor-pointer max-w-[200px] sm:max-w-[280px]"
          title={backButtonText}
        >
          <ArrowLeft className="w-3.5 h-3.5 shrink-0" />
          <span className="truncate">{backButtonText}</span>
        </button>

        {/* Kompakt titel som tonar in när man scrollat förbi heron */}
        <div
          className={`hidden md:flex items-center gap-2.5 min-w-0 pl-2 border-l border-white/10 transition-all duration-200 ${
            showCompactTitle
              ? 'opacity-100 translate-y-0'
              : 'opacity-0 -translate-y-1 pointer-events-none'
          }`}
        >
          {coverUrl && (
            <img
              src={coverUrl}
              alt=""
              className="w-6 h-8 rounded object-cover border border-white/15 shrink-0"
            />
          )}
          <span className="text-sm font-bold text-white truncate max-w-[260px] lg:max-w-[360px]">
            {game.title}
          </span>
        </div>
      </div>

      {/* Höger: Fokusmål, Dela, Fler åtgärder & Stäng */}
      <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
        {isOwned && onToggleTargetGoal && (
          <button
            type="button"
            onClick={onToggleTargetGoal}
            className={`inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-xl border text-xs font-semibold transition cursor-pointer ${
              isTargetGoal
                ? 'bg-amber-500/20 text-amber-300 border-amber-400/40 shadow-sm'
                : 'bg-white/[0.04] hover:bg-white/[0.09] text-zinc-300 hover:text-white border-white/[0.09]'
            }`}
            title={isTargetGoal ? 'Aktivt fokusmål' : 'Sätt som fokusmål'}
          >
            <Target className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">{isTargetGoal ? 'Fokusmål' : 'Sätt mål'}</span>
          </button>
        )}

        <button
          type="button"
          onClick={onOpenShare}
          className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-xl bg-white/[0.04] hover:bg-white/[0.09] border border-white/[0.09] text-xs font-semibold text-zinc-300 hover:text-white transition cursor-pointer"
          title="Dela spelkort"
        >
          <Share2 className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">Dela</span>
        </button>

        {(isOwned || isWishlist) && (
          <div className="relative" ref={menuRef}>
            <button
              type="button"
              onClick={() => setMenuOpen((prev) => !prev)}
              className="p-2 rounded-xl bg-white/[0.04] hover:bg-white/[0.09] border border-white/[0.09] text-zinc-300 hover:text-white transition cursor-pointer"
              title="Fler åtgärder"
              aria-expanded={menuOpen}
            >
              <MoreHorizontal className="w-4 h-4" />
            </button>

            {menuOpen && (
              <div className="absolute right-0 mt-2 w-56 rounded-xl bg-[#181b25] border border-white/15 shadow-2xl py-1.5 z-50">
                {isOwned && (
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      onMoveToWishlist();
                    }}
                    className="w-full flex items-center gap-2.5 px-3.5 py-2.5 text-xs font-medium text-zinc-200 hover:bg-white/[0.06] hover:text-white transition cursor-pointer text-left"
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
                  className="w-full flex items-center gap-2.5 px-3.5 py-2.5 text-xs font-medium text-rose-400 hover:bg-rose-500/10 hover:text-rose-300 transition cursor-pointer text-left"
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

        <button
          type="button"
          onClick={onClose}
          className="p-2 rounded-xl bg-white/[0.04] hover:bg-white/[0.1] border border-white/[0.09] text-zinc-300 hover:text-white transition cursor-pointer"
          title="Stäng (Esc)"
          aria-label="Stäng"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    </header>
  );
}
