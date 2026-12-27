'use strict';
/* يلا رياضة — أدوات مشتركة لدوال الـSEO (تشتغل على Vercel Serverless).
   كل البيانات حقيقية من نفس مصادر الموقع (دالة Supabase sports-data وجدول news). مفيش بيانات مخترعة. */
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const SITE = (process.env.SITE_URL || 'https://yalla-riyada-embd.vercel.app').replace(/\/+$/, '');
const BRAND = 'يلا رياضة';
const ROOT = process.cwd();

/* ---------- إعدادات Supabase (من supabase-config.js أو متغيرات البيئة) ---------- */
let cfg = null;
const config = () => {
  if (cfg) return cfg;
  let url = process.env.SUPABASE_URL || ''; let key = process.env.SUPABASE_PUBLISHABLE_KEY || '';
  if (!url || !key) {
    try {
      const s = fs.readFileSync(path.join(ROOT, 'supabase-config.js'), 'utf8');
      url = url || (s.match(/YR_SUPABASE_URL\s*=\s*['"]([^'"]+)['"]/) || [])[1] || '';
      key = key || (s.match(/YR_SUPABASE_PUBLISHABLE_KEY\s*=\s*['"]([^'"]+)['"]/) || [])[1] || '';
    } catch { /* نكمل بدون بيانات */ }
  }
  cfg = { url: url.replace(/\/+$/, ''), key };
  return cfg;
};

/* ---------- كاش بسيط داخل الدالة (فوق كاش شبكة Vercel) ---------- */
const mem = new Map();
const cached = async (k, ttl, fn) => {
  const h = mem.get(k);
  if (h && Date.now() - h.t < ttl) return h.v;
  try { const v = await fn(); mem.set(k, { t: Date.now(), v }); return v; } catch (e) { if (h) return h.v; throw e; }
};

const withTimeout = (ms) => { const c = new AbortController(); const t = setTimeout(() => c.abort(), ms); return { signal: c.signal, done: () => clearTimeout(t) }; };

const fnCall = async (name, body, ms = 9000) => {
  const { url, key } = config(); if (!url || !key) throw new Error('no-config');
  const to = withTimeout(ms);
  try {
    const r = await fetch(`${url}/functions/v1/${name}`, { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: key, Authorization: `Bearer ${key}` }, body: JSON.stringify(body), signal: to.signal });
    const j = await r.json().catch(() => null);
    if (!r.ok || !j || j.error) throw new Error((j && j.error) || `http-${r.status}`);
    return j;
  } finally { to.done(); }
};


/* المباريات اللي ليها بث في الموقع (RPC عام للزائر). لو فشل الطلب نرجّع null: ما نقولش «بث» من غير تأكيد. */
const streamIds = (ids) => cached('st:' + ids.slice(0, 80).join(','), 120e3, async () => {
  const { url, key } = config(); if (!url || !key || !ids.length) return null;
  const to = withTimeout(6000);
  try {
    const r = await fetch(`${url}/rest/v1/rpc/stream_fixture_ids`, { method: 'POST', headers: { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ p_ids: ids }), signal: to.signal });
    if (!r.ok) return null; const j = await r.json(); return Array.isArray(j) ? j.map(Number) : null;
  } catch { return null; } finally { to.done(); }
});

const rest = async (table, query, ms = 8000) => {
  const { url, key } = config(); if (!url || !key) throw new Error('no-config');
  const to = withTimeout(ms);
  try {
    const r = await fetch(`${url}/rest/v1/${table}?${query}`, { headers: { apikey: key, Authorization: `Bearer ${key}`, Accept: 'application/json' }, signal: to.signal });
    if (!r.ok) throw new Error(`http-${r.status}`);
    return await r.json();
  } finally { to.done(); }
};

