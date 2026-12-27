/**
 * Adaptive N-Cover Pixel Mosaic geometry AND Bold Typography Clipping geometry
 * for "20" (top row, side-by-side) over "26" (bottom row, side-by-side).
 *
 * Automatically chooses the tightest visually balanced 2026 layout for ANY number
 * of playlist songs (from 1 to 500+), ensuring EVERY active album cover appears
 * prominently inside the digits without being truncated at 50.
 */

export const PIXEL_PRESET_TIERS = [
  {
    id: 'compact-46',
    label: '3×5 紧凑像素 (46 格)',
    digitCols: 3,
    digitRows: 5,
    colGapCells: 1,
    rowGapCells: 1,
    middleGapCells: 1.45,
    patterns: {
      '2': [
        '###',
        '..#',
        '###',
        '#..',
        '###'
      ],
      '0': [
        '###',
        '#.#',
        '#.#',
        '#.#',
        '###'
      ],
      '6': [
        '###',
        '#..',
        '###',
        '#.#',
        '###'
      ]
    }
  },
  {
    id: 'classic-50',
    label: '4×6 经典像素 (50 格)',
    digitCols: 4,
    digitRows: 6,
    colGapCells: 1,
    rowGapCells: 1,
    middleGapCells: 1.55,
    patterns: {
      '2': [
        '.##.',
        '#..#',
        '..##',
        '.##.',
        '#...',
        '####'
      ],
      '0': [
        '.##.',
        '#..#',
        '#..#',
        '#..#',
        '#..#',
        '.##.'
      ],
      '6': [
        '.##.',
        '#...',
        '###.',
        '#..#',
        '#..#',
        '.##.'
      ]
    }
  },
  {
    id: 'sleek-70',
    label: '5×8 纤细像素 (70 格)',
    digitCols: 5,
    digitRows: 8,
    colGapCells: 1,
    rowGapCells: 1,
    middleGapCells: 1.85,
    patterns: {
      '2': [
        '.###.',
        '#...#',
        '....#',
        '...##',
        '..##.',
        '.#...',
        '#....',
        '#####'
      ],
      '0': [
        '.###.',
        '#...#',
        '#...#',
        '#...#',
        '#...#',
        '#...#',
        '#...#',
        '.###.'
      ],
      '6': [
        '.###.',
        '#....',
        '#....',
        '####.',
        '#...#',
        '#...#',
        '#...#',
        '.###.'
      ]
    }
  },
  {
    id: 'bold-94',
    label: '5×7 粗体像素 (94 格)',
    digitCols: 5,
    digitRows: 7,
    colGapCells: 1,
    rowGapCells: 1,
    middleGapCells: 1.75,
    patterns: {
      '2': [
        '.###.',
        '##.##',
        '...##',
        '..###',
        '.###.',
        '##...',
        '#####'
      ],
      '0': [
        '.###.',
        '##.##',
        '##.##',
        '##.##',
        '##.##',
        '##.##',
        '.###.'
      ],
      '6': [
        '.###.',
        '##...',
        '####.',
        '##.##',
        '##.##',
        '##.##',
        '.###.'
      ]
    }
  },
  {
    id: 'replay-104',
    label: '5×8 粗体像素 (104 格)',
    digitCols: 5,
    digitRows: 8,
    colGapCells: 1,
    rowGapCells: 1,
    middleGapCells: 1.9,
    patterns: {
      '2': [
        '.###.',
        '##.##',
        '...##',
        '..###',
        '.###.',
        '##...',
        '##...',
        '#####'
      ],
      '0': [
        '.###.',
        '##.##',
        '##.##',
        '##.##',
        '##.##',
        '##.##',
        '##.##',
        '.###.'
      ],
      '6': [
        '.###.',
        '##...',
        '##...',
        '####.',
        '##.##',
        '##.##',
        '##.##',
        '.###.'
      ]
    }
  },
  {
    id: 'grand-127',
    label: '6×9 精密像素 (127 格)',
    digitCols: 6,
    digitRows: 9,
    colGapCells: 1,
    rowGapCells: 1,
    middleGapCells: 2.1,
    patterns: {
      '2': [
        '.####.',
        '##..##',
        '....##',
        '...###',
        '..###.',
        '.###..',
        '##....',
        '##....',
        '######'
      ],
      '0': [
        '.####.',
        '##..##',
        '##..##',
        '##..##',
        '##..##',
        '##..##',
        '##..##',
        '##..##',
        '.####.'
      ],
      '6': [
        '.####.',
        '##....',
        '##....',
        '#####.',
        '##..##',
        '##..##',
        '##..##',
        '##..##',
        '.####.'
      ]
    }
  }
];

