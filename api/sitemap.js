'use strict';
/* sitemap.xml ديناميكي: الصفحات الأساسية + مباريات أمس/اليوم/غدًا + الأخبار + الدوريات (كله من مصادر الموقع الحقيقية). */
const L = require('./_lib.js');
const seo = require('./seo.js');
const { SITE, esc } = L;

const url = (loc, lastmod, freq, prio) => `  <url><loc>${esc(loc)}</loc>${lastmod ? `<lastmod>${lastmod}</lastmod>` : ''}<changefreq>${freq}</changefreq><priority>${prio}</priority></url>`;
const iso = (d) => { const t = new Date(d); return Number.isNaN(t.getTime()) ? null : t.toISOString(); };

module.exports = async (req, res) => {
  const now = new Date().toISOString();
  const out = [];
  const seen = new Set();
  const add = (loc, lm, f, p) => { if (seen.has(loc)) return; seen.add(loc); out.push(url(loc, lm, f, p)); };

  /* الصفحات الأساسية */
  add(`${SITE}/`, now, 'hourly', '1.0');
  add(`${SITE}/live`, now, 'hourly', '0.9');
  add(`${SITE}/news.html`, now, 'daily', '0.8');
  add(`${SITE}/leagues.html`, now, 'daily', '0.8');
  add(`${SITE}/transfers.html`, now, 'daily', '0.7');
  add(`${SITE}/predictions.html`, now, 'daily', '0.7');
  add(`${SITE}/movie.html`, now, 'weekly', '0.6');
  add(`${SITE}/store.html`, now, 'weekly', '0.5');
  add(`${SITE}/about.html`, now, 'monthly', '0.3');

  /* الدوريات */
  for (const m of seo.leagues().values()) add(`${SITE}/league/${m.id}`, now, 'daily', '0.7');

  /* مباريات أمس واليوم وغدًا */
  const days = await Promise.all([-1, 0, 1].map((o) => L.fixturesOf(L.dayStr(o)).catch(() => [])));
  for (const list of days) {
    for (const f of list) {
      if (!f || !/^\d{1,12}$/.test(String(f.fixture_id)) || !f.home_team || !f.away_team) continue;
      const live = f.status === 'live'; const fin = f.status === 'finished';
      const lm = fin ? (iso(f.kickoff) || now) : now;
      add(`${SITE}/match/${f.fixture_id}`, lm, 'hourly', live ? '0.9' : fin ? '0.6' : '0.8');
    }
  }

  /* الأخبار المنشورة */
  try {
    let rows; try { rows = await L.rest('news', 'is_published=eq.true&select=id,created_at&order=created_at.desc&limit=1000'); } catch { rows = []; }
    for (const n of rows) { if (!/^[A-Za-z0-9_-]{1,64}$/.test(String(n.id))) continue; const age = Date.now() - new Date(n.created_at).getTime(); add(`${SITE}/article/${n.id}`, iso(n.created_at), age < 7 * 864e5 ? 'daily' : 'monthly', age < 2 * 864e5 ? '0.8' : '0.6'); }
  } catch { /* الأخبار اختيارية */ }

  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${out.join('\n')}\n</urlset>\n`;
  res.statusCode = 200;
  res.setHeader('Content-Type', 'application/xml; charset=utf-8');
  res.setHeader('Cache-Control', 'public, max-age=0, s-maxage=3600, stale-while-revalidate=86400');
  res.end(xml);
};
