import { Game } from '@/types/game';

export type DiscoverTab = 'discover' | 'news' | 'calendar' | 'toplist' | 'genres';

export type NewsCategory =
  | 'all'
  | 'my_games'
  | 'reviews'
  | 'updates'
  | 'trailers'
  | 'previews'
  | 'saved';

export type NewsTimeRange = 'all' | '24h' | '7d' | '30d' | 'older';

export interface NewsItem {
  id: string;
  title: string;
  source: string;
  link: string;
  published: string;
  publishedTimestamp: number;
  image?: string | null;
  summary?: string;
  category?: 'Recension' | 'Nyhet' | 'Trailer' | 'Uppdatering' | 'Guide' | 'Förhandstitt';
  platform?: 'PlayStation' | 'Xbox' | 'Nintendo' | 'PC' | 'Multi';
}

export interface MonthOption {
  id: string;
  title: string;
  startDate?: number;
  endDate?: number;
  isMostHyped: boolean;
  isRecent?: boolean;
}

export interface CalendarDateGroup {
  dateKey: string;
  displayDate: string;
  countdown: string;
  games: Game[];
}

export interface FocusOrPlayingItem {
  game: Game;
  isTarget: boolean;
  isPlaying: boolean;
}

export const GENRE_LIST = [
  { id: 'Action', label: 'Action' },
  { id: 'Role-playing (RPG)', label: 'RPG' },
  { id: 'Adventure', label: 'Äventyr' },
  { id: 'Shooter', label: 'Skjutspel' },
  { id: 'Horror', label: 'Skräck' },
  { id: 'Indie', label: 'Indie' },
  { id: 'Strategy', label: 'Strategi' },
  { id: 'Platform', label: 'Plattform' },
  { id: 'Racing', label: 'Racing' },
  { id: 'Fighting', label: 'Fighting' },
  { id: 'Simulator', label: 'Simulator' },
  { id: 'Puzzle', label: 'Pussel' },
  { id: 'Sport', label: 'Sport' },
];

export const GENRE_SWEDISH_NAMES: Record<string, string> = {
  'role-playing (rpg)': 'RPG',
  rpg: 'RPG',
  shooter: 'Skjutspel',
  adventure: 'Äventyr',
  "hack and slash/beat 'em up": 'Action',
  action: 'Action',
  platform: 'Plattform',
  racing: 'Racing',
  fighting: 'Fighting',
  horror: 'Skräck',
  strategy: 'Strategi',
  'real time strategy (rts)': 'RTS',
  'turn-based strategy (tbs)': 'Turbaserat',
  tactical: 'Taktik',
  simulator: 'Simulator',
  puzzle: 'Pussel',
  sport: 'Sport',
  arcade: 'Arkad',
  indie: 'Indie',
  'card & board game': 'Kortspel',
  'point-and-click': 'Äventyr',
  'visual novel': 'Visuell roman',
};

export const GENRE_HIERARCHY = [
  'role-playing (rpg)',
  'rpg',
  'horror',
  "hack and slash/beat 'em up",
  'fighting',
  'racing',
  'sport',
  'strategy',
  'real time strategy (rts)',
  'shooter',
  'platform',
  'puzzle',
  'simulator',
  'adventure',
  'arcade',
  'indie',
];

export const CALENDAR_PLATFORMS = [
  { id: 'all', label: 'Alla' },
  { id: 'ps5', label: 'PlayStation' },
  { id: 'pc', label: 'PC' },
  { id: 'switch', label: 'Nintendo Switch' },
  { id: 'xbox', label: 'Xbox Series' },
];

export const NEWS_PLATFORMS = ['Alla plattformar', 'PlayStation', 'Xbox', 'Nintendo', 'PC'];

