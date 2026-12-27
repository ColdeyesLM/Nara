import {
  getArtworkDedupeKey,
  normalizeArtworkUrl,
  selectCoversForPoster
} from '../shared/artwork-utils.js';
import {
  extractDominantColorFromImage,
  parseHexColor
} from '../shared/color-sort.js';
import {
  ASPECT_PRESETS,
  DEFAULT_RENDER_OPTIONS,
  LUXURY_GRADIENT_PRESETS,
  renderPoster2026
} from '../shared/poster-renderer.js';
import { buildDemoPlaylist } from '../shared/demo-covers.js';

const STORAGE_KEY_PLAYLIST = 'am2026_latest_playlist';
const STORAGE_KEY_PREFS = 'am2026_studio_prefs';

const hasExtensionApi =
  typeof chrome !== 'undefined' &&
  Boolean(chrome.runtime && chrome.runtime.id);

// --- DOM Elements ---
const posterCanvas = document.getElementById('posterCanvas');
const loadingOverlay = document.getElementById('loadingOverlay');
const loadingLabel = document.getElementById('loadingLabel');
const playlistSourceMeta = document.getElementById('playlistSourceMeta');
const coverCountPill = document.getElementById('coverCountPill');
const dedupPill = document.getElementById('dedupPill');
const deletedPill = document.getElementById('deletedPill');
const resolutionBadge = document.getElementById('resolutionBadge');
const toastEl = document.getElementById('toast');

const syncAppleBtn = document.getElementById('syncAppleBtn');
const loadDemoBtn = document.getElementById('loadDemoBtn');
const uploadLocalBtn = document.getElementById('uploadLocalBtn');
const localFileInput = document.getElementById('localFileInput');
const copyPngBtn = document.getElementById('copyPngBtn');
const downloadPngBtn = document.getElementById('downloadPngBtn');
const quickRecomposeBtn = document.getElementById('quickRecomposeBtn');
const quickManageCoversBtn = document.getElementById('quickManageCoversBtn');

const defaultBgPanel = document.getElementById('defaultBgPanel');
const gradientBgPanel = document.getElementById('gradientBgPanel');
const imageBgPanel = document.getElementById('imageBgPanel');
const gradientSwatchGrid = document.getElementById('gradientSwatchGrid');

const bgImageFileInput = document.getElementById('bgImageFileInput');
const bgUploadEmpty = document.getElementById('bgUploadEmpty');
const bgUploadPreview = document.getElementById('bgUploadPreview');
const uploadBgImageBtn = document.getElementById('uploadBgImageBtn');
const replaceBgImageBtn = document.getElementById('replaceBgImageBtn');
const clearBgImageBtn = document.getElementById('clearBgImageBtn');
const bgPreviewThumb = document.getElementById('bgPreviewThumb');
const bgPreviewName = document.getElementById('bgPreviewName');
const bgBlurSlider = document.getElementById('bgBlurSlider');
const bgBlurVal = document.getElementById('bgBlurVal');
const bgDimSlider = document.getElementById('bgDimSlider');
const bgDimVal = document.getElementById('bgDimVal');

const deduplicateToggle = document.getElementById('deduplicateToggle');
const reshuffleBtn = document.getElementById('reshuffleBtn');
const pixelTuneGroup = document.getElementById('pixelTuneGroup');
const tileRadiusSlider = document.getElementById('tileRadiusSlider');
const tileRadiusVal = document.getElementById('tileRadiusVal');
const tileGapSlider = document.getElementById('tileGapSlider');
const tileGapVal = document.getElementById('tileGapVal');

const showTextToggle = document.getElementById('showTextToggle');
const textFieldsWrap = document.getElementById('textFieldsWrap');
const userNameInput = document.getElementById('userNameInput');
const middleTextInput = document.getElementById('middleTextInput');
const middleBoldBtn = document.getElementById('middleBoldBtn');
const middleItalicBtn = document.getElementById('middleItalicBtn');
const middleSizeSlider = document.getElementById('middleSizeSlider');
const middleSizeVal = document.getElementById('middleSizeVal');
const eyebrowInput = document.getElementById('eyebrowInput');
const titleInput = document.getElementById('titleInput');
const footerInput = document.getElementById('footerInput');
const titleSizeSlider = document.getElementById('titleSizeSlider');
const titleSizeVal = document.getElementById('titleSizeVal');
const footerSizeSlider = document.getElementById('footerSizeSlider');
const footerSizeVal = document.getElementById('footerSizeVal');
const hfLetterSpacingSlider = document.getElementById('hfLetterSpacingSlider');
const hfLetterSpacingVal = document.getElementById('hfLetterSpacingVal');
const hfLineGapSlider = document.getElementById('hfLineGapSlider');
const hfLineGapVal = document.getElementById('hfLineGapVal');

const trackTabCount = document.getElementById('trackTabCount');
const trackListEl = document.getElementById('trackList');
const trackSearchInput = document.getElementById('trackSearchInput');
const resetExcludedBtn = document.getElementById('resetExcludedBtn');
const deletedCountSpan = document.getElementById('deletedCountSpan');

// --- Application State ---
const imageCache = new Map();
let toastTimer = null;
let lastRenderMeta = null;
let footerAutoManaged = true;
let userNameManuallyEdited = false;

