/**
 * MV3 Background Service Worker for Apple Music 2026 Cover Mosaic.
 * Coordinates:
 *  - Opening / focusing the Poster Studio tab
 *  - On-demand content script injection for already-open Apple Music tabs
 *  - Finding active Apple Music playlist tabs for re-sync from Studio
 *  - CORS-free image fetching fallback via host_permissions
 */

const APPLE_MUSIC_URL_PATTERNS = [
  'https://music.apple.com/*',
  'https://beta.music.apple.com/*',
  'https://replay.music.apple.com/*'
];

const STORAGE_KEY_PLAYLIST = 'am2026_latest_playlist';

function isAppleMusicUrl(url = '') {
  return /^https:\/\/(?:beta\.|replay\.)?music\.apple\.com\//i.test(url);
}

async function ensureExtractorInjected(tabId) {
  try {
    const ping = await chrome.tabs.sendMessage(tabId, { type: 'AM2026_PING' });
    if (ping && ping.ok) return ping;
  } catch {
    // Content script not yet loaded in this tab (e.g., tab opened before install)
  }

  await chrome.scripting.executeScript({
    target: { tabId },
    files: ['src/content/apple-music-extractor.js']
  });

  return chrome.tabs.sendMessage(tabId, { type: 'AM2026_PING' });
}

async function openOrFocusStudioTab(queryParams = '') {
  const studioBaseUrl = chrome.runtime.getURL('src/studio/studio.html');
  const fullUrl = queryParams ? `${studioBaseUrl}?${queryParams}` : studioBaseUrl;

  const existingTabs = await chrome.tabs.query({ url: `${studioBaseUrl}*` });
  if (existingTabs.length > 0 && existingTabs[0].id != null) {
    const tab = existingTabs[0];
    await chrome.tabs.update(tab.id, { active: true, url: fullUrl });
    if (tab.windowId != null) {
      await chrome.windows.update(tab.windowId, { focused: true });
    }
    return tab;
  }

  return chrome.tabs.create({ url: fullUrl });
}

async function findBestAppleMusicTab() {
  const tabs = await chrome.tabs.query({ url: APPLE_MUSIC_URL_PATTERNS });
  if (!tabs.length) return null;

  // Prefer active tab, then playlist/replay tabs, then most recently accessed
  tabs.sort((a, b) => {
    const score = (t) => {
      let s = 0;
      if (t.active) s += 100;
      if (/\/playlist\//i.test(t.url || '')) s += 50;
      if (/replay/i.test(t.url || '')) s += 30;
      return s;
    };
    const diff = score(b) - score(a);
    if (diff !== 0) return diff;
    return (b.lastAccessed || 0) - (a.lastAccessed || 0);
  });

  return tabs[0];
}

async function extractFromTab(tabId, options = {}) {
  await ensureExtractorInjected(tabId);
  const result = await chrome.tabs.sendMessage(tabId, {
    type: 'AM2026_EXTRACT_PLAYLIST',
    options
  });

  if (result && result.ok && Array.isArray(result.tracks) && result.tracks.length > 0) {
    await chrome.storage.local.set({
      [STORAGE_KEY_PLAYLIST]: {
        ...result,
        sourceTabId: tabId
      }
    });
  }

  return result;
}

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (!message || typeof message !== 'object') return undefined;

  if (message.type === 'AM2026_CHECK_TAB') {
    (async () => {
      let tab = null;
      if (message.tabId != null) {
        tab = await chrome.tabs.get(message.tabId);
      } else {
        const [activeTab] = await chrome.tabs.query({ active: true, currentWindow: true });
        tab = activeTab || null;
      }

      if (!tab || !isAppleMusicUrl(tab.url || '')) {
        const fallback = await findBestAppleMusicTab();
        sendResponse({
          ok: true,
          isCurrentAppleMusic: false,
          activeTabUrl: tab?.url || '',
          fallbackTab: fallback
            ? { id: fallback.id, title: fallback.title, url: fallback.url }
            : null
        });
        return;
      }

      const ping = await ensureExtractorInjected(tab.id);
      sendResponse({
        ok: true,
        isCurrentAppleMusic: true,
        tabId: tab.id,
        ...ping
      });
    })().catch((err) => {
      sendResponse({ ok: false, error: err?.message || '检查页面状态失败' });
    });
    return true;
  }

  if (message.type === 'AM2026_START_EXTRACT') {
    (async () => {
      let targetTabId = message.tabId;
      if (targetTabId == null) {
        const bestTab = await findBestAppleMusicTab();
        if (!bestTab) {
          sendResponse({
            ok: false,
            error: '未找到已打开的 Apple Music 网页标签页。请先打开 music.apple.com 的歌单页面。'
          });
          return;
        }
        targetTabId = bestTab.id;
      }

      const result = await extractFromTab(targetTabId, message.options || { deepScroll: true });
      if (result?.ok && message.openStudio !== false) {
        await openOrFocusStudioTab('source=extracted');
      }
      sendResponse(result);
    })().catch((err) => {
      sendResponse({ ok: false, error: err?.message || '提取歌单失败' });
    });
    return true;
  }

  if (message.type === 'AM2026_OPEN_STUDIO') {
    openOrFocusStudioTab(message.query || '')
      .then(() => sendResponse({ ok: true }))
      .catch((err) => sendResponse({ ok: false, error: err?.message || '打开海报工坊失败' }));
    return true;
  }

  return undefined;
});