export function getPrimaryGenre(genres?: string[], preferredGenre?: string): string {
  if (!genres || genres.length === 0) {
    if (preferredGenre) {
      return GENRE_SWEDISH_NAMES[preferredGenre.toLowerCase()] || preferredGenre;
    }
    return 'Spel';
  }

  if (preferredGenre) {
    const prefLower = preferredGenre.toLowerCase();
    const match = genres.find(
      (g) =>
        g.toLowerCase() === prefLower ||
        g.toLowerCase().includes(prefLower) ||
        prefLower.includes(g.toLowerCase())
    );
    if (match) {
      return GENRE_SWEDISH_NAMES[match.toLowerCase()] || match;
    }
  }

  for (const prio of GENRE_HIERARCHY) {
    const match = genres.find((g) => g.toLowerCase() === prio || g.toLowerCase().includes(prio));
    if (match) {
      return GENRE_SWEDISH_NAMES[match.toLowerCase()] || match;
    }
  }

  return GENRE_SWEDISH_NAMES[genres[0].toLowerCase()] || genres[0];
}

export function getBadgeStyle(badge?: string | null): string {
  if (!badge) return 'bg-zinc-800 text-zinc-300 border-zinc-700';
  if (badge.includes('Toppsäljare')) return 'bg-amber-500/20 text-amber-300 border-amber-500/40';
  if (badge.includes('Twitch')) return 'bg-purple-500/20 text-purple-300 border-purple-500/40';
  if (badge.includes('Efterlängtat')) return 'bg-cyan-500/20 text-cyan-300 border-cyan-500/40';
  if (badge.includes('Söktrend')) return 'bg-rose-500/20 text-rose-300 border-rose-500/40';
  if (badge.includes('spelat') || badge.includes('Spelas')) {
    return 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40';
  }
  if (badge.includes('Önskelistas')) return 'bg-blue-500/20 text-blue-300 border-blue-500/40';
  if (badge.includes('Topprecension')) {
    return 'bg-yellow-500/20 text-yellow-300 border-yellow-500/40';
  }
  if (badge.includes('Mediefokus')) return 'bg-red-500/20 text-red-300 border-red-500/40';
  if (badge.includes('Hett släpp')) return 'bg-orange-500/20 text-orange-300 border-orange-500/40';
  return 'bg-zinc-800/90 text-zinc-200 border-zinc-700';
}

export function cleanArticleTitle(title: string): string {
  return title.replace(/^Review:\s*/i, '').trim();
}

export function toReleaseMs(ts?: number | string | null): number | null {
  if (ts === null || ts === undefined || ts === '') return null;
  const n = Number(ts);
  if (!Number.isFinite(n) || n <= 0) return null;
  return n < 10000000000 ? n * 1000 : n;
}

export function getReleaseCountdown(game: Game): {
  badge: string | null;
  dateLabel: string;
  tone: 'today' | 'past' | 'soon' | 'default';
} {
  const targetMs = toReleaseMs(game.first_release_date);
  const dateLabel = targetMs
    ? new Date(targetMs).toLocaleDateString('sv-SE', {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
      })
    : game.release_year
    ? String(game.release_year)
    : 'Kommande';

  if (!targetMs) {
    return { badge: null, dateLabel, tone: 'default' };
  }

  const d = new Date(targetMs);
  const today = new Date();
  const isToday =
    d.getFullYear() === today.getFullYear() &&
    d.getMonth() === today.getMonth() &&
    d.getDate() === today.getDate();

  if (isToday) {
    return { badge: 'Släpps idag', dateLabel, tone: 'today' };
  }

  const daysUntil = Math.ceil((targetMs - Date.now()) / (1000 * 60 * 60 * 24));
  if (daysUntil === 1) {
    return { badge: 'Imorgon', dateLabel, tone: 'soon' };
  }
  if (daysUntil === -1) {
    return { badge: 'Igår', dateLabel, tone: 'past' };
  }
  if (daysUntil > 1 && daysUntil <= 60) {
    return { badge: `Om ${daysUntil} d`, dateLabel, tone: 'soon' };
  }
  if (daysUntil < -1 && daysUntil >= -30) {
    return { badge: `${Math.abs(daysUntil)} d sen`, dateLabel, tone: 'past' };
  }

  return { badge: null, dateLabel, tone: 'default' };
}
