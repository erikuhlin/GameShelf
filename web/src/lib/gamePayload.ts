import type { Game } from '../types/game';
import { normalizePlayStatus, inferPlayTypes } from './statusHelper';

/**
 * Normaliserar IGDB-betyg så att de alltid landar på en enhetlig 0-10 skala.
 */
export function normalizeIgdbRating(val: any): number | undefined {
  if (val === null || val === undefined) return undefined;
  const num = Number(val);
  if (isNaN(num) || num <= 0) return undefined;
  // Om värdet är > 10 har det sparats på en 0-100 skala (t.ex. 84.5 -> 8.5)
  if (num > 10) {
    return Math.round((num / 10) * 10) / 10;
  }
  // Om värdet är <= 5.0 beror det oftast på den tidigare iOS-buggen där totalRating (0-100) delades med 20.0
  // (t.ex. 84 / 20 = 4.2 -> ska vara 8.4 på en 0-10 skala)
  if (num <= 5.0) {
    return Math.round((num * 2) * 10) / 10;
  }
  // Redan på en 0-10 skala (t.ex. 8.4)
  return Math.round(num * 10) / 10;
}

export interface GameMetadataPayload {
  completed_year?: number | null;
  completed_date?: string | null;
  story_progress?: string | null;
  hours_played?: number | null;
  progress_note?: string | null;
  note_updated_at?: string | null;
  is_backlog?: boolean | null;
  is_owned?: boolean | null;
  last_played_date?: string | null;
  started_playing_date?: string | null;
  paused_date?: string | null;
  priority?: number | null;
  play_types?: string[] | null;
}

export const META_REGEX = /^<!--GS_META:([\s\S]*?)-->\r?\n?/;

export function unpackGameNotes(rawNotes: string | null | undefined): { notes: string; meta: GameMetadataPayload } {
  if (!rawNotes) {
    return { notes: '', meta: {} };
  }
  const match = rawNotes.match(META_REGEX);
  if (!match) {
    return { notes: rawNotes, meta: {} };
  }
  try {
    const meta = JSON.parse(match[1]);
    const cleanNotes = rawNotes.slice(match[0].length);
    return { notes: cleanNotes, meta: meta || {} };
  } catch {
    return { notes: rawNotes, meta: {} };
  }
}

export function packGameNotes(userNotes: string | null | undefined, meta: GameMetadataPayload): string {
  const cleanNotes = (userNotes || '').replace(META_REGEX, '').trim();
  const cleanMeta: Record<string, any> = {};

  if (meta.completed_year !== undefined && meta.completed_year !== null) cleanMeta.completed_year = Number(meta.completed_year);
  else if (meta.completed_year === null) cleanMeta.completed_year = null;
  if (meta.completed_date) cleanMeta.completed_date = meta.completed_date;
  if (meta.story_progress) cleanMeta.story_progress = meta.story_progress;
  if (meta.hours_played !== undefined && meta.hours_played !== null) cleanMeta.hours_played = Number(meta.hours_played);
  if (meta.progress_note) cleanMeta.progress_note = meta.progress_note;
  if (meta.note_updated_at) cleanMeta.note_updated_at = meta.note_updated_at;
  if (meta.is_backlog !== undefined && meta.is_backlog !== null) cleanMeta.is_backlog = Boolean(meta.is_backlog);
  if (meta.is_owned !== undefined && meta.is_owned !== null) cleanMeta.is_owned = Boolean(meta.is_owned);
  if (meta.last_played_date) cleanMeta.last_played_date = meta.last_played_date;
  if (meta.started_playing_date) cleanMeta.started_playing_date = meta.started_playing_date;
  if (meta.paused_date) cleanMeta.paused_date = meta.paused_date;
  if (meta.priority !== undefined && meta.priority !== null) cleanMeta.priority = Number(meta.priority);
  if (Array.isArray(meta.play_types) && meta.play_types.length > 0) cleanMeta.play_types = meta.play_types;

  if (Object.keys(cleanMeta).length === 0) {
    return cleanNotes;
  }

  const metaStr = `<!--GS_META:${JSON.stringify(cleanMeta)}-->`;
  return cleanNotes ? `${metaStr}\n${cleanNotes}` : metaStr;
}

