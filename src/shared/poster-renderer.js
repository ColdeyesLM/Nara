/**
 * High-resolution HTML5 Canvas 2D Poster Renderer for Apple Music 2026.
 *
 * Features:
 *  - Dynamic N-cover layouts: uses ALL active playlist songs (no fixed 50 cap),
 *    adapting both Pixel Mosaic and Bold Typography Mask cleanly to any count N.
 *  - Anti-adjacent smart random re-composition whenever covers are deleted or shuffled.
 *  - Dual Background Architecture:
 *      1. Default Background ('default'): Obsidian Dark | Gallery Light
 *      2. Luxury Color Gradient ('gradient'): 6 editorial multi-point mesh gradients
 *         (Cover Aurora, Midnight Aurora, Apple Replay Silk, Velvet Dusk,
 *          Emerald Obsidian, Pearl Iridescent) with silky anti-banding grain.
 *  - Editable PingFang SC / Roboto middle banner ("年度音乐总结") centered between 20 & 26.
 */

import {
  buildAdaptivePixel2026Layout,
  computeBoldMaskTiles,
  traceBold2026Path
} from './digit-layouts.js';
import {
  createPrng,
  extractAmbientPalette,
  getColorSortScore,
  orderTracks
} from './color-sort.js';

export const ASPECT_PRESETS = {
  '9:16': { width: 1440, height: 2560, label: '9:16 竖屏壁纸' },
  '3:4': { width: 1800, height: 2400, label: '3:4 海报比例' }
};

export const LUXURY_GRADIENT_PRESETS = [
  {
    id: 'cover-aurora',
    name: '封面流光',
    desc: '按封面主色自动生成丝绒流体光晕',
    isLight: false,
    previewCss: 'linear-gradient(135deg, #25132d 0%, #c8284b 45%, #2b4fa2 100%)',
    dynamicFromCovers: true
  },
  {
    id: 'midnight-aurora',
    name: '极光暮色',
    desc: '深海曜蓝 × 极光青 × 暮紫光晕',
    isLight: false,
    previewCss: 'linear-gradient(135deg, #09122c 0%, #1c3a8a 42%, #0e9aa7 74%, #7a2e98 100%)',
    baseStops: ['#050814', '#0D1736', '#090A18'],
    orbs: [
      { x: 0.18, y: 0.18, r: 0.85, color: [38, 86, 224], alpha: 0.56 },
      { x: 0.86, y: 0.34, r: 0.78, color: [16, 178, 196], alpha: 0.46 },
      { x: 0.24, y: 0.78, r: 0.82, color: [148, 52, 186], alpha: 0.48 },
      { x: 0.82, y: 0.86, r: 0.72, color: [24, 118, 210], alpha: 0.38 }
    ],
    scrim: ['rgba(5, 8, 18, 0.18)', 'rgba(4, 6, 14, 0.52)']
  },
  {
    id: 'apple-silk',
    name: '绯红流金',
    desc: '酒红丝绒 × 绯红 × 香槟暖金',
    isLight: false,
    previewCss: 'linear-gradient(135deg, #1b0610 0%, #bf1d3f 48%, #ea7352 80%, #f5c682 100%)',
    baseStops: ['#14050B', '#270A17', '#10070C'],
    orbs: [
      { x: 0.2, y: 0.22, r: 0.84, color: [220, 32, 74], alpha: 0.62 },
      { x: 0.84, y: 0.26, r: 0.72, color: [244, 122, 82], alpha: 0.46 },
      { x: 0.74, y: 0.78, r: 0.82, color: [245, 194, 118], alpha: 0.38 },
      { x: 0.16, y: 0.82, r: 0.78, color: [152, 24, 96], alpha: 0.5 }
    ],
    scrim: ['rgba(14, 4, 9, 0.16)', 'rgba(8, 3, 6, 0.52)']
  },
  {
    id: 'velvet-dusk',
    name: '莫兰迪雾紫',
    desc: '丝绒梅紫 × 烟粉玫瑰 × 柔金珠光',
    isLight: false,
    previewCss: 'linear-gradient(135deg, #171024 0%, #553b78 46%, #a66484 78%, #dfc0b8 100%)',
    baseStops: ['#120D1D', '#221833', '#15101F'],
    orbs: [
      { x: 0.22, y: 0.2, r: 0.86, color: [108, 72, 168], alpha: 0.58 },
      { x: 0.82, y: 0.32, r: 0.78, color: [188, 108, 146], alpha: 0.48 },
      { x: 0.3, y: 0.82, r: 0.82, color: [224, 178, 168], alpha: 0.34 },
      { x: 0.85, y: 0.84, r: 0.74, color: [84, 58, 134], alpha: 0.48 }
    ],
    scrim: ['rgba(12, 9, 20, 0.18)', 'rgba(8, 6, 14, 0.5)']
  },
  {
    id: 'emerald-obsidian',
    name: '碧海曜石',
    desc: '松黑曜石 × 祖母绿 × 雾青微金',
    isLight: false,
    previewCss: 'linear-gradient(135deg, #051314 0%, #0b5a4d 48%, #219b92 80%, #bdd8b4 100%)',
    baseStops: ['#040F11', '#0A2524', '#061214'],
    orbs: [
      { x: 0.18, y: 0.24, r: 0.84, color: [14, 132, 114], alpha: 0.58 },
      { x: 0.84, y: 0.3, r: 0.78, color: [42, 184, 172], alpha: 0.44 },
      { x: 0.24, y: 0.8, r: 0.82, color: [186, 214, 168], alpha: 0.28 },
      { x: 0.82, y: 0.84, r: 0.76, color: [14, 92, 112], alpha: 0.52 }
    ],
    scrim: ['rgba(4, 14, 15, 0.16)', 'rgba(3, 10, 12, 0.52)']
  },
  {
    id: 'pearl-iridescent',
    name: '晨曦瓷光',
    desc: '暖瓷象牙 × 柔桃粉 × 冰川淡紫（浅色）',
    isLight: true,
    previewCss: 'linear-gradient(135deg, #f9f3ed 0%, #f5d3cc 38%, #dcd2f6 72%, #cce6f8 100%)',
    baseStops: ['#FAF6F1', '#F5EFE9', '#EFEAF3'],
    orbs: [
      { x: 0.18, y: 0.18, r: 0.84, color: [248, 196, 184], alpha: 0.72 },
      { x: 0.84, y: 0.28, r: 0.8, color: [204, 190, 246], alpha: 0.68 },
      { x: 0.22, y: 0.8, r: 0.82, color: [182, 224, 248], alpha: 0.66 },
      { x: 0.82, y: 0.82, r: 0.78, color: [250, 220, 182], alpha: 0.6 }
    ],
    scrim: ['rgba(255, 255, 255, 0.22)', 'rgba(245, 242, 238, 0.16)']
  }
];

