/* YALLA RIYADA — محرّك أولويات المباريات حسب اهتمامات الجمهور المصري.
   بيقرا الفرق والبطولات والإعدادات من Supabase (interest_teams / interest_competitions / site_settings.interest_settings)
   وبيحدد لكل مباراة: تظهر في الأساسي ولا في «مباريات أخرى»، وترتيب أهميتها، ويمنع التكرار.
   مبدأ الأمان: مفيش حاجة بتتمسح أبدًا. المباراة اللي مش مدرجة بتروح قسم «مباريات أخرى» (وتظهر لو اخترت البطولة أو بحثت).
   لو الجداول/الإعدادات مش موجودة (ملف SQL ما اتشغّلش) النظام بيقفل نفسه والموقع يفضل زي ما هو. */
(() => {
  'use strict';
  if (window.YR_INT) return;
  const db = window.yrSupabase;
  const CK = 'yr_int_cache2'; const TTL = 10 * 60 * 1000; const LK = 'yr_int_ids';

  /* ---------- تطبيع الأسماء (عربي/إنجليزي) ---------- */
  const AR = /[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g;
  const norm = (s) => String(s ?? '').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(AR, '')
    .replace(/[أإآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/ؤ/g, 'و').replace(/ئ/g, 'ي').replace(/[’'`´]/g, '')
    .toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
  const STOP = new Set(['fc', 'sc', 'cf', 'afc', 'ac', 'club', 'the', 'de', 'al', 'el', 'sk', 'fk', 'cd', 'ssc', 'sl', 'sfc', 'ال', 'نادي']);
  const toks = (s) => norm(s).split(' ').map((t) => (/^[؀-ۿ]/.test(t) && t.length > 3 ? t.replace(/^ال/, '') : t)).filter((t) => t && !STOP.has(t));
  const tkey = (s) => toks(s).join(' ');
  const ALLOW = new Set(['cairo', 'sporting', 'football', 'sc', 'fc', 'club']); // كلمات زيادة مسموحة في المطابقة التقريبية
  const has = (hay, needle) => !!needle && (' ' + hay + ' ').includes(' ' + needle + ' ');

  let teams = []; let comps = []; let S = null; // S === null  => النظام مقفول
  let byKey = new Map(); let byId = new Map(); let fuzzy = []; let compRows = []; let pairKeys = [];
  const memo = new WeakMap(); const learned = {}; let gen = 0;
  try { Object.assign(learned, JSON.parse(localStorage.getItem(LK) || '{}')); } catch { /* اختياري */ }

  const build = () => {
    gen++; byKey = new Map(); byId = new Map(); fuzzy = []; compRows = []; pairKeys = [];
    const act = teams.filter((t) => t.active !== false).sort((a, b) => a.tier - b.tier || a.sort - b.sort);
    for (const t of act) {
      const names = new Set([t.name_en, t.name_ar, ...(t.aliases || [])].map(tkey).filter((k) => k.length >= 2));
      const ex = (t.exclude || []).map(norm).filter(Boolean);
      for (const k of names) {
        if (!byKey.has(k)) byKey.set(k, { t, ex });
        fuzzy.push({ t, ex, k, tk: k.split(' ') });
      }
      const ids = t.ids || {}; Object.entries(ids).forEach(([src, v]) => { if (v != null && v !== '') byId.set(src + ':' + String(v), { t, ex }); });
    }
    for (const [slug, id] of Object.entries(learned)) { const t = act.find((x) => x.slug === slug); if (t && !byId.has('sportapi:' + id)) byId.set('sportapi:' + id, { t, ex: (t.exclude || []).map(norm) }); }
    // البطولات: مرادفات عامة (موجودة في أكتر من بطولة، زي Premier League) ما بتطابقش غير لو الدولة معروفة وتطابق
    const cnt = new Map();
    const actC = comps.filter((c) => c.active !== false);
    actC.forEach((c) => new Set([c.name_en, c.name_ar, ...(c.aliases || [])].map(norm).filter(Boolean)).forEach((a) => cnt.set(a, (cnt.get(a) || 0) + 1)));
    compRows = actC.sort((a, b) => a.tier - b.tier || a.sort - b.sort).map((c) => ({
      c, ex: (c.exclude || []).map(norm).filter(Boolean), cn: (c.countries || []).map(norm).filter(Boolean),
      al: [...new Set([c.name_en, c.name_ar, ...(c.aliases || [])].map(norm).filter(Boolean))].map((a) => ({ a, generic: (cnt.get(a) || 0) > 1 })),
    }));
    pairKeys = ((S && S.derby_pairs) || []).map((p) => (Array.isArray(p) && p.length === 2 ? [tkey(p[0]), tkey(p[1])] : null)).filter((p) => p && p[0] && p[1]);
  };

  const apply = (o) => {
    teams = Array.isArray(o.teams) ? o.teams : []; comps = Array.isArray(o.comps) ? o.comps : []; S = o.settings && typeof o.settings === 'object' ? o.settings : null;
    build(); // eslint-disable-line
  };

  const fetchAll = async () => {
    const [a, b, c] = await Promise.all([
      db.from('interest_teams').select('slug,name_ar,name_en,kind,region,tier,sort,active,aliases,exclude,ids').limit(500),
      db.from('interest_competitions').select('slug,name_ar,name_en,kind,country,tier,sort,active,aliases,exclude,countries').limit(200),
      db.from('site_settings').select('value').eq('key', 'interest_settings').maybeSingle(),
    ]);
    if (a.error || b.error || c.error || !c.data) return null; // الجداول/الإعدادات مش موجودة => النظام مقفول
    return { teams: a.data || [], comps: b.data || [], settings: c.data.value || null };
  };
  const reload = async () => {
    try { localStorage.removeItem(CK); } catch { /* */ }
    const o = db ? await fetchAll().catch(() => null) : null;
    if (o) { apply(o); try { localStorage.setItem(CK, JSON.stringify({ t: Date.now(), o })); } catch { /* */ } } else { teams = []; comps = []; S = null; build(); }
    return !!o;
  };
  const ready = (async () => {
    if (!db) return;
    try {
      const c = JSON.parse(localStorage.getItem(CK) || 'null');
      if (c && c.o && Date.now() - c.t < TTL) { apply(c.o); return; }
    } catch { /* */ }
    await reload();
  })();

  /* ---------- مطابقة فريق: معرّف المصدر أولًا، بعدين الاسم (تام)، بعدين تقريبي ---------- */
  const matchTeam = (name, ctx) => {
    if (!name) return null;
    if (ctx.id != null && ctx.source) { const r = byId.get(ctx.source + ':' + String(ctx.id)); if (r && !r.ex.some((x) => has(ctx.hay, x))) return { t: r.t, how: 'id' }; }
    const k = tkey(name); if (!k) return null;
    const e = byKey.get(k);
    if (e) { if (e.ex.some((x) => has(ctx.hay, x))) return null; if (ctx.id != null && ctx.source === 'sportapi' && !e.t.ids?.sportapi) learned[e.t.slug] = ctx.id; return { t: e.t, how: 'name' }; }
    const nt = k.split(' ');
    for (const f of fuzzy) {
      if (f.k.length < 4 || !f.tk.every((x) => nt.includes(x))) continue;
      if (!nt.every((x) => f.tk.includes(x) || ALLOW.has(x))) continue;
      if (f.ex.some((x) => has(ctx.hay, x))) continue;
      return { t: f.t, how: 'fuzzy' };
    }
    return null;
  };
  const saveLearned = () => { try { localStorage.setItem(LK, JSON.stringify(learned)); } catch { /* */ } };

  const matchComp = (f, hay, country) => {
    for (const r of compRows) {
      if (r.ex.some((x) => has(hay, x))) continue;
      const okCountry = !r.cn.length || (country ? r.cn.some((x) => has(country, x)) : null); // null = الدولة مجهولة
      if (okCountry === false) continue;
      for (const { a, generic } of r.al) { if (!has(hay, a)) continue; if (generic && okCountry !== true) continue; return r.c; }
    }
    return null;
  };

  const FINAL = /(^| )(final|finals|نهايي|نهائي)( |$)/; const NOTFINAL = /(semi|quarter|round of|ربع|نصف|1 8|1 16)/;
  const INTL = /(world cup|club world cup|cup of nations|nations cup|copa america|european championship|euro 20|nations league|asian cup|gold cup|arab cup|confederations|olympic|كاس العالم|كاس الامم|كاس العرب|دوري الامم|كوبا امريكا)/;
  const INTL_NO = /(women|نسائي|u 17|u17|u 20|u20|u 19|u19|u 21|u21|u 23|u23|youth|beach|futsal|qualif|تصفيات)/;
  const EGY_TOP = /(premier league|الدوري الممتاز|egypt cup|كاس مصر|super cup|السوبر)/; const EGY_NO = /(women|second|division 2|الدرجه الثانيه|u 1\d|u 2\d|u1\d|u2\d|youth|reserve)/;

  const cache = (f, v) => { try { memo.set(f, v); } catch { /* */ } return v; };
  /* classify: بيرجّع { show, score, reasons[], home, away, comp } — كل ما الـ score أقل كل ما المباراة أهم */
  const classify = (f) => {
    if (!f || typeof f !== 'object') return { show: true, score: 90, reasons: [] };
    const m = memo.get(f); if (m && m.g === gen && m.s === (f.status || '')) return m.r;
    const hay = norm(`${f.league || ''} ${f.league_label || ''} ${f.country || ''}`); const country = norm(f.country || '');
    const src = f.source || '';
    const home = matchTeam(f.home_team, { hay, id: f.home_id, source: src }); const away = matchTeam(f.away_team, { hay, id: f.away_id, source: src });
    const comp = matchComp(f, hay, country);
    const reasons = []; let score = 90; let show = false;
    const tierSc = (x) => x.t.tier * 10 + Math.min(Math.max(x.t.sort, 0), 99) / 100 - (x.t.region === 'egypt' ? 2 : 0);
    const best = [home, away].filter(Boolean);
    if (best.length) {
      score = Math.min(score, Math.min(...best.map(tierSc)) - (home && away ? 3 : 0)); show = true;
      best.forEach((x) => reasons.push((x.t.region === 'egypt' ? 'مصري: ' : 'فريق مدرج: ') + x.t.name_ar));
      if (home && away) reasons.push('قمة بين فريقين مدرجين');
    }
    if (comp) { score = Math.min(score, comp.tier * 10 + 5); show = true; reasons.push('بطولة مدرجة: ' + comp.name_ar); }
    const o = S || {};
    if (o.finals !== false && FINAL.test(hay) && !NOTFINAL.test(hay)) { score -= 8; show = true; reasons.push('نهائي'); }
    if (o.international !== false && INTL.test(hay) && !INTL_NO.test(hay)) { score = Math.min(score, 25) - 2; show = true; reasons.push('بطولة دولية'); }
    if (o.egypt_league !== false && (country === 'egypt' || /(^| )مصر( |$)/.test(country)) && EGY_TOP.test(hay) && !EGY_NO.test(hay)) { score = Math.min(score, 12); show = true; reasons.push('كورة مصرية'); }
    if (o.derbies !== false && pairKeys.length) {
      const a = tkey(f.home_team); const b = tkey(f.away_team);
      const same = (x, y) => x === y || (x.length >= 4 && y.length >= 4 && (x.split(' ').every((w) => y.split(' ').includes(w)) || y.split(' ').every((w) => x.split(' ').includes(w))));
      if (a && b && pairKeys.some(([p, q]) => (same(a, p) && same(b, q)) || (same(a, q) && same(b, p)))) { score -= 6; show = true; reasons.push('ديربي'); }
    }
    if (f.manual) { show = true; reasons.push('مباراة منشورة'); score = Math.min(score, 30); }
    if (f.from_snapshot || f.featured) { show = true; reasons.push('مهمة (من الأدمن)'); score = Math.min(score, 15); }
    return cache(f, { g: gen, s: f.status || '', r: { show, score, reasons, home: home && home.t, away: away && away.t, comp, how: [home && home.how, away && away.how].filter(Boolean) } }).r;
  };
  const rank = (f) => classify(f).score;

  /* ---------- تقسيم: أساسي / أخرى ---------- */
  const enabled = () => !!S;
  const mode = () => (S && S.mode === 'all' ? 'all' : 'smart');
  const othersMode = () => (S && ['collapsed', 'hidden', 'show'].includes(S.others) ? S.others : 'collapsed');
  const partition = (list, extraKeep) => {
    if (!S || mode() === 'all' || othersMode() === 'show') return { core: list, others: [] };
    const core = []; const others = [];
    list.forEach((f) => ((extraKeep && extraKeep(f)) || classify(f).show ? core : others).push(f));
    return { core, others };
  };

  /* ---------- منع التكرار (نفس المباراة من أكتر من مصدر/محفوظة/منشورة) ---------- */
  const day = (f) => { try { return new Date(f.kickoff).toLocaleDateString('en-CA', { timeZone: 'Africa/Cairo' }); } catch { return ''; } };
  const canon = (name, f, side) => {
    const r = matchTeam(name, { hay: norm(`${f.league || ''} ${f.country || ''}`), id: side === 'h' ? f.home_id : f.away_id, source: f.source || '' });
    if (r) return 't:' + r.t.slug;
    let n = name; try { n = (window.YR_NAMES && window.YR_NAMES.team) ? window.YR_NAMES.team(name) : name; } catch { n = name; }
    return 'n:' + tkey(n || name);
  };
  const richness = (f) => (f.has_stream || f.stream_key ? 8 : 0) + (f.source ? 3 : 0) + (f.from_snapshot ? -2 : 0) + (f.manual && !(f.has_stream || f.stream_key) ? -4 : 0) + (f.status === 'live' ? 2 : 0);
  const dedupe = (list) => {
    const seen = new Map(); const out = [];
    for (const f of list) {
      if (!f || !f.home_team || !f.away_team || !f.kickoff) { out.push(f); continue; }
      const a = canon(f.home_team, f, 'h'); const b = canon(f.away_team, f, 'a');
      if (!a || !b || a === 'n:' || b === 'n:') { out.push(f); continue; }
      const key = day(f) + '|' + [a, b].sort().join('|');
      const i = seen.get(key);
      if (i === undefined) { seen.set(key, out.length); out.push(f); continue; }
      const old = out[i];
      const keep = richness(f) > richness(old) ? f : old; const lose = keep === f ? old : f;
      const merged = { ...keep }; ['has_stream', 'stream_key', 'featured'].forEach((k) => { if (merged[k] == null && lose[k] != null) merged[k] = lose[k]; });
      out[i] = merged;
    }
    return out;
  };

  const info = () => ({ enabled: enabled(), mode: mode(), others: othersMode(), teams: teams.length, comps: comps.length, settings: S });
  window.YR_INT = { ready, reload, enabled, mode, othersMode, classify, rank, partition, dedupe, info, norm, saveLearned,
    teams: () => teams, comps: () => comps, settings: () => S, matchTeam: (n, c) => matchTeam(n, { hay: norm(c || ''), id: null, source: '' }) };
  window.addEventListener('pagehide', saveLearned);
})();