const state = {
  playlist: null,
  excludedIds: new Set(),
  deduplicate: false,
  searchQuery: '',
  customBgName: '',
  customBgPreviewUrl: '',
  options: { ...DEFAULT_RENDER_OPTIONS }
};

function showToast(msg, durationMs = 2600) {
  toastEl.textContent = msg;
  toastEl.classList.remove('hidden');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toastEl.classList.add('hidden');
  }, durationMs);
}

function setLoading(visible, text = '正在加载高清专辑封面...') {
  loadingLabel.textContent = text;
  loadingOverlay.classList.toggle('hidden', !visible);
}

function generateFreshSeed() {
  return (Date.now() ^ Math.floor(Math.random() * 0x7fffffff)) >>> 0;
}

async function storageGet(key) {
  if (hasExtensionApi && chrome.storage?.local) {
    const res = await chrome.storage.local.get(key);
    return res[key];
  }
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : undefined;
  } catch {
    return undefined;
  }
}

async function storageSet(key, value) {
  if (hasExtensionApi && chrome.storage?.local) {
    await chrome.storage.local.set({ [key]: value });
    return;
  }
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors
  }
}

async function persistPrefs() {
  const {
    style,
    aspect,
    backgroundMode,
    defaultTheme,
    gradientPreset,
    customBgBlur,
    customBgDim,
    customBgTextTone,
    orderMode,
    showText,
    userName,
    middleText,
    middleFont,
    middleBold,
    middleItalic,
    middleSizeScale,
    headerFooterFont,
    headerFooterCase,
    titleSizeScale,
    footerSizeScale,
    headerFooterLetterSpacing,
    headerFooterLineGap,
    tileGapRatio,
    tileRadiusRatio
  } = state.options;
  await storageSet(STORAGE_KEY_PREFS, {
    style,
    aspect,
    backgroundMode,
    defaultTheme,
    gradientPreset,
    customBgBlur,
    customBgDim,
    customBgTextTone,
    orderMode,
    showText,
    userName,
    userNameManuallyEdited,
    middleText,
    middleFont,
    middleBold,
    middleItalic,
    middleSizeScale,
    headerFooterFont,
    headerFooterCase,
    titleSizeScale,
    footerSizeScale,
    headerFooterLetterSpacing,
    headerFooterLineGap,
    tileGapRatio,
    tileRadiusRatio,
    deduplicate: state.deduplicate
  });
}

function buildGradientSwatches() {
  gradientSwatchGrid.innerHTML = '';
  for (const preset of LUXURY_GRADIENT_PRESETS) {
    const btn = document.createElement('button');
    btn.className = 'swatch-btn';
    btn.dataset.preset = preset.id;
    btn.title = `${preset.name}：${preset.desc}`;

    const prev = document.createElement('div');
    prev.className = 'swatch-preview';
    prev.style.background = preset.previewCss;

    const name = document.createElement('span');
    name.className = 'swatch-name';
    name.textContent = preset.name;

    btn.append(prev, name);
    btn.addEventListener('click', () => {
      state.options.backgroundMode = 'gradient';
      state.options.gradientPreset = preset.id;
      syncControlsFromState();
      persistPrefs();
      refreshPoster();
    });
    gradientSwatchGrid.appendChild(btn);
  }
}

function switchTab(tabName) {
  document.querySelectorAll('.tab-btn').forEach((b) => {
    b.classList.toggle('active', b.dataset.tab === tabName);
  });
  document.getElementById('stylePanel').classList.toggle('hidden', tabName !== 'style');
  document.getElementById('tracksPanel').classList.toggle('hidden', tabName !== 'tracks');
}

async function loadCoverAsset(track) {
  if (track.image) {
    const color = track.color || extractDominantColorFromImage(track.image);
    return { image: track.image, color };
  }

  const primaryUrl = normalizeArtworkUrl(track.artworkUrl, 600);
  if (!primaryUrl) return { image: null, color: parseHexColor(track.bgColor) };

  if (imageCache.has(primaryUrl)) {
    return imageCache.get(primaryUrl);
  }

  const candidates = [primaryUrl];
  const fallback300 = normalizeArtworkUrl(track.artworkUrl, 300);
  if (fallback300 && fallback300 !== primaryUrl) candidates.push(fallback300);
  if (track.artworkUrl && !candidates.includes(track.artworkUrl)) {
    candidates.push(track.artworkUrl);
  }

  for (const url of candidates) {
    try {
      const resp = await fetch(url, { credentials: 'omit' });
      if (!resp.ok) continue;
      const blob = await resp.blob();
      const bitmap = await createImageBitmap(blob);
      const color = extractDominantColorFromImage(bitmap);
      const entry = { image: bitmap, color };
      imageCache.set(primaryUrl, entry);
      return entry;
    } catch {
      try {
        const img = await new Promise((resolve, reject) => {
          const el = new Image();
          el.crossOrigin = 'anonymous';
          el.onload = () => resolve(el);
          el.onerror = reject;
          el.src = url;
        });
        const color = extractDominantColorFromImage(img);
        const entry = { image: img, color };
        imageCache.set(primaryUrl, entry);
        return entry;
      } catch {
        // Try next candidate
      }
    }
  }

  const fallbackEntry = { image: null, color: parseHexColor(track.bgColor) };
  imageCache.set(primaryUrl, fallbackEntry);
  return fallbackEntry;
}

