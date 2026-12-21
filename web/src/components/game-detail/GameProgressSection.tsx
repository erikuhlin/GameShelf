'use client';

import React, { useState, useEffect, useRef } from 'react';
import { Game, GameTodoItem, GameStoryProgress } from '@/types/game';
import {
  parseStoryProgressPercent,
  formatStoryProgressValue,
  getStoryProgressStageLabel,
} from '@/lib/storyProgress';
import { Gauge, Clock, RotateCcw, ListChecks } from 'lucide-react';
import { GameWalkthroughSection } from '../GameWalkthroughSection';

interface GameProgressSectionProps {
  game: Game;
  todos: GameTodoItem[];
  storyProgress: GameStoryProgress | null;
  mainHours?: number;
  onStoryProgressChange: (next: string | null) => void;
  onUpdateTodos: (updatedTodos: GameTodoItem[]) => void;
}

const QUICK_PERCENTAGES = [0, 25, 50, 75, 100] as const;

export function GameProgressSection({
  game,
  todos,
  storyProgress,
  mainHours,
  onStoryProgressChange,
  onUpdateTodos,
}: GameProgressSectionProps) {
  const [mode, setMode] = useState<'percent' | 'chapters'>(() =>
    todos.length > 0 ? 'chapters' : 'percent'
  );
  const [draftPercent, setDraftPercent] = useState<number>(
    () => parseStoryProgressPercent(storyProgress) ?? 0
  );

  const isDraggingRef = useRef(false);
  const lastCommittedRef = useRef<number>(parseStoryProgressPercent(storyProgress) ?? 0);

  // Återställ flik och procent vid spelbyte
  useEffect(() => {
    setMode(todos.length > 0 ? 'chapters' : 'percent');
    const parsed = parseStoryProgressPercent(storyProgress) ?? 0;
    setDraftPercent(parsed);
    lastCommittedRef.current = parsed;
    isDraggingRef.current = false;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [game.id]);

  // Synka externa ändringar (t.ex. Supabase Realtime) så länge användaren inte drar i slidern
  useEffect(() => {
    if (isDraggingRef.current) return;
    const parsed = parseStoryProgressPercent(storyProgress) ?? 0;
    setDraftPercent(parsed);
    lastCommittedRef.current = parsed;
  }, [storyProgress]);

  const commitPercent = (value: number) => {
    const clamped = Math.max(0, Math.min(100, Math.round(value)));
    if (clamped === lastCommittedRef.current) return;
    lastCommittedRef.current = clamped;
    onStoryProgressChange(formatStoryProgressValue(clamped));
  };

  const handleQuickPreset = (preset: number) => {
    setDraftPercent(preset);
    commitPercent(preset);
  };

  const doneCount = todos.filter((t) => t.isDone).length;
  const totalCount = todos.length;
  const todoPercent = totalCount > 0 ? Math.round((doneCount / totalCount) * 100) : 0;

  const isComplete = draftPercent >= 100;
  const stageLabel = getStoryProgressStageLabel(draftPercent);
  const fillColor = isComplete ? '#10b981' : '#e53e3e';
  const remainingHours =
    draftPercent > 0 && draftPercent < 100 && mainHours && mainHours > 0
      ? Math.max(1, Math.round((mainHours * (100 - draftPercent)) / 100))
      : null;

  return (
    <section className="bg-[#14161d] border border-white/[0.08] rounded-2xl p-4 sm:p-5 space-y-4">
      {/* Header med segmenterad pill-växlare */}
      <div className="flex items-center justify-between gap-3">
        <h3 className="text-xs font-bold text-zinc-400 uppercase tracking-wider inline-flex items-center gap-2">
          <Gauge className="w-3.5 h-3.5 text-brand-red" />
          <span>Framsteg</span>
        </h3>

        <div className="inline-flex items-center bg-[#0d0e12] border border-white/[0.08] p-1 rounded-xl gap-0.5">
          <button
            type="button"
            onClick={() => setMode('percent')}
            className={`px-3 py-1 rounded-lg text-xs font-semibold transition cursor-pointer ${
              mode === 'percent'
                ? 'bg-white/[0.1] text-white shadow-sm'
                : 'text-zinc-400 hover:text-zinc-200'
            }`}
          >
            Procent
          </button>

          <button
            type="button"
            onClick={() => setMode('chapters')}
            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-semibold transition cursor-pointer ${
              mode === 'chapters'
                ? 'bg-white/[0.1] text-white shadow-sm'
                : 'text-zinc-400 hover:text-zinc-200'
            }`}
          >
            <span>Kapitel</span>
            {totalCount > 0 && (
              <span className="text-[10px] font-bold tabular-nums px-1.5 py-0.2 rounded-full bg-white/[0.08] text-zinc-200">
                {doneCount}/{totalCount}
              </span>
            )}
          </button>
        </div>
      </div>

      {/* Läge 1: Procentslider */}
      {mode === 'percent' ? (
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="text-sm font-semibold text-white">Main story</span>
              <span
                className={`px-2 py-0.5 rounded-full text-[11px] font-semibold border ${
                  isComplete
                    ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                    : draftPercent > 0
                    ? 'bg-brand-red/15 text-red-300 border-brand-red/30'
                    : 'bg-white/[0.04] text-zinc-400 border-white/[0.08]'
                }`}
              >
                {stageLabel}
              </span>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {draftPercent > 0 && (
                <button
                  type="button"
                  onClick={() => handleQuickPreset(0)}
                  className="p-1.5 rounded-lg text-zinc-500 hover:text-zinc-200 hover:bg-white/[0.06] transition cursor-pointer"
                  title="Nollställ framsteg"
                  aria-label="Nollställ framsteg"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>
              )}
              <span
                className={`text-2xl font-black tabular-nums leading-none ${
                  isComplete
                    ? 'text-emerald-400'
                    : draftPercent > 0
                    ? 'text-white'
                    : 'text-zinc-500'
                }`}
              >
                {draftPercent}%
              </span>
            </div>
          </div>

          <div className="py-1">
            <input
              type="range"
              min={0}
              max={100}
              step={1}
              value={draftPercent}
              aria-label="Main story framsteg i procent"
              onPointerDown={() => {
                isDraggingRef.current = true;
              }}
              onTouchStart={() => {
                isDraggingRef.current = true;
              }}
              onChange={(e) => {
                const nextVal = Number(e.target.value);
                setDraftPercent(nextVal);
              }}
              onPointerUp={(e) => {
                isDraggingRef.current = false;
                commitPercent(Number(e.currentTarget.value));
              }}
              onTouchEnd={(e) => {
                isDraggingRef.current = false;
                commitPercent(Number(e.currentTarget.value));
              }}
              onKeyUp={(e) => {
                commitPercent(Number(e.currentTarget.value));
              }}
              onBlur={(e) => {
                isDraggingRef.current = false;
                commitPercent(Number(e.currentTarget.value));
              }}
              className="gs-progress-slider w-full cursor-pointer"
              style={{
                background: `linear-gradient(to right, ${fillColor} ${draftPercent}%, rgba(255,255,255,0.10) ${draftPercent}%)`,
              }}
            />
          </div>

          <div className="grid grid-cols-5 gap-1.5">
            {QUICK_PERCENTAGES.map((preset) => {
              const isActive = draftPercent === preset;
              return (
                <button
                  key={preset}
                  type="button"
                  onClick={() => handleQuickPreset(preset)}
                  className={`py-2 rounded-xl text-xs font-semibold tabular-nums transition cursor-pointer border ${
                    isActive
                      ? preset === 100
                        ? 'bg-emerald-600 text-white border-emerald-500 shadow-sm'
                        : 'bg-brand-red text-white border-brand-red shadow-sm shadow-brand-red/25'
                      : 'bg-[#0d0e12] text-zinc-400 border-white/[0.07] hover:bg-white/[0.05] hover:text-zinc-200'
                  }`}
                >
                  {preset}%
                </button>
              );
            })}
          </div>

          {remainingHours !== null && mainHours && (
            <div className="flex items-center gap-1.5 text-xs text-zinc-400">
              <Clock className="w-3.5 h-3.5 text-zinc-500" />
              <span>
                Ca {remainingHours}h kvar av ~{mainHours}h main story
              </span>
            </div>
          )}

          {totalCount > 0 && (
            <div className="flex items-center justify-between gap-3 px-3 py-2.5 rounded-xl bg-[#0d0e12] border border-white/[0.07] text-xs">
              <div className="flex items-center gap-2 text-zinc-400 min-w-0">
                <ListChecks className="w-3.5 h-3.5 text-zinc-500 shrink-0" />
                <span className="truncate">
                  Kapitellistan ({doneCount}/{totalCount} · {todoPercent}%) styr totalt framsteg i biblioteket.
                </span>
              </div>
              <button
                type="button"
                onClick={() => setMode('chapters')}
                className="text-brand-red hover:text-red-400 font-semibold shrink-0 cursor-pointer transition"
              >
                Visa kapitel
              </button>
            </div>
          )}
        </div>
      ) : (
        /* Läge 2: Kapitel & uppdrag (embedded) */
        <GameWalkthroughSection
          game={{ ...game, todos }}
          embedded
          onUpdateTodos={onUpdateTodos}
        />
      )}
    </section>
  );
}