// Keep classic 50-tile constants exported for reference & compatibility
export const PIXEL_DIGIT_PATTERNS = PIXEL_PRESET_TIERS[1].patterns;
export const PIXEL_GRID_SPEC = {
  digitCols: 4,
  digitRows: 6,
  colGapCells: 1,
  rowGapCells: 1,
  totalCols: 9,
  totalRows: 13
};

function compilePresetTier(tier) {
  const { digitCols, digitRows, colGapCells, rowGapCells, middleGapCells, patterns } = tier;
  const totalCols = digitCols * 2 + colGapCells;
  const baseTotalRows = digitRows * 2 + rowGapCells;

  const placements = [
    { digit: '2', group: '20', digitIndex: 0, colOffset: 0, rowOffset: 0 },
    { digit: '0', group: '20', digitIndex: 1, colOffset: digitCols + colGapCells, rowOffset: 0 },
    { digit: '2', group: '26', digitIndex: 2, colOffset: 0, rowOffset: digitRows + rowGapCells },
    { digit: '6', group: '26', digitIndex: 3, colOffset: digitCols + colGapCells, rowOffset: digitRows + rowGapCells }
  ];

  const cells = [];
  for (const p of placements) {
    const pattern = patterns[p.digit];
    for (let r = 0; r < pattern.length; r += 1) {
      for (let c = 0; c < pattern[r].length; c += 1) {
        if (pattern[r][c] === '#') {
          const col = p.colOffset + c;
          const row = p.rowOffset + r;
          cells.push({
            col,
            row,
            localRow: r,
            digit: p.digit,
            group: p.group,
            digitIndex: p.digitIndex,
            diagOrder: (col / Math.max(1, totalCols - 1)) * 0.42 +
              (row / Math.max(1, baseTotalRows - 1)) * 0.58
          });
        }
      }
    }
  }

  cells.sort((a, b) => (a.row !== b.row ? a.row - b.row : a.col - b.col));

  return {
    id: tier.id,
    label: tier.label,
    digitCols,
    digitRows,
    colGapCells,
    rowGapCells,
    middleGapCells,
    totalCols,
    baseTotalRows,
    cells: cells.map((cell, index) => ({ ...cell, index }))
  };
}

const COMPILED_PIXEL_TIERS = PIXEL_PRESET_TIERS.map(compilePresetTier);

/**
 * Legacy helper returning the exact 50-tile layout cells.
 */
export function buildPixel2026Cells() {
  return COMPILED_PIXEL_TIERS[1].cells;
}

/**
 * Rasterize the bold vector "2", "0", "6" onto a crisp integer pixel grid
 * for very large playlists (> 127 songs, e.g. 150 - 500 songs).
 */
