'use strict';
/* يلا رياضة — تصيير السيرفر (SSR) للـSEO. بيرجّع نفس صفحات الموقع الحالية بعد حقن:
   العنوان/الوصف/OG/canonical + بيانات منظّمة (JSON-LD) + محتوى حقيقي من الـAPI داخل الـHTML الأولي.
   الجافاسكربت الحالي بعد كده يكمل ويحدّث النتائج لحظيًا زي ما هو. */
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const L = require('./_lib.js');
const { SITE, BRAND, esc, clip, send, setHead, shell } = L;

const safeId = (v) => (/^[A-Za-z0-9_-]{1,64}$/.test(String(v || '')) ? String(v) : '');
const q = (req) => { try { return Object.fromEntries(new URL(req.url, SITE).searchParams); } catch { return {}; } };
const statusAr = { scheduled: 'لم تبدأ', live: 'مباشر الآن', finished: 'انتهت', postponed: 'مؤجلة', cancelled: 'ملغاة' };
const evStatus = { postponed: 'https://schema.org/EventPostponed', cancelled: 'https://schema.org/EventCancelled' };
const leagueOf = (f) => L.ln(String(f.league_label || f.league || '').trim());
const hasScore = (f) => f.home_score != null && f.away_score != null && f.home_score !== '' && f.away_score !== '';
const scoreTxt = (f) => `${f.home_score} - ${f.away_score}`;
const validDate = (v) => { const d = new Date(v); return v && !Number.isNaN(d.getTime()) ? d : null; };

/* ============================ الصفحة الرئيسية ============================ */
const home = async (req, res) => {
  const html0 = await shell('matches.html', req);
  if (!html0) return send(res, 502, 'Service unavailable', 'text/plain; charset=utf-8', 'no-store');
  const today = L.dayStr(0);
  let list = []; try { list = await L.fixturesOf(today); } catch { list = []; }
  list = list.filter((f) => f && f.fixture_id != null && f.home_team && f.away_team);
  list.sort((a, b) => String(a.kickoff || '').localeCompare(String(b.kickoff || '')));
  const groups = new Map();
  for (const f of list) { const k = leagueOf(f) || 'مباريات أخرى'; if (!groups.has(k)) groups.set(k, []); groups.get(k).push(f); }
  const items = [...groups].map(([lg, arr]) => `<h3>${esc(lg)}</h3><ul>${arr.map((f) => {
    const h = L.tn(f.home_team); const a = L.tn(f.away_team); const kt = validDate(f.kickoff);
    const mid = hasScore(f) ? scoreTxt(f) : (kt ? L.arTime(kt) : '');
    return `<li><a href="/match/${encodeURIComponent(f.fixture_id)}">${esc(h)} ضد ${esc(a)}</a> — ${esc(mid)} — ${esc(statusAr[f.status] || '')}</li>`;
  }).join('')}</ul>`).join('');
  const ssr = list.length
    ? `<section class="sr-only" id="ssr-today" aria-label="مباريات اليوم"><h2>مباريات اليوم ${esc(L.arDate(new Date()))}</h2><p><a href="/live">بث مباشر مباريات اليوم</a></p>${items}</section>`
    : '';
  const n = list.length;
  const title = `مباريات اليوم ${L.arDate(new Date())} - جدول المباريات والنتائج مباشر | ${BRAND}`;
  const desc = n ? `جدول ${n} مباراة اليوم في ${groups.size} بطولة: مواعيد المباريات والنتائج المباشرة والقنوات الناقلة والتشكيلة لحظة بلحظة على ${BRAND}.` : `جدول مباريات اليوم والنتائج المباشرة ومواعيد المباريات والتشكيلة لحظة بلحظة على ${BRAND}.`;
  let html = setHead(html0, { title, desc, canonical: `${SITE}/`, ld: [{ '@context': 'https://schema.org', '@type': 'WebSite', '@id': `${SITE}/#site`, name: BRAND, alternateName: ['YALLA RIYADA', 'Yalla Riyada', 'يلا رياضه'], url: `${SITE}/`, inLanguage: 'ar' }, { '@context': 'https://schema.org', '@type': 'Organization', '@id': `${SITE}/#org`, name: BRAND, alternateName: 'YALLA RIYADA', url: `${SITE}/`, logo: `${SITE}/icon-512.png` }] });
  html = html.replace(/(<div id="matches-list")/, ssr + '$1');
  send(res, 200, html, null, n ? undefined : 'public, max-age=0, s-maxage=60, stale-while-revalidate=300');
};

