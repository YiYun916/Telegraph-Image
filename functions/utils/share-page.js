
// Modern share page for /file/[id] when opened as a normal browser page.
// Embedded <img>/<video>, curl, ?raw=1 and ?download=1 still get the raw file.

function escapeHtml(value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, ch => ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;',
    }[ch]));
}

function formatSize(bytes) {
    const size = Number(bytes) || 0;
    if (size <= 0) return '未知';
    if (size < 1024) return `${size} B`;
    if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} KB`;
    if (size < 1024 * 1024 * 1024) return `${(size / 1024 / 1024).toFixed(2)} MB`;
    return `${(size / 1024 / 1024 / 1024).toFixed(2)} GB`;
}

function formatDate(timestamp) {
    const ts = Number(timestamp) || 0;
    if (!ts) return '-';
    const date = new Date(ts + 8 * 60 * 60 * 1000);
    if (Number.isNaN(date.getTime())) return '-';
    const pad = n => String(n).padStart(2, '0');
    return `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())} ${pad(date.getUTCHours())}:${pad(date.getUTCMinutes())}`;
}

function getExtension(name) {
    const match = String(name || '').match(/\.([a-z0-9]+)$/i);
    return match ? match[1].toLowerCase() : '';
}

function detectKind(name) {
    const ext = getExtension(name);
    if (['png', 'jpg', 'jpeg', 'gif', 'webp', 'bmp', 'svg', 'avif', 'apng', 'ico'].includes(ext)) return 'image';
    if (['mp4', 'webm', 'mov', 'm4v', 'ogv'].includes(ext)) return 'video';
    if (['mp3', 'wav', 'ogg', 'oga', 'm4a', 'flac', 'aac'].includes(ext)) return 'audio';
    if (ext === 'pdf') return 'pdf';
    if (['zip', 'rar', '7z', 'tar', 'gz', 'bz2', 'xz'].includes(ext)) return 'archive';
    return 'file';
}

const KIND_LABEL = {
    image: '图片',
    video: '视频',
    audio: '音频',
    pdf: 'PDF 文档',
    archive: '压缩包',
    file: '文件',
};

const ICONS = {
    image: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3.5" y="4.5" width="17" height="15" rx="2.5"/><circle cx="8.5" cy="9.5" r="1.4"/><path d="M4.5 16l4.2-3.8a1.4 1.4 0 0 1 1.9 0l2.8 2.6 1.5-1.3a1.4 1.4 0 0 1 1.9 0l2.7 2.5"/></svg>',
    video: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3.5" y="5.5" width="14" height="13" rx="2.5"/><path d="M17.5 10.2l3.5-2v7.6l-3.5-2z"/></svg>',
    audio: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18V6l10-2v12"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="16.5" cy="16" r="2.5"/></svg>',
    pdf: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8l-5-5z"/><path d="M14 3v5h5M9 14h6M9 17h4"/></svg>',
    archive: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4.5 8.5l7.5-4 7.5 4v7l-7.5 4-7.5-4v-7z"/><path d="M4.5 8.5l7.5 4 7.5-4M12 12.5v7M9.5 7.2h5"/></svg>',
    file: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8l-5-5z"/><path d="M14 3v5h5M9 13h6M9 17h4"/></svg>',
    download: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 4v11m0 0l-4.2-4.2M12 15l4.2-4.2M5 19.5h14"/></svg>',
    copy: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="11.5" height="11.5" rx="2.2"/><path d="M5.5 15.5H5a1.5 1.5 0 0 1-1.5-1.5V5A1.5 1.5 0 0 1 5 3.5h9A1.5 1.5 0 0 1 15.5 5v.5"/></svg>',
    check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7"/></svg>',
    external: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M14 4h6v6M20 4l-9 9M10 4H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-4"/></svg>',
    cloud: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M7.5 18.5h9.2a4.3 4.3 0 0 0 .7-8.55A5.8 5.8 0 0 0 6.6 8.7a4.9 4.9 0 0 0 .9 9.8z"/></svg>',
    shield: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l7 3v5c0 4.5-2.8 8.4-7 10-4.2-1.6-7-5.5-7-10V6l7-3z"/><path d="M9 12l2 2 4-4.5"/></svg>',
};

function renderSharePage({ siteName, homeUrl, fileName, fileSize, timestamp, fileId, kind, ext, rawUrl, downloadUrl, copyLink, ogImage }) {
    const safeName = escapeHtml(fileName);
    const safeSite = escapeHtml(siteName);
    const safeHome = escapeHtml(homeUrl);
    const safeRaw = escapeHtml(rawUrl);
    const safeDownload = escapeHtml(downloadUrl);
    const safeCopy = escapeHtml(copyLink);
    const safeExt = escapeHtml(ext ? ext.toUpperCase() : 'FILE');
    const kindLabel = KIND_LABEL[kind] || KIND_LABEL.file;
    const sizeText = escapeHtml(formatSize(fileSize));
    const dateText = escapeHtml(formatDate(timestamp));
    const idText = escapeHtml(fileId);
    const icon = ICONS[kind] || ICONS.file;

    let previewHtml;
    if (kind === 'image') {
        previewHtml = `<a class="preview-link" href="${safeRaw}" target="_blank" rel="noopener" title="在新窗口查看原图">
          <img src="${safeRaw}" alt="${safeName}">
          <span class="preview-tip">${ICONS.external}查看原图</span>
        </a>`;
    } else if (kind === 'video') {
        previewHtml = `<div class="video-wrap"><video controls preload="metadata" playsinline src="${safeRaw}"></video></div>`;
    } else if (kind === 'audio') {
        previewHtml = `<div class="file-poster audio-poster">
          <div class="poster-icon">${ICONS.audio}</div>
          <div class="poster-ext">${safeExt}</div>
          <div class="poster-label">音频文件 · 可在线播放</div>
          <audio controls preload="metadata" src="${safeRaw}"></audio>
        </div>`;
    } else {
        const hint = kind === 'archive' ? '压缩文件 · 请下载后解压查看' : (kind === 'pdf' ? 'PDF 文档 · 可下载后打开' : '暂不支持在线预览 · 请下载后查看');
        previewHtml = `<div class="file-poster">
          <div class="poster-glow"></div>
          <div class="poster-icon">${icon}</div>
          <div class="poster-ext">${safeExt}</div>
          <div class="poster-label">${hint}</div>
        </div>`;
    }

    const ogImageTags = ogImage ? `