export const MIDDLE_FONT_PRESETS = {
  pingfang: {
    id: 'pingfang',
    label: '苹方',
    stack: '"PingFang SC", "PingFang TC", "Hiragino Sans GB", "DengXian", "Noto Sans SC", -apple-system, sans-serif'
  },
  roboto: {
    id: 'roboto',
    label: 'Roboto',
    stack: '"Roboto", "Segoe UI", "Helvetica Neue", "PingFang SC", "Microsoft YaHei UI", sans-serif'
  },
  yahei: {
    id: 'yahei',
    label: '微软雅黑',
    stack: '"Microsoft YaHei", "Microsoft YaHei UI", "PingFang SC", sans-serif'
  }
};

export const FONT_PRESETS = MIDDLE_FONT_PRESETS;

export function applyTextCase(text, caseMode = 'none') {
  const s = String(text || '');
  if (caseMode === 'upper') return s.toUpperCase();
  if (caseMode === 'lower') return s.toLowerCase();
  return s;
}

export const DEFAULT_RENDER_OPTIONS = {
  style: 'pixel',                // 'pixel' | 'bold-mask'
  aspect: '9:16',                // '9:16' | '3:4'
  backgroundMode: 'gradient',    // 'default' | 'gradient' | 'image'
  defaultTheme: 'dark',          // 'dark' | 'light' (when backgroundMode === 'default')
  gradientPreset: 'cover-aurora', // id from LUXURY_GRADIENT_PRESETS (when backgroundMode === 'gradient')
  customBgImage: null,           // ImageBitmap | HTMLImageElement (when backgroundMode === 'image')
  customBgLuminance: 0.25,       // Precomputed average luminance [0..1] of customBgImage
  customBgBlur: 0,               // 0 .. 36 px blur on custom background image
  customBgDim: 28,               // 0 .. 75 % dark scrim overlay on custom background image
  customBgTextTone: 'auto',      // 'auto' | 'light-text' | 'dark-text'
  orderMode: 'rank',             // 'rank' | 'color' | 'shuffle'
  shuffleSeed: 2026,
  showText: true,
  eyebrowText: 'APPLE MUSIC REPLAY',
  titleText: '2026 年度最爱歌单',
  userName: 'AppleMusic',        // Rendered above middleText as "<userName>'s"
  middleText: '年度音乐总结',
  middleFont: 'pingfang',        // 'pingfang' | 'roboto' | 'yahei'
  middleBold: true,              // true (700) | false (400)
  middleItalic: false,           // true (italic) | false (normal)
  middleSizeScale: 1.0,          // 0.6 .. 1.6
  footerText: 'MY 2026 PLAYLIST',
  headerFooterFont: 'pingfang',  // 'pingfang' | 'roboto' | 'yahei'
  headerFooterCase: 'none',      // 'none' | 'upper' | 'lower'
  titleSizeScale: 1.0,           // 0.6 .. 1.5
  footerSizeScale: 1.0,          // 0.6 .. 1.6
  headerFooterLetterSpacing: 0.1, // 0 .. 0.6 (em)
  headerFooterLineGap: 1.0,      // 0.5 .. 1.8 (multiplier)
  tileGapRatio: 0.1,             // 0.03 .. 0.18 (fraction of cell pitch in pixel mode)
  tileRadiusRatio: 0.11          // 0 .. 0.28 (fraction of tile width in pixel mode)
};

const POSTER_FONT_STACK =
  '"PingFang SC", "PingFang TC", "Roboto", "Hiragino Sans GB", "Microsoft YaHei UI", -apple-system, BlinkMacSystemFont, sans-serif';

