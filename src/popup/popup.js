const statusDot = document.getElementById('statusDot');
const statusTitle = document.getElementById('statusTitle');
const statusSub = document.getElementById('statusSub');
const deepScrollToggle = document.getElementById('deepScrollToggle');
const progressWrap = document.getElementById('progressWrap');
const progressMessage = document.getElementById('progressMessage');
const progressPercent = document.getElementById('progressPercent');
const progressBar = document.getElementById('progressBar');
const errorBanner = document.getElementById('errorBanner');
const extractBtn = document.getElementById('extractBtn');
const openAppleMusicBtn = document.getElementById('openAppleMusicBtn');
const openStudioBtn = document.getElementById('openStudioBtn');

let targetTabId = null;
let isExtracting = false;

function showError(msg) {
  if (!msg) {
    errorBanner.classList.add('hidden');
    errorBanner.textContent = '';
    return;
  }
  errorBanner.textContent = msg;
  errorBanner.classList.remove('hidden');
}

function setProgress(percent, message) {
  progressWrap.classList.remove('hidden');
  progressPercent.textContent = `${Math.max(0, Math.min(100, Math.round(percent)))}%`;
  progressBar.style.width = `${Math.max(0, Math.min(100, percent))}%`;
  if (message) progressMessage.textContent = message;
}

async function inspectCurrentTab() {
  showError('');
  try {
    const res = await chrome.runtime.sendMessage({ type: 'AM2026_CHECK_TAB' });
    if (!res || !res.ok) {
      throw new Error(res?.error || '无法读取当前标签页状态');
    }

    if (res.isCurrentAppleMusic) {
      targetTabId = res.tabId;
      statusDot.className = 'status-dot ready';
      const badge = res.isReplay ? '年度 Replay 歌单' : res.pageKind === 'playlist' ? 'Apple Music 歌单' : 'Apple Music 页面';
      statusTitle.textContent = `${badge}：${res.title || '已就绪'}`;
      statusSub.textContent =
        res.visibleTrackCount > 0
          ? `当前视图已检测到 ${res.visibleTrackCount} 首曲目，点击下方按钮将抓取完整歌单并生成 2026 海报。`
          : '请确保已进入具体歌单详情页（包含歌曲列表），点击按钮开始识别封面。';
      extractBtn.disabled = false;
      extractBtn.textContent = '提取歌单并生成 2026 海报';
      return;
    }

    if (res.fallbackTab) {
      targetTabId = res.fallbackTab.id;
      statusDot.className = 'status-dot warn';
      statusTitle.textContent = '检测到后台已打开 Apple Music 标签页';
      statusSub.textContent = `${res.fallbackTab.title || res.fallbackTab.url} — 可直接提取该标签页歌单。`;
      extractBtn.disabled = false;
      extractBtn.textContent = '从后台 Apple Music 标签页提取';
      return;
    }

    targetTabId = null;
    statusDot.className = 'status-dot';
    statusTitle.textContent = '尚未打开 Apple Music 网页版';
    statusSub.textContent = '请先打开 music.apple.com 并进入你的年度 50 首/Replay 歌单，或先打开海报工坊体验演示效果。';
    extractBtn.disabled = true;
    extractBtn.textContent = '请先打开 Apple Music 歌单页';
  } catch (err) {
    statusDot.className = 'status-dot';
    statusTitle.textContent = '等待访问 Apple Music 页面';
    statusSub.textContent = '打开 music.apple.com 歌单页面后重新点击本插件图标。';
    showError(err?.message || '');
    extractBtn.disabled = true;
  }
}

chrome.runtime.onMessage.addListener((message) => {
  if (message && message.type === 'AM2026_EXTRACT_PROGRESS') {
    setProgress(message.percent || 0, message.message || '正在识别歌单...');
  }
});

extractBtn.addEventListener('click', async () => {
  if (isExtracting || targetTabId == null) return;
  isExtracting = true;
  extractBtn.disabled = true;
  extractBtn.textContent = '正在提取歌曲封面...';
  showError('');
  setProgress(8, '正在连接 Apple Music 页面...');

  try {
    const result = await chrome.runtime.sendMessage({
      type: 'AM2026_START_EXTRACT',
      tabId: targetTabId,
      openStudio: true,
      options: {
        deepScroll: Boolean(deepScrollToggle.checked),
        targetForBackfill: 300
      }
    });

    if (!result || !result.ok) {
      throw new Error(result?.error || '未能提取到歌单封面，请确认页面已加载完成。');
    }

    setProgress(100, `已提取 ${result.tracks.length} 首歌曲，正在打开海报工坊...`);
    setTimeout(() => window.close(), 350);
  } catch (err) {
    progressWrap.classList.add('hidden');
    showError(err?.message || '提取失败，请刷新 Apple Music 页面后重试。');
    extractBtn.disabled = false;
    extractBtn.textContent = '重新提取歌单';
  } finally {
    isExtracting = false;
  }
});

openAppleMusicBtn.addEventListener('click', () => {
  chrome.tabs.create({ url: 'https://music.apple.com/' });
});

openStudioBtn.addEventListener('click', () => {
  chrome.runtime.sendMessage({ type: 'AM2026_OPEN_STUDIO', query: '' });
  window.close();
});

inspectCurrentTab();
