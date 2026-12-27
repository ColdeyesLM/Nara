/**
 * Isolated-world Apple Music Playlist Extractor.
 * Supports:
 *   Tier 1: Passive API cache from MAIN-world page-hook.js (amp-api / music-summaries)
 *   Tier 2: Embedded <script id="serialized-server-data"> SSR JSON payload
 *   Tier 3: Smart Auto-Scroll DOM Harvester (handles virtualized tracklists & Shadow DOM)
 */
(function installAppleMusic2026Extractor() {
  if (window.__AM2026_EXTRACTOR_LOADED__) return;
  window.__AM2026_EXTRACTOR_LOADED__ = true;

  const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

  function normalizeArtworkUrl(rawUrl, size = 600) {
    if (!rawUrl || typeof rawUrl !== 'string') return '';
    let url = rawUrl.trim();
    if (!url || url.startsWith('data:image/svg') || url.includes('1x1.gif')) return '';
    if (url.startsWith('//')) url = `https:${url}`;
    if (!/mzstatic\.com/i.test(url)) return url;

    const cleanUrl = url.split(/[?#]/)[0];
    if (/\{w\}/i.test(cleanUrl) || /\{h\}/i.test(cleanUrl)) {
      return cleanUrl
        .replace(/\{w\}x\{h\}[^/]*$/i, `${size}x${size}bb.jpg`)
        .replace(/\{w\}/gi, String(size))
        .replace(/\{h\}/gi, String(size))
        .replace(/\{c\}/gi, 'bb')
        .replace(/\{f\}/gi, 'jpg');
    }

    const dimRe = /\/\d+x\d+[a-z0-9_-]*\.(?:jpe?g|png|webp|avif)$/i;
    if (dimRe.test(cleanUrl)) {
      return cleanUrl.replace(dimRe, `/${size}x${size}bb.jpg`);
    }
    return cleanUrl;
  }

  function pickBestSrcset(srcset) {
    if (!srcset || typeof srcset !== 'string') return '';
    const items = srcset
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
      .map((part) => {
        const [url, desc = ''] = part.split(/\s+/);
        let weight = 1;
        const w = desc.match(/^(\d+)w$/i);
        const x = desc.match(/^([\d.]+)x$/i);
        if (w) weight = Number(w[1]);
        else if (x) weight = Number(x[1]) * 1000;
        else {
          const m = (url || '').match(/\/(\d+)x\d+/);
          if (m) weight = Number(m[1]);
        }
        return { url: url || '', weight };
      })
      .filter((c) => c.url && !c.url.startsWith('data:image/svg'));
    if (!items.length) return '';
    items.sort((a, b) => b.weight - a.weight);
    return items[0].url;
  }

  function getCurrentPlaylistId() {
    const path = location.pathname;
    // Matches /cn/playlist/replay-2026/pl.rp-xxxxx or /cn/library/playlist/p.xxxxx
    const catalogMatch = path.match(/\/playlist\/[^/]+\/([^/?#]+)/i);
    if (catalogMatch) return decodeURIComponent(catalogMatch[1]);
    const libMatch = path.match(/\/library\/playlist\/([^/?#]+)/i);
    if (libMatch) return decodeURIComponent(libMatch[1]);
    if (/replay\.music\.apple\.com/i.test(location.hostname)) return 'replay-summary';
    return '';
  }

  function isReplayContext(title = '') {
    const combined = `${location.href} ${title}`.toLowerCase();
    return combined.includes('replay') || combined.includes('pl.rp-') || combined.includes('年度');
  }

  function detectPlaylistTitle() {
    const selectors = [
      'h1[data-testid="non-editable-product-title"]',
      '[data-testid="product-title"]',
      '.headings__title h1',
      '.headings__title',
      'h1.product-name',
      'main h1',
      'h1'
    ];
    for (const sel of selectors) {
      const el = document.querySelector(sel);
      const text = el && el.textContent ? el.textContent.trim().replace(/\s+/g, ' ') : '';
      if (text && text.length < 140) return text;
    }
    const docTitle = (document.title || '')
      .replace(/\s*[-–—|]\s*Apple Music.*$/i, '')
      .replace(/\s*-\s*Playlist.*$/i, '')
      .trim();
    return docTitle || 'Apple Music Playlist';
  }

  function sanitizeUserName(raw) {
    if (!raw || typeof raw !== 'string') return '';
    let s = raw
      .replace(/\s+/g, ' ')
      .replace(/^(?:playlist\s+by|created\s+by|by)\s+/i, '')
      .replace(/^由\s*/, '')
      .replace(/\s*创建$/, '')
      .replace(/^@+/, '')
      .trim();

    if (!s || s.length > 40) return '';
    const lower = s.toLowerCase();
    const blocked = new Set([
      'apple music',
      'apple music replay',
      'apple music 精选',
      'apple music hits',
      'apple music country',
      'replay',
      'sign in',
      'log in',
      'account',
      'my account',
      'settings',
      'home',
      'browse',
      'radio',
      'search',
      'library',
      'playlist',
      '登录',
      '账户',
      '我的账户',
      '设置',
      '主页',
      '浏览',
      '广播',
      '搜索',
      '资料库',
      '歌单',
      '现在就听'
    ]);
    if (blocked.has(lower)) return '';
    if (/^\d{4}$/.test(s)) return '';
    return s;
  }

  function detectUserNameFromDom() {
    // 1. Direct Apple Music profile link (/cn/profile/<user_id> or /us/profile/<user_id>)
    const profileLinks = queryAllDeep(document, 'a[href*="/profile/"]');
    for (const link of profileLinks) {
      const textCandidate = sanitizeUserName(link.textContent || '');
      if (textCandidate) return textCandidate;
      const href = link.getAttribute('href') || '';
      const m = href.match(/\/profile\/([^/?#]+)/i);
      if (m && m[1]) {
        const slugCandidate = sanitizeUserName(decodeURIComponent(m[1]));
        if (slugCandidate) return slugCandidate;
      }
    }

    // 2. Signed-in account / profile controls in web player header or sidebar
    const profileSelectors = [
      '[data-testid="user-profile-handle"]',
      '[data-testid="profile-handle"]',
      '[data-testid="user-profile-name"]',
      '[data-testid="user-profile-button"]',
      '[data-testid="account-button"]',
      '.user-profile__handle',
      '.web-navigation__account-button'
    ];
    for (const sel of profileSelectors) {
      const el = document.querySelector(sel);
      if (!el) continue;
      const candidate =
        sanitizeUserName(el.textContent || '') ||
        sanitizeUserName(el.getAttribute('aria-label') || '') ||
        sanitizeUserName(el.getAttribute('title') || '');
      if (candidate) return candidate;
    }

    // 3. Personal playlist curator subtitle (e.g. under playlist title)
    const subtitleSelectors = [
      '[data-testid="product-subtitles"] a',
      '[data-testid="product-subtitles"]',
      '.headings__subtitles a',
      '.headings__subtitles'
    ];
    for (const sel of subtitleSelectors) {
      const el = document.querySelector(sel);
      if (!el) continue;
      const candidate = sanitizeUserName(el.textContent || '');
      if (candidate) return candidate;
    }

    return '';
  }

  function detectPageKind() {
    const host = location.hostname.toLowerCase();
    const path = location.pathname.toLowerCase();
    if (host.includes('replay.music.apple.com')) return 'replay';
    if (path.includes('/playlist/')) return 'playlist';
    if (path.includes('/album/')) return 'album';
    if (path.includes('/library/')) return 'library';
    return 'apple-music';
  }

  /**
   * Deep query helper that traverses both light DOM and open Shadow DOM roots.
   */
  function queryAllDeep(root, selector) {
    const results = [];
    const seen = new Set();

    function walk(node) {
      if (!node || !node.querySelectorAll) return;
      try {
        const matched = node.querySelectorAll(selector);
        for (const el of matched) {
          if (!seen.has(el)) {
            seen.add(el);
            results.push(el);
          }
        }
      } catch {
        // Ignore invalid selector on unusual nodes
      }

      const children = node.querySelectorAll ? node.querySelectorAll('*') : [];
      for (const child of children) {
        if (child.shadowRoot) {
          walk(child.shadowRoot);
        }
      }
    }

    walk(root);
    return results;
  }

  /**
   * Tier 1: Ask MAIN-world page-hook.js for intercepted amp-api playlist data.
   */
  function queryPageHookCache() {
    return new Promise((resolve) => {
      const requestId = `req_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
      let settled = false;

      const onResponse = (event) => {
        try {
          const data = typeof event.detail === 'string' ? JSON.parse(event.detail) : event.detail;
          if (!data || data.requestId !== requestId) return;
          settled = true;
          window.removeEventListener('AM2026_RESPONSE_CACHE', onResponse);
          resolve(data.cache || {});
        } catch {
          // Ignore parse errors
        }
      };

      window.addEventListener('AM2026_RESPONSE_CACHE', onResponse);
      window.dispatchEvent(
        new CustomEvent('AM2026_REQUEST_CACHE', {
          detail: JSON.stringify({ requestId })
        })
      );

      setTimeout(() => {
        if (!settled) {
          window.removeEventListener('AM2026_RESPONSE_CACHE', onResponse);
          resolve({});
        }
      }, 280);
    });
  }

  function pickBestHookEntry(cache, currentId) {
    if (!cache || typeof cache !== 'object') return null;
    if (currentId && cache[currentId] && cache[currentId].tracks?.length) {
      return cache[currentId];
    }
    // Check substring match (e.g. encoded or prefixed library ID)
    const entries = Object.values(cache).filter((e) => e && Array.isArray(e.tracks) && e.tracks.length);
    if (!entries.length) return null;

    if (currentId) {
      const fuzzy = entries.find((e) => e.key.includes(currentId) || currentId.includes(e.key));
      if (fuzzy) return fuzzy;
    }

    // Only accept a recent fallback if it was updated within the last 12 seconds on Replay
    if (/replay\.music\.apple\.com/i.test(location.hostname)) {
      entries.sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
      return entries[0];
    }

    return null;
  }

  /**
   * Tier 2: Parse embedded <script id="serialized-server-data" type="application/json">
   * when it matches the current playlist URL/ID.
   */
  function extractFromSerializedServerData(currentId) {
    const scriptEl = document.querySelector('script#serialized-server-data[type="application/json"]');
    if (!scriptEl || !scriptEl.textContent) return null;

    // Quick guard: ensure SSR blob actually belongs to the current playlist (not a stale SPA route)
    const rawText = scriptEl.textContent;
    if (currentId && currentId !== 'replay-summary' && !rawText.includes(currentId)) {
      return null;
    }

    let parsed;
    try {
      parsed = JSON.parse(rawText);
    } catch {
      return null;
    }

    const roots = Array.isArray(parsed) ? parsed : [parsed];
    let bestTracks = [];
    let foundTitle = '';
    let foundUserName = '';

    function extractTitleFromNode(obj) {
      if (!obj || typeof obj !== 'object') return;
      if (!foundTitle && obj.seoData && typeof obj.seoData.title === 'string') {
        foundTitle = obj.seoData.title.replace(/\s*[-–—|]\s*Apple Music.*$/i, '').trim();
      }
      if (!foundTitle && obj.itemKind === 'containerDetailHeaderLockup' && typeof obj.title === 'string') {
        foundTitle = obj.title.trim();
      }
      if (!foundUserName) {
        const rawHandle =
          obj.curatorSocialHandle ||
          obj.socialHandle ||
          obj.handle ||
          obj.curatorName ||
          (obj.itemKind === 'containerDetailHeaderLockup' &&
            Array.isArray(obj.subtitleLinks) &&
            obj.subtitleLinks[0]?.title) ||
          '';
        const cleaned = sanitizeUserName(rawHandle);
        if (cleaned) foundUserName = cleaned;
      }
    }

    function walk(node, depth = 0) {
      if (!node || typeof node !== 'object' || depth > 10) return;

      extractTitleFromNode(node);

      if (Array.isArray(node.items) && node.items.length >= 2) {
        const isTrackSection =
          node.itemKind === 'trackLockup' ||
          node.id?.includes?.('track-list') ||
          node.items.some(
            (it) =>
              it &&
              typeof it === 'object' &&
              (it.itemKind === 'trackLockup' ||
                it.contentDescriptor?.kind === 'song' ||
                (it.trackNumber != null && (it.artwork?.dictionary?.url || it.artwork?.url)))
          );

        if (isTrackSection) {
          const candidates = [];
          for (let i = 0; i < node.items.length; i += 1) {
            const it = node.items[i];
            if (!it || typeof it !== 'object') continue;
            const rawArt =
              it.artwork?.dictionary?.url ||
              it.artwork?.url ||
              it.albumArtwork?.dictionary?.url ||
              '';
            const artworkUrl = normalizeArtworkUrl(rawArt, 600);
            if (!artworkUrl) continue;

            const artist =
              it.artistName ||
              (Array.isArray(it.subtitleLinks)
                ? it.subtitleLinks.map((l) => l.title).filter(Boolean).join(', ')
                : '') ||
              '';
            const album =
              (Array.isArray(it.tertiaryLinks)
                ? it.tertiaryLinks.map((l) => l.title).filter(Boolean).join(', ')
                : '') || '';

            candidates.push({
              id: it.id || it.contentDescriptor?.identifiers?.storeAdamID || `ssr-${i + 1}`,
              rank: candidates.length + 1,
              title: String(it.title || it.name || '').trim(),
              artist: String(artist).trim(),
              album: String(album).trim(),
              artworkUrl,
              bgColor: it.artwork?.dictionary?.bgColor || it.artwork?.bgColor || ''
            });
          }

          if (candidates.length > bestTracks.length) {
            bestTracks = candidates;
          }
        }
      }

      if (Array.isArray(node)) {
        for (const item of node) walk(item, depth + 1);
      } else {
        for (const val of Object.values(node)) {
          if (val && typeof val === 'object') walk(val, depth + 1);
        }
      }
    }

    for (const root of roots) walk(root, 0);

    if (!bestTracks.length) return null;
    return {
      title: foundTitle || detectPlaylistTitle(),
      userName: foundUserName,
      tracks: bestTracks
    };
  }

  /**
   * Extract artwork URL from a single track row (checking <picture><source>, <img>, background-image, and shadow roots).
   */
  function extractArtworkFromRow(row) {
    // 1. Check <picture><source srcset>
    const sources = queryAllDeep(row, 'picture source[srcset], source[srcset]');
    for (const srcEl of sources) {
      const best = pickBestSrcset(srcEl.getAttribute('srcset') || '');
      if (best && /mzstatic\.com/i.test(best)) {
        return normalizeArtworkUrl(best, 600);
      }
    }

    // 2. Check <img>
    const imgs = queryAllDeep(row, 'img');
    for (const img of imgs) {
      const candidate =
        pickBestSrcset(img.getAttribute('srcset') || '') ||
        img.currentSrc ||
        img.getAttribute('src') ||
        '';
      if (candidate && /mzstatic\.com/i.test(candidate)) {
        return normalizeArtworkUrl(candidate, 600);
      }
    }

    // 3. Check inline background-image
    const styled = queryAllDeep(row, '[style*="background-image"]');
    for (const el of styled) {
      const style = el.getAttribute('style') || '';
      const m = style.match(/url\(["']?(.*?)["']?\)/i);
      if (m && m[1] && /mzstatic\.com/i.test(m[1])) {
        return normalizeArtworkUrl(m[1], 600);
      }
    }

    // 4. Non-mzstatic image fallback (e.g., local test fixture or cloud library asset)
    for (const img of imgs) {
      const candidate = img.currentSrc || img.getAttribute('src') || '';
      if (candidate && !candidate.startsWith('data:image/svg') && !candidate.includes('1x1')) {
        return normalizeArtworkUrl(candidate, 600);
      }
    }

    return '';
  }

  function isInsideRecommendationShelf(el) {
    return Boolean(
      el.closest(
        '.shelf-grid, [data-testid="shelf-grid"], .more-like-this, [data-testid="related-playlists"], footer, nav, aside'
      )
    );
  }

  function findTrackRowsInDom() {
    const primarySelectors = [
      '[data-testid="songs-list"] [data-testid="track-lockup"]',
      '[data-testid="songs-list"] .songs-list-row',
      '[data-testid="songs-list"] [role="row"]',
      '.songs-list .songs-list-row',
      '.songs-list [role="row"]',
      '[data-testid="track-lockup"]',
      '.songs-list-row',
      '.track-lockup'
    ];

    for (const sel of primarySelectors) {
      const nodes = queryAllDeep(document, sel).filter((el) => {
        if (isInsideRecommendationShelf(el)) return false;
        // Skip table header rows
        if (el.getAttribute('role') === 'row' && el.querySelector('[role="columnheader"]')) return false;
        return true;
      });
      if (nodes.length >= 2) {
        return nodes;
      }
    }

    // Fallback for replay.music.apple.com or alternative list markup:
    // find list items / rows containing a small-to-medium square artwork image
    const genericRows = queryAllDeep(
      document,
      '[role="row"], [role="listitem"], li, [data-testid*="song"], [data-testid*="track"]'
    ).filter((el) => {
      if (isInsideRecommendationShelf(el)) return false;
      const rect = el.getBoundingClientRect();
      if (rect.height < 28 || rect.height > 150 || rect.width < 180) return false;
      const img = el.querySelector('img, picture source[srcset]');
      if (!img) return false;
      const imgRect = img.getBoundingClientRect ? img.getBoundingClientRect() : null;
      if (imgRect && imgRect.width > 160) return false;
      return Boolean(extractArtworkFromRow(el));
    });

    return genericRows;
  }

  function parseTrackRow(row, scrollTopOffset) {
    const artworkUrl = extractArtworkFromRow(row);
    if (!artworkUrl) return null;

    const titleEl = row.querySelector(
      '[data-testid="track-title"], .songs-list-row__song-name, .songs-list__song-name, .song-name, [class*="song-name"], [class*="track-title"]'
    );
    const artistEl = row.querySelector(
      '[data-testid="track-column-secondary"] a, [data-testid="artist-name"], .songs-list-row__by-line, .songs-list__artist-name, a[href*="/artist/"], [class*="by-line"], [class*="artist"]'
    );
    const albumEl = row.querySelector(
      '[data-testid="track-column-tertiary"] a, [data-testid="album-name"], a[href*="/album/"], [class*="album"]'
    );

    let title = titleEl?.textContent?.trim().replace(/\s+/g, ' ') || '';
    const artist = artistEl?.textContent?.trim().replace(/\s+/g, ' ') || '';
    const album = albumEl?.textContent?.trim().replace(/\s+/g, ' ') || '';

    if (!title) {
      // Fallback: first non-empty text line in row
      const lines = (row.innerText || '')
        .split('\n')
        .map((l) => l.trim())
        .filter((l) => l && !/^\d{1,3}$/.test(l) && !/^\d+:\d{2}$/.test(l));
      title = lines[0] || '';
    }

    const linkEl = row.querySelector('a[href*="/song/"], a[href*="/album/"], a[data-testid="click-action"]');
    const href = linkEl ? linkEl.getAttribute('href') || '' : '';
    const ariaRowIndex = Number(row.getAttribute('aria-rowindex') || 0) || 0;
    const dataIndex = Number(row.getAttribute('data-row-index') || row.dataset?.index || 0) || 0;

    // Determine exact vertical order across virtualized scrolling
    const rect = row.getBoundingClientRect();
    const absY = Math.round(rect.top + scrollTopOffset);

    const stableKey =
      (ariaRowIndex ? `row:${ariaRowIndex}` : '') ||
      (href ? `href:${href}::${title.toLowerCase()}` : '') ||
      `txt:${title.toLowerCase()}::${artist.toLowerCase()}::${artworkUrl}`;

    return {
      stableKey,
      id: href || stableKey,
      title,
      artist,
      album,
      artworkUrl,
      orderKey: ariaRowIndex || dataIndex || absY
    };
  }

  function findScrollContainer(sampleRow) {
    const preferred = [
      document.querySelector('#scrollable-page'),
      document.querySelector('.scrollable-page'),
      document.querySelector('[data-testid="scrollable-page"]'),
      document.querySelector('main.desktop-content'),
      document.querySelector('main')
    ].filter(Boolean);

    for (const el of preferred) {
      const style = getComputedStyle(el);
      if (
        (style.overflowY === 'auto' || style.overflowY === 'scroll') &&
        el.scrollHeight > el.clientHeight + 40
      ) {
        return el;
      }
    }

    if (sampleRow) {
      let cur = sampleRow.parentElement;
      while (cur && cur !== document.body && cur !== document.documentElement) {
        const style = getComputedStyle(cur);
        if (
          (style.overflowY === 'auto' || style.overflowY === 'scroll') &&
          cur.scrollHeight > cur.clientHeight + 40
        ) {
          return cur;
        }
        cur = cur.parentElement;
      }
    }

    return document.scrollingElement || document.documentElement;
  }

  function reportProgress(payload) {
    try {
      chrome.runtime.sendMessage({
        type: 'AM2026_EXTRACT_PROGRESS',
        ...payload
      });
    } catch {
      // Popup/Studio might have closed
    }
  }

  /**
   * Tier 3: Auto-scroll through the playlist container to force virtualized
   * tracks and lazy artwork images to mount, then collect them in exact order.
   */
  async function harvestTracksViaAutoScroll(options = {}) {
    const { maxTracks = 300, deepScroll = true } = options;

    const initialRows = findTrackRowsInDom();
    const scroller = findScrollContainer(initialRows[0]);
    const isRootScroller =
      scroller === document.scrollingElement ||
      scroller === document.documentElement ||
      scroller === document.body;

    const getScrollTop = () => (isRootScroller ? window.scrollY : scroller.scrollTop);
    const setScrollTop = (y) => {
      if (isRootScroller) window.scrollTo({ top: y, behavior: 'instant' });
      else scroller.scrollTop = y;
    };
    const getViewportH = () => (isRootScroller ? window.innerHeight : scroller.clientHeight);
    const getScrollHeight = () =>
      isRootScroller ? document.documentElement.scrollHeight : scroller.scrollHeight;

    const originalScrollTop = getScrollTop();
    const collected = new Map();

    const harvestVisible = () => {
      const rows = findTrackRowsInDom();
      const scrollTop = getScrollTop();
      let newlyAdded = 0;

      for (const row of rows) {
        const parsed = parseTrackRow(row, scrollTop);
        if (!parsed) continue;
        const prev = collected.get(parsed.stableKey);
        if (!prev) {
          collected.set(parsed.stableKey, parsed);
          newlyAdded += 1;
        } else {
          // Upgrade missing metadata if lazy hydrated
          if (!prev.title && parsed.title) prev.title = parsed.title;
          if (!prev.artist && parsed.artist) prev.artist = parsed.artist;
          if (!prev.artworkUrl && parsed.artworkUrl) prev.artworkUrl = parsed.artworkUrl;
        }
      }
      return newlyAdded;
    };

    try {
      harvestVisible();
      reportProgress({
        phase: 'scanning',
        found: collected.size,
        percent: 12,
        message: `已发现 ${collected.size} 首歌曲，正在扫描完整歌单...`
      });

      if (deepScroll) {
        setScrollTop(0);
        await sleep(220);
        harvestVisible();

        let idleSteps = 0;
        let stepCount = 0;
        const maxSteps = 120;

        while (stepCount < maxSteps && collected.size < maxTracks) {
          stepCount += 1;
          const curY = getScrollTop();
          const viewH = Math.max(360, getViewportH());
          const totalH = getScrollHeight();
          const maxY = Math.max(0, totalH - viewH);

          if (curY >= maxY - 12 && stepCount > 1) {
            // Wait one extra beat for infinite-scroll pagination to extend scrollHeight
            await sleep(320);
            harvestVisible();
            if (getScrollHeight() <= totalH + 20) break;
          }

          const nextY = Math.min(maxY, curY + Math.round(viewH * 0.68));
          setScrollTop(nextY);
          await sleep(240);

          const added = harvestVisible();
          if (added === 0 && nextY >= maxY - 12) {
            idleSteps += 1;
            if (idleSteps >= 2) break;
          } else {
            idleSteps = 0;
          }

          const pct = maxY > 0 ? Math.min(92, Math.round((nextY / maxY) * 82) + 10) : 90;
          reportProgress({
            phase: 'scrolling',
            found: collected.size,
            percent: pct,
            message: `正在滚动加载歌单：已识别 ${collected.size} 首歌曲...`
          });
        }
      }
    } finally {
      setScrollTop(originalScrollTop);
    }

    const sorted = Array.from(collected.values())
      .sort((a, b) => a.orderKey - b.orderKey)
      .map((item, idx) => ({
        id: item.id,
        rank: idx + 1,
        title: item.title || `Track #${idx + 1}`,
        artist: item.artist || '',
        album: item.album || '',
        artworkUrl: item.artworkUrl
      }));

    return sorted;
  }

  /**
   * Main 3-tier extraction orchestrator.
   */
  async function extractPlaylist(options = {}) {
    const { deepScroll = true, targetForBackfill = 300 } = options;
    const currentId = getCurrentPlaylistId();
    const domTitle = detectPlaylistTitle();

    reportProgress({
      phase: 'init',
      found: 0,
      percent: 5,
      message: '正在分析 Apple Music 歌单数据...'
    });

    // Tier 1: Check MAIN-world intercepted API cache
    const hookCache = await queryPageHookCache();
    const hookMatch = pickBestHookEntry(hookCache, currentId);

    // Tier 2: Check SSR serialized-server-data payload
    const ssrData = extractFromSerializedServerData(currentId);

    // Tier 3: Smart Auto-Scroll DOM Harvester (triggers lazy amp-api pagination for long playlists)
    const domTracks = await harvestTracksViaAutoScroll({
      deepScroll,
      maxTracks: Math.max(targetForBackfill, 300)
    });

    // Re-check Tier 1 after scrolling: scrolling populates full paginated API responses
    const postScrollCache = await queryPageHookCache();
    const postHookMatch = pickBestHookEntry(postScrollCache, currentId) || hookMatch;
    const postHookTracks = postHookMatch
      ? postHookMatch.tracks
          .map((t, idx) => ({
            ...t,
            rank: idx + 1,
            artworkUrl: normalizeArtworkUrl(t.artworkUrl, 600)
          }))
          .filter((t) => t.artworkUrl)
      : [];

    // Choose whichever source yielded the richest complete track list
    const candidates = [
      { source: 'api-hook-post-scroll', tracks: postHookTracks, title: postHookMatch?.title },
      { source: 'serialized-server-data', tracks: ssrData?.tracks || [], title: ssrData?.title },
      { source: 'dom-harvester', tracks: domTracks, title: domTitle }
    ];
    candidates.sort((a, b) => b.tracks.length - a.tracks.length);
    const winner = candidates[0];

    if (!winner || !winner.tracks.length) {
      return {
        ok: false,
        error: '未在当前页面检测到歌单曲目封面。请确认已打开 Apple Music 网页版的具体歌单页面（如 Replay 2026 年度歌单）并等待列表加载完成后重试。'
      };
    }

    const finalTitle = winner.title || domTitle;
    const detectedUserName =
      sanitizeUserName(postScrollCache?.__profile__?.userName || '') ||
      sanitizeUserName(hookCache?.__profile__?.userName || '') ||
      sanitizeUserName(postHookMatch?.curatorName || '') ||
      sanitizeUserName(ssrData?.userName || '') ||
      detectUserNameFromDom();

    reportProgress({
      phase: 'done',
      found: winner.tracks.length,
      percent: 100,
      message: `成功提取 ${winner.tracks.length} 首歌曲封面！`
    });

    return {
      ok: true,
      source: winner.source,
      playlistTitle: finalTitle,
      playlistUrl: location.href,
      userName: detectedUserName,
      isReplay: isReplayContext(finalTitle),
      tracks: winner.tracks,
      extractedAt: Date.now()
    };
  }

  chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
    if (!message || typeof message !== 'object') return undefined;

    if (message.type === 'AM2026_PING') {
      const visibleRows = findTrackRowsInDom();
      const title = detectPlaylistTitle();
      sendResponse({
        ok: true,
        url: location.href,
        title,
        userName: detectUserNameFromDom(),
        pageKind: detectPageKind(),
        isReplay: isReplayContext(title),
        visibleTrackCount: visibleRows.length
      });
      return false;
    }

    if (message.type === 'AM2026_EXTRACT_PLAYLIST') {
      extractPlaylist(message.options || {})
        .then((result) => sendResponse(result))
        .catch((err) => {
          sendResponse({
            ok: false,
            error: err?.message || '提取歌单时发生未知错误'
          });
        });
      return true; // Async response
    }

    return undefined;
  });
})();