async function ensureCoversLoaded(tracks) {
  const missing = tracks.filter((t) => {
    if (t.image) return false;
    const url = normalizeArtworkUrl(t.artworkUrl, 600);
    return url && !imageCache.has(url);
  });

  if (missing.length > 0) {
    setLoading(true, `正在加载高清封面 (0 / ${missing.length})...`);
    let completed = 0;
    const concurrency = 10;
    let cursor = 0;

    async function worker() {
      while (cursor < missing.length) {
        const idx = cursor;
        cursor += 1;
        await loadCoverAsset(missing[idx]);
        completed += 1;
        loadingLabel.textContent = `正在加载高清封面 (${completed} / ${missing.length})...`;
      }
    }

    const workers = Array.from(
      { length: Math.min(concurrency, missing.length) },
      () => worker()
    );
    await Promise.all(workers);
    setLoading(false);
  }

  return Promise.all(
    tracks.map(async (track) => {
      const asset = await loadCoverAsset(track);
      return {
        ...track,
        image: asset.image,
        color: asset.color || track.color || parseHexColor(track.bgColor)
      };
    })
  );
}

function getSelectionSummary() {
  const rawTracks = state.playlist?.tracks || [];
  return selectCoversForPoster(rawTracks, {
    targetCount: Infinity,
    deduplicate: state.deduplicate,
    excludedIds: state.excludedIds
  });
}

function updateStatusBadges(selection, renderMeta) {
  const preset = ASPECT_PRESETS[state.options.aspect] || ASPECT_PRESETS['9:16'];
  resolutionBadge.textContent = `${preset.width} × ${preset.height} px`;

  const selectedCount = selection.selected.length;
  const totalCount = selection.allValidTracks.length;
  const layoutText = renderMeta?.layoutLabel ? ` · ${renderMeta.layoutLabel}` : '';
  coverCountPill.textContent = `当前使用 ${selectedCount} 张封面${layoutText}`;
  trackTabCount.textContent = `${selectedCount}/${totalCount}`;

  if (state.deduplicate && selection.skippedDuplicatesCount > 0) {
    dedupPill.textContent = `已去重 ${selection.skippedDuplicatesCount} 张同专辑封面`;
    dedupPill.classList.remove('hidden');
  } else {
    dedupPill.classList.add('hidden');
  }

  if (state.excludedIds.size > 0) {
    deletedPill.textContent = `已删除 ${state.excludedIds.size} 张`;
    deletedPill.classList.remove('hidden');
    deletedCountSpan.textContent = String(state.excludedIds.size);
    resetExcludedBtn.classList.remove('hidden');
  } else {
    deletedPill.classList.add('hidden');
    resetExcludedBtn.classList.add('hidden');
  }
}

function deleteCoverAndRecompose(track) {
  if (state.excludedIds.has(track.id)) return;

  // Keep at least 1 cover so canvas is never completely empty
  const currentSel = getSelectionSummary();
  if (currentSel.selected.length <= 1 && currentSel.selected.some((t) => t.id === track.id)) {
    showToast('至少需要保留 1 张封面用于生成海报');
    return;
  }

  state.excludedIds.add(track.id);
  // Automatically re-compose randomly based on the actual remaining covers
  state.options.orderMode = 'shuffle';
  state.options.shuffleSeed = generateFreshSeed();
  syncControlsFromState();
  persistPrefs();

  const nextSel = getSelectionSummary();
  if (footerAutoManaged) {
    const autoFooter = `${nextSel.selected.length} SONGS · 2026`;
    state.options.footerText = autoFooter;
    footerInput.value = autoFooter;
  }

  refreshPoster();
  showToast(`已删除「${track.title || '该封面'}」，已按剩余 ${nextSel.selected.length} 张封面重新随机组合`);
}

function restoreCoverAndRecompose(track) {
  if (!state.excludedIds.has(track.id)) return;
  state.excludedIds.delete(track.id);
  state.options.shuffleSeed = generateFreshSeed();

  const nextSel = getSelectionSummary();
  if (footerAutoManaged) {
    const autoFooter = `${nextSel.selected.length} SONGS · 2026`;
    state.options.footerText = autoFooter;
    footerInput.value = autoFooter;
  }

  refreshPoster();
  showToast(`已恢复「${track.title || '该封面'}」，当前共 ${nextSel.selected.length} 张封面`);
}