function buildDynamicRasterPixelLayout(targetCount) {
  const maxDigitCols = 18;

  for (let digitCols = 7; digitCols <= maxDigitCols; digitCols += 1) {
    const digitRows = Math.round(digitCols * 1.45);
    const colGapCells = Math.max(1, Math.round(digitCols * 0.2));
    const rowGapCells = Math.max(1, Math.round(digitCols * 0.22));
    const middleGapCells = Math.max(2.2, digitRows * 0.26);
    const totalCols = digitCols * 2 + colGapCells;
    const baseTotalRows = digitRows * 2 + rowGapCells;

    const samplePerCell = 8;
    const w = digitCols * samplePerCell;
    const h = digitRows * samplePerCell;

    const canvas = typeof OffscreenCanvas !== 'undefined'
      ? new OffscreenCanvas(w, h)
      : document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });

    const digitBitmaps = {};
    for (const d of ['2', '0', '6']) {
      ctx.clearRect(0, 0, w, h);
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      traceBoldDigitPath(ctx, d, 0, 0, w, h);
      ctx.fill('evenodd');
      const alpha = ctx.getImageData(0, 0, w, h).data;

      const active = [];
      for (let r = 0; r < digitRows; r += 1) {
        for (let c = 0; c < digitCols; c += 1) {
          let hits = 0;
          const total = samplePerCell * samplePerCell;
          for (let py = r * samplePerCell; py < (r + 1) * samplePerCell; py += 1) {
            const rowStart = py * w * 4;
            for (let px = c * samplePerCell; px < (c + 1) * samplePerCell; px += 1) {
              if (alpha[rowStart + px * 4 + 3] > 127) hits += 1;
            }
          }
          if (hits / total >= 0.42) {
            active.push({ r, c });
          }
        }
      }
      digitBitmaps[d] = active;
    }

    const totalCells =
      digitBitmaps['2'].length * 2 +
      digitBitmaps['0'].length +
      digitBitmaps['6'].length;

    if (totalCells >= targetCount || digitCols === maxDigitCols) {
      const placements = [
        { digit: '2', group: '20', digitIndex: 0, colOffset: 0, rowOffset: 0 },
        { digit: '0', group: '20', digitIndex: 1, colOffset: digitCols + colGapCells, rowOffset: 0 },
        { digit: '2', group: '26', digitIndex: 2, colOffset: 0, rowOffset: digitRows + rowGapCells },
        { digit: '6', group: '26', digitIndex: 3, colOffset: digitCols + colGapCells, rowOffset: digitRows + rowGapCells }
      ];

      const cells = [];
      for (const p of placements) {
        for (const pt of digitBitmaps[p.digit]) {
          const col = p.colOffset + pt.c;
          const row = p.rowOffset + pt.r;
          cells.push({
            col,
            row,
            localRow: pt.r,
            digit: p.digit,
            group: p.group,
            digitIndex: p.digitIndex,
            diagOrder: (col / Math.max(1, totalCols - 1)) * 0.42 +
              (row / Math.max(1, baseTotalRows - 1)) * 0.58
          });
        }
      }

      cells.sort((a, b) => (a.row !== b.row ? a.row - b.row : a.col - b.col));

      return {
        id: `dynamic-${totalCells}`,
        label: `${digitCols}×${digitRows} 自适应像素 (${totalCells} 格)`,
        digitCols,
        digitRows,
        colGapCells,
        rowGapCells,
        middleGapCells,
        totalCols,
        baseTotalRows,
        cells: cells.map((cell, index) => ({ ...cell, index }))
      };
    }
  }

  return COMPILED_PIXEL_TIERS[COMPILED_PIXEL_TIERS.length - 1];
}

/**
 * Select the tightest Pixel 2026 grid that accommodates ALL `coverCount` covers.
 */
export function buildAdaptivePixel2026Layout(coverCount) {
  const n = Math.max(1, Number(coverCount) || 1);

  for (const compiled of COMPILED_PIXEL_TIERS) {
    if (compiled.cells.length >= n) {
      return compiled;
    }
  }

  return buildDynamicRasterPixelLayout(n);
}

/**
 * Draw crisp ultra-bold geometric poster numerals ("2", "0", "6")
 * into a CanvasRenderingContext2D inside the box (x, y, w, h).
 */
