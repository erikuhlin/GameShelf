'use client';

import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { GameTodoItem, PlayStatus } from '@/types/game';
import { BookOpen, Pencil, Check } from 'lucide-react';
import { formatRelativeTime } from './types';

interface GameNotesSectionProps {
  gameId: string;
  status: PlayStatus;
  notes: string;
  progressNote?: string | null;
  noteUpdatedAt?: string | null;
  todos: GameTodoItem[];
  onSaveNotes: (nextNotes: string, clearLegacyProgressNote?: boolean) => void;
}

type SaveState = 'idle' | 'saving' | 'saved';

export function GameNotesSection({
  gameId,
  status,
  notes,
  progressNote,
  noteUpdatedAt,
  todos,
  onSaveNotes,
}: GameNotesSectionProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [draft, setDraft] = useState(notes);
  const [saveState, setSaveState] = useState<SaveState>('idle');

  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const autosaveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const savedBadgeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const loadedLegacyRef = useRef(false);

  // Refs för säker flush vid unmount (t.ex. om användaren stänger modalen direkt efter skrivning)
  const draftRef = useRef(draft);
  const notesRef = useRef(notes);
  const progressNoteRef = useRef(progressNote);
  const onSaveNotesRef = useRef(onSaveNotes);

  draftRef.current = draft;
  notesRef.current = notes;
  progressNoteRef.current = progressNote;
  onSaveNotesRef.current = onSaveNotes;

  const placeholder =
    status === 'completed'
      ? 'Skriv ditt omdöme eller minnen från spelet...'
      : 'Skriv en anteckning — var du slutade, builds, tips eller tankar...';

  // Bevara manuella gamla lägesanteckningar som inte kom från kapitellistan
  const legacyProgressNote = useMemo(() => {
    const raw = (progressNote || '').trim();
    if (!raw) return null;
    if (raw.toLowerCase() === 'alla uppdrag klara') return null;
    if (todos.some((t) => t.title.trim().toLowerCase() === raw.toLowerCase())) {
      return null;
    }
    const existing = (notes || '').trim();
    if (existing && existing.toLowerCase().includes(raw.toLowerCase())) {
      return null;
    }
    return raw;
  }, [progressNote, todos, notes]);

  const hasMainNotes = notes.trim().length > 0;
  const displayText = hasMainNotes ? notes : legacyProgressNote || '';
  const showSeparateLegacyBanner = hasMainNotes && Boolean(legacyProgressNote);

  const showSavedBadge = useCallback(() => {
    if (savedBadgeTimerRef.current) clearTimeout(savedBadgeTimerRef.current);
    setSaveState('saved');
    savedBadgeTimerRef.current = setTimeout(() => {
      setSaveState('idle');
    }, 1800);
  }, []);

  const commitDraft = useCallback(
    (skipBadge = false) => {
      const nextText = draftRef.current;
      const needsLegacyClear = loadedLegacyRef.current && Boolean(progressNoteRef.current);
      const changed = nextText !== notesRef.current;

      if (!changed && !needsLegacyClear) {
        if (!skipBadge) setSaveState((prev) => (prev === 'saving' ? 'idle' : prev));
        return;
      }

      if (needsLegacyClear) loadedLegacyRef.current = false;
      onSaveNotesRef.current(nextText, needsLegacyClear);
      if (!skipBadge) showSavedBadge();
    },
    [showSavedBadge]
  );

  // Justera textareans höjd automatiskt efter innehåll
  const resizeTextarea = useCallback(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.max(88, el.scrollHeight)}px`;
  }, []);

  useEffect(() => {
    if (isEditing) {
      resizeTextarea();
    }
  }, [isEditing, draft, resizeTextarea]);

  // Återställ vid spelbyte
  useEffect(() => {
    if (autosaveTimerRef.current) clearTimeout(autosaveTimerRef.current);
    if (savedBadgeTimerRef.current) clearTimeout(savedBadgeTimerRef.current);
    setIsEditing(false);
    setSaveState('idle');
    if (notes.trim().length > 0) {
      setDraft(notes);
      loadedLegacyRef.current = false;
    } else if (legacyProgressNote) {
      setDraft(legacyProgressNote);
      loadedLegacyRef.current = true;
    } else {
      setDraft('');
      loadedLegacyRef.current = false;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gameId]);

  // Synka externa Realtime-uppdateringar när användaren inte redigerar
  useEffect(() => {
    if (isEditing) return;
    if (notes.trim().length > 0) {
      setDraft(notes);
      loadedLegacyRef.current = false;
    } else if (legacyProgressNote) {
      setDraft(legacyProgressNote);
      loadedLegacyRef.current = true;
    } else {
      setDraft('');
      loadedLegacyRef.current = false;
    }
  }, [notes, legacyProgressNote, isEditing]);

  // Flush vid unmount
  useEffect(() => {
    return () => {
      if (autosaveTimerRef.current) {
        clearTimeout(autosaveTimerRef.current);
      }
      if (savedBadgeTimerRef.current) {
        clearTimeout(savedBadgeTimerRef.current);
      }
      commitDraft(true);
    };
  }, [commitDraft]);

  const startEditing = () => {
    if (notes.trim().length > 0) {
      setDraft(notes);
      loadedLegacyRef.current = false;
    } else if (legacyProgressNote) {
      setDraft(legacyProgressNote);
      loadedLegacyRef.current = true;
    } else {
      setDraft('');
      loadedLegacyRef.current = false;
    }
    setIsEditing(true);
    requestAnimationFrame(() => {
      textareaRef.current?.focus();
    });
  };

  const finishEditing = () => {
    if (autosaveTimerRef.current) {
      clearTimeout(autosaveTimerRef.current);
      autosaveTimerRef.current = null;
    }
    commitDraft();
    setIsEditing(false);
  };

  const handleDraftChange = (value: string) => {
    setDraft(value);
    draftRef.current = value;
    setSaveState('saving');
    if (autosaveTimerRef.current) clearTimeout(autosaveTimerRef.current);
    autosaveTimerRef.current = setTimeout(() => {
      commitDraft();
      autosaveTimerRef.current = null;
    }, 700);
  };

  const handleInsertLegacy = () => {
    if (!legacyProgressNote) return;
    const base = notes.trim();
    const merged = base ? `${base}\n\n${legacyProgressNote}` : legacyProgressNote;
    setDraft(merged);
    draftRef.current = merged;
    loadedLegacyRef.current = false;
    onSaveNotes(merged, true);
    showSavedBadge();
  };

  const handleDismissLegacy = () => {
    onSaveNotes(notes, true);
  };

  return (
    <section className="bg-[#14161d] border border-white/[0.08] rounded-2xl p-4 sm:p-5 space-y-3">
      {/* Header */}
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-xs font-bold text-zinc-400 uppercase tracking-wider inline-flex items-center gap-2">
          <BookOpen className="w-3.5 h-3.5 text-brand-red" />
          <span>Anteckningar</span>
        </h3>

        <div className="flex items-center gap-3">
          {saveState === 'saving' && (
            <span className="text-xs text-zinc-500">Sparar...</span>
          )}
          {saveState === 'saved' && (
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-400">
              <Check className="w-3.5 h-3.5" />
              <span>Sparad</span>
            </span>
          )}
          {saveState === 'idle' && !isEditing && displayText && noteUpdatedAt && (
            <span className="text-[11px] text-zinc-500 hidden sm:inline">
              Uppdaterad {formatRelativeTime(noteUpdatedAt)}
            </span>
          )}

          {isEditing ? (
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={finishEditing}
              className="text-xs font-semibold text-brand-red hover:text-red-400 transition cursor-pointer"
            >
              Klar
            </button>
          ) : (
            displayText && (
              <button
                type="button"
                onClick={startEditing}
                className="text-xs font-semibold text-brand-red hover:text-red-400 transition cursor-pointer"
              >
                Redigera
              </button>
            )
          )}
        </div>
      </div>

      {/* Innehåll: Redigeringsläge eller Läsläge */}
      {isEditing ? (
        <div className="space-y-2">
          <textarea
            ref={textareaRef}
            value={draft}
            onChange={(e) => handleDraftChange(e.target.value)}
            onBlur={finishEditing}
            onKeyDown={(e) => {
              if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
                e.preventDefault();
                finishEditing();
              }
            }}
            placeholder={placeholder}
            rows={3}
            className="w-full min-h-[88px] bg-[#0d0e12] border border-brand-red/60 rounded-xl p-3.5 text-xs sm:text-sm text-zinc-100 placeholder-zinc-600 focus:outline-none focus:border-brand-red transition resize-none leading-relaxed"
          />

          <div className="flex items-center justify-between text-[11px] text-zinc-500 px-0.5">
            <span>Autosparas · Cmd/Ctrl+Enter för klar</span>
            {draft.trim().length > 0 && (
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => handleDraftChange('')}
                className="text-zinc-400 hover:text-zinc-200 font-medium transition cursor-pointer"
              >
                Rensa
              </button>
            )}
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={startEditing}
          className="w-full p-3.5 bg-[#0d0e12] hover:bg-white/[0.03] border border-white/[0.07] hover:border-white/15 rounded-xl text-left transition cursor-pointer group"
        >
          {displayText ? (
            <p className="whitespace-pre-wrap text-xs sm:text-sm text-zinc-200 leading-relaxed">
              {displayText}
            </p>
          ) : (
            <div className="flex items-start gap-2.5">
              <Pencil className="w-3.5 h-3.5 text-zinc-500 group-hover:text-brand-red shrink-0 mt-0.5 transition" />
              <span className="text-xs sm:text-sm text-zinc-500 group-hover:text-zinc-400 transition">
                {placeholder}
              </span>
            </div>
          )}
        </button>
      )}

      {/* Diskret banner om en äldre separat lägesanteckning också finns sparad */}
      {showSeparateLegacyBanner && legacyProgressNote && (
        <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2.5 rounded-xl bg-[#0d0e12] border border-white/[0.07] text-xs">
          <div className="min-w-0 flex-1">
            <span className="text-zinc-500 font-semibold mr-1.5">Tidigare läge:</span>
            <span className="text-zinc-300">“{legacyProgressNote}”</span>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={handleInsertLegacy}
              className="text-brand-red hover:text-red-400 font-semibold cursor-pointer transition"
            >
              Infoga
            </button>
            <button
              type="button"
              onClick={handleDismissLegacy}
              className="text-zinc-500 hover:text-zinc-300 font-medium cursor-pointer transition"
            >
              Avfärda
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