/* ============================ صفحة المباراة ============================ */
const match = async (req, res, qs) => {
  const id = safeId(qs.id); if (!/^\d{1,12}$/.test(id)) return send(res, 404, 'Not found', 'text/plain; charset=utf-8', 'no-store');
  const html0 = await shell('match.html', req);
  if (!html0) return send(res, 502, 'Service unavailable', 'text/plain; charset=utf-8', 'no-store');
  const sport = qs.sport === 'basketball' ? 'basketball' : 'football';
  const dayHint = qs.day != null && qs.day !== '' ? Number(qs.day) : NaN;
  /* الصفحة الأصلية بتقرا fixture من الـquery، فبنرجّع الرابط الفعلي قبل أي سكربت */
  const keep = new URLSearchParams({ fixture: id, sport }); if (Number.isFinite(dayHint)) keep.set('day', String(dayHint));
  const script = `try{history.replaceState(history.state,'','/match.html?${keep.toString()}'+location.hash)}catch(e){}`;
  const canonical = `${SITE}/match/${id}`;
  const f = sport === 'football' ? await L.findFixture(id, dayHint) : null;
  if (!f || !f.home_team || !f.away_team) {
    /* مفيش بيانات للمباراة دي حاليًا: الصفحة تشتغل عادي، بس منطلبش من جوجل يفهرسها */
    const html = setHead(html0, { base: true, script, title: `تفاصيل المباراة | ${BRAND}`, desc: `تفاصيل المباراة والنتيجة والتشكيلة على ${BRAND}.`, canonical, noindex: true });
    return send(res, 200, html, null, 'public, max-age=0, s-maxage=60, stale-while-revalidate=120');
  }
  const h = L.tn(f.home_team); const a = L.tn(f.away_team); const lg = leagueOf(f);
  const kt = validDate(f.kickoff); const isToday = kt && L.cairoYMD(kt) === L.dayStr(0);
  const whenTxt = kt ? (isToday ? 'اليوم' : `يوم ${L.arDate(kt)}`) : '';
  const fin = f.status === 'finished'; const live = f.status === 'live';
  const sIds = await L.streamIds([Number(id)]).catch(() => null); const hasStream = Array.isArray(sIds) && sIds.includes(Number(id));
  let title;
  if (fin && hasScore(f)) title = `نتيجة مباراة ${h} ضد ${a} ${scoreTxt(f)} - ${lg ? lg + ' - ' : ''}ملخص وتفاصيل | ${BRAND}`;
  else if (live && hasStream) title = `بث مباشر مباراة ${h} ضد ${a} الآن - ${lg ? lg + ' - ' : ''}مشاهدة المباراة | ${BRAND}`;
  else if (live) title = `مباراة ${h} ضد ${a} مباشر الآن - النتيجة والتشكيلة والأحداث | ${BRAND}`;
  else if (hasStream && !fin) title = `بث مباشر مباراة ${h} ضد ${a} ${whenTxt} - ${lg ? lg + ' - ' : ''}مشاهدة المباراة | ${BRAND}`.replace(/\s{2,}/g, ' ');
  else title = `مباراة ${h} ضد ${a} ${whenTxt} - الموعد والتشكيلة والنتيجة | ${BRAND}`.replace(/\s{2,}/g, ' ');
  const parts = [`مباراة ${h} ضد ${a}`]; if (lg) parts.push(`في ${lg}`); if (kt) parts.push(`${isToday ? 'اليوم' : 'يوم ' + L.arDate(kt)} الساعة ${L.arTime(kt)} بتوقيت القاهرة`);
  let desc = parts.join(' ') + '.';
  if (fin && hasScore(f)) desc += ` انتهت بنتيجة ${h} ${f.home_score} - ${f.away_score} ${a}.`;
  else if (live && hasScore(f)) desc += ` النتيجة الحالية ${h} ${f.home_score} - ${f.away_score} ${a}.`;
  desc += hasStream && !fin ? ` شاهد بث مباراة ${h} ضد ${a} مباشر وتابع النتيجة والتشكيلة والأحداث لحظة بلحظة على ${BRAND}.` : ` تابع النتيجة المباشرة والتشكيلة والإحصائيات وتفاصيل المباراة على ${BRAND}.`;
  desc = clip(desc, 300);
  const ev = {
    '@context': 'https://schema.org', '@type': 'SportsEvent', name: `${h} ضد ${a}`, sport: 'Soccer', url: canonical,
    homeTeam: { '@type': 'SportsTeam', name: h }, awayTeam: { '@type': 'SportsTeam', name: a },
    competitor: [{ '@type': 'SportsTeam', name: h }, { '@type': 'SportsTeam', name: a }],
    eventAttendanceMode: 'https://schema.org/OfflineEventAttendanceMode', inLanguage: 'ar',
    organizer: { '@type': 'Organization', name: BRAND, url: SITE },
  };
  if (kt) ev.startDate = kt.toISOString();
  if (evStatus[f.status]) ev.eventStatus = evStatus[f.status]; else ev.eventStatus = 'https://schema.org/EventScheduled';
  if (lg) ev.superEvent = { '@type': 'SportsEvent', name: lg };
  const venue = String(f.venue || f.stadium || '').trim();
  if (venue) ev.location = { '@type': 'Place', name: venue };
  else if (lg) ev.location = { '@type': 'Place', name: lg };
  const logo = L.httpsUrl(f.home_logo); if (logo) ev.image = logo;
  const crumbs = { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [
    { '@type': 'ListItem', position: 1, name: 'المباريات', item: `${SITE}/` },
    { '@type': 'ListItem', position: 2, name: `${h} ضد ${a}`, item: canonical } ] };
  let html = setHead(html0, { base: true, script, title, desc, canonical, ogType: 'website', image: undefined, ld: [ev, crumbs] });
  /* محتوى حقيقي في الـHTML الأولي */
  const statusLine = statusAr[f.status] || '';
  const ssr = `<div class="sr-only" id="ssr-match"><p>${esc(lg)}${lg && kt ? ' — ' : ''}${esc(kt ? L.arDate(kt) + ' ' + L.arTime(kt) : '')}</p><p>${esc(h)} ${hasScore(f) ? esc(scoreTxt(f)) : 'ضد'} ${esc(a)}${statusLine ? ' — ' + esc(statusLine) : ''}</p><p><a href="/">كل مباريات اليوم</a></p></div>`;
  html = html.replace(/<h1 id="match-title" class="sr-only">[^<]*<\/h1>/, `<h1 id="match-title" class="sr-only">${esc(`مباراة ${h} ضد ${a}${lg ? ' - ' + lg : ''}`)}</h1>${ssr}`);
  send(res, 200, html, null, live ? 'public, max-age=0, s-maxage=30, stale-while-revalidate=60' : undefined);
};