function renderTrackList(selection) {
  const query = state.searchQuery.trim().toLowerCase();
  const matchesQuery = (track) => {
    if (!query) return true;
    const hay = `${track.rank} ${track.title || ''} ${track.artist || ''} ${track.album || ''}`.toLowerCase();
    return hay.includes(query);
  };

  const activeItems = [];
  const dupItems = [];
  const deletedItems = [];

  for (const track of selection.allValidTracks) {
    if (!matchesQuery(track)) continue;
    if (state.excludedIds.has(track.id)) {
      deletedItems.push(track);
    } else if (selection.skippedDuplicateIds.has(track.id)) {
      dupItems.push(track);
    } else {
      activeItems.push(track);
    }
  }

  const frag = document.createDocumentFragment();

  const appendRow = (track, status) => {
    const row = document.createElement('div');
    row.className = `track-item${status === 'active' ? ' used' : ''}${status === 'deleted' ? ' excluded' : ''}`;

    const rankEl = document.createElement('span');
    rankEl.className = 'track-rank';
    rankEl.textContent = String(track.rank);

    const imgEl = document.createElement('img');
    imgEl.className = 'track-thumb';
    imgEl.loading = 'lazy';
    imgEl.src = track.thumbUrl || track.artworkUrl;
    imgEl.alt = track.title || '';

    const infoEl = document.createElement('div');
    infoEl.className = 'track-info';
    const titleEl = document.createElement('div');
    titleEl.className = 'track-title';
    titleEl.textContent = track.title || `曲目 #${track.rank}`;
    const artistEl = document.createElement('div');
    artistEl.className = 'track-artist';
    artistEl.textContent = [track.artist, track.album].filter(Boolean).join(' · ') || 'Apple Music';
    infoEl.append(titleEl, artistEl);

    const actionsEl = document.createElement('div');
    actionsEl.className = 'track-actions';

    if (status === 'deleted') {
      const restoreBtn = document.createElement('button');
      restoreBtn.className = 'track-restore-btn';
      restoreBtn.textContent = '恢复';
      restoreBtn.addEventListener('click', () => restoreCoverAndRecompose(track));
      actionsEl.appendChild(restoreBtn);
    } else if (status === 'dup') {
      const badge = document.createElement('span');
      badge.className = 'track-badge dup';
      badge.textContent = '同专辑已去重';
      actionsEl.appendChild(badge);
    } else {
      const delBtn = document.createElement('button');
      delBtn.className = 'track-del-btn';
      delBtn.textContent = '删除';
      delBtn.title = '删除此封面并重新随机组合海报';
      delBtn.addEventListener('click', () => deleteCoverAndRecompose(track));
      actionsEl.appendChild(delBtn);
    }

    row.append(rankEl, imgEl, infoEl, actionsEl);
    frag.appendChild(row);
  };

  if (activeItems.length) {
    const label = document.createElement('div');
    label.className = 'track-section-label';
    label.textContent = `参与拼图的封面 (${activeItems.length})`;
    frag.appendChild(label);
    activeItems.forEach((t) => appendRow(t, 'active'));
  }

  if (dupItems.length) {
    const label = document.createElement('div');
    label.className = 'track-section-label';
    label.textContent = `已自动去重的同专辑曲目 (${dupItems.length})`;
    frag.appendChild(label);
    dupItems.forEach((t) => appendRow(t, 'dup'));
  }

  if (deletedItems.length) {
    const label = document.createElement('div');
    label.className = 'track-section-label';
    label.textContent = `已手动删除 (${deletedItems.length})`;
    frag.appendChild(label);
    deletedItems.forEach((t) => appendRow(t, 'deleted'));
  }

  trackListEl.innerHTML = '';
  trackListEl.appendChild(frag);
}

let renderTicket = 0;

async function refreshPoster() {
  const myTicket = ++renderTicket;
  const selection = getSelectionSummary();
  renderTrackList(selection);

  if (!selection.selected.length) {
    lastRenderMeta = renderPoster2026(posterCanvas, [], state.options);
    updateStatusBadges(selection, lastRenderMeta);
    return;
  }

  const hydrated = await ensureCoversLoaded(selection.selected);
  if (myTicket !== renderTicket) return;

  lastRenderMeta = renderPoster2026(posterCanvas, hydrated, state.options);
  updateStatusBadges(selection, lastRenderMeta);
}

function applyPlaylist(playlistData, { resetTitle = true } = {}) {
  state.playlist = playlistData;
  state.excludedIds.clear();
  footerAutoManaged = true;

  const sourceLabels = {
    'api-hook': '已从 Apple Music 接口同步全部曲目',
    'api-hook-post-scroll': '已从 Apple Music 完整歌单同步',
    'serialized-server-data': '已从 Apple Music 页面数据提取',
    'dom-harvester': '已从 Apple Music 歌单提取全部曲目',
    demo: '当前为内置 56 首演示歌单（点击上方“从 Apple Music 同步”导入真实歌单）',
    local: '当前为本地导入专辑封面'
  };

  const title = playlistData.playlistTitle || '2026 年度最爱歌单';
  const count = playlistData.tracks?.length || 0;
  playlistSourceMeta.textContent = `${title} · 共 ${count} 首 · ${sourceLabels[playlistData.source] || '已就绪'}`;

  if (resetTitle) {
    const cleanTitle = title.replace(/（演示歌单）$/, '').trim() || '2026 年度最爱歌单';
    state.options.titleText = cleanTitle;
    titleInput.value = cleanTitle;
    state.options.eyebrowText = playlistData.isReplay ? 'APPLE MUSIC REPLAY' : 'APPLE MUSIC PLAYLIST';
    eyebrowInput.value = state.options.eyebrowText;
    const autoFooter = `${count} SONGS · 2026`;
    state.options.footerText = autoFooter;
    footerInput.value = autoFooter;

    // Default owner line to detected Apple Music user ID unless user manually customized it
    const extractedUser = (playlistData.userName || '').trim();
    if (extractedUser && (!userNameManuallyEdited || playlistData.source !== 'demo')) {
      state.options.userName = extractedUser;
      userNameInput.value = extractedUser;
      if (playlistData.source !== 'demo') {
        userNameManuallyEdited = false;
      }
    }
  }

  refreshPoster();
}