export function formatOwnerLine(rawUserName) {
  const clean = (rawUserName || '').trim();
  if (!clean) return '';
  if (/(?:'s|’s)$/i.test(clean)) return clean;
  return `${clean}'s`;
}

function countMiddleLines(options) {
  let count = 0;
  if (formatOwnerLine(options.userName)) count += 1;
  if ((options.middleText || '').trim()) count += 1;
  return count;
}

let cachedGrainCanvas = null;

function getGrainPatternCanvas() {
  if (cachedGrainCanvas) return cachedGrainCanvas;
  const size = 128;
  const canvas = typeof OffscreenCanvas !== 'undefined'
    ? new OffscreenCanvas(size, size)
    : document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const imgData = ctx.createImageData(size, size);
  const rand = createPrng(987654);
  for (let i = 0; i < imgData.data.length; i += 4) {
    const v = Math.floor(rand() * 255);
    imgData.data[i] = v;
    imgData.data[i + 1] = v;
    imgData.data[i + 2] = v;
    imgData.data[i + 3] = 16;
  }
  ctx.putImageData(imgData, 0, 0);
  cachedGrainCanvas = canvas;
  return canvas;
}

/**
 * Normalize legacy `background` ('dark'|'light'|'ambient') into the new
 * `backgroundMode` + `defaultTheme` / `gradientPreset` structure.
 */
function resolveBackgroundConfig(options) {
  let mode = options.backgroundMode;
  let defaultTheme = options.defaultTheme || 'dark';
  let gradientPresetId = options.gradientPreset || 'cover-aurora';

  // Backward compatibility if caller explicitly passed legacy `background` without `backgroundMode`
  if (!mode && options.background) {
    if (options.background === 'ambient') {
      mode = 'gradient';
      gradientPresetId = 'cover-aurora';
    } else if (options.background === 'light') {
      mode = 'default';
      defaultTheme = 'light';
    } else {
      mode = 'default';
      defaultTheme = 'dark';
    }
  }

  mode = mode || 'gradient';

  if (mode === 'default') {
    return {
      mode: 'default',
      defaultTheme,
      isLight: defaultTheme === 'light',
      preset: null
    };
  }

  if (mode === 'image') {
    const dim = Math.max(0, Math.min(75, Number(options.customBgDim) || 0)) / 100;
    const rawLum = typeof options.customBgLuminance === 'number' ? options.customBgLuminance : 0.25;
    // Effective visual brightness after dark dim overlay
    const effectiveLum = rawLum * (1 - dim);
    let isLight = false;
    if (options.customBgTextTone === 'dark-text') isLight = true;
    else if (options.customBgTextTone === 'light-text') isLight = false;
    else isLight = Boolean(options.customBgImage) && effectiveLum > 0.62;

    return {
      mode: 'image',
      defaultTheme,
      isLight,
      preset: null,
      customImage: options.customBgImage || null,
      blurPx: Math.max(0, Math.min(36, Number(options.customBgBlur) || 0)),
      dimAlpha: dim
    };
  }

  const preset =
    LUXURY_GRADIENT_PRESETS.find((p) => p.id === gradientPresetId) ||
    LUXURY_GRADIENT_PRESETS[0];

  return {
    mode: 'gradient',
    defaultTheme,
    isLight: Boolean(preset.isLight),
    preset
  };
}

function drawRoundedRectPath(ctx, x, y, w, h, r) {
  const radius = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  if (radius <= 0.5) {
    ctx.rect(x, y, w, h);
    return;
  }
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

/**
 * Draw any image center-cropped to fill square (dx, dy, size, size).
 */
function drawCoverSquare(ctx, item, dx, dy, size) {
  const img = item?.image;
  if (img && (img.width > 0 || img.naturalWidth > 0)) {
    const sw = img.naturalWidth || img.width;
    const sh = img.naturalHeight || img.height;
    const crop = Math.min(sw, sh);
    const sx = (sw - crop) / 2;
    const sy = (sh - crop) / 2;
    ctx.drawImage(img, sx, sy, crop, crop, dx, dy, size, size);
    return;
  }

  const c = item?.color || { r: 72, g: 76, b: 92 };
  const grad = ctx.createLinearGradient(dx, dy, dx + size, dy + size);
  grad.addColorStop(0, `rgb(${c.r}, ${c.g}, ${c.b})`);
  grad.addColorStop(1, `rgb(${Math.max(15, c.r - 45)}, ${Math.max(15, c.g - 45)}, ${Math.max(20, c.b - 45)})`);
  ctx.fillStyle = grad;
  ctx.fillRect(dx, dy, size, size);
}

/**
 * Build a balanced pool of `slotCount` items from `items` so that:
 *  - Every single one of the `items.length` covers appears AT LEAST ONCE.
 *  - Any surplus slots (`slotCount - items.length`) are filled via balanced
 *    seeded random sampling (no cover repeats excessively).
 */
function buildBalancedCoverPool(items, slotCount, seed) {
  if (!items.length || slotCount <= 0) return [];
  if (items.length >= slotCount) {
    return items.slice(0, slotCount);
  }

  const pool = [...items];
  let round = 1;
  while (pool.length < slotCount) {
    const rand = createPrng((Number(seed) || 2026) + round * 7919);
    const copy = [...items];
    for (let i = copy.length - 1; i > 0; i -= 1) {
      const j = Math.floor(rand() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    const needed = slotCount - pool.length;
    pool.push(...copy.slice(0, needed));
    round += 1;
  }
  return pool;
}

/**
 * Reduce orthogonal identical-cover collisions in a cell assignment array
 * using a fast deterministic swap pass.
 */
function reduceAdjacentDuplicates(assignments, seed) {
  if (assignments.length <= 2) return assignments;

  const coordMap = new Map();
  assignments.forEach((entry, idx) => {
    coordMap.set(`${entry.cell.col},${entry.cell.row}`, idx);
  });

  const itemKey = (entry) => entry.item.artworkKey || entry.item.id;

  const hasConflictAt = (idx) => {
    const { col, row } = assignments[idx].cell;
    const key = itemKey(assignments[idx]);
    const neighbors = [
      coordMap.get(`${col - 1},${row}`),
      coordMap.get(`${col + 1},${row}`),
      coordMap.get(`${col},${row - 1}`),
      coordMap.get(`${col},${row + 1}`)
    ];
    return neighbors.some((nIdx) => nIdx !== undefined && itemKey(assignments[nIdx]) === key);
  };

  const rand = createPrng((Number(seed) || 2026) ^ 0x51f15e);
  for (let pass = 0; pass < 3; pass += 1) {
    for (let i = 0; i < assignments.length; i += 1) {
      if (!hasConflictAt(i)) continue;
      for (let attempt = 0; attempt < 12; attempt += 1) {
        const j = Math.floor(rand() * assignments.length);
        if (i === j || itemKey(assignments[i]) === itemKey(assignments[j])) continue;
        const tmp = assignments[i].item;
        assignments[i].item = assignments[j].item;
        assignments[j].item = tmp;
        if (!hasConflictAt(i) && !hasConflictAt(j)) break;
        // Revert if swap made things worse
        assignments[j].item = assignments[i].item;
        assignments[i].item = tmp;
      }
    }
  }

  return assignments;
}

/**
 * Map the active playlist covers cleanly onto `cells` according to:
 *  - 'rank'    : preserves playlist rank order, weaving any random fillers cleanly
 *  - 'color'   : diagonal smooth chromatic gradient across 2026
 *  - 'shuffle' : full anti-adjacent random combination
 */
function assignCoversToCells(cells, items, orderMode, shuffleSeed) {
  if (!items.length || !cells.length) return [];

  if (orderMode === 'color') {
    const pool = buildBalancedCoverPool(items, cells.length, shuffleSeed);
    pool.sort((a, b) => {
      const sa = getColorSortScore(a.color);
      const sb = getColorSortScore(b.color);
      return sa !== sb ? sa - sb : (a.rank || 0) - (b.rank || 0);
    });
    const spatialOrder = [...cells].sort((a, b) => a.diagOrder - b.diagOrder);
    return spatialOrder.map((cell, idx) => ({ cell, item: pool[idx] }));
  }

  if (orderMode === 'shuffle') {
    const pool = buildBalancedCoverPool(items, cells.length, shuffleSeed);
    const shuffled = orderTracks(pool, 'shuffle', shuffleSeed);
    const assignments = cells.map((cell, idx) => ({ cell, item: shuffled[idx] }));
    return reduceAdjacentDuplicates(assignments, shuffleSeed);
  }

  // Default: 'rank' order — every song stays in playlist order; if grid has extra
  // slots (cells.length > items.length), weave random accent covers evenly without clustering
  const ranked = orderTracks(items, 'rank', shuffleSeed);
  if (cells.length <= ranked.length) {
    return cells.map((cell, idx) => ({ cell, item: ranked[idx] }));
  }

  const fillerCount = cells.length - ranked.length;
  const fillers = buildBalancedCoverPool(ranked, ranked.length + fillerCount, shuffleSeed).slice(ranked.length);

  // Interleave fillers at evenly spaced positions so rank order flows naturally from start to end
  const merged = [];
  const step = cells.length / fillerCount;
  const fillerPositions = new Set();
  for (let k = 0; k < fillerCount; k += 1) {
    fillerPositions.add(Math.min(cells.length - 1, Math.floor((k + 0.5) * step)));
  }

  let rIdx = 0;
  let fIdx = 0;
  for (let i = 0; i < cells.length; i += 1) {
    if (fillerPositions.has(i) && fIdx < fillers.length) {
      merged.push(fillers[fIdx++]);
    } else if (rIdx < ranked.length) {
      merged.push(ranked[rIdx++]);
    } else if (fIdx < fillers.length) {
      merged.push(fillers[fIdx++]);
    }
  }

  const assignments = cells.map((cell, idx) => ({ cell, item: merged[idx] }));
  return reduceAdjacentDuplicates(assignments, shuffleSeed);
}

/**
 * Render background layer:
 *  - Default Background: Obsidian Dark / Gallery Light
 *  - Luxury Color Gradient: Multi-point editorial mesh gradients + fine grain
 */
function renderBackground(ctx, width, height, bgConfig, items) {
  ctx.save();

  // --- Mode 1: Default Background ---
  if (bgConfig.mode === 'default') {
    if (bgConfig.isLight) {
      const bg = ctx.createLinearGradient(0, 0, 0, height);
      bg.addColorStop(0, '#FAF9F6');
      bg.addColorStop(0.5, '#F4F2EC');
      bg.addColorStop(1, '#ECE9E0');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, width, height);

      const glow = ctx.createRadialGradient(
        width * 0.5,
        height * 0.24,
        width * 0.05,
        width * 0.5,
        height * 0.42,
        width * 0.95
      );
      glow.addColorStop(0, 'rgba(255, 255, 255, 0.72)');
      glow.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, width, height);
      ctx.restore();
      return;
    }

    // Default Dark (Apple Music Obsidian)
    const bg = ctx.createLinearGradient(0, 0, 0, height);
    bg.addColorStop(0, '#111117');
    bg.addColorStop(0.48, '#0B0B10');
    bg.addColorStop(1, '#07070A');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, width, height);

    const sheen = ctx.createRadialGradient(
      width * 0.5,
      height * 0.28,
      width * 0.04,
      width * 0.5,
      height * 0.45,
      width * 0.85
    );
    sheen.addColorStop(0, 'rgba(255, 255, 255, 0.055)');
    sheen.addColorStop(0.55, 'rgba(250, 45, 72, 0.026)');
    sheen.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = sheen;
    ctx.fillRect(0, 0, width, height);
    ctx.restore();
    return;
  }

  // --- Mode 2: Custom Uploaded Background Image ---
  if (bgConfig.mode === 'image') {
    ctx.fillStyle = '#0B0B10';
    ctx.fillRect(0, 0, width, height);

    const bgImg = bgConfig.customImage;
    if (bgImg && (bgImg.width > 0 || bgImg.naturalWidth > 0)) {
      const iw = bgImg.naturalWidth || bgImg.width;
      const ih = bgImg.naturalHeight || bgImg.height;
      const scale = Math.max(width / iw, height / ih);
      const drawW = iw * scale;
      const drawH = ih * scale;
      const dx = (width - drawW) / 2;
      const dy = (height - drawH) / 2;

      ctx.save();
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      if (bgConfig.blurPx > 0) {
        const scaledBlur = Math.round(bgConfig.blurPx * (width / 1000));
        const bleed = scaledBlur * 2.4;
        const bleedScale = Math.max((width + bleed * 2) / iw, (height + bleed * 2) / ih);
        const bw = iw * bleedScale;
        const bh = ih * bleedScale;
        ctx.filter = `blur(${scaledBlur}px)`;
        ctx.drawImage(bgImg, (width - bw) / 2, (height - bh) / 2, bw, bh);
      } else {
        ctx.drawImage(bgImg, dx, dy, drawW, drawH);
      }
      ctx.restore();

      // Subtle dim scrim so album tiles & text maintain high contrast
      if (bgConfig.dimAlpha > 0) {
        ctx.fillStyle = `rgba(8, 8, 14, ${bgConfig.dimAlpha.toFixed(3)})`;
        ctx.fillRect(0, 0, width, height);
      }

      // Gentle radial edge vignette
      const vig = ctx.createRadialGradient(
        width * 0.5,
        height * 0.5,
        width * 0.18,
        width * 0.5,
        height * 0.5,
        Math.max(width, height) * 0.82
      );
      vig.addColorStop(0, 'rgba(0, 0, 0, 0)');
      vig.addColorStop(1, bgConfig.isLight ? 'rgba(0, 0, 0, 0.08)' : 'rgba(0, 0, 0, 0.34)');
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, width, height);
    } else {
      // Fallback dark canvas before an image is uploaded
      const fallbackBg = ctx.createLinearGradient(0, 0, 0, height);
      fallbackBg.addColorStop(0, '#14141C');
      fallbackBg.addColorStop(1, '#09090D');
      ctx.fillStyle = fallbackBg;
      ctx.fillRect(0, 0, width, height);
    }

    ctx.restore();
    return;
  }

  // --- Mode 3: Luxury Color Gradient ---
  const preset = bgConfig.preset;

  if (preset.dynamicFromCovers) {
    // Cover-derived luxury silk aurora gradient
    ctx.fillStyle = '#09090D';
    ctx.fillRect(0, 0, width, height);

    const loadedImgs = items.filter((it) => it.image);
    if (loadedImgs.length > 0) {
      const miniW = 120;
      const miniH = Math.round((height / width) * miniW);
      const miniCanvas = typeof OffscreenCanvas !== 'undefined'
        ? new OffscreenCanvas(miniW, miniH)
        : document.createElement('canvas');
      miniCanvas.width = miniW;
      miniCanvas.height = miniH;
      const mctx = miniCanvas.getContext('2d');
      const cols = 5;
      const rows = Math.ceil(miniH / (miniW / cols));
      const step = miniW / cols;
      for (let r = 0; r < rows; r += 1) {
        for (let c = 0; c < cols; c += 1) {
          const item = loadedImgs[(r * cols + c) % loadedImgs.length];
          drawCoverSquare(mctx, item, c * step, r * step, step + 1);
        }
      }

      ctx.save();
      ctx.globalAlpha = 0.54;
      ctx.filter = `blur(${Math.round(width * 0.068)}px) saturate(1.6)`;
      const bleed = width * 0.14;
      ctx.drawImage(miniCanvas, -bleed, -bleed, width + bleed * 2, height + bleed * 2);
      ctx.restore();
    }

    const palette = extractAmbientPalette(items, 4);
    const anchors = [
      [0.18, 0.2, 0.82],
      [0.84, 0.34, 0.76],
      [0.22, 0.78, 0.8],
      [0.8, 0.84, 0.74]
    ];

    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    palette.forEach((c, idx) => {
      const [ax, ay, radRatio] = anchors[idx % anchors.length];
      const cx = width * ax;
      const cy = height * ay;
      const rad = width * radRatio;
      const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, rad);
      g.addColorStop(0, `rgba(${c.r}, ${c.g}, ${c.b}, 0.48)`);
      g.addColorStop(0.5, `rgba(${c.r}, ${c.g}, ${c.b}, 0.18)`);
      g.addColorStop(1, `rgba(${c.r}, ${c.g}, ${c.b}, 0)`);
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, width, height);
    });
    ctx.restore();

    const scrim = ctx.createRadialGradient(
      width * 0.5,
      height * 0.5,
      width * 0.1,
      width * 0.5,
      height * 0.5,
      Math.max(width, height) * 0.78
    );
    scrim.addColorStop(0, 'rgba(8, 8, 13, 0.3)');
    scrim.addColorStop(0.65, 'rgba(8, 8, 13, 0.54)');
    scrim.addColorStop(1, 'rgba(5, 5, 9, 0.76)');
    ctx.fillStyle = scrim;
    ctx.fillRect(0, 0, width, height);
  } else {
    // Curated Multi-Point Editorial Mesh Gradient
    const baseGrad = ctx.createLinearGradient(0, 0, width * 0.35, height);
    baseGrad.addColorStop(0, preset.baseStops[0]);
    baseGrad.addColorStop(0.5, preset.baseStops[1]);
    baseGrad.addColorStop(1, preset.baseStops[2]);
    ctx.fillStyle = baseGrad;
    ctx.fillRect(0, 0, width, height);

    ctx.save();
    ctx.globalCompositeOperation = preset.isLight ? 'source-over' : 'screen';
    for (const orb of preset.orbs) {
      const cx = width * orb.x;
      const cy = height * orb.y;
      const rad = width * orb.r;
      const [r, g, b] = orb.color;
      const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, rad);
      grad.addColorStop(0, `rgba(${r}, ${g}, ${b}, ${orb.alpha})`);
      grad.addColorStop(0.48, `rgba(${r}, ${g}, ${b}, ${orb.alpha * 0.42})`);
      grad.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0)`);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, width, height);
    }
    ctx.restore();

    // Subtle silk diagonal ribbon highlight for luxury depth
    ctx.save();
    const silk = ctx.createLinearGradient(0, height * 0.15, width, height * 0.85);
    if (preset.isLight) {
      silk.addColorStop(0, 'rgba(255, 255, 255, 0)');
      silk.addColorStop(0.5, 'rgba(255, 255, 255, 0.36)');
      silk.addColorStop(1, 'rgba(255, 255, 255, 0)');
    } else {
      silk.addColorStop(0, 'rgba(255, 255, 255, 0)');
      silk.addColorStop(0.5, 'rgba(255, 255, 255, 0.065)');
      silk.addColorStop(1, 'rgba(255, 255, 255, 0)');
    }
    ctx.fillStyle = silk;
    ctx.fillRect(0, 0, width, height);
    ctx.restore();

    // Soft vignette framing
    const scrim = ctx.createRadialGradient(
      width * 0.5,
      height * 0.5,
      width * 0.14,
      width * 0.5,
      height * 0.5,
      Math.max(width, height) * 0.82
    );
    scrim.addColorStop(0, preset.scrim[0]);
    scrim.addColorStop(1, preset.scrim[1]);
    ctx.fillStyle = scrim;
    ctx.fillRect(0, 0, width, height);
  }

  // Ultra-fine monochrome film grain to prevent gradient banding
  ctx.save();
  const grainPattern = ctx.createPattern(getGrainPatternCanvas(), 'repeat');
  if (grainPattern) {
    ctx.globalAlpha = preset.isLight ? 0.25 : 0.45;
    ctx.fillStyle = grainPattern;
    ctx.fillRect(0, 0, width, height);
  }
  ctx.restore();

  ctx.restore();
}

/**
 * Compute safe-area bounding box for the "20 / 26" centerpiece.
 */
function computeStageBox(width, height, showText, aspect) {
  const isTall = aspect === '9:16';
  const sidePad = Math.round(width * (isTall ? 0.085 : 0.115));

  let topPad;
  let bottomPad;
  if (showText) {
    topPad = Math.round(height * (isTall ? 0.152 : 0.142));
    bottomPad = Math.round(height * (isTall ? 0.132 : 0.122));
  } else {
    topPad = Math.round(height * (isTall ? 0.1 : 0.082));
    bottomPad = Math.round(height * (isTall ? 0.1 : 0.082));
  }

  return {
    x: sidePad,
    y: topPad,
    width: width - sidePad * 2,
    height: height - topPad - bottomPad
  };
}

/**
 * Render Style 1: Adaptive N-Cover Pixel Mosaic ("20" over "26").
 */
function renderPixelMosaic(ctx, stageBox, items, options, isLight) {
  const middleLines = countMiddleLines(options);
  const middleScale = Math.max(0.6, Math.min(1.6, Number(options.middleSizeScale) || 1.0));
  const gapBoost = 1 + Math.max(0, middleScale - 1) * 0.45;
  const layout = buildAdaptivePixel2026Layout(items.length);

  const rowGapCells = middleLines >= 2
    ? layout.middleGapCells * 1.28 * gapBoost
    : middleLines === 1
      ? layout.middleGapCells * gapBoost
      : layout.rowGapCells;
  const totalCols = layout.totalCols;
  const totalRows = layout.digitRows * 2 + rowGapCells;

  const pitch = Math.min(stageBox.width / totalCols, stageBox.height / totalRows);
  const gridW = pitch * totalCols;
  const gridH = pitch * totalRows;
  const originX = stageBox.x + (stageBox.width - gridW) / 2;
  const originY = stageBox.y + (stageBox.height - gridH) / 2;

  const gapRatio = Math.max(0.02, Math.min(0.22, Number(options.tileGapRatio) || 0.1));
  const radiusRatio = Math.max(0, Math.min(0.32, Number(options.tileRadiusRatio) ?? 0.11));

  const gap = pitch * gapRatio;
  const tileSize = pitch - gap;
  const radius = tileSize * radiusRatio;

  const assignments = assignCoversToCells(layout.cells, items, options.orderMode, options.shuffleSeed);

  ctx.save();
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  for (const { cell, item } of assignments) {
    const visualRow = cell.group === '26'
      ? cell.localRow + layout.digitRows + rowGapCells
      : cell.localRow;
    const tx = originX + cell.col * pitch + gap / 2;
    const ty = originY + visualRow * pitch + gap / 2;

    // 1. Crisp soft drop shadow behind tile
    ctx.save();
    ctx.shadowColor = isLight ? 'rgba(24, 24, 36, 0.2)' : 'rgba(0, 0, 0, 0.5)';
    ctx.shadowBlur = Math.max(4, Math.round(tileSize * (isLight ? 0.16 : 0.22)));
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = Math.max(2, Math.round(tileSize * (isLight ? 0.06 : 0.075)));
    ctx.fillStyle = isLight ? '#E6E2DA' : '#181820';
    drawRoundedRectPath(ctx, tx, ty, tileSize, tileSize, radius);
    ctx.fill();
    ctx.restore();

    // 2. Clipped album cover artwork
    ctx.save();
    drawRoundedRectPath(ctx, tx, ty, tileSize, tileSize, radius);
    ctx.clip();
    drawCoverSquare(ctx, item, tx, ty, tileSize);
    ctx.restore();

    // 3. Subtle specular hairline border so covers stay razor-crisp
    ctx.save();
    drawRoundedRectPath(ctx, tx + 0.5, ty + 0.5, tileSize - 1, tileSize - 1, Math.max(0, radius - 0.5));
    ctx.strokeStyle = isLight
      ? 'rgba(0, 0, 0, 0.09)'
      : 'rgba(255, 255, 255, 0.16)';
    ctx.lineWidth = Math.max(1, tileSize * 0.012);
    ctx.stroke();
    ctx.restore();
  }

  ctx.restore();

  const middleCenterY = originY + (layout.digitRows + rowGapCells / 2) * pitch;
  const middleGapHeight = rowGapCells * pitch;

  return {
    renderedTiles: assignments.length,
    totalSlots: layout.cells.length,
    uniqueCoversUsed: Math.min(items.length, layout.cells.length),
    layoutLabel: layout.label,
    bounds: { x: originX, y: originY, width: gridW, height: gridH },
    middleBand: {
      centerX: originX + gridW / 2,
      centerY: middleCenterY,
      maxWidth: gridW * 0.94,
      bandHeight: middleGapHeight
    }
  };
}

/**
 * Render Style 2: Adaptive N-Cover Bold Typography Clipping Mask ("20" over "26").
 */
function renderBoldTypographyMask(ctx, stageBox, items, options, isLight) {
  const middleLines = countMiddleLines(options);
  const middleScale = Math.max(0.6, Math.min(1.6, Number(options.middleSizeScale) || 1.0));
  const gapBoost = 1 + Math.max(0, middleScale - 1) * 0.38;
  const boldLayoutOpts = {
    colGapRatio: 0.065,
    rowGapRatio: middleLines >= 2
      ? Math.min(0.22, 0.155 * gapBoost)
      : middleLines === 1
        ? Math.min(0.18, 0.12 * gapBoost)
        : 0.065
  };

  const idealRatio = middleLines >= 2
    ? (options.aspect === '9:16' ? Math.max(0.6, 0.64 - (gapBoost - 1) * 0.1) : Math.max(0.64, 0.685 - (gapBoost - 1) * 0.1))
    : middleLines === 1
      ? (options.aspect === '9:16' ? Math.max(0.63, 0.665 - (gapBoost - 1) * 0.08) : Math.max(0.67, 0.71 - (gapBoost - 1) * 0.08))
      : (options.aspect === '9:16' ? 0.7 : 0.75);
  let maskW = stageBox.width;
  let maskH = maskW / idealRatio;
  if (maskH > stageBox.height) {
    maskH = stageBox.height;
    maskW = maskH * idealRatio;
  }

  const maskBox = {
    x: stageBox.x + (stageBox.width - maskW) / 2,
    y: stageBox.y + (stageBox.height - maskH) / 2,
    width: maskW,
    height: maskH
  };

  const targetCount = Math.max(24, items.length);
  const layout = computeBoldMaskTiles(maskBox, targetCount, boldLayoutOpts);
  const primaryAssignments = assignCoversToCells(
    layout.primaryCells,
    items,
    options.orderMode,
    options.shuffleSeed
  );

  const orderedPool = orderTracks(items, options.orderMode, options.shuffleSeed);

  // 1. Soft elevation shadow beneath the bold 20 / 26 silhouette
  ctx.save();
  ctx.shadowColor = isLight ? 'rgba(20, 20, 32, 0.22)' : 'rgba(0, 0, 0, 0.65)';
  ctx.shadowBlur = Math.round(maskW * 0.045);
  ctx.shadowOffsetX = 0;
  ctx.shadowOffsetY = Math.round(maskW * 0.018);
  ctx.fillStyle = isLight ? '#DCD8CF' : '#14141B';
  const pathMetrics = traceBold2026Path(ctx, maskBox, boldLayoutOpts);
  ctx.fill('evenodd');
  ctx.restore();

  // 2. Clip to bold 20 / 26 and draw all intersecting tiles edge-to-edge
  ctx.save();
  traceBold2026Path(ctx, maskBox, boldLayoutOpts);
  ctx.clip('evenodd');

  ctx.fillStyle = isLight ? '#E6E3DC' : '#121218';
  ctx.fillRect(maskBox.x - 4, maskBox.y - 4, maskBox.width + 8, maskBox.height + 8);

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  const seamGap = Math.max(1.5, Math.round(layout.tileSize * 0.024));

  const rand = createPrng((Number(options.shuffleSeed) || 2026) ^ 0x2026);
  layout.extraCells.forEach((cell) => {
    const coverIdx = options.orderMode === 'color'
      ? Math.min(orderedPool.length - 1, Math.floor(cell.diagOrder * orderedPool.length))
      : Math.floor(rand() * orderedPool.length);
    const item = orderedPool[coverIdx];
    drawCoverSquare(
      ctx,
      item,
      cell.x + seamGap * 0.5,
      cell.y + seamGap * 0.5,
      cell.size - seamGap
    );
  });

  for (const { cell, item } of primaryAssignments) {
    drawCoverSquare(
      ctx,
      item,
      cell.x + seamGap * 0.5,
      cell.y + seamGap * 0.5,
      cell.size - seamGap
    );
  }

  ctx.restore();

  // 3. Crisp luminous edge outline along the 20 / 26 curves
  ctx.save();
  traceBold2026Path(ctx, maskBox, boldLayoutOpts);
  ctx.strokeStyle = isLight
    ? 'rgba(0, 0, 0, 0.14)'
    : 'rgba(255, 255, 255, 0.24)';
  ctx.lineWidth = Math.max(2, Math.round(maskW * 0.0032));
  ctx.lineJoin = 'round';
  ctx.stroke();
  ctx.restore();

  return {
    renderedTiles: primaryAssignments.length,
    totalSlots: layout.primaryCells.length,
    uniqueCoversUsed: Math.min(items.length, layout.primaryCells.length),
    layoutLabel: `粗体蒙版 (${layout.primaryCells.length} 主格)`,
    bounds: maskBox,
    middleBand: {
      centerX: maskBox.x + maskBox.width / 2,
      centerY: pathMetrics.middleCenterY,
      maxWidth: maskBox.width * 0.94,
      bandHeight: pathMetrics.rowGap
    }
  };
}

/**
 * Draw the middle editorial text block centered between "20" and "26":
 *   Line 1 (optional, slightly smaller): "<userName>'s"
 *   Line 2 (optional, primary):          "年度音乐总结"
 * Supports font switching (PingFang / Roboto / Microsoft YaHei) + Bold & Italic.
 */
function renderMiddleBandText(ctx, width, stageResult, options, isLight) {
  const ownerText = formatOwnerLine(options.userName);
  const middleText = (options.middleText || '').trim();
  if ((!ownerText && !middleText) || !stageResult.middleBand) return;

  const { centerX, centerY, maxWidth, bandHeight } = stageResult.middleBand;
  const fontPreset = MIDDLE_FONT_PRESETS[options.middleFont] || MIDDLE_FONT_PRESETS.pingfang;
  const fontStack = fontPreset.stack;
  const italicPrefix = options.middleItalic ? 'italic ' : '';
  const mainWeight = options.middleBold ? '700' : '400';
  const ownerWeight = options.middleBold ? '600' : '400';

  const measureSpaced = (text, fontSpec, space) => {
    ctx.font = fontSpec;
    const chars = Array.from(text);
    const totalCharsW = chars.reduce((sum, ch) => sum + ctx.measureText(ch).width, 0);
    return totalCharsW + space * Math.max(0, chars.length - 1);
  };

  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  const twoLines = Boolean(ownerText && middleText);
  const middleScale = Math.max(0.6, Math.min(1.6, Number(options.middleSizeScale) || 1.0));

  // Size main line according to middleSizeScale while staying comfortably inside bandHeight & maxWidth
  const desiredMain = width * (twoLines ? 0.042 : 0.045) * middleScale;
  const maxMainByBand = Math.max(36, bandHeight * (twoLines ? 0.39 : 0.56));
  let mainSize = Math.round(Math.min(desiredMain, maxMainByBand));
  let mainTracking = Math.round(mainSize * 0.24);
  if (middleText) {
    while (
      measureSpaced(middleText, `${italicPrefix}${mainWeight} ${mainSize}px ${fontStack}`, mainTracking) > maxWidth &&
      mainSize > 18
    ) {
      mainSize -= 2;
      mainTracking = Math.max(2, Math.round(mainSize * 0.18));
    }
  }

  // Size owner line ("用户名称's") slightly smaller above main line
  let ownerSize = Math.round(
    twoLines
      ? Math.max(18, mainSize * 0.56)
      : Math.min(width * 0.036 * middleScale, Math.max(28, bandHeight * 0.46))
  );
  let ownerTracking = Math.max(1, Math.round(ownerSize * 0.06));
  if (ownerText) {
    while (
      measureSpaced(ownerText, `${italicPrefix}${ownerWeight} ${ownerSize}px ${fontStack}`, ownerTracking) > maxWidth &&
      ownerSize > 18
    ) {
      ownerSize -= 2;
      ownerTracking = Math.max(0, Math.round(ownerSize * 0.04));
    }
  }

  let ownerY = centerY;
  let mainY = centerY;
  if (twoLines) {
    const lineGap = Math.round(mainSize * 0.36);
    const blockH = ownerSize + lineGap + mainSize;
    ownerY = centerY - blockH / 2 + ownerSize / 2;
    mainY = centerY + blockH / 2 - mainSize / 2;
  }

  if (!isLight) {
    ctx.shadowColor = 'rgba(0, 0, 0, 0.5)';
    ctx.shadowBlur = 16;
    ctx.shadowOffsetY = 3;
  }

  if (ownerText) {
    ctx.font = `${italicPrefix}${ownerWeight} ${ownerSize}px ${fontStack}`;
    ctx.fillStyle = isLight ? 'rgba(20, 20, 28, 0.7)' : 'rgba(255, 255, 255, 0.8)';
    drawSpacedText(ctx, ownerText, centerX, ownerY, ownerTracking);
  }

  if (middleText) {
    ctx.font = `${italicPrefix}${mainWeight} ${mainSize}px ${fontStack}`;
    ctx.fillStyle = isLight ? 'rgba(20, 20, 28, 0.92)' : 'rgba(255, 255, 255, 0.96)';
    drawSpacedText(ctx, middleText, centerX, mainY, mainTracking);
  }

  ctx.restore();
}

/**
 * Draw crisp Apple-editorial header & footer typography with customizable
 * font family, letter case, sizes, letter spacing, and vertical line gap.
 */
function renderPosterTypography(ctx, width, height, stageResult, options, isLight) {
  renderMiddleBandText(ctx, width, stageResult, options, isLight);

  if (!options.showText) return;

  const primaryInk = isLight ? '#14141A' : '#FFFFFF';
  const secondaryInk = isLight ? 'rgba(20, 20, 28, 0.58)' : 'rgba(255, 255, 255, 0.68)';
  const accentInk = isLight ? '#D92344' : '#FF4769';
  const dividerInk = isLight ? 'rgba(20, 20, 28, 0.14)' : 'rgba(255, 255, 255, 0.18)';

  const hfFontPreset = FONT_PRESETS[options.headerFooterFont] || FONT_PRESETS.pingfang;
  const fontStack = hfFontPreset.stack;
  const caseMode = options.headerFooterCase || 'none';
  const titleScale = Math.max(0.6, Math.min(1.5, Number(options.titleSizeScale) || 1.0));
  const footerScale = Math.max(0.6, Math.min(1.6, Number(options.footerSizeScale) || 1.0));
  const letterSpacingEm = Math.max(0, Math.min(0.6, Number(options.headerFooterLetterSpacing) ?? 0.1));
  const lineGapScale = Math.max(0.5, Math.min(1.8, Number(options.headerFooterLineGap) || 1.0));

  const centerX = width / 2;
  const bounds = stageResult.bounds;
  const maxHeaderGap = height * 0.088;
  const topZoneCenter = Math.max(height * 0.068, Math.min(bounds.y * 0.54, bounds.y - maxHeaderGap));
  const bottomSpace = height - (bounds.y + bounds.height);
  const bottomZoneCenter = Math.min(
    height - height * 0.055,
    Math.max(
      bounds.y + bounds.height + bottomSpace * 0.52,
      bounds.y + bounds.height + Math.min(bottomSpace * 0.52, height * 0.072)
    )
  );

  const measureSpacedWidth = (text, fontSpec, spacingPx) => {
    ctx.font = fontSpec;
    const chars = Array.from(text);
    const total = chars.reduce((sum, ch) => sum + ctx.measureText(ch).width, 0);
    return total + spacingPx * Math.max(0, chars.length - 1);
  };

  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  const eyebrow = applyTextCase((options.eyebrowText || '').trim(), caseMode);
  const title = applyTextCase((options.titleText || '').trim(), caseMode);
  const maxTextW = width * 0.86;

  // Compute eyebrow & title sizes and spacing cleanly
  let eyebrowSize = Math.round(width * 0.0195 * titleScale);
  let eyebrowTracking = Math.round(eyebrowSize * (letterSpacingEm * 1.4));
  if (eyebrow) {
    while (
      measureSpacedWidth(eyebrow, `700 ${eyebrowSize}px ${fontStack}`, eyebrowTracking) > maxTextW &&
      eyebrowSize > 14
    ) {
      eyebrowSize -= 1;
      eyebrowTracking = Math.round(eyebrowSize * (letterSpacingEm * 1.4));
    }
  }

  let titleSize = Math.round(width * 0.041 * titleScale);
  let titleTracking = Math.round(titleSize * letterSpacingEm);
  if (title) {
    while (
      measureSpacedWidth(title, `700 ${titleSize}px ${fontStack}`, titleTracking) > maxTextW &&
      titleSize > 20
    ) {
      titleSize -= 2;
      titleTracking = Math.round(titleSize * letterSpacingEm);
    }
  }

  const headerHalfOffset = Math.round(height * 0.018 * lineGapScale * Math.max(0.85, Math.min(1.25, titleScale)));

  if (eyebrow) {
    ctx.font = `700 ${eyebrowSize}px ${fontStack}`;
    ctx.fillStyle = accentInk;
    drawSpacedText(
      ctx,
      eyebrow,
      centerX,
      topZoneCenter - (title ? headerHalfOffset : 0),
      eyebrowTracking
    );
  }

  if (title) {
    ctx.font = `700 ${titleSize}px ${fontStack}`;
    ctx.fillStyle = primaryInk;
    drawSpacedText(
      ctx,
      title,
      centerX,
      topZoneCenter + (eyebrow ? headerHalfOffset : 0),
      titleTracking
    );
  }

  const footer = applyTextCase((options.footerText || '').trim(), caseMode);
  if (footer) {
    let footerSize = Math.round(width * 0.021 * footerScale);
    let footerTracking = Math.round(footerSize * (letterSpacingEm * 1.3));
    while (
      measureSpacedWidth(footer, `600 ${footerSize}px ${fontStack}`, footerTracking) > maxTextW &&
      footerSize > 14
    ) {
      footerSize -= 1;
      footerTracking = Math.round(footerSize * (letterSpacingEm * 1.3));
    }

    const ruleOffset = Math.round(height * 0.022 * lineGapScale);
    const lineW = Math.round(width * 0.11);
    ctx.strokeStyle = dividerInk;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(centerX - lineW / 2, bottomZoneCenter - ruleOffset);
    ctx.lineTo(centerX + lineW / 2, bottomZoneCenter - ruleOffset);
    ctx.stroke();

    ctx.font = `600 ${footerSize}px ${fontStack}`;
    ctx.fillStyle = secondaryInk;
    drawSpacedText(ctx, footer, centerX, bottomZoneCenter + Math.round(height * 0.004 * lineGapScale), footerTracking);
  }

  ctx.restore();
}

function drawSpacedText(ctx, text, centerX, y, letterSpacing) {
  if (!letterSpacing || letterSpacing <= 0) {
    ctx.fillText(text, centerX, y);
    return;
  }
  const chars = Array.from(text);
  const widths = chars.map((ch) => ctx.measureText(ch).width);
  const totalWidth = widths.reduce((sum, w) => sum + w, 0) + letterSpacing * Math.max(0, chars.length - 1);

  let cursorX = centerX - totalWidth / 2;
  ctx.save();
  ctx.textAlign = 'left';
  for (let i = 0; i < chars.length; i += 1) {
    ctx.fillText(chars[i], cursorX, y);
    cursorX += widths[i] + letterSpacing;
  }
  ctx.restore();
}

/**
 * Main entry point: render the complete 2026 vertical poster onto `canvas`.
 */
export function renderPoster2026(canvas, items, userOptions = {}) {
  const options = { ...DEFAULT_RENDER_OPTIONS, ...userOptions };
  const preset = ASPECT_PRESETS[options.aspect] || ASPECT_PRESETS['9:16'];
  const bgConfig = resolveBackgroundConfig(options);

  if (canvas.width !== preset.width) canvas.width = preset.width;
  if (canvas.height !== preset.height) canvas.height = preset.height;

  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, preset.width, preset.height);

  renderBackground(ctx, preset.width, preset.height, bgConfig, items);

  const stageBox = computeStageBox(preset.width, preset.height, options.showText, options.aspect);

  const stageResult = options.style === 'bold-mask'
    ? renderBoldTypographyMask(ctx, stageBox, items, options, bgConfig.isLight)
    : renderPixelMosaic(ctx, stageBox, items, options, bgConfig.isLight);

  renderPosterTypography(ctx, preset.width, preset.height, stageResult, options, bgConfig.isLight);

  return {
    width: preset.width,
    height: preset.height,
    renderedTiles: stageResult.renderedTiles,
    totalSlots: stageResult.totalSlots,
    uniqueCoversUsed: stageResult.uniqueCoversUsed,
    layoutLabel: stageResult.layoutLabel,
    isLight: bgConfig.isLight
  };
}