/**
 * Strips unknown PostgreSQL columns from game updates/inserts to prevent PostgREST PGRST204 errors,
 * while safely persisting first-class metadata columns and keeping notes clean.
 */
export function sanitizeUserGamePayload(updates: Partial<Game>, existingGame?: Partial<Game>): Record<string, any> {
  const merged: Partial<Game> = {
    ...existingGame,
    ...updates,
  };

  // Safely extract existing metadata if legacy notes exist
  const { notes: existingNotes, meta: existingMeta } = unpackGameNotes(existingGame?.notes);
  const userNotes = updates.notes !== undefined 
    ? unpackGameNotes(updates.notes).notes 
    : existingNotes;

  const mergedMeta: GameMetadataPayload = {
    completed_year: merged.completed_year !== undefined ? merged.completed_year : existingMeta.completed_year,
    completed_date: merged.completed_date !== undefined ? merged.completed_date : existingMeta.completed_date,
    story_progress: merged.story_progress !== undefined ? merged.story_progress : existingMeta.story_progress,
    hours_played: merged.hours_played !== undefined ? merged.hours_played : existingMeta.hours_played,
    progress_note: merged.progress_note !== undefined ? merged.progress_note : existingMeta.progress_note,
    note_updated_at: merged.note_updated_at !== undefined ? merged.note_updated_at : existingMeta.note_updated_at,
    is_backlog: merged.is_backlog !== undefined ? merged.is_backlog : existingMeta.is_backlog,
    is_owned: merged.is_owned !== undefined ? merged.is_owned : existingMeta.is_owned,
    last_played_date: merged.last_played_date !== undefined ? merged.last_played_date : existingMeta.last_played_date,
    play_types: merged.play_types !== undefined ? merged.play_types : existingMeta.play_types,
  };

  // Map both standard and new metadata columns in Supabase 'user_games' schema
  const payload: Record<string, any> = {
    updated_at: new Date().toISOString(),
  };

  if (updates.id !== undefined) payload.id = updates.id;
  if (updates.user_id !== undefined) payload.user_id = updates.user_id;
  if (updates.title !== undefined) payload.title = updates.title;
  if (updates.cover_url !== undefined) payload.cover_url = updates.cover_url;
  if ((updates as any).platform !== undefined) payload.platform = (updates as any).platform;
  else if (updates.platforms !== undefined) {
    payload.platform = updates.platforms.length > 0 ? updates.platforms[0] : null;
  }
  if (updates.platforms !== undefined) payload.platforms = updates.platforms;
  if (updates.genres !== undefined) payload.genres = updates.genres;
  if (updates.developers !== undefined) payload.developers = updates.developers;
  if (updates.status !== undefined) payload.status = updates.status;
  if (updates.rating !== undefined) payload.rating = updates.rating;
  if (updates.igdb_rating !== undefined) payload.igdb_rating = updates.igdb_rating;
  if (updates.release_year !== undefined) payload.release_year = updates.release_year;
  if (updates.first_release_date !== undefined) payload.first_release_date = updates.first_release_date;
  if (updates.estimated_hours !== undefined) payload.estimated_hours = updates.estimated_hours;
  if (updates.is_owned !== undefined) payload.is_owned = updates.is_owned;
  if (updates.todos !== undefined) payload.todos = updates.todos;
  if (updates.igdb_id !== undefined) payload.igdb_id = updates.igdb_id;

  // New first-class metadata columns
  if (merged.story_progress !== undefined) payload.story_progress = merged.story_progress;
  if (merged.hours_played !== undefined) payload.hours_played = merged.hours_played;
  if (merged.progress_note !== undefined) payload.progress_note = merged.progress_note;
  if (merged.note_updated_at !== undefined) payload.note_updated_at = merged.note_updated_at;
  if (merged.play_types !== undefined) payload.play_types = merged.play_types;
  if (merged.priority !== undefined) payload.priority = merged.priority;
  if (merged.is_backlog !== undefined) payload.is_backlog = merged.is_backlog;
  if (merged.last_played_date !== undefined) payload.last_played_date = merged.last_played_date;
  if (merged.completed_year !== undefined) payload.completed_year = merged.completed_year;
  if (merged.completed_date !== undefined) payload.completed_date = merged.completed_date;

  // Store clean user notes (without tag clutter)
  payload.notes = userNotes;

  return payload;
}

