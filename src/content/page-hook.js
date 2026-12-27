/**
 * MAIN-world passive observer for Apple Music Web API responses.
 * Never mutates or delays Apple Music's own requests; merely observes
 * playlist/track JSON payloads so the extension can extract complete
 * track lists and high-res artwork URLs instantly without brittle scraping.
 */
(function installAppleMusic2026Hook() {
  if (window.__AM2026_HOOK_INSTALLED__) return;
  window.__AM2026_HOOK_INSTALLED__ = true;

  const capturedPlaylists = new Map();
  let capturedProfileUserName = '';

  function cleanUserName(raw) {
    if (!raw || typeof raw !== 'string') return '';
    const cleaned = raw.trim().replace(/^@+/, '').trim();
    if (!cleaned || cleaned.length > 40) return '';
    const lower = cleaned.toLowerCase();
    const blocked = new Set([
      'apple music',
      'apple music replay',
      'replay',
      'sign in',
      'log in',
      'account',
      'settings',
      '登录',
      '账户',
      '设置'
    ]);
    if (blocked.has(lower)) return '';
    return cleaned;
  }

  function parsePlaylistKeyFromUrl(urlStr) {
    if (!urlStr) return null;
    try {
      const u = new URL(urlStr, location.origin);
      const path = u.pathname;

      const plMatch = path.match(/\/playlists\/([^/]+)/i);
      if (plMatch) {
        return {
          key: decodeURIComponent(plMatch[1]),
          offset: Number(u.searchParams.get('offset') || 0) || 0,
          isReplaySummary: false
        };
      }

      if (/\/music-summaries/i.test(path)) {
        return {
          key: 'replay-summary',
          offset: 0,
          isReplaySummary: true
        };
      }
    } catch {
      return null;
    }
    return null;
  }

  function extractTrackFromResource(resource, fallbackRank) {
    if (!resource || typeof resource !== 'object') return null;
    const attrs = resource.attributes || resource;
    const artworkObj = attrs.artwork || resource.artwork || {};
    const rawArtworkUrl =
      artworkObj.url ||
      (artworkObj.dictionary && artworkObj.dictionary.url) ||
      '';

    const title = attrs.name || attrs.title || '';
    const artist = attrs.artistName || attrs.artist || '';
    const album = attrs.albumName || attrs.album || '';

    if (!rawArtworkUrl && !title) return null;

    return {
      id: resource.id || `${title}-${artist}-${fallbackRank}`,
      title: String(title || '').trim(),
      artist: String(artist || '').trim(),
      album: String(album || '').trim(),
      artworkUrl: String(rawArtworkUrl || '').trim(),
      bgColor: artworkObj.bgColor || '',
      rank: fallbackRank
    };
  }

  function upsertCaptured(key, title, tracks, offset, sourceUrl, curatorName = '') {
    if (!key || !Array.isArray(tracks) || !tracks.length) return;

    const existing = capturedPlaylists.get(key) || {
      key,
      title: '',
      curatorName: '',
      chunks: new Map(),
      updatedAt: 0,
      sourceUrl: ''
    };

    if (title && !existing.title) {
      existing.title = title;
    }
    const validCurator = cleanUserName(curatorName);
    if (validCurator && !existing.curatorName) {
      existing.curatorName = validCurator;
    }
    existing.chunks.set(offset, tracks);
    existing.updatedAt = Date.now();
    existing.sourceUrl = sourceUrl || existing.sourceUrl;
    capturedPlaylists.set(key, existing);
  }

  function inspectProfilePayload(payload) {
    if (!payload || typeof payload !== 'object') return;
    const list = Array.isArray(payload.data)
      ? payload.data
      : payload.data
        ? [payload.data]
        : [payload];
    for (const item of list) {
      const attrs = (item && item.attributes) || item || {};
      const candidate = cleanUserName(
        attrs.handle || attrs.socialHandle || attrs.name || attrs.displayName || attrs.firstName || ''
      );
      if (candidate) {
        capturedProfileUserName = candidate;
        return;
      }
    }
  }

  function inspectPayload(urlStr, payload) {
    if (!payload || typeof payload !== 'object') return;
    if (/\/(?:me\/account|me\/social\/profile|social\/profiles)/i.test(urlStr)) {
      inspectProfilePayload(payload);
      return;
    }
    const meta = parsePlaylistKeyFromUrl(urlStr);
    if (!meta) return;

    const dataArr = Array.isArray(payload.data)
      ? payload.data
      : payload.data
        ? [payload.data]
        : [];

    if (!dataArr.length) return;

    // Case 1: Replay music-summaries endpoint
    if (meta.isReplaySummary) {
      for (const summary of dataArr) {
        const topSongs =
          (summary.views && summary.views['top-songs'] && summary.views['top-songs'].data) ||
          (summary.relationships && summary.relationships['top-songs'] && summary.relationships['top-songs'].data) ||
          [];
        if (Array.isArray(topSongs) && topSongs.length) {
          const parsed = topSongs
            .map((item, idx) => extractTrackFromResource(item, idx + 1))
            .filter((t) => t && t.artworkUrl);
          if (parsed.length) {
            const year = (summary.attributes && summary.attributes.year) || '2026';
            upsertCaptured('replay-summary', `Replay ${year}`, parsed, 0, urlStr);
          }
        }
      }
      return;
    }

    // Case 2: Direct tracks array response (/playlists/{id}/tracks)
    const firstType = String(dataArr[0].type || '').toLowerCase();
    if (
      firstType.includes('song') ||
      firstType.includes('music-video') ||
      (dataArr[0].attributes && dataArr[0].attributes.artistName && !dataArr[0].relationships?.tracks)
    ) {
      const parsed = dataArr
        .map((item, idx) => extractTrackFromResource(item, meta.offset + idx + 1))
        .filter((t) => t && t.artworkUrl);
      if (parsed.length) {
        upsertCaptured(meta.key, '', parsed, meta.offset, urlStr);
      }
      return;
    }

    // Case 3: Playlist object containing relationships.tracks.data
    for (const pl of dataArr) {
      const plId = pl.id || meta.key;
      const plTitle = (pl.attributes && pl.attributes.name) || '';
      const plCurator =
        (pl.attributes && (pl.attributes.curatorSocialHandle || pl.attributes.curatorName)) || '';
      const relTracks = pl.relationships && pl.relationships.tracks && pl.relationships.tracks.data;
      if (Array.isArray(relTracks) && relTracks.length) {
        const parsed = relTracks
          .map((item, idx) => extractTrackFromResource(item, meta.offset + idx + 1))
          .filter((t) => t && t.artworkUrl);
        if (parsed.length) {
          upsertCaptured(plId, plTitle, parsed, meta.offset, urlStr, plCurator);
        }
      }
    }
  }

  function serializeCache() {
    const out = {
      __profile__: {
        userName: capturedProfileUserName
      }
    };
    for (const [key, entry] of capturedPlaylists.entries()) {
      const sortedOffsets = Array.from(entry.chunks.keys()).sort((a, b) => a - b);
      const merged = [];
      const seenIds = new Set();

      for (const off of sortedOffsets) {
        const chunk = entry.chunks.get(off) || [];
        for (const t of chunk) {
          const dedupId = `${t.id}::${merged.length}`;
          if (seenIds.has(t.id) && merged.length < off) continue;
          seenIds.add(t.id || dedupId);
          merged.push({
            ...t,
            rank: merged.length + 1
          });
        }
      }

      out[key] = {
        key: entry.key,
        title: entry.title,
        curatorName: entry.curatorName || '',
        updatedAt: entry.updatedAt,
        tracks: merged
      };
    }
    return out;
  }

  const originalFetch = window.fetch;
  if (typeof originalFetch === 'function') {
    window.fetch = function wrappedFetch(input, init) {
      const urlStr = typeof input === 'string'
        ? input
        : (input && typeof input.url === 'string' ? input.url : '');

      const shouldInspect =
        urlStr &&
        /(?:amp-api|api)\.music\.apple\.com/i.test(urlStr) &&
        /(?:\/playlists\/|\/music-summaries|\/me\/account|\/me\/social\/profile|\/social\/profiles)/i.test(urlStr);

      const promise = originalFetch.apply(this, arguments);

      if (shouldInspect) {
        promise
          .then((response) => {
            if (!response || !response.ok) return;
            const ct = response.headers && response.headers.get('content-type');
            if (ct && !ct.includes('json')) return;
            return response.clone().json().then((json) => inspectPayload(urlStr, json));
          })
          .catch(() => {
            // Never interfere with host page behavior
          });
      }

      return promise;
    };
  }

  // Bridge to isolated content script via serialized CustomEvent
  window.addEventListener('AM2026_REQUEST_CACHE', (event) => {
    try {
      const req = typeof event.detail === 'string' ? JSON.parse(event.detail) : (event.detail || {});
      const payload = {
        requestId: req.requestId || '',
        cache: serializeCache()
      };
      window.dispatchEvent(
        new CustomEvent('AM2026_RESPONSE_CACHE', {
          detail: JSON.stringify(payload)
        })
      );
    } catch {
      // Ignore malformed bridge requests
    }
  });
})();
