// Friendly 404 page shown when a file was deleted, blocked, or no longer exists.
// Returned inline by /file/[id] so shared links always land on a readable page
// (including links embedded from chat apps that do not render JSON/plain 404s).

function escapeHtml(value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, ch => ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;',
    }[ch]));
}

function renderUnavailablePage(siteName, homeUrl) {
    const safeName = escapeHtml(siteName);
    const safeHome = escapeHtml(homeUrl);

    return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<meta name="theme-color" content="#f8fafc">
<title>404 - 当前文件可能已被删除或限制访问</title>
<style>
:root {
  color-scheme: light dark;
  --bg: #f8fafc;
  --text: #0f172a;
  --text-2: #64748b;
  --muted: #94a3b8;
  --card: rgba(255, 255, 255, .82);
  --card-border: rgba(255, 255, 255, .95);
  --accent: #4f46e5;
  --accent-2: #8b5cf6;
  --btn-text: #ffffff;
  --shadow: 0 28px 80px -28px rgba(79, 70, 229, .3);
}
@media (prefers-color-scheme: dark) {
  :root {
    --bg: #0b1120;
    --text: #e2e8f0;
    --text-2: #94a3b8;
    --muted: #64748b;
    --card: rgba(17, 25, 46, .78);
    --card-border: rgba(99, 102, 241, .18);
    --shadow: 0 28px 80px -24px rgba(0, 0, 0, .6);
  }
}
* { box-sizing: border-box; }
html, body { min-height: 100%; }
body {
  margin: 0; padding: 28px 20px;
  min-height: 100vh; display: flex; flex-direction: column; align-items: center; justify-content: center;
  color: var(--text);
  font-family: -apple-system, BlinkMacSystemFont, "SF Pro Text", "Segoe UI", "PingFang SC",
    "HarmonyOS Sans SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif;
  -webkit-font-smoothing: antialiased;
  background:
    radial-gradient(900px 520px at 12% -8%, rgba(224, 231, 255, .95), transparent 62%),
    radial-gradient(820px 520px at 100% 105%, rgba(250, 232, 255, .95), transparent 58%),
    radial-gradient(640px 420px at 88% 10%, rgba(224, 242, 254, .7), transparent 60%),
    var(--bg);
}
@media (prefers-color-scheme: dark) {
  body {
    background:
      radial-gradient(900px 520px at 12% -8%, rgba(67, 56, 202, .24), transparent 62%),
      radial-gradient(820px 520px at 100% 105%, rgba(147, 51, 234, .16), transparent 58%),
      var(--bg);
  }
}
.brand {
  display: inline-flex; align-items: center; gap: 8px; margin-bottom: 22px;
  color: var(--text); font-size: 15px; font-weight: 650; letter-spacing: .01em;
}
.brand svg { width: 22px; height: 22px; color: var(--accent); }
.card {
  width: min(100%, 520px); padding: 40px 36px 36px; text-align: center;
  background: var(--card); border: 1px solid var(--card-border); border-radius: 28px;
  box-shadow: var(--shadow);
  -webkit-backdrop-filter: blur(18px); backdrop-filter: blur(18px);
}
.art { width: 148px; height: 148px; margin: 0 auto 8px; }
.art svg { display: block; width: 100%; height: 100%; }
.code {
  margin: 2px 0 10px; font-size: 76px; line-height: 1; font-weight: 800; letter-spacing: -.05em;
  background: linear-gradient(135deg, #4f46e5 8%, #7c3aed 52%, #db2777 100%);
  -webkit-background-clip: text; background-clip: text; color: transparent;
}
h1 { margin: 0; font-size: 20px; line-height: 1.5; font-weight: 700; letter-spacing: .01em; color: var(--text); }
.desc { margin: 12px auto 0; max-width: 360px; font-size: 13.5px; line-height: 1.75; color: var(--text-2); }
.actions { margin-top: 26px; display: flex; justify-content: center; }
.btn {
  display: inline-flex; align-items: center; justify-content: center; gap: 7px;
  height: 42px; padding: 0 22px; border-radius: 12px; border: 0;
  background: linear-gradient(135deg, #4f46e5, #6366f1); color: var(--btn-text);
  font-size: 14px; font-weight: 600; text-decoration: none;
  box-shadow: 0 12px 26px -12px rgba(79, 70, 229, .75);
  transition: transform .15s ease, box-shadow .15s ease, filter .15s ease;
}
.btn:hover { transform: translateY(-1px); filter: brightness(1.05); box-shadow: 0 16px 30px -12px rgba(79, 70, 229, .8); }
.btn svg { width: 16px; height: 16px; }
@media (max-width: 480px) {
  body { padding: 20px 16px; }
  .brand { margin-bottom: 16px; }
  .card { padding: 30px 22px 28px; border-radius: 24px; }
  .art { width: 124px; height: 124px; }
  .code { font-size: 64px; }
  h1 { font-size: 18px; }
  .desc { font-size: 13px; }
}
</style>
</head>
<body>
<div class="brand">
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7.5 18.5h9.2a4.3 4.3 0 0 0 .7-8.55A5.8 5.8 0 0 0 6.6 8.7a4.9 4.9 0 0 0 .9 9.8z"/></svg>
  <span>${safeName}</span>
</div>
<main class="card">
  <div class="art" aria-hidden="true">
    <svg viewBox="0 0 160 160" fill="none" xmlns="http://www.w3.org/2000/svg">
      <ellipse cx="80" cy="140" rx="54" ry="8" fill="#c7d2fe" opacity=".45"/>
      <rect x="20" y="26" width="120" height="96" rx="22" fill="#eef2ff" stroke="#c7d2fe" stroke-width="2"/>
      <circle cx="52" cy="56" r="9" fill="#c7d2fe"/>
      <path d="M33 105l30-26a8 8 0 0 1 10.2 0l17 14.6 13.6-10.6a8 8 0 0 1 9.8 0L127 94" stroke="#a5b4fc" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M82 27l-9 24 16 13-11 20 8 24" stroke="#ffffff" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" opacity=".92"/>
      <circle cx="118" cy="112" r="25" fill="#4f46e5" stroke="#f8fafc" stroke-width="5"/>
      <rect x="108" y="109" width="20" height="16" rx="4" fill="#ffffff"/>
      <path d="M112.5 109v-4a5.5 5.5 0 0 1 11 0v4" stroke="#ffffff" stroke-width="3" stroke-linecap="round"/>
      <circle cx="118" cy="117" r="2.2" fill="#4f46e5"/>
    </svg>
  </div>
  <div class="code">404</div>
  <h1>当前文件可能已被删除或限制访问</h1>
  <p class="desc">文件不存在、已被删除，或已被限制访问。<br>如果你是分享者，可以返回首页重新上传文件。</p>
  <div class="actions">
    <a class="btn" href="${safeHome}">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3.5 10.5L12 4l8.5 6.5M5.5 9.5V19a1 1 0 0 0 1 1h11a1 1 0 0 0 1-1V9.5"/></svg>
      返回首页
    </a>
  </div>
</main>
</body>
</html>`;
}

export function unavailableResponse(request, env, url, status = 404) {
    const siteName = env.SITE_NAME || env.SITE_TITLE || 'Telegraph-Image';
    const html = renderUnavailablePage(siteName, `${url.origin}/`);
    const headers = {
        'Content-Type': 'text/html; charset=UTF-8',
        'Cache-Control': 'no-store, no-cache, must-revalidate',
        'X-Robots-Tag': 'noindex, nofollow',
        'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'; img-src 'self' data:; base-uri 'none'; form-action 'none'",
    };

    return new Response(request.method === 'HEAD' ? null : html, { status, headers });
}

