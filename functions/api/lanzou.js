// Cloudflare Pages Function: /api/lanzou?url=分享链接&pwd=提取码
// 纯自解析：服务端直接请求蓝奏云分享页 -> 计算 acw_sc__v2 -> 解析 iframe/ajax -> 拿最终直链，不依赖第三方解析接口
// 部署：放到项目 functions/api/lanzou.js，重新部署 Pages 即可

const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/148.0.0.0 Safari/537.36";
const CACHE_TTL = 600;
const MAX_TOTAL_MS = 22000;
const HOST_TIMEOUT_MS = 6500;

const LANZOU_BASES = [
  "https://www.lanzoux.com",
  "https://www.lanzoum.com",
  "https://www.lanzouw.com",
  "https://www.lanzouy.com",
  "https://www.lanzoui.com",
  "https://www.lanzouu.com",
  "https://www.lanzouq.com",
  "https://www.lanzouo.com",
  "https://www.lanzoue.com",
  "https://www.lanzouf.com",
  "https://www.lanzouj.com",
  "https://www.lanzoup.com",
  "https://www.lanzouv.com",
  "https://www.lanzouz.com",
  "https://www.lanzouh.com",
  "https://www.lanzoua.com",
  "https://www.lanzn.com",
  "https://w1.lanzn.com",
  "https://wwi.lanzn.com",
  "https://wwa.lanzn.com",
];

const ACW_POS = [15, 35, 29, 24, 33, 16, 1, 38, 10, 9, 19, 31, 40, 27, 22, 23, 25, 13, 6, 11, 39, 18, 20, 8, 14, 21, 32, 26, 2, 30, 7, 4, 17, 5, 3, 28, 34, 37, 12, 36];
const ACW_MASK = "3000176000856006061501533003690027800375";

function corsHeaders(extra) {
  return Object.assign({
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    "Content-Type": "application/json; charset=utf-8",
  }, extra || {});
}
function json(data, status, cacheSeconds) {
  return new Response(JSON.stringify(data), {
    status: status || 200,
    headers: corsHeaders({ "Cache-Control": cacheSeconds ? `public, max-age=${cacheSeconds}` : "no-store" }),
  });
}
function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }

function normalizeShareUrl(raw) {
  let s = String(raw || "").trim();
  if (!s) return "";
  if (!/^https?:\/\//i.test(s)) s = "https://" + s;
  return s;
}
function isLanzouShareUrl(u) {
  try {
    const h = String(new URL(u).hostname).toLowerCase();
    return /(^|\.)(i?lanzou[a-z]{0,3}|lanzn)\./.test(h);
  } catch (e) { return false; }
}
function rebaseShareUrl(shareUrl, base) {
  const u = new URL(shareUrl);
  return base + u.pathname + u.search + u.hash;
}
function calcAcwScV2(arg1) {
  if (!/^[0-9a-f]{40}$/i.test(String(arg1 || ""))) return null;
  let out = new Array(40).fill("");
  for (let j = 0; j < ACW_POS.length; j++) out[j] = arg1[ACW_POS[j] - 1] || "";
  let res = "";
  for (let i = 0; i < 40; i += 2) {
    const a = parseInt(out.slice(i, i + 2).join(""), 16);
    const b = parseInt(ACW_MASK.slice(i, i + 2), 16);
    res += (a ^ b).toString(16).padStart(2, "0");
  }
  return res;
}
function calcAcwFromHtml(html) {
  if (!html || typeof html !== "string") return null;
  const m = html.match(/var\s+arg1=['"]([0-9a-f]{40})['"]/i);
  return m && m[1] ? calcAcwScV2(m[1]) : null;
}
function isChallenge(text) {
  return typeof text === "string" && text.indexOf("acw_sc__v2") !== -1;
}

function getSetCookies(headers) {
  if (!headers) return [];
  if (typeof headers.getSetCookie === "function") {
    try { return headers.getSetCookie() || []; } catch (e) {}
  }
  const raw = headers.get("set-cookie");
  if (!raw) return [];
  return raw.split(/,(?=\s*[^;=\s]+=)/);
}
function createCookieJar() {
  const jars = new Map();
  function jar(origin) {
    let j = jars.get(origin);
    if (!j) { j = new Map(); jars.set(origin, j); }
    return j;
  }
  function merge(origin, headers) {
    const lines = getSetCookies(headers);
    for (const line of lines) {
      const pair = String(line).split(";")[0];
      const idx = pair.indexOf("=");
      if (idx <= 0) continue;
      const name = pair.slice(0, idx).trim();
      const maxAge = /max-age=(-?\d+)/i.exec(line);
      const expires = /expires=([^;]+)/i.exec(line);
      let expired = false;
      if (maxAge && maxAge[1] !== undefined) expired = Number(maxAge[1]) <= 0;
      else if (expires && expires[1]) expired = new Date(expires[1]).getTime() <= Date.now();
      if (expired) jar(origin).delete(name);
      else jar(origin).set(name, pair.slice(idx + 1).trim());
    }
  }
  function header(origin) {
    const j = jar(origin);
    if (!j.size) return "";
    return Array.from(j.entries()).map(function (e) { return e[0] + "=" + e[1]; }).join("; ");
  }
  function set(origin, name, value) { jar(origin).set(name, value); }
  return { merge: merge, header: header, set: set };
}

async function readLimitedText(res, maxBytes) {
  if (!res.body) {
    const t = await res.text();
    return { text: t, tooLarge: t.length > (maxBytes || 300000) };
  }
  const reader = res.body.getReader();
  const chunks = [];
  let total = 0;
  let tooLarge = false;
  const decoder = typeof TextDecoder !== "undefined" ? new TextDecoder() : null;
  while (true) {
    const r = await reader.read();
    if (r.done) break;
    if (r.value) {
      total += r.value.byteLength;
      if (maxBytes && total > maxBytes) {
        tooLarge = true;
        try { await reader.cancel(); } catch (e) {}
        break;
      }
      chunks.push(r.value);
    }
  }
  let text = "";
  if (decoder) {
    for (const c of chunks) text += decoder.decode(c, { stream: true });
    text += decoder.decode();
  } else {
    for (const c of chunks) text += new TextDecoder().decode(c);
  }
  return { text: text, tooLarge: tooLarge };
}

function withTimeoutSignal(ms) {
  const ctl = new AbortController();
  const timer = setTimeout(function () { ctl.abort(); }, ms);
  return { signal: ctl.signal, clear: function () { clearTimeout(timer); } };
}

async function rawRequest(url, opts) {
  opts = opts || {};
  const origin = new URL(url).origin;
  const s = withTimeoutSignal(opts.timeout || HOST_TIMEOUT_MS);
  try {
    const headers = Object.assign({}, opts.headers || {});
    if (opts.jar) {
      const ck = opts.jar.header(origin);
      if (ck) headers.Cookie = ck;
    }
    const res = await fetch(url, {
      method: opts.method || "GET",
      headers: headers,
      body: opts.body,
      redirect: "manual",
      signal: s.signal,
    });
    if (opts.jar) opts.jar.merge(origin, res.headers);
    if (opts.rawResponse) return { res: res, clear: s.clear };
    const loc = res.headers.get("location");
    if (res.status >= 300 && res.status < 400 && loc) {
      try { if (res.body) await res.body.cancel(); } catch (e) {}
      return { status: res.status, headers: res.headers, text: "", location: loc, url: url };
    }
    const read = await readLimitedText(res, opts.maxBytes || 320000);
    return { status: res.status, headers: res.headers, text: read.text, tooLarge: read.tooLarge, location: "", url: url };
  } finally {
    s.clear();
  }
}

async function requestWithAcw(url, opts) {
  let last = null;
  for (let attempt = 0; attempt < 2; attempt++) {
    const r = await rawRequest(url, opts);
    last = r;
    if (isChallenge(r.text)) {
      const v = calcAcwFromHtml(r.text);
      if (v && opts.jar) {
        opts.jar.set(new URL(url).origin, "acw_sc__v2", v);
        continue;
      }
      throw new Error("acw_sc__v2 校验未通过");
    }
    return r;
  }
  return last;
}

async function retryTransient(task, attempts, delayMs) {
  let lastErr = null;
  for (let i = 0; i < (attempts || 2); i++) {
    try {
      const r = await task();
      if (r && (r.status === 408 || r.status === 409 || r.status === 425 || r.status === 429 || r.status >= 500)) {
        if (i + 1 < (attempts || 2)) { await sleep(delayMs || 800); continue; }
        throw new Error("蓝奏云请求失败 HTTP " + r.status);
      }
      return r;
    } catch (e) {
      lastErr = e;
      if (i + 1 >= (attempts || 2)) throw e;
      await sleep(delayMs || 800);
    }
  }
  throw lastErr || new Error("请求失败");
}

function pageHeaders(referer) {
  const h = {
    "User-Agent": UA,
    "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8",
    "Accept-Language": "zh-CN,zh;q=0.9,en-US;q=0.8,en;q=0.7",
  };
  if (referer) h.Referer = referer;
  return h;
}

async function fetchPageWithRedirects(shareUrl, base, jar, deadline) {
  let current = rebaseShareUrl(shareUrl, base);
  for (let hop = 0; hop < 6; hop++) {
    if (Date.now() > deadline) throw new Error("解析超时");
    const r = await requestWithAcw(current, {
      method: "GET",
      headers: pageHeaders(current),
      jar: jar,
      timeout: Math.max(2000, Math.min(HOST_TIMEOUT_MS, deadline - Date.now())),
    });
    if (r.status === 409 || r.status === 429) throw new Error("蓝奏云请求过于频繁，请稍后再试");
    if (r.status >= 400) throw new Error("蓝奏云页面请求失败 HTTP " + r.status);
    if (isChallenge(r.text)) throw new Error("acw_sc__v2 校验未通过");
    if (r.location) {
      current = new URL(r.location, current).href;
      continue;
    }
    return { html: r.text, url: current };
  }
  throw new Error("重定向次数过多");
}

function htmlDecode(s) {
  return String(s || "")
    .replace(/<[^>]*>/g, "")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/g, "'")
    .trim();
}
function extractFileName(html) {
  let m = html.match(/class=["'][^"']*n_box_3fn[^"']*["'][^>]*>([\s\S]*?)<\//i);
  if (m && htmlDecode(m[1])) return htmlDecode(m[1]);
  m = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  if (m) {
    let t = htmlDecode(m[1]).replace(/\s*[-–—]\s*蓝奏云.*$/i, "").replace(/蓝奏云/g, "").trim();
    if (t) return t;
  }
  return "";
}
function extractFileSize(html) {
  let m = html.match(/class=["'][^"']*n_filesize[^"']*["'][^>]*>([\s\S]*?)<\//i);
  if (m) return htmlDecode(m[1]).replace(/^大小[:：]\s*/, "").trim();
  return "";
}
function extractIframeSrc(html) {
  const m = html.match(/<iframe[^>]+src=["']([^"']+)["']/i);
  return m && m[1] ? m[1] : "";
}
function extractSign(code) {
  let inline = code.match(/['"]sign['"]\s*:\s*['"]([^'"]*)['"]/);
  if (inline && inline[1]) return inline[1];
  const varNameMatch = code.match(/['"]sign['"]\s*:\s*([A-Za-z_$][\w$]*)\s*,/);
  if (!varNameMatch) return null;
  const name = varNameMatch[1];
  const re = new RegExp("(?:var\\s+)?" + name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "\\s*=\\s*['\"]([^'\"]*)['\"]", "g");
  let m, val = null;
  while ((m = re.exec(code)) !== null) { if (m[1]) val = m[1]; }
  return val;
}
function extractAjaxFileInfo(code) {
  const re = /url\s*:\s*['"]((?:https?:\/\/[^'"]*?)?(\/ajax[a-z]*\.php\?file=))(\d+)/g;
  let m, result = null;
  while ((m = re.exec(code)) !== null) {
    const prefix = code.slice(Math.max(0, m.index - 2), m.index);
    if (prefix.indexOf("//") !== -1) continue;
    if (m[1] && m[3]) result = { path: m[1], fileId: m[3] };
  }
  if (result) return result;
  const varRe = /[A-Za-z_$][\w$]*\s*=\s*['"]((?:https?:\/\/[^'"]*?)?(\/ajax[a-z]*\.php\?file=))(\d+)['"]/g;
  while ((m = varRe.exec(code)) !== null) {
    const prefix = code.slice(Math.max(0, m.index - 2), m.index);
    if (prefix.indexOf("//") !== -1) continue;
    if (m[1] && m[3]) return { path: m[1], fileId: m[3] };
  }
  return null;
}
function matchOne(text, re) {
  const m = text.match(re);
  return m && m[1] != null ? m[1] : null;
}
function stripPidParam(url) {
  const qi = url.indexOf("?");
  if (qi === -1) return url;
  const query = url.slice(qi + 1).split("&").filter(function (p) { return !/^pid=/.test(p); }).join("&");
  return query ? url.slice(0, qi) + "?" + query : url.slice(0, qi);
}

async function postAjax(url, referer, origin, jar, payload, deadline) {
  const body = new URLSearchParams();
  for (const k of Object.keys(payload)) body.append(k, String(payload[k]));
  const r = await retryTransient(async function () {
    return requestWithAcw(url, {
      method: "POST",
      headers: Object.assign({}, pageHeaders(referer), {
        "Content-Type": "application/x-www-form-urlencoded",
        "Accept": "application/json, text/javascript, */*",
        "Origin": origin,
        "X-Requested-With": "XMLHttpRequest",
      }),
      body: body.toString(),
      jar: jar,
      timeout: Math.max(2500, Math.min(HOST_TIMEOUT_MS, deadline - Date.now())),
      maxBytes: 128000,
    });
  }, 2, 700);
  if (r.status === 409 || r.status === 429) throw new Error("蓝奏云请求过于频繁，请稍后再试");
  if (r.status >= 400) throw new Error("蓝奏云接口请求失败 HTTP " + r.status);
  let j = null;
  try { j = JSON.parse(r.text); } catch (e) {}
  if (!j) throw new Error("蓝奏云接口返回异常");
  return j;
}

async function resolveDirectUrl(jumpUrl, deadline) {
  const headers = {
    "User-Agent": UA,
    "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8,application/signed-exchange;v=b3;q=0.7",
    "Accept-Language": "zh-CN,zh;q=0.9,en-US;q=0.8,en;q=0.7",
    "Cache-Control": "max-age=0",
    "Upgrade-Insecure-Requests": "1",
    "X-Requested-With": "mark.via",
  };
  let cookie = "";
  for (let attempt = 0; attempt < 3; attempt++) {
    if (Date.now() > deadline) break;
    const s = withTimeoutSignal(Math.max(2500, Math.min(8000, deadline - Date.now())));
    let res;
    try {
      const h = Object.assign({}, headers);
      if (cookie) h.Cookie = cookie;
      res = await fetch(jumpUrl, { method: "GET", headers: h, redirect: "manual", signal: s.signal });
    } catch (e) {
      s.clear();
      return "";
    }
    s.clear();
    const loc = res.headers.get("location");
    if (res.status >= 300 && res.status < 400 && loc) {
      try { if (res.body) await res.body.cancel(); } catch (e) {}
      return new URL(loc, jumpUrl).href;
    }
    const read = await readLimitedText(res, 65536);
    if (read.tooLarge) return ""; // 返回的是文件本体，直接回退跳转链接
    const v = calcAcwFromHtml(read.text);
    if (!v) return "";
    if (/acw_sc__v2=/.test(cookie)) cookie = cookie.replace(/acw_sc__v2=[^;]+/, "acw_sc__v2=" + v);
    else cookie = (cookie ? cookie + "; " : "") + "acw_sc__v2=" + v;
  }
  return "";
}

async function parseWithBase(shareUrl, pwd, base, deadline) {
  const jar = createCookieJar();
  const page = await fetchPageWithRedirects(shareUrl, base, jar, deadline);
  const html = page.html || "";
  if (!html) throw new Error("页面无内容");
  if (html.includes("文件取消分享了")) throw new Error("文件取消分享了");
  const origin = new URL(page.url).origin;
  const fileSize = extractFileSize(html);
  let postResult = null;
  let fileName = "";

  if (html.includes("function down_p()")) {
    if (!pwd) throw new Error("请输入分享密码");
    const clean = html.replace(/\/\*[\s\S]*?\*\//g, "");
    const sign = extractSign(clean);
    const info = extractAjaxFileInfo(clean);
    if (!sign || !info) throw new Error("获取文件标识失败");
    const postUrl = new URL(info.path + info.fileId, origin).href;
    postResult = await postAjax(postUrl, page.url, origin, jar, {
      action: "downprocess", sign: sign, p: pwd, kd: 1,
    }, deadline);
    if (Number(postResult.zt) !== 1) throw new Error(postResult.inf || "解析失败");
    fileName = postResult.inf || extractFileName(html);
  } else {
    const iframeSrc = extractIframeSrc(html);
    if (!iframeSrc) throw new Error("无法解析下载页面");
    const iframeUrl = new URL(iframeSrc, page.url).href;
    const iframeRes = await retryTransient(async function () {
      return requestWithAcw(iframeUrl, {
        method: "GET",
        headers: pageHeaders(page.url),
        jar: jar,
        timeout: Math.max(2500, Math.min(HOST_TIMEOUT_MS, deadline - Date.now())),
        maxBytes: 320000,
      });
    }, 2, 800);
    if (iframeRes.status >= 400) throw new Error("下载页面请求失败 HTTP " + iframeRes.status);
    const iframeHtml = iframeRes.text || "";
    const ajaxdata = matchOne(iframeHtml, /ajaxdata\s*=\s*['"](.*?)['"]/);
    const wpSign = matchOne(iframeHtml, /wp_sign\s*=\s*['"](.*?)['"]/);
    const info = extractAjaxFileInfo(iframeHtml);
    if (!ajaxdata || !wpSign || !info) throw new Error("获取文件标识失败");
    const postUrl = new URL(info.path + info.fileId, origin).href;
    postResult = await postAjax(postUrl, iframeUrl, origin, jar, {
      action: "downprocess", websignkey: ajaxdata, signs: ajaxdata, sign: wpSign,
      websign: "", kd: 1, ves: 1,
    }, deadline);
    if (Number(postResult.zt) !== 1) throw new Error(postResult.inf || "解析失败");
    fileName = extractFileName(html);
  }

  if (!postResult.dom || !postResult.url) throw new Error("解析失败");
  const jumpUrl = String(postResult.dom).replace(/\/$/, "") + "/file/" + postResult.url;
  let direct = "";
  try { direct = await resolveDirectUrl(jumpUrl, deadline); } catch (e) {}
  const finalUrl = stripPidParam(direct || jumpUrl);
  return {
    url: finalUrl,
    jumpUrl: jumpUrl,
    name: fileName || extractFileName(html) || "蓝奏云文件",
    filesize: fileSize,
  };
}

function parseLanzou(shareUrl, pwd) {
  const deadline = Date.now() + MAX_TOTAL_MS;
  let originalOrigin = "";
  try { originalOrigin = new URL(shareUrl).origin; } catch (e) {}
  const bases = [];
  // 原域名可能正好是拥堵/503 的节点，放到候选里一起竞争；常用镜像优先
  const FAST_BASES = ["https://www.lanzouy.com", "https://www.lanzoum.com", "https://www.lanzoux.com", "https://www.lanzouw.com", "https://www.lanzoui.com", "https://www.lanzouq.com", "https://www.lanzouo.com"];
  for (const b of FAST_BASES) if (bases.indexOf(b) === -1) bases.push(b);
  for (const b of LANZOU_BASES) if (bases.indexOf(b) === -1) bases.push(b);
  if (originalOrigin && /lanzou|lanzo[a-z]*|lanzn/i.test(originalOrigin) && bases.indexOf(originalOrigin) === -1) bases.push(originalOrigin);
  let lastMsg = "";
  let idx = 0;
  return new Promise(function (resolve, reject) {
    let done = false, active = 0, launched = 0, cancelHits = 0;
    function finishErr(msg, fatal) {
      if (done) return;
      if (fatal) { done = true; reject(new Error(msg)); return; }
      if (active === 0 && idx >= bases.length) { done = true; reject(new Error(msg || "解析失败")); }
    }
    function launch() {
      if (done) return;
      if (idx >= bases.length || Date.now() > deadline - 1200) { finishErr(lastMsg, false); return; }
      const base = bases[idx++];
      active++; launched++;
      let settled = false;
      // 首条线路 1 秒内没回来就同时启动下一条镜像做“对冲”，避免某个节点慢/503 拖到几秒
      const hedge = setTimeout(function () { if (!done && !settled) launch(); }, 1000);
      parseWithBase(shareUrl, pwd, base, deadline).then(function (r) {
        settled = true; clearTimeout(hedge); active--;
        if (done) return;
        done = true; resolve(r);
      }).catch(function (e) {
        settled = true; clearTimeout(hedge); active--;
        if (done) return;
        const msg = e && e.message ? e.message : String(e);
        lastMsg = msg || lastMsg;
        if (/分享密码|提取码错误|密码错误|密码不正确/.test(msg)) {
          done = true; reject(new Error(msg)); return;
        }
        // 单个镜像偶尔会返回带缓存的“文件取消分享了”，不立刻下结论：再换一条确认，两条都说取消才判定失效
        if (/文件取消分享|来晚啦/.test(msg)) {
          cancelHits++;
          if (cancelHits >= 2) { done = true; reject(new Error("文件取消分享了")); return; }
          if (idx < bases.length && Date.now() <= deadline - 1200) { launch(); return; }
          finishErr(lastMsg, false); return;
        }
        if (idx < bases.length && Date.now() <= deadline - 1200) launch();
        else finishErr(lastMsg, false);
      });
    }
    launch();
  });
}

const MEM_CACHE = new Map();
function memCacheGet(k) {
  const e = MEM_CACHE.get(k);
  if (!e) return null;
  if (e.exp < Date.now()) { MEM_CACHE.delete(k); return null; }
  return e.payload;
}
function memCacheSet(k, payload) {
  if (MEM_CACHE.size >= 200) {
    const first = MEM_CACHE.keys().next();
    if (first && !first.done) MEM_CACHE.delete(first.value);
  }
  MEM_CACHE.set(k, { payload: payload, exp: Date.now() + CACHE_TTL * 1000 });
}

export async function onRequestOptions() {
  return new Response(null, { status: 204, headers: corsHeaders() });
}

export async function onRequestGet(context) {
  const { request } = context;
  const u = new URL(request.url);
  const shareUrl = normalizeShareUrl(u.searchParams.get("url"));
  const pwd = String(u.searchParams.get("pwd") || "").trim();
  if (!shareUrl) return json({ code: 400, msg: "缺少 url 参数", success: false, data: null }, 400);
  if (!isLanzouShareUrl(shareUrl)) return json({ code: 400, msg: "只支持蓝奏云分享链接", success: false, data: null }, 400);

  const cacheUrl = "https://lzy-cache.internal/api/lanzou?url=" + encodeURIComponent(shareUrl) + (pwd ? "&pwd=" + encodeURIComponent(pwd) : "");
  const memHit = memCacheGet(cacheUrl);
  if (memHit) {
    return json(memHit, 200, CACHE_TTL);
  }
  const cacheKey = new Request(cacheUrl, { method: "GET" });
  const cache = (typeof caches !== "undefined" && caches && caches.default) ? caches.default : null;
  if (cache) {
    try {
      const hit = await cache.match(cacheKey);
      if (hit) {
        // 把边缘缓存里的结果同步一份到当前隔离实例内存，下一次直接命中
        try { const j = await hit.clone().json(); if (j && j.code === 200) memCacheSet(cacheUrl, j); } catch (e) {}
        return hit;
      }
    } catch (e) {}
  }

  let result;
  try {
    result = await parseLanzou(shareUrl, pwd);
  } catch (e) {
    return json({ code: 502, msg: (e && e.message) || "解析失败", success: false, data: null }, 200);
  }

  const payload = {
    code: 200,
    msg: "success",
    success: true,
    name: result.name || "",
    downurl: result.url,
    url: result.url,
    data: {
      directLink: result.url,
      fileInfo: { fileName: result.name || "", filesize: result.filesize || "" },
    },
  };
  memCacheSet(cacheUrl, payload);
  const resp = json(payload, 200, CACHE_TTL);
  if (cache) {
    try { await cache.put(cacheKey, resp.clone()); } catch (e) {}
  }
  return resp;
}

export async function onRequest(context) {
  if (context.request.method === "OPTIONS") return onRequestOptions();
  if (context.request.method === "HEAD") {
    const r = await onRequestGet(context);
    return new Response(null, { status: r.status, headers: r.headers });
  }
  if (context.request.method !== "GET") {
    return json({ code: 405, msg: "只支持 GET", success: false, data: null }, 405);
  }
  return onRequestGet(context);
}