/* ============================ صفحة الخبر ============================ */
const plain = (md) => String(md || '').replace(/!\[[^\]]*\]\([^)]*\)/g, ' ').replace(/\[([^\]]+)\]\([^)]*\)/g, '$1').replace(/<[^>]+>/g, ' ').replace(/^[#>\-*\s|]+/gm, '').replace(/[*_`~]/g, '').replace(/\s+/g, ' ').trim();
const article = async (req, res, qs) => {
  const id = safeId(qs.id); if (!id) return send(res, 404, 'Not found', 'text/plain; charset=utf-8', 'no-store');
  const html0 = await shell('article.html', req);
  if (!html0) return send(res, 502, 'Service unavailable', 'text/plain; charset=utf-8', 'no-store');
  const canonical = `${SITE}/article/${encodeURIComponent(id)}`;
  const script = `try{history.replaceState(history.state,'','/article.html?id=${id}'+location.hash)}catch(e){}`;
  let n = null;
  try {
    let rows; try { rows = await L.rest('news', `id=eq.${encodeURIComponent(id)}&is_published=eq.true&select=id,title,body,image_url,created_at,category,excerpt&limit=1`); }
    catch { rows = await L.rest('news', `id=eq.${encodeURIComponent(id)}&is_published=eq.true&select=id,title,body,image_url,created_at&limit=1`); }
    n = rows[0] || null;
  } catch { n = null; }
  if (!n) return send(res, 200, setHead(html0, { base: true, script, title: `خبر | ${BRAND}`, desc: 'خبر رياضي على يلا رياضة', canonical, noindex: true, ogType: 'article' }), null, 'public, max-age=0, s-maxage=60, stale-while-revalidate=120');
  const text = plain(n.body); const desc = clip(plain(n.excerpt) || text, 160) || `خبر رياضي على ${BRAND}`;
  const img = L.httpsUrl(n.image_url); const created = validDate(n.created_at);
  const ld = { '@context': 'https://schema.org', '@type': 'NewsArticle', mainEntityOfPage: { '@type': 'WebPage', '@id': canonical }, headline: clip(n.title, 110), description: desc, inLanguage: 'ar',
    author: { '@type': 'Organization', name: BRAND, url: SITE }, publisher: { '@type': 'Organization', name: BRAND, logo: { '@type': 'ImageObject', url: `${SITE}/icon-512.png` } } };
  if (img) ld.image = [img];
  if (created) { ld.datePublished = created.toISOString(); ld.dateModified = created.toISOString(); }
  if (n.category) ld.articleSection = String(n.category);
  let html = setHead(html0, { base: true, script, title: `${clip(n.title, 90)} | ${BRAND}`, desc, canonical, ogType: 'article', image: img || undefined, ld: [ld] });
  const body = clip(text, 4000).split(/(?<=[.!؟?])\s+/).reduce((acc, s) => { const last = acc[acc.length - 1]; if (last !== undefined && last.length < 400) acc[acc.length - 1] = last + ' ' + s; else acc.push(s); return acc; }, []).map((p) => `<p>${esc(p)}</p>`).join('');
  html = html.replace(/<article id="article"([^>]*)>[\s\S]*?<\/article>/, `<article id="article"$1><header class="art-head"><h1>${esc(n.title)}</h1></header><div class="art-body">${body}</div></article>`);
  send(res, 200, html);
};

/* ============================ صفحة الدوري ============================ */
let leaguesMap = null;
const leagues = () => {
  if (leaguesMap) return leaguesMap;
  leaguesMap = new Map();
  try {
    const s = fs.readFileSync(path.join(process.cwd(), 'leagues.js'), 'utf8');
    const arr = (s.match(/const L = (\[[\s\S]*?\n  \]);/) || [])[1];
    const ok = (s.match(/const OK = new Set\((\[[^\]]*\])\)/) || [])[1];
    if (arr) { const Lg = vm.runInNewContext(arr, {}, { timeout: 1000 }); const OK = new Set(ok ? vm.runInNewContext(ok, {}) : []);
      for (const g of Lg) for (const [id, name, country] of g[2]) if (!ok || OK.has(id)) leaguesMap.set(Number(id), { id: Number(id), name, country, group: g[1] }); }
  } catch { /* بدون ميتاداتا ديناميكية */ }
  return leaguesMap;
};
const league = async (req, res, qs) => {
  const id = Number(qs.id); const html0 = await shell('league.html', req);
  if (!html0) return send(res, 502, 'Service unavailable', 'text/plain; charset=utf-8', 'no-store');
  const meta = leagues().get(id);
  const script = `try{history.replaceState(history.state,'','/league.html?id=${Number.isFinite(id) ? id : 0}'+location.hash)}catch(e){}`;
  if (!meta) return send(res, 200, setHead(html0, { base: true, script, title: `ترتيب الدوري | ${BRAND}`, desc: 'ترتيب الدوري وقائمة الهدافين على يلا رياضة.', canonical: `${SITE}/league/${id}`, noindex: true }), null, 'public, max-age=0, s-maxage=60');
  const canonical = `${SITE}/league/${id}`;
  const title = `ترتيب ${meta.name} وهدافيه - جدول الترتيب والنتائج | ${BRAND}`;
  const desc = `جدول ترتيب ${meta.name} (${meta.country}) وقائمة الهدافين والنقاط والفوز والتعادل والخسارة لكل فريق، يتحدث باستمرار على ${BRAND}.`.replace(/�/g, '');
  const logo = `https://media.api-sports.io/football/leagues/${id}.png`;
  const ld = [{ '@context': 'https://schema.org', '@type': 'SportsOrganization', name: meta.name, sport: 'Soccer', url: canonical, logo, location: { '@type': 'Country', name: meta.country } },
    { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [{ '@type': 'ListItem', position: 1, name: 'الدوريات', item: `${SITE}/leagues.html` }, { '@type': 'ListItem', position: 2, name: meta.name, item: canonical }] }];
  let html = setHead(html0, { base: true, script, title, desc, canonical, image: undefined, ld });
  html = html.replace(/(<section id="lg-head")/, `<h1 class="sr-only">${esc(meta.name)} — ${esc(meta.country)}</h1>$1`);
  send(res, 200, html, null, 'public, max-age=0, s-maxage=3600, stale-while-revalidate=86400');
};


/* ============================ صفحة «بث مباشر» (مركز المباريات المباشرة واللي ليها بث) ============================ */
const liveHub = async (req, res) => {
  const html0 = await shell('matches.html', req);
  if (!html0) return send(res, 502, 'Service unavailable', 'text/plain; charset=utf-8', 'no-store');
  const today = L.dayStr(0);
  let list = []; try { list = await L.fixturesOf(today); } catch { list = []; }
  list = list.filter((f) => f && f.fixture_id != null && f.home_team && f.away_team && f.status !== 'finished' && f.status !== 'cancelled');
  list.sort((a, b) => (a.status === 'live' ? 0 : 1) - (b.status === 'live' ? 0 : 1) || String(a.kickoff || '').localeCompare(String(b.kickoff || '')));
  const sIds = await L.streamIds(list.map((f) => Number(f.fixture_id)).filter(Number.isFinite)).catch(() => null);
  const withStream = new Set(Array.isArray(sIds) ? sIds : []);
  const dateTxt = L.arDate(new Date());
  const li = (f) => {
    const h = L.tn(f.home_team); const a = L.tn(f.away_team); const kt = validDate(f.kickoff); const lg = leagueOf(f);
    const tag = f.status === 'live' ? 'مباشر الآن' : (kt ? `الساعة ${L.arTime(kt)}` : 'لم تبدأ');
    return `<li><a href="/match/${encodeURIComponent(f.fixture_id)}">بث مباشر مباراة ${esc(h)} ضد ${esc(a)}</a> — ${esc(lg)}${lg ? ' — ' : ''}${esc(tag)}${withStream.has(Number(f.fixture_id)) ? ' — البث متاح' : ''}</li>`;
  };
  const hasAny = list.length > 0;
  const ssr = `<section class="sr-only" id="ssr-live"><h1>بث مباشر مباريات اليوم ${esc(dateTxt)}</h1>${hasAny ? `<p>مواعيد ومتابعة مباشرة لمباريات اليوم، وعلى المباريات اللي ليها بث بتلاقي زر المشاهدة جوه صفحة المباراة.</p><ul>${list.map(li).join('')}</ul>` : '<p>لا توجد مباريات قادمة أو مباشرة حاليًا. تابع جدول المباريات.</p>'}<p><a href="/">كل مباريات اليوم</a></p></section>`;
  const title = `بث مباشر مباريات اليوم ${dateTxt} - مشاهدة المباريات مباشر | ${BRAND}`;
  const desc = hasAny ? `بث مباشر مباريات اليوم: ${list.length} مباراة مباشرة وقادمة بمواعيدها بتوقيت القاهرة، مع النتيجة والتشكيلة والأحداث لحظة بلحظة على ${BRAND}.` : `بث مباشر مباريات اليوم ومواعيد المباريات والنتائج لحظة بلحظة على ${BRAND}.`;
  const ld = [{ '@context': 'https://schema.org', '@type': 'CollectionPage', name: `بث مباشر مباريات اليوم`, url: `${SITE}/live`, inLanguage: 'ar', isPartOf: { '@type': 'WebSite', name: BRAND, url: `${SITE}/` } },
    { '@context': 'https://schema.org', '@type': 'ItemList', itemListElement: list.slice(0, 20).map((f, i) => ({ '@type': 'ListItem', position: i + 1, url: `${SITE}/match/${encodeURIComponent(f.fixture_id)}`, name: `${L.tn(f.home_team)} ضد ${L.tn(f.away_team)}` })) }];
  let html = setHead(html0, { title, desc, canonical: `${SITE}/live`, ld });
  html = html.replace(/(<div id="matches-list")/, ssr + '$1');
  send(res, 200, html, null, 'public, max-age=0, s-maxage=60, stale-while-revalidate=300');
};

module.exports = async (req, res) => {
  const qs = q(req);
  try {
    if (qs.type === 'match') return await match(req, res, qs);
    if (qs.type === 'article') return await article(req, res, qs);
    if (qs.type === 'league') return await league(req, res, qs);
    if (qs.type === 'live') return await liveHub(req, res);
    return await home(req, res);
  } catch (e) {
    /* أي خطأ: نرجّع الصفحة الأصلية زي ما هي (CSR) بدل ما الزائر يشوف خطأ */
    try { const file = { match: 'match.html', article: 'article.html', league: 'league.html' }[qs.type] || 'matches.html'; const raw = await shell(file, req);
      if (raw) { const fix = qs.type === 'match' ? `<script>try{history.replaceState(null,'','/match.html?fixture=${safeId(qs.id)}&sport=football')}catch(e){}</script>` : qs.type === 'article' ? `<script>try{history.replaceState(null,'','/article.html?id=${safeId(qs.id)}')}catch(e){}</script>` : qs.type === 'league' ? `<script>try{history.replaceState(null,'','/league.html?id=${Number(qs.id) || 0}')}catch(e){}</script>` : '';
        return send(res, 200, fix ? raw.replace(/<head>/i, '<head><base href="/">' + fix) : raw, null, 'no-store'); }
    } catch { /* ما فيش بديل */ }
    send(res, 500, 'Server error', 'text/plain; charset=utf-8', 'no-store');
  }
};
module.exports.leagues = leagues;