<meta property="og:image" content="${escapeHtml(ogImage)}">
<meta property="og:image:alt" content="${safeName}">` : '';
    const description = `${kindLabel} · ${formatSize(fileSize)} · 点击查看并下载文件`;

    return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="theme-color" content="#eef2ff">
<title>${safeName} - ${safeSite}</title>
<meta name="description" content="${escapeHtml(description)}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="${safeSite}">
<meta property="og:title" content="${safeName}">
<meta property="og:description" content="${escapeHtml(description)}">${ogImageTags}
<link rel="icon" type="image/x-icon" href="/favicon.ico">
<style>
:root {
  color-scheme: light dark;
  --bg: #f6f7fc;
  --text: #0f172a;
  --text-2: #475569;
  --muted: #94a3b8;
  --card: rgba(255, 255, 255, .86);
  --card-border: rgba(255, 255, 255, .96);
  --pane: linear-gradient(150deg, rgba(238, 242, 255, .95), rgba(245, 243, 255, .86) 55%, rgba(236, 254, 255, .82));
  --line: rgba(148, 163, 184, .2);
  --accent: #4f46e5;
  --accent-2: #7c3aed;
  --chip-bg: #eef2ff;
  --chip-text: #4f46e5;
  --btn-ghost-bg: rgba(255, 255, 255, .7);
  --btn-ghost-border: #e2e8f0;
  --btn-ghost-text: #334155;
  --btn-ghost-hover: #ffffff;
  --shadow: 0 34px 90px -34px rgba(79, 70, 229, .38), 0 8px 24px -12px rgba(15, 23, 42, .12);
  --poster-glow: rgba(99, 102, 241, .18);
}
@media (prefers-color-scheme: dark) {
  :root {
    --bg: #090f1d;
    --text: #e8edf7;
    --text-2: #94a3b8;
    --muted: #64748b;
    --card: rgba(15, 23, 42, .82);
    --card-border: rgba(99, 102, 241, .18);
    --pane: linear-gradient(150deg, rgba(17, 25, 46, .96), rgba(23, 22, 48, .9) 55%, rgba(12, 30, 44, .9));
    --line: rgba(148, 163, 184, .14);
    --accent: #818cf8;
    --accent-2: #a78bfa;
    --chip-bg: rgba(99, 102, 241, .16);
    --chip-text: #a5b4fc;
    --btn-ghost-bg: rgba(30, 41, 59, .65);
    --btn-ghost-border: rgba(71, 85, 105, .55);
    --btn-ghost-text: #cbd5e1;
    --btn-ghost-hover: rgba(51, 65, 85, .8);
    --shadow: 0 34px 90px -32px rgba(0, 0, 0, .65);
    --poster-glow: rgba(129, 140, 248, .16);
  }
}
* { box-sizing: border-box; }
html, body { min-height: 100%; }
body {
  margin: 0; padding: 26px 20px 34px; min-height: 100vh;
  color: var(--text);
  font-family: -apple-system, BlinkMacSystemFont, "SF Pro Text", "Segoe UI", "PingFang SC",
    "HarmonyOS Sans SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif;
  -webkit-font-smoothing: antialiased; -moz-osx-font-smoothing: grayscale;
  background:
    radial-gradient(920px 560px at 8% -10%, rgba(224, 231, 255, .95), transparent 62%),
    radial-gradient(860px 560px at 102% 108%, rgba(250, 232, 255, .92), transparent 58%),
    radial-gradient(700px 460px at 92% 4%, rgba(224, 242, 254, .8), transparent 62%),
    var(--bg);
  display: flex; flex-direction: column; align-items: center;
}
@media (prefers-color-scheme: dark) {
  body {
    background:
      radial-gradient(920px 560px at 8% -10%, rgba(67, 56, 202, .25), transparent 62%),
      radial-gradient(860px 560px at 102% 108%, rgba(147, 51, 234, .16), transparent 58%),
      var(--bg);
  }
}
.topbar {
  width: min(100%, 980px); display: flex; align-items: center; justify-content: space-between; gap: 12px;
  margin: 0 0 18px; padding: 0 4px;
}
.brand {
  display: inline-flex; align-items: center; gap: 8px; min-width: 0;
  color: var(--text); font-size: 15px; font-weight: 700; text-decoration: none;
}
.brand svg { width: 22px; height: 22px; flex: none; color: var(--accent); }
.brand span { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 60vw; }
.top-chip {
  display: inline-flex; align-items: center; gap: 6px; flex: none; height: 28px; padding: 0 10px;
  border-radius: 999px; background: var(--chip-bg); color: var(--chip-text);
  font-size: 12px; font-weight: 600;
}
.top-chip svg { width: 14px; height: 14px; }
.share-card {
  width: min(100%, 980px); overflow: hidden;
  display: grid; grid-template-columns: minmax(0, 1.12fr) minmax(0, .88fr);
  background: var(--card); border: 1px solid var(--card-border); border-radius: 28px; box-shadow: var(--shadow);
  -webkit-backdrop-filter: blur(20px); backdrop-filter: blur(20px);
}
.preview-pane {
  position: relative; min-height: 480px; padding: 18px;
  background: var(--pane);
  display: flex; align-items: center; justify-content: center;
  border-right: 1px solid var(--line);
}
.preview-pane::before {
  content: ""; position: absolute; inset: 0; pointer-events: none;
  background-image: radial-gradient(rgba(99, 102, 241, .13) 1px, transparent 1px);
  background-size: 22px 22px;
  -webkit-mask-image: linear-gradient(to bottom, rgba(0,0,0,.55), transparent 78%);
  mask-image: linear-gradient(to bottom, rgba(0,0,0,.55), transparent 78%);
}
.preview-link {
  position: relative; z-index: 1; display: flex; align-items: center; justify-content: center;
  width: 100%; max-height: 560px; border-radius: 18px; outline: none;
}
.preview-link img {
  display: block; max-width: 100%; max-height: 540px; width: auto; height: auto;
  border-radius: 16px; box-shadow: 0 22px 55px -22px rgba(15, 23, 42, .42);
  background: rgba(255, 255, 255, .7);
}
@media (prefers-color-scheme: dark) {
  .preview-link img { background: rgba(15, 23, 42, .6); box-shadow: 0 22px 55px -20px rgba(0, 0, 0, .7); }
}
.preview-tip {
  position: absolute; right: 8px; bottom: 8px; display: inline-flex; align-items: center; gap: 5px;
  height: 30px; padding: 0 11px; border-radius: 999px; color: #fff; font-size: 12px; font-weight: 600;
  background: rgba(15, 23, 42, .62); -webkit-backdrop-filter: blur(8px); backdrop-filter: blur(8px);
  opacity: 0; transform: translateY(4px); transition: opacity .18s ease, transform .18s ease;
  pointer-events: none;
}
.preview-tip svg { width: 13px; height: 13px; }
.preview-link:hover .preview-tip, .preview-link:focus-visible .preview-tip { opacity: 1; transform: translateY(0); }
.preview-link:focus-visible { box-shadow: 0 0 0 3px rgba(99, 102, 241, .45); }
.video-wrap { position: relative; z-index: 1; width: 100%; display: flex; justify-content: center; }
.video-wrap video {
  display: block; width: 100%; max-height: 540px; border-radius: 16px; background: #020617;
  box-shadow: 0 22px 55px -22px rgba(15, 23, 42, .5); outline: none;
}
.file-poster {
  position: relative; z-index: 1; width: min(100%, 320px); padding: 34px 24px 28px; text-align: center;
  border-radius: 22px; background: rgba(255, 255, 255, .62); border: 1px solid rgba(255, 255, 255, .8);
  box-shadow: 0 20px 45px -26px rgba(79, 70, 229, .35);
}
@media (prefers-color-scheme: dark) {
  .file-poster { background: rgba(15, 23, 42, .55); border-color: rgba(99, 102, 241, .18); }
}
.poster-glow {
  position: absolute; left: 50%; top: 64px; width: 150px; height: 150px; transform: translate(-50%, -50%);
  border-radius: 50%; background: var(--poster-glow); filter: blur(22px); pointer-events: none;
}
.poster-icon {
  position: relative; width: 92px; height: 92px; margin: 0 auto 16px; border-radius: 26px;
  display: flex; align-items: center; justify-content: center; color: #fff;
  background: linear-gradient(140deg, #6366f1, #8b5cf6 62%, #a855f7);
  box-shadow: 0 18px 36px -14px rgba(99, 102, 241, .62);
}
.poster-icon svg { width: 46px; height: 46px; }
.poster-ext {
  display: inline-flex; align-items: center; height: 24px; padding: 0 10px; border-radius: 999px;
  background: var(--chip-bg); color: var(--chip-text); font-size: 12px; font-weight: 700; letter-spacing: .04em;
}
.poster-label { margin-top: 12px; color: var(--text-2); font-size: 13px; line-height: 1.6; }
.audio-poster audio { width: 100%; margin-top: 18px; display: block; }
.info-pane { padding: 34px 32px 30px; display: flex; flex-direction: column; min-width: 0; }
.file-chips { display: flex; align-items: center; flex-wrap: wrap; gap: 8px; margin-bottom: 14px; }
.type-chip {
  display: inline-flex; align-items: center; gap: 6px; height: 28px; padding: 0 10px;
  border-radius: 999px; background: var(--chip-bg); color: var(--chip-text);
  font-size: 12px; font-weight: 600;
}
.type-chip svg { width: 14px; height: 14px; }
.ext-chip {
  display: inline-flex; align-items: center; height: 28px; padding: 0 9px; border-radius: 8px;
  border: 1px solid var(--line); color: var(--text-2); font-size: 11.5px; font-weight: 700; letter-spacing: .04em;
}
h1 {
  margin: 0; color: var(--text); font-size: 22px; line-height: 1.42; font-weight: 750;
  letter-spacing: .005em; word-break: break-word; overflow-wrap: anywhere;
}
.subline { margin: 10px 0 0; color: var(--text-2); font-size: 13px; line-height: 1.65; }
.actions { margin-top: 24px; display: flex; flex-direction: column; gap: 10px; }
.btn {
  display: inline-flex; align-items: center; justify-content: center; gap: 8px;
  height: 46px; padding: 0 18px; border-radius: 13px; border: 1px solid transparent;
  font-family: inherit; font-size: 14px; font-weight: 650; text-decoration: none; cursor: pointer;
  transition: transform .15s ease, box-shadow .15s ease, background .15s ease, border-color .15s ease, filter .15s ease;
  -webkit-tap-highlight-color: transparent;
}
.btn svg { width: 17px; height: 17px; flex: none; }
.btn-primary {
  background: linear-gradient(135deg, #4f46e5, #6366f1 58%, #7c3aed); color: #fff;
  box-shadow: 0 16px 32px -14px rgba(79, 70, 229, .75);
}
.btn-primary:hover { transform: translateY(-1px); filter: brightness(1.04); box-shadow: 0 20px 38px -14px rgba(79, 70, 229, .82); }
.btn-primary:active { transform: translateY(0); }
.btn-row { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
.btn-ghost {
  background: var(--btn-ghost-bg); border-color: var(--btn-ghost-border); color: var(--btn-ghost-text);
}
.btn-ghost:hover { background: var(--btn-ghost-hover); border-color: rgba(99, 102, 241, .35); }
.btn-ghost.copied { color: #059669; border-color: rgba(16, 185, 129, .45); background: rgba(236, 253, 245, .7); }
@media (prefers-color-scheme: dark) {
  .btn-ghost.copied { background: rgba(16, 185, 129, .14); color: #6ee7b7; }
}
.details { margin-top: 24px; padding-top: 18px; border-top: 1px solid var(--line); display: flex; flex-direction: column; gap: 12px; }
.detail-row { display: flex; align-items: center; justify-content: space-between; gap: 16px; font-size: 13px; }
.detail-label { flex: none; color: var(--muted); }
.detail-value { min-width: 0; color: var(--text-2); font-weight: 550; text-align: right; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.detail-value.mono { font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size: 12px; }
.share-foot {
  margin: 18px 0 0; color: var(--muted); font-size: 12px; text-align: center; line-height: 1.6;
  display: flex; align-items: center; justify-content: center; gap: 6px; flex-wrap: wrap;
}
.share-foot svg { width: 13px; height: 13px; }
#toast {
  position: fixed; left: 50%; top: 18px; z-index: 20; pointer-events: none;
  transform: translateX(-50%) translateY(-8px); opacity: 0;
  padding: 9px 14px; border-radius: 10px; background: rgba(15, 23, 42, .88); color: #f8fafc;
  font-size: 13px; font-weight: 550; box-shadow: 0 12px 32px -12px rgba(15, 23, 42, .5);
  transition: opacity .18s ease, transform .18s ease;
}
#toast.show { opacity: 1; transform: translateX(-50%) translateY(0); }
@media (max-width: 860px) {
  body { padding: 18px 14px 26px; }
  .topbar { margin-bottom: 14px; }
  .share-card { grid-template-columns: 1fr; border-radius: 24px; }
  .preview-pane { min-height: 0; padding: 14px; border-right: 0; border-bottom: 1px solid var(--line); }
  .preview-link { max-height: 420px; }
  .preview-link img { max-height: 400px; border-radius: 14px; }
  .video-wrap video { max-height: 400px; border-radius: 14px; }
  .file-poster { padding: 26px 20px 22px; }
  .poster-icon { width: 76px; height: 76px; border-radius: 22px; margin-bottom: 12px; }
  .poster-icon svg { width: 38px; height: 38px; }
  .info-pane { padding: 22px 20px 24px; }
  h1 { font-size: 19px; }
  .actions { margin-top: 20px; }
  .details { margin-top: 20px; padding-top: 16px; }
  .btn { height: 44px; font-size: 13.5px; }
}
@media (max-width: 380px) {
  .btn-row { grid-template-columns: 1fr; }
  .preview-tip { display: none; }
}
</style>
</head>
<body>
<header class="topbar">
  <a class="brand" href="${safeHome}">${ICONS.cloud}<span>${safeSite}</span></a>
  <span class="top-chip">${ICONS.shield}文件分享</span>
</header>

<main class="share-card">
  <section class="preview-pane" aria-label="文件预览">${previewHtml}</section>
  <section class="info-pane">
    <div class="file-chips">
      <span class="type-chip">${icon}${kindLabel}</span>
      <span class="ext-chip">${safeExt}</span>
    </div>
    <h1>${safeName}</h1>
    <p class="subline">${sizeText} · 上传于 ${dateText}</p>

    <div class="actions">
      <a class="btn btn-primary" href="${safeDownload}">${ICONS.download}下载文件</a>
      <div class="btn-row">
        <button class="btn btn-ghost" id="copyBtn" type="button" data-link="${safeCopy}"><span class="btn-icon">${ICONS.copy}</span><span class="btn-text">复制直链</span></button>
        <a class="btn btn-ghost" href="${safeRaw}" target="_blank" rel="noopener">${ICONS.external}打开原文件</a>
      </div>
    </div>

    <div class="details">
      <div class="detail-row"><span class="detail-label">文件大小</span><span class="detail-value">${sizeText}</span></div>
      <div class="detail-row"><span class="detail-label">文件格式</span><span class="detail-value">${escapeHtml(kindLabel)} · ${safeExt}</span></div>
      <div class="detail-row"><span class="detail-label">上传时间</span><span class="detail-value">${dateText}</span></div>
      <div class="detail-row"><span class="detail-label">文件编号</span><span class="detail-value mono" title="${idText}">${idText}</span></div>
    </div>
  </section>
</main>

<footer class="share-foot">${ICONS.shield}<span>由 ${safeSite} 提供存储与分享服务</span></footer>
<div id="toast" role="status" aria-live="polite"></div>

<script>
(function () {
  var btn = document.getElementById('copyBtn');
  var toast = document.getElementById('toast');
  if (!btn) return;
  var link = btn.getAttribute('data-link') || '';
  var timer = null;
  var iconCopy = ${JSON.stringify(ICONS.copy)};
  var iconCheck = ${JSON.stringify(ICONS.check)};
  function showCopied() {
    btn.classList.add('copied');
    btn.querySelector('.btn-icon').innerHTML = iconCheck;
    btn.querySelector('.btn-text').textContent = '已复制';
    toast.textContent = '直链已复制到剪贴板';
    toast.classList.add('show');
    clearTimeout(timer);
    timer = setTimeout(function () {
      btn.classList.remove('copied');
      btn.querySelector('.btn-icon').innerHTML = iconCopy;
      btn.querySelector('.btn-text').textContent = '复制直链';
      toast.classList.remove('show');
    }, 1800);
  }
  function legacyCopy() {
    var textarea = document.createElement('textarea');
    textarea.value = link;
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.select();
    try { document.execCommand('copy'); } catch (e) {}
    document.body.removeChild(textarea);
    showCopied();
  }
  btn.addEventListener('click', function () {
    if (navigator.clipboard && window.isSecureContext) {
      navigator.clipboard.writeText(link).then(showCopied, legacyCopy);
    } else {
      legacyCopy();
    }
  });
})();
</script>
</body>
</html>`;
}

