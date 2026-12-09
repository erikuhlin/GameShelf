import { GameStoryProgress } from '@/types/game';

export interface RemoteDetails {
  coverUrl?: string | null;
  genres?: string[];
  platforms?: string[];
  releaseYear?: number | null;
  summary?: string;
  storyline?: string;
  screenshots?: Array<{ id: number; url: string; fullUrl: string }>;
  artworks?: Array<{ id: number; url: string; fullUrl: string }>;
  developers?: string[];
  publishers?: string[];
  developerCompanies?: Array<{ id: number; name: string }>;
  publisherCompanies?: Array<{ id: number; name: string }>;
  gameModes?: string[];
  themes?: string[];
  videos?: Array<{ name: string; videoId: string }>;
  collectionName?: string | null;
  similarGames?: Array<{
    id: number;
    title: string;
    coverUrl?: string | null;
    releaseYear?: number | null;
    rating?: number | null;
  }>;
  timeToBeat?: {
    mainStory: number | null;
    mainExtra: number | null;
    completionist: number | null;
  } | null;
  rating?: number | null;
  aggregatedRating?: number | null;
  totalRating?: number | null;
  ratingCount?: number | null;
  aggregatedRatingCount?: number | null;
}

export interface SteamData {
  query_summary?: {
    num_reviews: number;
    review_score_desc: string;
    total_positive: number;
    total_negative: number;
    total_reviews: number;
  };
  reviews?: Array<{
    recommendationid: string;
    review: string;
    voted_up: boolean;
    votes_up: number;
    author?: {
      playtime_forever?: number;
    };
  }>;
}

export interface MetacriticData {
  found: boolean;
  title?: string;
  slug?: string;
  url?: string;
  metascore?: number | null;
  reviewCount?: number | null;
  mustPlay?: boolean;
  sentiment?: string | null;
  platforms?: Array<{
    name: string;
    slug: string;
    score: number | null;
    reviewCount: number | null;
    isLeadPlatform: boolean;
  }>;
}

export interface LightboxImage {
  url: string;
  caption?: string;
}

export const STORY_MILESTONES: Array<{
  id: GameStoryProgress;
  label: string;
  shortLabel: string;
}> = [
  { id: 'justStarted', label: 'Precis börjat', shortLabel: 'Börjat' },
  { id: 'midway', label: 'Mitt i det', shortLabel: 'Mitt i' },
  { id: 'nearEnd', label: 'Närmar mig slutet', shortLabel: 'Nära slutet' },
  { id: 'completed', label: 'Klar', shortLabel: 'Klar' },
];

export const COMMON_PLATFORMS = [
  'PlayStation 5',
  'PlayStation 4',
  'Nintendo Switch',
  'PC',
  'Xbox Series X|S',
  'Xbox One',
  'Mac',
  'iOS',
  'Android',
];

export function cleanGenreName(genre: string): string {
  if (genre.includes('Role-playing') || genre.includes('(RPG)')) return 'RPG';
  if (genre.includes('Turn-based strategy') || genre.includes('(TBS)')) return 'Turordningsstrategi';
  if (genre.includes('Real Time Strategy') || genre.includes('(RTS)')) return 'RTS';
  if (genre.includes('First person shooter') || genre.includes('(FPS)')) return 'FPS';
  if (genre.includes('Hack and slash')) return 'Hack & slash';
  return genre.replace(/\s*\(.*?\)/g, '').trim();
}

export function formatRelativeTime(isoString: string): string {
  try {
    const diffMs = Date.now() - new Date(isoString).getTime();
    const diffMins = Math.floor(diffMs / 60000);
    if (diffMins < 2) return 'just nu';
    if (diffMins < 60) return `${diffMins} min sedan`;
    const diffHours = Math.floor(diffMins / 60);
    if (diffHours < 24) return `${diffHours} tim sedan`;
    const diffDays = Math.floor(diffHours / 24);
    return `${diffDays} dagar sedan`;
  } catch {
    return '';
  }
}

export function getMatchedMetascore(
  metacriticData: MetacriticData | null,
  preferredPlatform?: string
): number | null {
  if (!metacriticData) return null;
  const matched = metacriticData.platforms?.find((p) => {
    if (!preferredPlatform) return false;
    const pref = preferredPlatform.toLowerCase();
    const pName = p.name.toLowerCase();
    return pName.includes(pref) || pref.includes(pName);
  })?.score;
  const score = matched ?? metacriticData.metascore ?? null;
  return typeof score === 'number' && score > 0 ? score : null;
}