function syncControlsFromState() {
  document.querySelectorAll('.segmented').forEach((group) => {
    const controlName = group.dataset.control;
    const currentVal = state.options[controlName];
    group.querySelectorAll('.seg-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.value === currentVal);
    });
  });

  const bgMode = state.options.backgroundMode;
  defaultBgPanel.classList.toggle('hidden', bgMode !== 'default');
  gradientBgPanel.classList.toggle('hidden', bgMode !== 'gradient');
  imageBgPanel.classList.toggle('hidden', bgMode !== 'image');

  gradientSwatchGrid.querySelectorAll('.swatch-btn').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.preset === state.options.gradientPreset);
  });

  const hasCustomBg = Boolean(state.options.customBgImage);
  bgUploadEmpty.classList.toggle('hidden', hasCustomBg);
  bgUploadPreview.classList.toggle('hidden', !hasCustomBg);
  if (hasCustomBg) {
    bgPreviewName.textContent = state.customBgName || '自定义背景图片';
    if (state.customBgPreviewUrl) bgPreviewThumb.src = state.customBgPreviewUrl;
  }

  const blurPx = Math.round(Number(state.options.customBgBlur) || 0);
  const dimPct = Math.round(Number(state.options.customBgDim) || 0);
  bgBlurSlider.value = String(blurPx);
  bgBlurVal.textContent = `${blurPx}px`;
  bgDimSlider.value = String(dimPct);
  bgDimVal.textContent = `${dimPct}%`;

  deduplicateToggle.checked = Boolean(state.deduplicate);
  showTextToggle.checked = Boolean(state.options.showText);
  textFieldsWrap.classList.toggle('hidden', !state.options.showText);
  pixelTuneGroup.classList.toggle('hidden', state.options.style !== 'pixel');
  reshuffleBtn.classList.toggle('hidden', state.options.orderMode !== 'shuffle');

  const rPct = Math.round((state.options.tileRadiusRatio ?? 0.11) * 100);
  const gPct = Math.round((state.options.tileGapRatio ?? 0.1) * 100);
  tileRadiusSlider.value = String(rPct);
  tileRadiusVal.textContent = `${rPct}%`;
  tileGapSlider.value = String(gPct);
  tileGapVal.textContent = `${gPct}%`;

  userNameInput.value = state.options.userName ?? '';
  middleTextInput.value = state.options.middleText ?? '年度音乐总结';
  middleBoldBtn.classList.toggle('active', Boolean(state.options.middleBold));
  middleItalicBtn.classList.toggle('active', Boolean(state.options.middleItalic));
  const middlePct = Math.round((state.options.middleSizeScale ?? 1.0) * 100);
  middleSizeSlider.value = String(middlePct);
  middleSizeVal.textContent = `${middlePct}%`;
  eyebrowInput.value = state.options.eyebrowText;
  titleInput.value = state.options.titleText;
  footerInput.value = state.options.footerText;

  const titlePct = Math.round((state.options.titleSizeScale ?? 1.0) * 100);
  const footerPct = Math.round((state.options.footerSizeScale ?? 1.0) * 100);
  const lsPct = Math.round((state.options.headerFooterLetterSpacing ?? 0.1) * 100);
  const lgPct = Math.round((state.options.headerFooterLineGap ?? 1.0) * 100);
  titleSizeSlider.value = String(titlePct);
  titleSizeVal.textContent = `${titlePct}%`;
  footerSizeSlider.value = String(footerPct);
  footerSizeVal.textContent = `${footerPct}%`;
  hfLetterSpacingSlider.value = String(lsPct);
  hfLetterSpacingVal.textContent = `${lsPct}%`;
  hfLineGapSlider.value = String(lgPct);
  hfLineGapVal.textContent = `${lgPct}%`;
}

// --- Event Listeners ---

document.querySelectorAll('.tab-btn').forEach((btn) => {
  btn.addEventListener('click', () => switchTab(btn.dataset.tab));
});

quickManageCoversBtn.addEventListener('click', () => switchTab('tracks'));

quickRecomposeBtn.addEventListener('click', () => {
  state.options.orderMode = 'shuffle';
  state.options.shuffleSeed = generateFreshSeed();
  syncControlsFromState();
  persistPrefs();
  refreshPoster();
  const count = getSelectionSummary().selected.length;
  showToast(`已用当前 ${count} 张封面重新随机组合`);
});

document.querySelectorAll('.segmented').forEach((group) => {
  const controlName = group.dataset.control;
  group.addEventListener('click', (e) => {
    const btn = e.target.closest('.seg-btn');
    if (!btn) return;
    const val = btn.dataset.value;
    if (state.options[controlName] === val) return;

    state.options[controlName] = val;
    if (controlName === 'orderMode' && val === 'shuffle') {
      state.options.shuffleSeed = generateFreshSeed();
    }

    syncControlsFromState();
    persistPrefs();
    refreshPoster();
  });
});