/* ---------- التاريخ بتوقيت القاهرة ---------- */
const cairoYMD = (d) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Cairo', year: 'numeric', month: '2-digit', day: '2-digit' }).format(d);
const dayStr = (off = 0) => { const [y, m, d] = cairoYMD(new Date()).split('-').map(Number); return new Date(Date.UTC(y, m - 1, d + off)).toISOString().slice(0, 10); };
const arDate = (v) => new Date(v).toLocaleDateString('ar-EG-u-nu-latn', { timeZone: 'Africa/Cairo', weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
const arTime = (v) => new Date(v).toLocaleTimeString('ar-EG-u-nu-latn', { timeZone: 'Africa/Cairo', hour: '2-digit', minute: '2-digit' });

/* ---------- ترجمة أسماء الفرق: نفس ملف الموقع names-ar.js يتشغّل هنا في sandbox ---------- */
let namesApi = null;
const names = () => {
  if (namesApi) return namesApi;
  namesApi = { team: (n) => n, league: (n) => n };
  try {
    const src = fs.readFileSync(path.join(ROOT, 'names-ar.js'), 'utf8');
    const noop = () => {};
    const win = { addEventListener: noop, removeEventListener: noop, yrSupabase: null, location: { pathname: '' } };
    const ctx = { window: win, document: { addEventListener: noop, querySelector: () => null, getElementById: () => null, readyState: 'complete' }, localStorage: { getItem: () => null, setItem: noop }, sessionStorage: { getItem: () => null, setItem: noop }, location: { pathname: '' }, console: { log: noop, warn: noop, error: noop }, setTimeout: noop, clearTimeout: noop, Promise, Map, Set, Array, Object, String, JSON, RegExp, Math, Number };
    vm.runInNewContext(src, ctx, { timeout: 2000 });
    if (win.YR_NAMES && typeof win.YR_NAMES.team === 'function') namesApi = { team: (n) => { try { return win.YR_NAMES.team(n) || n; } catch { return n; } }, league: (n) => { try { return (win.YR_NAMES.league && win.YR_NAMES.league(n)) || n; } catch { return n; } } };
  } catch { /* نعرض الاسم زي ما جه */ }
  return namesApi;
};
const tn = (n) => names().team(String(n || ''));
const ln = (n) => names().league(String(n || ''));

/* ---------- المباريات ---------- */
const fixturesOf = (date) => cached('fx:' + date, 5 * 60e3, async () => { const j = await fnCall('sports-data', { action: 'fixtures', sport: 'football', date }); return Array.isArray(j.fixtures) ? j.fixtures : []; });

const findFixture = async (id, dayHint) => {
  const days = [...new Set([Number.isFinite(dayHint) ? dayHint : 0, 0, -1, 1])];
  for (const d of days) {
    try { const f = (await fixturesOf(dayStr(d))).find((x) => String(x.fixture_id) === String(id)); if (f) return f; } catch { /* نجرّب اليوم اللي بعده */ }
  }
  try { /* مباراة محفوظة من لوحة التحكم */
    const rows = await rest('fixture_overrides', `fixture_id=eq.${Number(id)}&select=snapshot&limit=1`);
    if (rows[0] && rows[0].snapshot) return rows[0].snapshot;
  } catch { /* اختياري */ }
  return null;
};

/* ---------- HTML helpers ---------- */
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const jsonLd = (o) => `<script type="application/ld+json">${JSON.stringify(o).replace(/</g, '\\u003c')}</script>`;
const httpsUrl = (u) => { try { const x = new URL(u); return x.protocol === 'https:' ? x.href : ''; } catch { return ''; } };
const clip = (s, n) => { s = String(s || '').replace(/\s+/g, ' ').trim(); return s.length <= n ? s : s.slice(0, n - 1).replace(/\s+\S*$/, '') + '…'; };

const shellCache = new Map();
const shell = async (file, req) => {
  if (shellCache.has(file)) return shellCache.get(file);
  let html = '';
  try { html = fs.readFileSync(path.join(ROOT, file), 'utf8'); } catch { /* نجرّب من الاستضافة نفسها */ }
  if (!html) {
    const host = (req && req.headers && (req.headers['x-forwarded-host'] || req.headers.host)) || SITE.replace(/^https?:\/\//, '');
    const to = withTimeout(8000);
    try { const r = await fetch(`https://${host}/${file}`, { signal: to.signal }); if (r.ok) html = await r.text(); } finally { to.done(); }
  }
  if (html) shellCache.set(file, html);
  return html;
};

/* يستبدل وسوم الرأس (title/description/canonical/OG/Twitter) ويضيف JSON-LD، ويضبط <base> لأن الرابط النظيف بيبقى في مسار فرعي */
const setHead = (html, o) => {
  let h = html;
  const strip = [/<title>[\s\S]*?<\/title>/i, /<meta\s+name="description"[^>]*>/i, /<link\s+rel="canonical"[^>]*>/i, /<meta\s+property="og:(title|description|url|image|type)"[^>]*>/gi, /<meta\s+name="twitter:[^"]*"[^>]*>/gi, /<meta\s+name="robots"[^>]*>/i];
  strip.forEach((re) => { h = h.replace(re, ''); });
  const img = o.image || `${SITE}/og-image.png`;
  const tags = [
    o.base ? '<base href="/">' : '',
    o.script ? `<script>${o.script}</script>` : '',
    `<title>${esc(o.title)}</title>`,
    `<meta name="description" content="${esc(o.desc)}">`,
    `<link rel="canonical" href="${esc(o.canonical)}">`,
    o.noindex ? '<meta name="robots" content="noindex,follow">' : '<meta name="robots" content="index,follow,max-image-preview:large">',
    `<meta property="og:type" content="${o.ogType || 'website'}">`,
    `<meta property="og:title" content="${esc(o.title)}">`,
    `<meta property="og:description" content="${esc(o.desc)}">`,
    `<meta property="og:url" content="${esc(o.canonical)}">`,
    `<meta property="og:image" content="${esc(img)}">`,
    '<meta property="og:locale" content="ar_AR">',
    '<meta name="twitter:card" content="summary_large_image">',
    `<meta name="twitter:title" content="${esc(o.title)}">`,
    `<meta name="twitter:description" content="${esc(o.desc)}">`,
    `<meta name="twitter:image" content="${esc(img)}">`,
    ...(o.ld || []).map(jsonLd),
  ].filter(Boolean).join('\n  ');
  /* <base> و replaceState لازم يسبقوا أي رابط نسبي: نحطهم بعد <meta charset> مباشرة */
  if (/<meta\s+charset=[^>]*>/i.test(h)) return h.replace(/<meta\s+charset=[^>]*>/i, (m) => m + '\n  ' + tags);
  return h.replace(/<head>/i, '<head>\n  ' + tags);
};

const send = (res, status, body, type, cacheCtl) => {
  res.statusCode = status;
  res.setHeader('Content-Type', type || 'text/html; charset=utf-8');
  res.setHeader('Cache-Control', cacheCtl || 'public, max-age=0, s-maxage=300, stale-while-revalidate=900');
  res.end(body);
};

module.exports = { streamIds, SITE, BRAND, config, cached, fnCall, rest, dayStr, arDate, arTime, tn, ln, fixturesOf, findFixture, esc, jsonLd, httpsUrl, clip, shell, setHead, send, cairoYMD };