export function sharePageResponse(request, env, url, fileId, metadata = {}) {
    const siteName = env.SITE_NAME || env.SITE_TITLE || 'Telegraph-Image';
    const fileName = metadata.fileName || fileId;
    const kind = detectKind(fileName);
    const ext = getExtension(fileName);
    const publicId = metadata.shortId || fileId;
    const encodedFileId = encodeURIComponent(fileId);
    const rawUrl = `${url.origin}/file/${encodedFileId}?raw=1`;
    const downloadUrl = `${url.origin}/file/${encodedFileId}?download=1`;
    const copyLink = `${url.origin}/file/${encodeURIComponent(publicId)}`;
    const html = renderSharePage({
        siteName,
        homeUrl: `${url.origin}/`,
        fileName,
        fileSize: metadata.fileSize,
        timestamp: metadata.TimeStamp,
        fileId: publicId,
        kind,
        ext,
        rawUrl,
        downloadUrl,
        copyLink,
        ogImage: kind === 'image' ? rawUrl : null,
    });
    const headers = {
        'Content-Type': 'text/html; charset=UTF-8',
        'Cache-Control': 'no-store, no-cache, must-revalidate',
        'X-Robots-Tag': 'index, follow',
        'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; img-src 'self' data:; media-src 'self'; base-uri 'none'; form-action 'none'",
    };

    return new Response(request.method === 'HEAD' ? null : html, { status: 200, headers });
}