reshuffleBtn.addEventListener('click', () => {
  state.options.shuffleSeed = generateFreshSeed();
  refreshPoster();
});

deduplicateToggle.addEventListener('change', () => {
  state.deduplicate = deduplicateToggle.checked;
  state.options.shuffleSeed = generateFreshSeed();
  if (footerAutoManaged) {
    const nextCount = getSelectionSummary().selected.length;
    state.options.footerText = `${nextCount} SONGS · 2026`;
    footerInput.value = state.options.footerText;
  }
  persistPrefs();
  refreshPoster();
});

tileRadiusSlider.addEventListener('input', () => {
  const pct = Number(tileRadiusSlider.value);
  tileRadiusVal.textContent = `${pct}%`;
  state.options.tileRadiusRatio = pct / 100;
  refreshPoster();
});
tileRadiusSlider.addEventListener('change', persistPrefs);

tileGapSlider.addEventListener('input', () => {
  const pct = Number(tileGapSlider.value);
  tileGapVal.textContent = `${pct}%`;
  state.options.tileGapRatio = pct / 100;
  refreshPoster();
});
tileGapSlider.addEventListener('change', persistPrefs);

showTextToggle.addEventListener('change', () => {
  state.options.showText = showTextToggle.checked;
  textFieldsWrap.classList.toggle('hidden', !state.options.showText);
  persistPrefs();
  refreshPoster();
});

// Custom Background Image Upload & Controls
uploadBgImageBtn.addEventListener('click', () => bgImageFileInput.click());
replaceBgImageBtn.addEventListener('click', () => bgImageFileInput.click());

bgImageFileInput.addEventListener('change', async () => {
  const file = bgImageFileInput.files && bgImageFileInput.files[0];
  if (!file || !file.type.startsWith('image/')) return;

  try {
    const bitmap = await createImageBitmap(file);
    const dominant = extractDominantColorFromImage(bitmap);
    if (state.customBgPreviewUrl) {
      URL.revokeObjectURL(state.customBgPreviewUrl);
    }
    state.customBgPreviewUrl = URL.createObjectURL(file);
    state.customBgName = file.name;
    state.options.backgroundMode = 'image';
    state.options.customBgImage = bitmap;
    state.options.customBgLuminance = dominant?.l ?? 0.25;
    syncControlsFromState();
    persistPrefs();
    refreshPoster();
    showToast(`已设置自定义背景图片：${file.name}`);
  } catch {
    showToast('无法读取该图片文件，请更换 JPG / PNG / WebP 图片');
  } finally {
    bgImageFileInput.value = '';
  }
});

clearBgImageBtn.addEventListener('click', () => {
  if (state.customBgPreviewUrl) {
    URL.revokeObjectURL(state.customBgPreviewUrl);
    state.customBgPreviewUrl = '';
  }
  state.customBgName = '';
  state.options.customBgImage = null;
  state.options.backgroundMode = 'gradient';
  syncControlsFromState();
  persistPrefs();
  refreshPoster();
  showToast('已清除自定义背景图片');
});

bgBlurSlider.addEventListener('input', () => {
  const px = Number(bgBlurSlider.value);
  bgBlurVal.textContent = `${px}px`;
  state.options.customBgBlur = px;
  refreshPoster();
});
bgBlurSlider.addEventListener('change', persistPrefs);

bgDimSlider.addEventListener('input', () => {
  const pct = Number(bgDimSlider.value);
  bgDimVal.textContent = `${pct}%`;
  state.options.customBgDim = pct;
  refreshPoster();
});
bgDimSlider.addEventListener('change', persistPrefs);

// Middle Text, Owner Name, Font, Bold & Italic Controls
userNameInput.addEventListener('input', () => {
  userNameManuallyEdited = true;
  state.options.userName = userNameInput.value;
  refreshPoster();
});
userNameInput.addEventListener('change', persistPrefs);

middleTextInput.addEventListener('input', () => {
  state.options.middleText = middleTextInput.value;
  refreshPoster();
});
middleTextInput.addEventListener('change', persistPrefs);

middleBoldBtn.addEventListener('click', () => {
  state.options.middleBold = !state.options.middleBold;
  syncControlsFromState();
  persistPrefs();
  refreshPoster();
});

middleItalicBtn.addEventListener('click', () => {
  state.options.middleItalic = !state.options.middleItalic;
  syncControlsFromState();
  persistPrefs();
  refreshPoster();
});

middleSizeSlider.addEventListener('input', () => {
  const pct = Number(middleSizeSlider.value);
  middleSizeVal.textContent = `${pct}%`;
  state.options.middleSizeScale = pct / 100;
  refreshPoster();
});
middleSizeSlider.addEventListener('change', persistPrefs);

eyebrowInput.addEventListener('input', () => {
  state.options.eyebrowText = eyebrowInput.value;
  refreshPoster();
});
titleInput.addEventListener('input', () => {
  state.options.titleText = titleInput.value;
  refreshPoster();
});
footerInput.addEventListener('input', () => {
  footerAutoManaged = false;
  state.options.footerText = footerInput.value;
  refreshPoster();
});

