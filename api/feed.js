'use strict';
/* تغذيات الأخبار لمحركات البحث والقرّاء: sitemap أخبار (Google News) + RSS + JSON Feed — كلها من جدول الأخبار الحقيقي (is_published) بدون أي بيانات مصطنعة. */
const L = require('./_lib.js');
const { SITE, BRAND, esc, clip } = L;

const plain = (md) => String(md || '').replace(/!\[[^\]]*\]\([^)]*\)/g, ' ').replace(/\[([^\]]+)\]\([^)]*\)/g, '$1').replace(/<[^>]+>/g, ' ').replace(/^[#>\-*\s|]+/gm, '').replace(/[*_`~]/g, '').replace(/\s+/g, ' ').trim();
const okId = (v) => /^[A-Za-z0-9_-]{1,64}$/.test(String(v || ''));
const dt = (v) => { const t = new Date(v); return Number.isNaN(t.getTime()) ? null : t; };

const load = async (limit, sinceMs) => {
  const since = sinceMs ? `&created_at=gte.${encodeURIComponent(new Date(Date.now() - sinceMs).toISOString())}` : '';
  const base = `is_published=eq.true${since}&order=created_at.desc&limit=${limit}`;
  let rows;
  try { rows = await L.rest('news', `${base}&select=id,title,body,image_url,created_at,category,excerpt`); }
  catch { try { rows = await L.rest('news', `${base}&select=id,title,body,image_url,created_at`); } catch { rows = []; } }
  return (Array.isArray(rows) ? rows : []).filter((n) => n && okId(n.id) && n.title && dt(n.created_at));
};
const link = (n) => `${SITE}/article/${encodeURIComponent(n.id)}`;
const send = (res, type, body, cache) => { res.statusCode = 200; res.setHeader('Content-Type', type); res.setHeader('Cache-Control', cache || 'public, max-age=0, s-maxage=300, stale-while-revalidate=3600'); res.end(body); };

const newsSitemap = async (res) => {
  const rows = (await load(1000, 2 * 864e5)).filter((n) => Date.now() - dt(n.created_at).getTime() <= 2 * 864e5); /* قاعدة Google News: أخبار آخر 48 ساعة فقط */
  const items = rows.map((n) => `  <url><loc>${esc(link(n))}</loc><news:news><news:publication><news:name>${esc(BRAND)}</news:name><news:language>ar</news:language></news:publication><news:publication_date>${dt(n.created_at).toISOString()}</news:publication_date><news:title>${esc(clip(n.title, 110))}</news:title></news:news></url>`);
  send(res, 'application/xml; charset=utf-8', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:news="http://www.google.com/schemas/sitemap-news/0.9">\n${items.join('\n')}\n</urlset>\n`, 'public, max-age=0, s-maxage=120, stale-while-revalidate=600');
};

const rss = async (res) => {
  const rows = await load(50);
  const items = rows.map((n) => {
    const d = clip(plain(n.excerpt) || plain(n.body), 300); const img = L.httpsUrl(n.image_url);
    return `    <item><title>${esc(n.title)}</title><link>${esc(link(n))}</link><guid isPermaLink="true">${esc(link(n))}</guid><pubDate>${dt(n.created_at).toUTCString()}</pubDate>${n.category ? `<category>${esc(n.category)}</category>` : ''}<description>${esc(d)}</description>${img ? `<enclosure url="${esc(img)}" type="image/jpeg" length="0"/>` : ''}</item>`;
  });
  send(res, 'application/rss+xml; charset=utf-8', `<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">\n  <channel>\n    <title>${esc(BRAND)} — الأخبار</title><link>${esc(SITE)}/news.html</link><description>آخر الأخبار الرياضية</description><language>ar</language><atom:link href="${esc(SITE)}/rss.xml" rel="self" type="application/rss+xml"/>\n${items.join('\n')}\n  </channel>\n</rss>\n`);
};

const jsonFeed = async (res) => {
  const rows = await load(50);
  const feed = { version: 'https://jsonfeed.org/version/1.1', title: `${BRAND} — الأخبار`, home_page_url: `${SITE}/news.html`, feed_url: `${SITE}/feed.json`, language: 'ar',
    items: rows.map((n) => { const img = L.httpsUrl(n.image_url); const it = { id: String(n.id), url: link(n), title: n.title, summary: clip(plain(n.excerpt) || plain(n.body), 300), date_published: dt(n.created_at).toISOString() }; if (img) it.image = img; if (n.category) it.tags = [String(n.category)]; return it; }) };
  send(res, 'application/feed+json; charset=utf-8', JSON.stringify(feed));
};

module.exports = async (req, res) => {
  let type = ''; try { type = new URL(req.url, SITE).searchParams.get('type') || ''; } catch { /* */ }
  try {
    if (type === 'news-sitemap') return await newsSitemap(res);
    if (type === 'rss') return await rss(res);
    if (type === 'json') return await jsonFeed(res);
    res.statusCode = 404; res.setHeader('Content-Type', 'text/plain; charset=utf-8'); res.end('Not found');
  } catch {
    res.statusCode = 502; res.setHeader('Content-Type', 'text/plain; charset=utf-8'); res.setHeader('Cache-Control', 'no-store'); res.end('Service unavailable');
  }
};