/**
 * Fallback payload builder when the remote Supabase 'user_games' table only has the core columns
 * (packing extended metadata safely into <!--GS_META:...--> inside notes while preserving todos).
 */
export function buildCoreUserGamePayload(updates: Partial<Game>, existingGame?: Partial<Game>): Record<string, any> {
  const merged: Partial<Game> = {
    ...existingGame,
    ...updates,
  };

  const { notes: existingNotes, meta: existingMeta } = unpackGameNotes(existingGame?.notes);
  const userNotes = updates.notes !== undefined
    ? unpackGameNotes(updates.notes).notes
    : existingNotes;

  const mergedMeta: GameMetadataPayload = {
    completed_year: merged.completed_year !== undefined ? merged.completed_year : existingMeta.completed_year,
    completed_date: merged.completed_date !== undefined ? merged.completed_date : existingMeta.completed_date,
    story_progress: merged.story_progress !== undefined ? merged.story_progress : existingMeta.story_progress,
    hours_played: merged.hours_played !== undefined ? merged.hours_played : existingMeta.hours_played,
    progress_note: merged.progress_note !== undefined ? merged.progress_note : existingMeta.progress_note,
    note_updated_at: merged.note_updated_at !== undefined ? merged.note_updated_at : existingMeta.note_updated_at,
    is_backlog: merged.is_backlog !== undefined ? merged.is_backlog : existingMeta.is_backlog,
    is_owned: merged.is_owned !== undefined ? merged.is_owned : existingMeta.is_owned,
    last_played_date: merged.last_played_date !== undefined ? merged.last_played_date : existingMeta.last_played_date,
    started_playing_date: merged.started_playing_date !== undefined ? merged.started_playing_date : existingMeta.started_playing_date,
    paused_date: merged.paused_date !== undefined ? merged.paused_date : existingMeta.paused_date,
    play_types: merged.play_types !== undefined ? merged.play_types : existingMeta.play_types,
  };

  const payload: Record<string, any> = {
    updated_at: new Date().toISOString(),
  };

  if (updates.id !== undefined) payload.id = updates.id;
  if (updates.user_id !== undefined) payload.user_id = updates.user_id;
  if (updates.title !== undefined) payload.title = updates.title;
  if (updates.cover_url !== undefined) payload.cover_url = updates.cover_url;
  if ((updates as any).platform !== undefined) payload.platform = (updates as any).platform;
  else if (updates.platforms !== undefined) {
    payload.platform = updates.platforms.length > 0 ? updates.platforms[0] : null;
  }
  if (updates.platforms !== undefined) payload.platforms = updates.platforms;
  if (updates.genres !== undefined) payload.genres = updates.genres;
  if (updates.developers !== undefined) payload.developers = updates.developers;
  if (updates.status !== undefined) payload.status = updates.status;
  if (updates.rating !== undefined) payload.rating = updates.rating;
  if (updates.igdb_rating !== undefined) payload.igdb_rating = updates.igdb_rating;
  if (updates.release_year !== undefined) payload.release_year = updates.release_year;
  if (updates.estimated_hours !== undefined) payload.estimated_hours = updates.estimated_hours;
  if (updates.is_owned !== undefined) payload.is_owned = updates.is_owned;
  if (updates.todos !== undefined) payload.todos = updates.todos;
  else if (merged.todos !== undefined) payload.todos = merged.todos;
  if (updates.igdb_id !== undefined) payload.igdb_id = updates.igdb_id;

  payload.notes = packGameNotes(userNotes, mergedMeta);

  return payload;
}

/**
 * Filters local games when pairing/signing in so only genuine guest games (without user_id)
 * not already present in the remote library are migrated to Supabase.
 */
