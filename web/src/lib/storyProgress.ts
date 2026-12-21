export function parseStoryProgressPercent(
  raw: string | number | null | undefined
): number | null {
  if (raw === null || raw === undefined) return null;

  if (typeof raw === 'number') {
    if (!Number.isFinite(raw)) return null;
    const clamped = Math.max(0, Math.min(100, Math.round(raw)));
    return clamped > 0 ? clamped : null;
  }

  const trimmed = String(raw).trim();
  if (!trimmed) return null;

  const numericMatch = trimmed.match(/^\s*(-?\d+(?:\.\d+)?)\s*%?\s*$/);
  if (numericMatch) {
    const parsed = Number(numericMatch[1]);
    if (!Number.isFinite(parsed)) return null;
    const clamped = Math.max(0, Math.min(100, Math.round(parsed)));
    return clamped > 0 ? clamped : null;
  }

  const lower = trimmed.toLowerCase();
  switch (lower) {
    case 'juststarted':
    case 'precis börjat':
      return 15;
    case 'midway':
    case 'mitt i det':
    case 'halvvägs':
      return 50;
    case 'nearend':
    case 'närmar mig slutet':
    case 'snart klar':
      return 85;
    case 'completed':
    case 'klar':
    case 'klart':
      return 100;
    default:
      if (lower.includes('akt 3') || lower.includes('act 3') || lower.includes('slutet')) {
        return 75;
      }
      if (lower.includes('akt 2') || lower.includes('act 2')) {
        return 50;
      }
      if (lower.includes('akt 1') || lower.includes('act 1') || lower.includes('början')) {
        return 25;
      }
      return null;
  }
}

export function formatStoryProgressValue(
  percent: number | null | undefined
): string | null {
  if (percent === null || percent === undefined || !Number.isFinite(percent)) {
    return null;
  }
  const clamped = Math.max(0, Math.min(100, Math.round(percent)));
  if (clamped <= 0) return null;
  return `${clamped}%`;
}

export function getStoryProgressStageLabel(
  percent: number | null | undefined
): string {
  const value =
    percent === null || percent === undefined || !Number.isFinite(percent)
      ? 0
      : Math.max(0, Math.min(100, Math.round(percent)));
  if (value <= 0) return 'Ej angivet';
  if (value < 25) return 'Precis börjat';
  if (value < 65) return 'Mitt i spelet';
  if (value < 100) return 'Närmar sig slutet';
  return 'Klar';
}