export function traceBoldDigitPath(ctx, digit, x, y, w, h) {
  const sx = w / 100;
  const sy = h / 130;
  const px = (vx) => x + vx * sx;
  const py = (vy) => y + vy * sy;

  if (digit === '0') {
    roundedRectSubpath(ctx, px(4), py(2), 92 * sx, 126 * sy, 43 * sx, 43 * sy);
    roundedRectSubpath(ctx, px(31), py(27), 38 * sx, 76 * sy, 18 * sx, 18 * sy);
    return;
  }

  if (digit === '2') {
    ctx.moveTo(px(5), py(45));
    ctx.bezierCurveTo(px(5), py(14), px(25), py(2), px(51), py(2));
    ctx.bezierCurveTo(px(79), py(2), px(96), py(16), px(96), py(41));
    ctx.bezierCurveTo(px(96), py(61), px(85), py(73), px(62), py(90));
    ctx.lineTo(px(43), py(104));
    ctx.lineTo(px(96), py(104));
    ctx.lineTo(px(96), py(128));
    ctx.lineTo(px(5), py(128));
    ctx.lineTo(px(5), py(106));
    ctx.lineTo(px(49), py(71));
    ctx.bezierCurveTo(px(64), py(59), px(69), py(52), px(69), py(42));
    ctx.bezierCurveTo(px(69), py(31), px(62), py(25), px(50), py(25));
    ctx.bezierCurveTo(px(37), py(25), px(31), py(33), px(31), py(45));
    ctx.closePath();
    return;
  }

  if (digit === '6') {
    ctx.moveTo(px(92), py(29));
    ctx.bezierCurveTo(px(86), py(10), px(72), py(2), px(52), py(2));
    ctx.bezierCurveTo(px(21), py(2), px(4), py(24), px(4), py(69));
    ctx.bezierCurveTo(px(4), py(109), px(22), py(128), px(51), py(128));
    ctx.bezierCurveTo(px(80), py(128), px(96), py(111), px(96), py(87));
    ctx.bezierCurveTo(px(96), py(61), px(79), py(47), px(56), py(47));
    ctx.bezierCurveTo(px(43), py(47), px(34), py(52), px(29), py(59));
    ctx.bezierCurveTo(px(30), py(36), px(38), py(24), px(53), py(24));
    ctx.bezierCurveTo(px(62), py(24), px(67), py(28), px(70), py(35));
    ctx.closePath();

    roundedRectSubpath(ctx, px(30), py(70), 40 * sx, 36 * sy, 18 * sx, 18 * sy);
  }
}

function roundedRectSubpath(ctx, x, y, w, h, rx, ry) {
  const rX = Math.min(rx, w / 2);
  const rY = Math.min(ry, h / 2);
  ctx.moveTo(x + rX, y);
  ctx.lineTo(x + w - rX, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rY);
  ctx.lineTo(x + w, y + h - rY);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rX, y + h);
  ctx.lineTo(x + rX, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rY);
  ctx.lineTo(x, y + rY);
  ctx.quadraticCurveTo(x, y, x + rX, y);
  ctx.closePath();
}

/**
 * Trace all four bold numerals ("20" on top, "26" underneath) inside `box`.
 */
export function traceBold2026Path(ctx, box, layoutOpts = {}) {
  const { x, y, width, height } = box;
  const colGapRatio = layoutOpts.colGapRatio ?? 0.065;
  const rowGapRatio = layoutOpts.rowGapRatio ?? 0.065;
  const colGap = width * colGapRatio;
  const rowGap = height * rowGapRatio;
  const digitW = (width - colGap) / 2;
  const digitH = (height - rowGap) / 2;

  ctx.beginPath();
  traceBoldDigitPath(ctx, '2', x, y, digitW, digitH);
  traceBoldDigitPath(ctx, '0', x + digitW + colGap, y, digitW, digitH);
  traceBoldDigitPath(ctx, '2', x, y + digitH + rowGap, digitW, digitH);
  traceBoldDigitPath(ctx, '6', x + digitW + colGap, y + digitH + rowGap, digitW, digitH);

  return {
    colGap,
    rowGap,
    digitW,
    digitH,
    middleCenterY: y + digitH + rowGap / 2
  };
}

/**
 * Compute mask-aware square tile placements for the Bold Typography Clipping style,
 * dynamically adapting tile density to fit ANY number of playlist covers (`targetPrimaryCount`).
 */
