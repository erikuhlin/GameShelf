import { createClient } from '@supabase/supabase-js';
import { Game, GameCollection } from '@/types/game';
import {
  unpackGameNotes,
  packGameNotes,
  sanitizeUserGamePayload,
  buildCoreUserGamePayload,
  normalizeIgdbRating,
  normalizeLocalGame,
  type GameMetadataPayload,
  META_REGEX,
} from './gamePayload';

export * from './gamePayload';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || 'http://127.0.0.1:54321';
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || 'dummy_key';

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
  },
  realtime: {
    params: {
      eventsPerSecond: 10,
    },
  },
});

function normalizeStoryProgress(raw: any, isCompleted: boolean): any {
  if (!raw) return isCompleted ? 'completed' : null;
  const s = String(raw).trim().toLowerCase();
  if (s === 'juststarted' || s === 'precis börjat') return 'justStarted';
  if (s === 'midway' || s === 'mitt i det' || s === 'halvvägs') return 'midway';
  if (s === 'nearend' || s === 'närmar mig slutet' || s === 'snart klar') return 'nearEnd';
  if (s === 'completed' || s === 'klar' || s === 'klart') return 'completed';
  return raw;
}

let useCoreUserGamesSchemaOnly = false;

/**
 * Uppdaterar ett spel i Supabase 'user_games' med automatisk fallback till bas-kolumner
 * om databasschemat saknar utökade kolumner (t.ex. PGRST204). Garanterar att todos och progress alltid sparas.
 */
export async function updateUserGameInSupabase(
  gameId: string,
  updates: Partial<Game>,
  existingGame?: Partial<Game>
) {
  if (!useCoreUserGamesSchemaOnly) {
    const primaryPayload = sanitizeUserGamePayload(updates, existingGame);
    const { error } = await supabase.from('user_games').update(primaryPayload).eq('id', gameId);
    if (!error) return;

    if (
      error.code === 'PGRST204' ||
      error.code === '42703' ||
      error.message?.includes('column') ||
      error.message?.includes('schema cache')
    ) {
      useCoreUserGamesSchemaOnly = true;
    } else {
      console.warn('Supabase update error:', error);
      return;
    }
  }

  const fallbackPayload = buildCoreUserGamePayload(updates, existingGame);
  const { error: retryErr } = await supabase.from('user_games').update(fallbackPayload).eq('id', gameId);
  if (retryErr) {
    console.warn('Supabase fallback update error:', retryErr);
  }
}

// Database response mapping helpers
export function mapSupabaseGame(row: any): Game {
  const mapped = normalizeLocalGame(row);
  const isCompleted = mapped.status === 'completed' || (row.status as string) === 'Klar';

  const { meta } = unpackGameNotes(row.notes);
  const completedYear =
    meta.completed_year !== undefined && meta.completed_year !== null
      ? Number(meta.completed_year)
      : row.completed_year !== undefined && row.completed_year !== null
      ? Number(row.completed_year)
      : null;

  // Matcha iOS: sätt endast completed_date om ett faktiskt klardatum finns loggat
  // (fall INTE tillbaka på updated_at/created_at, då hamnar Spelminnen felaktigt i årets Spelår)
  const completedDate = meta.completed_date || row.completed_date || null;

  return {
    ...mapped,
    id: row.id,
    user_id: row.user_id,
    cover_url: row.cover_url,
    igdb_id: row.igdb_id ? Number(row.igdb_id) : undefined,
    first_release_date: row.first_release_date ? Number(row.first_release_date) : undefined,
    estimated_hours: row.estimated_hours,
    created_at: row.created_at,
    updated_at: row.updated_at,
    completed_year: completedYear,
    completed_date: completedDate,
    last_played_date: meta.last_played_date || row.last_played_date || null,
    story_progress: normalizeStoryProgress(row.story_progress || meta.story_progress, isCompleted),
    hours_played:
      meta.hours_played !== undefined && meta.hours_played !== null
        ? Number(meta.hours_played)
        : row.hours_played !== undefined && row.hours_played !== null
        ? Number(row.hours_played)
        : null,
    progress_note: row.progress_note || meta.progress_note || null,
    note_updated_at: row.note_updated_at || meta.note_updated_at || null,
  };
}

export function mapSupabaseCollection(row: any): GameCollection {
  return {
    id: row.id,
    user_id: row.user_id,
    name: row.name,
    description: row.description || '',
    game_ids: row.game_ids || [],
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
}