titleSizeSlider.addEventListener('input', () => {
  const pct = Number(titleSizeSlider.value);
  titleSizeVal.textContent = `${pct}%`;
  state.options.titleSizeScale = pct / 100;
  refreshPoster();
});
titleSizeSlider.addEventListener('change', persistPrefs);

footerSizeSlider.addEventListener('input', () => {
  const pct = Number(footerSizeSlider.value);
  footerSizeVal.textContent = `${pct}%`;
  state.options.footerSizeScale = pct / 100;
  refreshPoster();
});
footerSizeSlider.addEventListener('change', persistPrefs);

hfLetterSpacingSlider.addEventListener('input', () => {
  const pct = Number(hfLetterSpacingSlider.value);
  hfLetterSpacingVal.textContent = `${pct}%`;
  state.options.headerFooterLetterSpacing = pct / 100;
  refreshPoster();
});
hfLetterSpacingSlider.addEventListener('change', persistPrefs);

hfLineGapSlider.addEventListener('input', () => {
  const pct = Number(hfLineGapSlider.value);
  hfLineGapVal.textContent = `${pct}%`;
  state.options.headerFooterLineGap = pct / 100;
  refreshPoster();
});
hfLineGapSlider.addEventListener('change', persistPrefs);

trackSearchInput.addEventListener('input', () => {
  state.searchQuery = trackSearchInput.value;
  renderTrackList(getSelectionSummary());
});

resetExcludedBtn.addEventListener('click', () => {
  state.excludedIds.clear();
  state.options.shuffleSeed = generateFreshSeed();
  const nextCount = getSelectionSummary().selected.length;
  if (footerAutoManaged) {
    state.options.footerText = `${nextCount} SONGS · 2026`;
    footerInput.value = state.options.footerText;
  }
  refreshPoster();
  showToast(`已恢复全部封面，当前共 ${nextCount} 张`);
});

syncAppleBtn.addEventListener('click', async () => {
  if (!hasExtensionApi) {
    showToast('请在 Microsoft Edge 扩展模式下点击以同步 Apple Music 标签页');
    return;
  }

  syncAppleBtn.disabled = true;
  setLoading(true, '正在从 Apple Music 标签页提取全部歌单...');

  try {
    const res = await chrome.runtime.sendMessage({
      type: 'AM2026_START_EXTRACT',
      openStudio: false,
      options: { deepScroll: true, targetForBackfill: 300 }
    });

    if (!res || !res.ok) {
      throw new Error(res?.error || '同步失败，请先打开 Apple Music 网页版歌单页面');
    }

    applyPlaylist(res, { resetTitle: true });
    showToast(`已成功同步「${res.playlistTitle}」全部 ${res.tracks.length} 首歌曲`);
  } catch (err) {
    setLoading(false);
    showToast(err?.message || '同步失败，请检查 Apple Music 标签页');
  } finally {
    syncAppleBtn.disabled = false;
  }
});

if (hasExtensionApi && chrome.runtime.onMessage) {
  chrome.runtime.onMessage.addListener((message) => {
    if (message?.type === 'AM2026_EXTRACT_PROGRESS') {
      setLoading(true, message.message || '正在扫描歌单...');
    }
  });
}

loadDemoBtn.addEventListener('click', () => {
  const demo = buildDemoPlaylist();
  applyPlaylist(demo, { resetTitle: true });
  showToast('已加载 56 首演示歌单，可在“封面管理”中试删封面并重新随机组合');
});

uploadLocalBtn.addEventListener('click', () => {
  localFileInput.click();
});

localFileInput.addEventListener('change', async () => {
  const files = Array.from(localFileInput.files || []).filter((f) => f.type.startsWith('image/'));
  if (!files.length) return;

  setLoading(true, `正在导入 ${files.length} 张本地封面...`);
  try {
    const tracks = await Promise.all(
      files.map(async (file, idx) => {
        const bitmap = await createImageBitmap(file);
        const color = extractDominantColorFromImage(bitmap);
        const objectUrl = URL.createObjectURL(file);
        const cleanName = file.name.replace(/\.[^.]+$/, '');
        return {
          id: `local-${idx + 1}-${file.size}`,
          rank: idx + 1,
          title: cleanName,
          artist: '本地封面',
          album: '',
          artworkUrl: objectUrl,
          thumbUrl: objectUrl,
          artworkKey: getArtworkDedupeKey(`local://${file.name}:${file.size}:${idx}`),
          image: bitmap,
          color
        };
      })
    );

    applyPlaylist(
      {
        ok: true,
        source: 'local',
        playlistTitle: '2026 我的音乐年度精选',
        isReplay: true,
        tracks,
        extractedAt: Date.now()
      },
      { resetTitle: true }
    );
    showToast(`已导入全部 ${tracks.length} 张本地专辑封面`);
  } finally {
    setLoading(false);
    localFileInput.value = '';
  }
});

