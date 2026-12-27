/**
 * Utilities for normalizing Apple Music / mzstatic artwork URLs,
 * generating canonical deduplication keys, and selecting ALL active playlist
 * covers (no fixed 50-song limit), with optional deduplication and manual deletion.
 */

/**
 * Normalize an Apple Music artwork URL (template or concrete thumbnail)
 * into a crisp high-resolution square URL.
 */
export function normalizeArtworkUrl(rawUrl, size = 600) {
  if (!rawUrl || typeof rawUrl !== 'string') return '';
  let url = rawUrl.trim();
  if (!url) return '';

  // Reject inline SVG / 1x1 placeholder data URIs (allow real non-tiny data URLs for demo/local covers)
  if (url.startsWith('data:image/svg') || url.includes('1x1.gif')) {
    return '';
  }

  if (url.startsWith('//')) {
    url = `https:${url}`;
  }

  if (url.startsWith('data:')) {
    return url;
  }

  const isMzstatic = /mzstatic\.com/i.test(url);
  if (!isMzstatic) {
    return url;
  }

  const cleanUrl = url.split(/[?#]/)[0];

  // 1. Handle template URLs like {w}x{h}bb.jpg or {w}x{h}{c}.{f}
  if (/\{w\}/i.test(cleanUrl) || /\{h\}/i.test(cleanUrl)) {
    return cleanUrl
      .replace(/\{w\}x\{h\}[^/]*$/i, `${size}x${size}bb.jpg`)
      .replace(/\{w\}/gi, String(size))
      .replace(/\{h\}/gi, String(size))
      .replace(/\{c\}/gi, 'bb')
      .replace(/\{f\}/gi, 'jpg');
  }

  // 2. Handle concrete trailing dimensions like /80x80bb.webp, /40x40cc-60.jpg
  const dimSuffixRe = /\/\d+x\d+[a-z0-9_-]*\.(?:jpe?g|png|webp|avif)$/i;
  if (dimSuffixRe.test(cleanUrl)) {
    return cleanUrl.replace(dimSuffixRe, `/${size}x${size}bb.jpg`);
  }

  return cleanUrl;
}

/**
 * Produce a canonical artwork fingerprint so two tracks sharing the same album
 * artwork collapse to the same key even across different CDN hostnames
 * (is1-ssl..is5-ssl) or thumbnail dimensions/formats.
 */
export function getArtworkDedupeKey(rawUrl) {
  if (!rawUrl || typeof rawUrl !== 'string') return '';
  const trimmed = rawUrl.trim();
  if (!trimmed) return '';

  if (trimmed.startsWith('data:')) {
    return trimmed.slice(0, 128) + ':' + trimmed.length;
  }

  try {
    const parsed = new URL(trimmed.startsWith('//') ? `https:${trimmed}` : trimmed);
    let path = parsed.pathname.toLowerCase();

    if (/mzstatic\.com$/i.test(parsed.hostname)) {
      path = path
        .replace(/\/\{w\}x\{h\}[^/]*$/i, '')
        .replace(/\/\d+x\d+[a-z0-9_-]*\.(?:jpe?g|png|webp|avif)$/i, '');
      return `mzstatic:${path}`;
    }

    return `${parsed.hostname.toLowerCase()}${path}`;
  } catch {
    return trimmed.toLowerCase();
  }
}

/**
 * Pick the highest-resolution candidate from an HTML srcset attribute.
 */
export function pickBestSrcsetUrl(srcset) {
  if (!srcset || typeof srcset !== 'string') return '';
  const candidates = srcset
    .split(',')
    .map((part) => part.trim())
    .filter(Boolean)
    .map((part) => {
      const tokens = part.split(/\s+/);
      const url = tokens[0] || '';
      const descriptor = tokens[1] || '';
      let weight = 1;
      const wMatch = descriptor.match(/^(\d+)w$/i);
      const xMatch = descriptor.match(/^([\d.]+)x$/i);
      if (wMatch) weight = Number(wMatch[1]);
      else if (xMatch) weight = Number(xMatch[1]) * 1000;
      else {
        const sizeMatch = url.match(/\/(\d+)x\d+/);
        if (sizeMatch) weight = Number(sizeMatch[1]);
      }
      return { url, weight };
    })
    .filter((c) => c.url && !c.url.startsWith('data:image/svg'));

  if (!candidates.length) return '';
  candidates.sort((a, b) => b.weight - a.weight);
  return candidates[0].url;
}

/**
 * Select ALL active tracks from the playlist for the 2026 poster.
 * - Uses every song in the playlist (not capped at 50) unless targetCount is explicitly given.
 * - Supports manual user deletion (`excludedIds`).
 * - Supports optional identical-album-cover deduplication (`deduplicate`).
 */
export function selectCoversForPoster(tracks, options = {}) {
  const {
    targetCount = Infinity,
    deduplicate = false,
    excludedIds = new Set()
  } = options;

  const limit = Number.isFinite(targetCount) && targetCount > 0 ? targetCount : Infinity;
  const excludedSet = excludedIds instanceof Set ? excludedIds : new Set(excludedIds);

  const validTracks = (Array.isArray(tracks) ? tracks : [])
    .map((track, idx) => {
      const normalizedUrl = normalizeArtworkUrl(track.artworkUrl || track.rawArtworkUrl, 600);
      const thumbUrl = normalizeArtworkUrl(track.artworkUrl || track.rawArtworkUrl, 160);
      const artworkKey = track.artworkKey || getArtworkDedupeKey(normalizedUrl || track.artworkUrl);
      const id = track.id || `track-${idx + 1}`;
      return {
        ...track,
        id,
        rank: track.rank || idx + 1,
        artworkUrl: normalizedUrl,
        thumbUrl: thumbUrl || normalizedUrl,
        artworkKey
      };
    })
    .filter((t) => Boolean(t.artworkUrl));

  const seenAllKeys = new Set();
  const excludedArtworkKeys = new Set();
  let excludedCount = 0;

  for (const t of validTracks) {
    if (excludedSet.has(t.id)) {
      excludedCount += 1;
      if (t.artworkKey) excludedArtworkKeys.add(t.artworkKey);
      continue;
    }
    if (t.artworkKey) {
      seenAllKeys.add(t.artworkKey);
    }
  }

  const selected = [];
  const skippedDuplicateIds = new Set();
  const usedKeys = new Set();

  for (const track of validTracks) {
    if (excludedSet.has(track.id)) continue;

    if (
      deduplicate &&
      track.artworkKey &&
      (usedKeys.has(track.artworkKey) || excludedArtworkKeys.has(track.artworkKey))
    ) {
      skippedDuplicateIds.add(track.id);
      continue;
    }

    if (selected.length < limit) {
      selected.push(track);
      if (track.artworkKey) usedKeys.add(track.artworkKey);
    }
  }

  const uniqueInSelected = new Set(selected.map((t) => t.artworkKey).filter(Boolean)).size;

  return {
    allValidTracks: validTracks,
    selected,
    skippedDuplicateIds,
    totalAvailable: validTracks.length - excludedCount,
    uniqueAvailable: seenAllKeys.size,
    uniqueInSelected,
    skippedDuplicatesCount: skippedDuplicateIds.size,
    excludedCount
  };
}