export function filterGuestGamesForMigration(
  localGames: Game[],
  remoteGames: Array<{ title?: string | null; igdb_id?: number | null }>
): Game[] {
  const existingTitles = new Set(
    (remoteGames || []).map((g) => (g.title || '').trim().toLowerCase()).filter(Boolean)
  );
  const existingIgdbIds = new Set(
    (remoteGames || [])
      .map((g) => g.igdb_id)
      .filter((id): id is number => id !== null && id !== undefined)
  );

  return localGames.filter((localGame) => {
    if (localGame.user_id) return false;
    const titleMatch = existingTitles.has((localGame.title || '').trim().toLowerCase());
    const igdbMatch = Boolean(localGame.igdb_id && existingIgdbIds.has(localGame.igdb_id));
    return !titleMatch && !igdbMatch;
  });
}

/**
 * Normaliserar och självläker ett spelobjekt (från Supabase eller localStorage).
 * Säkerställer att ägda spel (med aktiv status, backlog, betyg, timmar, etc.) aldrig felaktigt markeras som önskelista.
 */
export function normalizeLocalGame(g: any): Game {
  const { notes: cleanNotes, meta } = unpackGameNotes(g.notes);
  const normalized = normalizePlayStatus(g.status);

  const isBacklog =
    meta.is_backlog !== undefined
      ? Boolean(meta.is_backlog)
      : g.is_backlog !== undefined
      ? Boolean(g.is_backlog)
      : normalized.is_backlog;

  // Strikt och självläkande ägarskapsberäkning:
  // 1. Spel som är under spelning, klara, pausade, avbrutna, i backlog eller har betyg/genomspelningsdata är ALLTID ägda (is_owned: true).
  const isExplicitlyUnowned = g.is_owned === false || meta.is_owned === false;
  const hasPlayHistoryOrActiveStatus =
    normalized.status === 'playing' ||
    normalized.status === 'completed' ||
    normalized.status === 'paused' ||
    isBacklog ||
    (g.rating !== undefined && g.rating !== null && Number(g.rating) > 0) ||
    (g.completed_year !== undefined && g.completed_year !== null) ||
    (meta.completed_year !== undefined && meta.completed_year !== null) ||
    Boolean(meta.completed_date || g.completed_date) ||
    Boolean(meta.hours_played && Number(meta.hours_played) > 0) ||
    (!isExplicitlyUnowned && Boolean(meta.story_progress));

  let isOwned: boolean;
  if (hasPlayHistoryOrActiveStatus) {
    isOwned = true;
  } else if (normalized.is_owned_override !== undefined) {
    isOwned = normalized.is_owned_override;
  } else if (meta.is_owned !== undefined && meta.is_owned !== null) {
    isOwned = Boolean(meta.is_owned);
  } else if (g.is_owned !== undefined && g.is_owned !== null) {
    isOwned = Boolean(g.is_owned);
  } else {
    // Standard för bibliotekspel är ägt
    isOwned = true;
  }

  const title = g.title || '';
  const genres = g.genres || [];
  const storedTypes = Array.isArray(g.play_types)
    ? g.play_types
    : Array.isArray(meta.play_types)
    ? meta.play_types
    : null;
  const playTypes =
    storedTypes && storedTypes.length > 0 && !(storedTypes.length === 1 && storedTypes[0] === 'singlePlayer')
      ? storedTypes
      : inferPlayTypes({ title, genres });

  // Rensa bort gammal auto-stämplad completed_date (som tidigare råkade sättas till updated_at/created_at för Spelminnen utan klardatum)
  const sanitizedCompletedDate =
    g.completed_year === null &&
    !meta.completed_date &&
    g.completed_date &&
    (g.completed_date === g.updated_at || g.completed_date === g.created_at)
      ? null
      : g.completed_date;

  return {
    ...g,
    id: g.id || crypto.randomUUID(),
    title,
    genres,
    platforms: g.platforms || [],
    developers: g.developers || [],
    status: normalized.status,
    is_backlog: isBacklog,
    is_owned: isOwned,
    igdb_rating: normalizeIgdbRating(g.igdb_rating),
    rating: g.rating ? Math.round(Number(g.rating)) : undefined,
    play_types: playTypes,
    notes: cleanNotes,
    todos: Array.isArray(g.todos) ? g.todos : [],
    completed_date: sanitizedCompletedDate,
  };
}
