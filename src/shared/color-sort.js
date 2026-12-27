/**
 * Perceptual color extraction, color-gradient sorting, and deterministic shuffle
 * for arranging 50 album covers inside the 2026 mosaic.
 */

/**
 * Convert sRGB [0..255] to HSL (h: 0..360, s: 0..1, l: 0..1).
 */
export function rgbToHsl(r, g, b) {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;
  let h = 0;
  let s = 0;

  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case rn:
        h = (gn - bn) / d + (gn < bn ? 6 : 0);
        break;
      case gn:
        h = (bn - rn) / d + 2;
        break;
      default:
        h = (rn - gn) / d + 4;
        break;
    }
    h *= 60;
  }

  return { h, s, l };
}

/**
 * Extract a representative dominant color from an ImageBitmap / HTMLImageElement / Canvas.
 * Uses saturation-weighted bucketing so colorful covers get vivid representative hues,
 * while monochrome covers fall back cleanly to average luminance.
 */
export function extractDominantColorFromImage(img) {
  if (!img) {
    return { r: 120, g: 120, b: 130, h: 240, s: 0.05, l: 0.49 };
  }

  const sampleSize = 18;
  const canvas = typeof OffscreenCanvas !== 'undefined'
    ? new OffscreenCanvas(sampleSize, sampleSize)
    : document.createElement('canvas');
  canvas.width = sampleSize;
  canvas.height = sampleSize;

  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) {
    return { r: 120, g: 120, b: 130, h: 240, s: 0.05, l: 0.49 };
  }

  ctx.drawImage(img, 0, 0, sampleSize, sampleSize);
  const { data } = ctx.getImageData(0, 0, sampleSize, sampleSize);

  // 12 hue buckets (30 deg each) + neutral accumulator
  const buckets = Array.from({ length: 12 }, () => ({
    weight: 0,
    r: 0,
    g: 0,
    b: 0
  }));

  let totalR = 0;
  let totalG = 0;
  let totalB = 0;
  let pixelCount = 0;

  for (let i = 0; i < data.length; i += 4) {
    const a = data[i + 3];
    if (a < 32) continue;

    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];
    totalR += r;
    totalG += g;
    totalB += b;
    pixelCount += 1;

    const { h, s, l } = rgbToHsl(r, g, b);
    // Favor saturated mid-tone pixels for chromatic identity
    if (s > 0.14 && l > 0.08 && l < 0.93) {
      const bucketIdx = Math.floor(((h + 15) % 360) / 30) % 12;
      const lightnessFactor = 1 - Math.abs(l - 0.5) * 1.1;
      const w = (0.35 + s * 2.2) * Math.max(0.2, lightnessFactor);
      const bkt = buckets[bucketIdx];
      bkt.weight += w;
      bkt.r += r * w;
      bkt.g += g * w;
      bkt.b += b * w;
    }
  }

  if (pixelCount === 0) {
    return { r: 120, g: 120, b: 130, h: 240, s: 0.05, l: 0.49 };
  }

  let bestBucket = null;
  for (const bkt of buckets) {
    if (!bestBucket || bkt.weight > bestBucket.weight) {
      bestBucket = bkt;
    }
  }

  let r;
  let g;
  let b;
  if (bestBucket && bestBucket.weight > pixelCount * 0.12) {
    r = Math.round(bestBucket.r / bestBucket.weight);
    g = Math.round(bestBucket.g / bestBucket.weight);
    b = Math.round(bestBucket.b / bestBucket.weight);
  } else {
    r = Math.round(totalR / pixelCount);
    g = Math.round(totalG / pixelCount);
    b = Math.round(totalB / pixelCount);
  }

  const hsl = rgbToHsl(r, g, b);
  return { r, g, b, ...hsl };
}

/**
 * Parse a hex color string (like Apple Music API's `bgColor: "1e2a45"`) into RGB + HSL.
 */
export function parseHexColor(hex) {
  if (!hex || typeof hex !== 'string') return null;
  const clean = hex.replace(/^#/, '').trim();
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return null;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return { r, g, b, ...rgbToHsl(r, g, b) };
}

/**
 * Compute a smooth chromatic progression key so sorting covers produces
 * a visually seamless rainbow + neutral gradient transition.
 */
export function getColorSortScore(color) {
  if (!color) return 9999;
  const { h = 0, s = 0, l = 0.5 } = color;

  // Low-saturation neutrals (dark -> light) grouped cleanly at the start
  if (s < 0.14 || l < 0.1 || l > 0.94) {
    return -200 + l * 180;
  }

  // Shift hue so warm reds/oranges/yellows -> greens -> cyans -> blues -> purples flow naturally
  const shiftedHue = (h + 20) % 360;
  // Quantize subtly into 18 hue bands (20 deg) with alternating lightness wave (step-sorting)
  const band = Math.floor(shiftedHue / 20);
  const lightnessWave = band % 2 === 0 ? l : 1 - l;
  return band * 20 + lightnessWave * 18;
}

/**
 * Mulberry32 deterministic PRNG for reproducible shuffle seeds.
 */
export function createPrng(seed = 2026) {
  let state = (Number(seed) || 2026) >>> 0;
  return function next() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Order items according to 'rank' | 'color' | 'shuffle'.
 * Does not mutate the input array.
 */
export function orderTracks(items, mode = 'rank', seed = 2026) {
  const list = [...items];

  if (mode === 'color') {
    return list.sort((a, b) => {
      const scoreA = getColorSortScore(a.color);
      const scoreB = getColorSortScore(b.color);
      if (scoreA !== scoreB) return scoreA - scoreB;
      return (a.rank || 0) - (b.rank || 0);
    });
  }

  if (mode === 'shuffle') {
    const rand = createPrng(seed);
    for (let i = list.length - 1; i > 0; i -= 1) {
      const j = Math.floor(rand() * (i + 1));
      [list[i], list[j]] = [list[j], list[i]];
    }
    return list;
  }

  // Default: original playlist rank order
  return list.sort((a, b) => (a.rank || 0) - (b.rank || 0));
}

/**
 * Pick up to `count` vibrant, well-spaced palette colors from the covers
 * for rendering the Ambient Cover Glow background.
 */
export function extractAmbientPalette(items, count = 5) {
  const colors = items
    .map((item) => item.color)
    .filter(Boolean);

  if (!colors.length) {
    return [
      { r: 250, g: 45, b: 72 },
      { r: 124, g: 58, b: 237 },
      { r: 14, g: 165, b: 233 },
      { r: 245, g: 158, b: 11 }
    ];
  }

  // Prioritize rich, non-muddy colors spaced across the hue wheel
  const ranked = [...colors].sort((a, b) => {
    const scoreA = a.s * (1 - Math.abs(a.l - 0.48));
    const scoreB = b.s * (1 - Math.abs(b.l - 0.48));
    return scoreB - scoreA;
  });

  const picked = [];
  for (const c of ranked) {
    const tooClose = picked.some((p) => {
      const dh = Math.min(Math.abs(p.h - c.h), 360 - Math.abs(p.h - c.h));
      return dh < 36 && Math.abs(p.l - c.l) < 0.22;
    });
    if (!tooClose) {
      picked.push(c);
      if (picked.length >= count) break;
    }
  }

  while (picked.length < Math.min(count, ranked.length)) {
    picked.push(ranked[picked.length]);
  }

  return picked;
}
