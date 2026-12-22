export function decodeHtmlEntities(str: string): string {
  return str
    .replace(/&amp;/gi, '&')
    .replace(/&#0*38;/gi, '&')
    .trim();
}

const IGNORED_IMAGE_PATTERNS = [
  /\.svg(?:\?|$)/i,
  /placeholder/i,
  /1x1\.(?:gif|png|jpe?g)/i,
  /pixel\.(?:gif|png)/i,
  /gravatar\.com/i,
  /feeds\.feedburner\.com/i,
  /doubleclick\.net/i,
  /scorecardresearch/i,
  /\/(?:emoji|smilies)\//i,
];

export function isIgnoredNewsImageUrl(url: string): boolean {
  if (!url || !/^https?:\/\//i.test(url)) return true;
  return IGNORED_IMAGE_PATTERNS.some((re) => re.test(url));
}

function stripSmallWordPressSuffix(pathname: string): string {
  return pathname.replace(
    /-(\d{2,3})x(\d{2,3})\.(jpe?g|png|webp)$/i,
    (match, w, _h, ext) => (Number(w) < 600 ? `.${ext}` : match)
  );
}

export function upgradeNewsImageUrl(rawUrl?: string | null): string | null {
  if (!rawUrl) return null;
  let cleaned = decodeHtmlEntities(rawUrl);
  if (isIgnoredNewsImageUrl(cleaned)) return null;

  // Prefer HTTPS to avoid mixed-content blocks on modern browsers
  if (cleaned.startsWith('http://')) {
    cleaned = `https://${cleaned.slice(7)}`;
  }

  try {
    const parsed = new URL(cleaned);
    const host = parsed.hostname.toLowerCase();

    // 1. Hookshot Media (Nintendo Life, Push Square, Pure Xbox): /small.jpg -> /large.jpg
    if (
      host === 'images.nintendolife.com' ||
      host === 'images.pushsquare.com' ||
      host === 'images.purexbox.com'
    ) {
      if (/\/(?:small|medium)\.(?:jpe?g|png|webp)$/i.test(parsed.pathname)) {
        parsed.pathname = parsed.pathname.replace(
          /\/(?:small|medium)\.(jpe?g|png|webp)$/i,
          '/large.$1'
        );
      } else {
        parsed.pathname = parsed.pathname.replace(
          /\/(\d{2,3})x(\d{2,3})\.(jpe?g|png|webp)$/i,
          (match, w, _h, ext) => (Number(w) < 700 ? `/large.${ext}` : match)
        );
      }
      return parsed.toString();
    }

    // 2. GameSpot: ?w=300 -> ?w=1280 and legacy screen_tiny/screen_medium -> screen_kubrick
    if (host.endsWith('gamespot.com')) {
      const wParam = parsed.searchParams.get('w');
      if (wParam && Number(wParam) > 0 && Number(wParam) < 900) {
        parsed.searchParams.set('w', '1280');
      }
      if (/\/a\/uploads\/(?:screen_tiny|screen_medium|square_mini|scale_tiny)\//i.test(parsed.pathname)) {
        parsed.pathname = parsed.pathname.replace(
          /\/a\/uploads\/(?:screen_tiny|screen_medium|square_mini|scale_tiny)\//i,
          '/a/uploads/screen_kubrick/'
        );
      }
      return parsed.toString();
    }

    // 3. Gamer Network (Eurogamer, Rock Paper Shotgun, VG247): width=690 -> width=1200
    if (host === 'assetsio.gnwcdn.com') {
      const widthParam = parsed.searchParams.get('width');
      if (widthParam && Number(widthParam) > 0 && Number(widthParam) < 1200) {
        parsed.searchParams.set('width', '1200');
      }
      return parsed.toString();
    }

    // 4. Future Publishing (PC Gamer, GamesRadar+): -320-80.jpg -> -1200-80.jpg
    if (host === 'cdn.mos.cms.futurecdn.net') {
      parsed.pathname = parsed.pathname.replace(
        /-(\d{3})-(\d+)\.(jpe?g|png|webp)$/i,
        (match, w, q, ext) => (Number(w) < 900 ? `-1200-${q}.${ext}` : match)
      );
      return parsed.toString();
    }

    // 5. IGN CDN: small ?width= or _160w / -136x77 WordPress suffix
    if (host.endsWith('ignimgs.com') || host.endsWith('ign.com')) {
      const widthParam = parsed.searchParams.get('width');
      if (widthParam && Number(widthParam) > 0 && Number(widthParam) < 1200) {
        parsed.searchParams.set('width', '1280');
      }
      parsed.pathname = parsed.pathname.replace(
        /_(?:160|240|320|480)w\.(jpe?g|png|webp)$/i,
        '_1280w.$1'
      );
      parsed.pathname = stripSmallWordPressSuffix(parsed.pathname);
      return parsed.toString();
    }

    // 6. YouTube thumbnails: default/mqdefault -> hqdefault
    if (host === 'i.ytimg.com') {
      parsed.pathname = parsed.pathname.replace(/\/(?:default|mqdefault)\.jpg$/i, '/hqdefault.jpg');
      return parsed.toString();
    }

    // 7. Generic WordPress thumbnail suffixes (-150x84.jpg, -300x169.jpg) when width < 600
    // Keep query params like Siliconera's ?resize=... untouched (stripping can 403)
    const stripped = stripSmallWordPressSuffix(parsed.pathname);
    if (stripped !== parsed.pathname) {
      parsed.pathname = stripped;
    }

    return parsed.toString();
  } catch {
    return cleaned;
  }
}

export function isLikelyLowResImageUrl(rawUrl?: string | null): boolean {
  if (!rawUrl) return true;
  const url = decodeHtmlEntities(rawUrl);

  // Legacy IGN 2000–2014 oyster thumbnails (e.g. BioshockInfinite_032013_176.jpg is 176px / 6KB)
  if (/oyster\.ignimgs\.com\/.*(?:_(?:176|160)\b|\/200\d\/|\/201[0-4]\/)/i.test(url)) {
    return true;
  }

  // Remaining tiny -WxH filename suffixes
  const dimMatch = url.match(/-(\d{2,3})x(\d{2,3})\.(?:jpe?g|png|webp)/i);
  if (dimMatch && Number(dimMatch[1]) < 400) {
    return true;
  }

  // Remaining tiny width query params
  const widthQuery = url.match(/[?&](?:w|width)=(\d+)/i);
  if (widthQuery && Number(widthQuery[1]) > 0 && Number(widthQuery[1]) < 400) {
    return true;
  }

  if (/\/(?:small|tiny|mini|thumb)\.(?:jpe?g|png|webp)/i.test(url)) {
    return true;
  }

  if (/i\.ytimg\.com\/.*\/default\.jpg/i.test(url)) {
    return true;
  }

  return false;
}

interface ImageCandidate {
  url: string;
  score: number;
}

function getAttr(tag: string, name: string): string | null {
  const re = new RegExp(`\\b${name}=["']([^"']+)["']`, 'i');
  const m = tag.match(re);
  return m && m[1] ? decodeHtmlEntities(m[1]) : null;
}

function pickLargestFromSrcset(srcset: string): { url: string; width: number } | null {
  const entries = srcset
    .split(',')
    .map((part) => part.trim())
    .filter(Boolean);

  let best: { url: string; width: number } | null = null;
  for (const entry of entries) {
    const parts = entry.split(/\s+/);
    const url = decodeHtmlEntities(parts[0] || '');
    if (isIgnoredNewsImageUrl(url)) continue;
    const widthMatch = (parts[1] || '').match(/^(\d+)w$/i);
    const width = widthMatch ? Number(widthMatch[1]) : 0;
    if (!best || width > best.width) {
      best = { url, width };
    }
  }
  return best;
}

function scoreCandidate(url: string, baseScore: number, widthAttr: number): number {
  let score = baseScore;

  if (widthAttr >= 1000) score += 60;
  else if (widthAttr >= 600) score += 30;
  else if (widthAttr > 0 && widthAttr < 400) score -= 40;

  if (/\/large\.|_4k\.|1920|1280/i.test(url)) score += 25;
  if (/\/(?:small|tiny|mini)\./i.test(url)) score -= 35;

  const wpDim = url.match(/-(\d{2,3})x(\d{2,3})\.(?:jpe?g|png|webp)/i);
  if (wpDim && Number(wpDim[1]) < 400) score -= 35;

  const wParam = url.match(/[?&](?:w|width)=(\d+)/i);
  if (wParam && Number(wParam[1]) > 0 && Number(wParam[1]) < 400) score -= 35;

  return score;
}

export function extractBestImageFromXml(itemXml: string): string | null {
  const candidates: ImageCandidate[] = [];

  // 1. <media:content ...>
  const mediaContentTags = itemXml.match(/<media:content\b[^>]*>/gi) || [];
  for (const tag of mediaContentTags) {
    const medium = (getAttr(tag, 'medium') || '').toLowerCase();
    const type = (getAttr(tag, 'type') || '').toLowerCase();
    if (medium && medium !== 'image') continue;
    if (type && !type.startsWith('image/')) continue;

    const url = getAttr(tag, 'url');
    if (!url || isIgnoredNewsImageUrl(url)) continue;
    const width = Number(getAttr(tag, 'width') || 0);
    candidates.push({ url, score: scoreCandidate(url, 100, width) });
  }

  // 2. <enclosure ...>
  const enclosureTags = itemXml.match(/<enclosure\b[^>]*>/gi) || [];
  for (const tag of enclosureTags) {
    const type = (getAttr(tag, 'type') || '').toLowerCase();
    const url = getAttr(tag, 'url');
    if (!url || isIgnoredNewsImageUrl(url)) continue;
    const looksLikeImage =
      type.startsWith('image/') || /\.(?:jpe?g|png|webp|avif)(?:\?|$)/i.test(url);
    if (!looksLikeImage) continue;

    const width = Number(getAttr(tag, 'width') || 0);
    candidates.push({ url, score: scoreCandidate(url, 90, width) });
  }

  // 3. <img ...> inside description / content:encoded
  const imgTags = itemXml.match(/<img\b[^>]*>/gi) || [];
  for (const tag of imgTags) {
    const width = Number(getAttr(tag, 'width') || 0);

    const srcset = getAttr(tag, 'srcset') || getAttr(tag, 'data-srcset');
    if (srcset) {
      const largest = pickLargestFromSrcset(srcset);
      if (largest) {
        candidates.push({
          url: largest.url,
          score: scoreCandidate(largest.url, 75, largest.width || width),
        });
      }
    }

    const src = getAttr(tag, 'data-src') || getAttr(tag, 'src');
    if (src && !isIgnoredNewsImageUrl(src)) {
      candidates.push({ url: src, score: scoreCandidate(src, 70, width) });
    }
  }

  // 4. <media:thumbnail ...> (lowest priority fallback)
  const mediaThumbTags = itemXml.match(/<media:thumbnail\b[^>]*>/gi) || [];
  for (const tag of mediaThumbTags) {
    const url = getAttr(tag, 'url');
    if (!url || isIgnoredNewsImageUrl(url)) continue;
    const width = Number(getAttr(tag, 'width') || 0);
    candidates.push({ url, score: scoreCandidate(url, 50, width) });
  }

  if (candidates.length === 0) return null;

  candidates.sort((a, b) => b.score - a.score);
  return upgradeNewsImageUrl(candidates[0].url);
}