downloadPngBtn.addEventListener('click', () => {
  downloadPngBtn.disabled = true;
  posterCanvas.toBlob((blob) => {
    downloadPngBtn.disabled = false;
    if (!blob) {
      showToast('导出失败，请重试');
      return;
    }
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const styleTag = state.options.style === 'bold-mask' ? 'bold' : 'pixel';
    const aspectTag = state.options.aspect.replace(':', 'x');
    a.href = url;
    a.download = `AppleMusic-2026-${styleTag}-${aspectTag}.png`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
    showToast('高清 PNG 海报已开始下载');
  }, 'image/png');
});

copyPngBtn.addEventListener('click', async () => {
  try {
    const blob = await new Promise((resolve) => posterCanvas.toBlob(resolve, 'image/png'));
    if (!blob) throw new Error('无法生成图像');
    await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
    showToast('已复制高清海报到剪贴板，可直接粘贴分享');
  } catch {
    showToast('当前环境不支持直接复制图片，请点击“下载高清 PNG”');
  }
});

// --- Initialization ---
async function initStudio() {
  buildGradientSwatches();

  const savedPrefs = await storageGet(STORAGE_KEY_PREFS);
  if (savedPrefs && typeof savedPrefs === 'object') {
    if (savedPrefs.style) state.options.style = savedPrefs.style;
    if (savedPrefs.aspect) state.options.aspect = savedPrefs.aspect;

    // Support both new backgroundMode/defaultTheme/gradientPreset and legacy saved `background`
    if (savedPrefs.backgroundMode) {
      state.options.backgroundMode = savedPrefs.backgroundMode;
    } else if (savedPrefs.background) {
      if (savedPrefs.background === 'ambient') {
        state.options.backgroundMode = 'gradient';
        state.options.gradientPreset = 'cover-aurora';
      } else {
        state.options.backgroundMode = 'default';
        state.options.defaultTheme = savedPrefs.background === 'light' ? 'light' : 'dark';
      }
    }
    if (savedPrefs.defaultTheme) state.options.defaultTheme = savedPrefs.defaultTheme;
    if (savedPrefs.gradientPreset) state.options.gradientPreset = savedPrefs.gradientPreset;
    // If previous mode was 'image' without an in-memory bitmap after reload, default safely to gradient until uploaded again
    if (state.options.backgroundMode === 'image' && !state.options.customBgImage) {
      state.options.backgroundMode = 'gradient';
    }
    if (typeof savedPrefs.customBgBlur === 'number') state.options.customBgBlur = savedPrefs.customBgBlur;
    if (typeof savedPrefs.customBgDim === 'number') state.options.customBgDim = savedPrefs.customBgDim;
    if (savedPrefs.customBgTextTone) state.options.customBgTextTone = savedPrefs.customBgTextTone;

    if (savedPrefs.orderMode) state.options.orderMode = savedPrefs.orderMode;
    if (typeof savedPrefs.showText === 'boolean') state.options.showText = savedPrefs.showText;
    if (typeof savedPrefs.userName === 'string') state.options.userName = savedPrefs.userName;
    if (typeof savedPrefs.userNameManuallyEdited === 'boolean') {
      userNameManuallyEdited = savedPrefs.userNameManuallyEdited;
    }
    if (typeof savedPrefs.middleText === 'string') state.options.middleText = savedPrefs.middleText;
    if (savedPrefs.middleFont) state.options.middleFont = savedPrefs.middleFont;
    if (typeof savedPrefs.middleBold === 'boolean') state.options.middleBold = savedPrefs.middleBold;
    if (typeof savedPrefs.middleItalic === 'boolean') state.options.middleItalic = savedPrefs.middleItalic;
    if (typeof savedPrefs.middleSizeScale === 'number') state.options.middleSizeScale = savedPrefs.middleSizeScale;
    if (savedPrefs.headerFooterFont) state.options.headerFooterFont = savedPrefs.headerFooterFont;
    if (savedPrefs.headerFooterCase) state.options.headerFooterCase = savedPrefs.headerFooterCase;
    if (typeof savedPrefs.titleSizeScale === 'number') state.options.titleSizeScale = savedPrefs.titleSizeScale;
    if (typeof savedPrefs.footerSizeScale === 'number') state.options.footerSizeScale = savedPrefs.footerSizeScale;
    if (typeof savedPrefs.headerFooterLetterSpacing === 'number') {
      state.options.headerFooterLetterSpacing = savedPrefs.headerFooterLetterSpacing;
    }
    if (typeof savedPrefs.headerFooterLineGap === 'number') {
      state.options.headerFooterLineGap = savedPrefs.headerFooterLineGap;
    }
    if (typeof savedPrefs.tileGapRatio === 'number') state.options.tileGapRatio = savedPrefs.tileGapRatio;
    if (typeof savedPrefs.tileRadiusRatio === 'number') state.options.tileRadiusRatio = savedPrefs.tileRadiusRatio;
    if (typeof savedPrefs.deduplicate === 'boolean') state.deduplicate = savedPrefs.deduplicate;
  }

  syncControlsFromState();

  const savedPlaylist = await storageGet(STORAGE_KEY_PLAYLIST);
  if (savedPlaylist && Array.isArray(savedPlaylist.tracks) && savedPlaylist.tracks.length > 0) {
    applyPlaylist(savedPlaylist, { resetTitle: true });
    return;
  }

  const demo = buildDemoPlaylist();
  applyPlaylist(demo, { resetTitle: true });
}

initStudio();