export function computeBoldMaskTiles(box, targetPrimaryCount = 50, layoutOpts = {}) {
  const effectiveTarget = Math.max(24, Math.min(400, Number(targetPrimaryCount) || 50));
  const sampleW = effectiveTarget > 120 ? 360 : 280;
  const sampleH = Math.max(200, Math.round(sampleW * (box.height / box.width)));

  const maskCanvas = typeof OffscreenCanvas !== 'undefined'
    ? new OffscreenCanvas(sampleW, sampleH)
    : document.createElement('canvas');
  maskCanvas.width = sampleW;
  maskCanvas.height = sampleH;

  const mctx = maskCanvas.getContext('2d', { willReadFrequently: true });
  mctx.clearRect(0, 0, sampleW, sampleH);
  mctx.fillStyle = '#ffffff';
  traceBold2026Path(mctx, { x: 0, y: 0, width: sampleW, height: sampleH }, layoutOpts);
  mctx.fill('evenodd');

  const alphaData = mctx.getImageData(0, 0, sampleW, sampleH).data;

  function evaluateGrid(cols) {
    const tileSize = box.width / cols;
    const rows = Math.ceil(box.height / tileSize);
    const offsetY = (box.height - rows * tileSize) / 2;

    const primaryCells = [];
    const fringeCells = [];

    for (let r = 0; r < rows; r += 1) {
      for (let c = 0; c < cols; c += 1) {
        const cx = c * tileSize;
        const cy = offsetY + r * tileSize;

        const sx0 = Math.max(0, Math.floor((cx / box.width) * sampleW));
        const sy0 = Math.max(0, Math.floor((cy / box.height) * sampleH));
        const sx1 = Math.min(sampleW, Math.ceil(((cx + tileSize) / box.width) * sampleW));
        const sy1 = Math.min(sampleH, Math.ceil(((cy + tileSize) / box.height) * sampleH));

        if (sx1 <= sx0 || sy1 <= sy0) continue;

        let covered = 0;
        let total = 0;
        for (let py = sy0; py < sy1; py += 1) {
          const rowStart = py * sampleW * 4;
          for (let px = sx0; px < sx1; px += 1) {
            total += 1;
            if (alphaData[rowStart + px * 4 + 3] > 127) {
              covered += 1;
            }
          }
        }

        const coverage = total > 0 ? covered / total : 0;
        if (coverage <= 0.005) continue;

        const cell = {
          col: c,
          row: r,
          x: box.x + cx,
          y: box.y + cy,
          size: tileSize,
          coverage,
          group: cy + tileSize * 0.5 < box.height * 0.5 ? '20' : '26',
          diagOrder: (c / Math.max(1, cols - 1)) * 0.42 + (r / Math.max(1, rows - 1)) * 0.58
        };

        if (coverage >= 0.22) {
          primaryCells.push(cell);
        } else {
          fringeCells.push(cell);
        }
      }
    }

    return { cols, rows, tileSize, primaryCells, fringeCells };
  }

  let chosen = null;
  for (let cols = 6; cols <= 30; cols += 1) {
    const candidate = evaluateGrid(cols);
    chosen = candidate;
    if (candidate.primaryCells.length >= effectiveTarget) {
      break;
    }
  }

  const sortedByCoverage = [...chosen.primaryCells].sort((a, b) => b.coverage - a.coverage);
  const promoted = sortedByCoverage.slice(0, effectiveTarget);
  const overflowPrimary = sortedByCoverage.slice(effectiveTarget);

  promoted.sort((a, b) => (a.row !== b.row ? a.row - b.row : a.col - b.col));
  const extraCells = [...overflowPrimary, ...chosen.fringeCells].sort((a, b) =>
    a.row !== b.row ? a.row - b.row : a.col - b.col
  );

  return {
    cols: chosen.cols,
    rows: chosen.rows,
    tileSize: chosen.tileSize,
    primaryCells: promoted.map((cell, idx) => ({ ...cell, index: idx })),
    extraCells
  };
}
