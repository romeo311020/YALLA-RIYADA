/* لوحة «أولويات المباريات» — الفرق والبطولات والاستثناءات وفحص النتيجة قبل الاعتماد.
   بتكتب في interest_teams / interest_competitions / site_settings.interest_settings (RLS: للأدمن فقط). */
(() => {
  const db = window.yrSupabase; const root = document.getElementById('int-root'); if (!db || !root) return;
  const INT = window.YR_INT;
  const h = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
  const TIER = { 1: '1 — أعلى أولوية', 2: '2 — كبير', 3: '3 — مهم', 4: '4 — عادي' };
  const slugify = (en) => String(en).toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 50);
  const list = (v) => String(v || '').split(/[،,\n]/).map((s) => s.trim()).filter(Boolean);
  let teams = []; let comps = []; let settings = null; let tab = 'teams'; let missing = false; let tf = { q: '', f: 'all' };
  const T = { msgEl: null };
  const msg = (t, bad) => { if (T.msgEl) { T.msgEl.textContent = t || ''; T.msgEl.className = 'ia-msg' + (bad ? ' bad' : t ? ' ok' : ''); } };
  const errText = (e) => (/relation .* does not exist|interest_/i.test(e?.message || '') ? 'شغّل ملف supabase-interest.sql في Supabase الأول.' : (e?.message || String(e)));
  const fetchAll = async () => {
    const [a, b, c] = await Promise.all([
      db.from('interest_teams').select('*').order('tier').order('sort').limit(500),
      db.from('interest_competitions').select('*').order('tier').order('sort').limit(200),
      db.from('site_settings').select('value').eq('key', 'interest_settings').maybeSingle(),
    ]);
    if (a.error || b.error) { missing = true; teams = []; comps = []; settings = null; return; }
    missing = false; teams = a.data || []; comps = b.data || []; settings = c.data?.value || null;
  };
  const refreshEngine = async () => { try { if (INT) await INT.reload(); } catch { /* اختياري */ } };
  const timers = new Map();
  const saveRow = (table, row, patch, tag) => {
    Object.assign(row, patch); clearTimeout(timers.get(row.id));
    timers.set(row.id, setTimeout(async () => {
      const { id, created_at, ...body } = row; body.updated_at = new Date().toISOString();
      const { error } = await db.from(table).update(body).eq('id', id);
      if (error) msg('تعذّر الحفظ: ' + errText(error), true); else { msg('اتحفظ ✓ — «' + (tag || row.name_ar) + '»'); refreshEngine(); }
    }, 500));
  };

  const input = (v, ph, cls, dir) => { const i = h('input', cls || ''); i.value = v ?? ''; i.placeholder = ph || ''; if (dir) i.dir = dir; return i; };
  const select = (opts, v) => { const s = h('select'); Object.entries(opts).forEach(([k, l]) => { const o = h('option', '', l); o.value = k; s.append(o); }); s.value = String(v); return s; };
  const chkb = (label, on) => { const l = h('label', 'ia-chk'); const i = h('input'); i.type = 'checkbox'; i.checked = !!on; l.append(i, h('span', '', label)); return { l, i }; };

  /* ---------- الفرق ---------- */
  function teamRow(t) {
    const r = h('div', 'ia-row' + (t.active === false ? ' off' : '')); r.dataset.id = t.id;
    const act = chkb('ظاهر', t.active !== false); const ar = input(t.name_ar, 'الاسم بالعربي'); const en = input(t.name_en, 'English name', '', 'ltr');
    const kind = select({ club: 'نادي', national: 'منتخب' }, t.kind); const reg = select({ egypt: 'مصري', world: 'عالمي' }, t.region); const tier = select(TIER, t.tier);
    const al = input((t.aliases || []).join('، '), 'مرادفات (بفاصلة)', 'ia-wide', 'auto'); const ex = input((t.exclude || []).join('، '), 'استبعاد: كلمات في اسم البطولة/الدولة (اختياري)', 'ia-wide', 'auto');
    const ids = t.ids || {}; const idb = h('span', 'ia-id' + (ids.sportapi ? ' ok' : ''), ids.sportapi ? 'ID: ' + ids.sportapi : 'بدون ID'); idb.title = ids.sportapi ? 'معرّف SportAPI.ai' : 'هيتعبّى لما الفريق يظهر في مباريات SportAPI (زرار «مزامنة المعرّفات»)';
    const del = h('button', 'btn outline danger', 'حذف'); del.type = 'button';
    const sv = (p) => saveRow('interest_teams', t, p);
    act.i.addEventListener('change', () => { r.classList.toggle('off', !act.i.checked); sv({ active: act.i.checked }); });
    ar.addEventListener('input', () => sv({ name_ar: ar.value.trim() })); en.addEventListener('input', () => sv({ name_en: en.value.trim() }));
    kind.addEventListener('change', () => sv({ kind: kind.value })); reg.addEventListener('change', () => sv({ region: reg.value })); tier.addEventListener('change', () => sv({ tier: Number(tier.value) }));
    al.addEventListener('input', () => sv({ aliases: list(al.value) })); ex.addEventListener('input', () => sv({ exclude: list(ex.value) }));
    del.addEventListener('click', async () => { if (!confirm('حذف «' + (t.name_ar || t.name_en) + '» من الأولويات؟ (مبارياته هتفضل ظاهرة في «مباريات أخرى»)')) return; const { error } = await db.from('interest_teams').delete().eq('id', t.id); if (error) msg(errText(error), true); else { teams = teams.filter((x) => x.id !== t.id); r.remove(); msg('اتحذف.'); refreshEngine(); } });
    r.append(act.l, ar, en, kind, reg, tier, idb, al, ex, del); return r;
  }
  function vTeams(body) {
    const bar = h('div', 'ia-bar'); const q = input(tf.q, 'ابحث في الفرق…', 'ia-q'); q.type = 'search';
    const f = select({ all: 'كل الفرق', egypt: 'المصرية', world: 'العالمية', club: 'الأندية', national: 'المنتخبات', off: 'المعطّلة', noid: 'بدون ID' }, tf.f);
    const sync = h('button', 'btn primary', '🔄 مزامنة المعرّفات'); sync.type = 'button';
    bar.append(q, f, sync); body.append(bar);
    const add = h('details', 'ia-add'); add.append(h('summary', '', '＋ إضافة فريق جديد (من غير تعديل كود)'));
    const fm = h('div', 'ia-form'); const nAr = input('', 'الاسم بالعربي'); const nEn = input('', 'English name', '', 'ltr'); const nKind = select({ club: 'نادي', national: 'منتخب' }, 'club'); const nReg = select({ egypt: 'مصري', world: 'عالمي' }, 'world'); const nTier = select(TIER, 3);
    const go = h('button', 'btn primary', 'إضافة'); go.type = 'button'; fm.append(nAr, nEn, nKind, nReg, nTier, go); add.append(fm, h('p', 'note', 'المرادفات بتتضاف تلقائيًا (الاسمين). تقدر تزوّد مرادفات من الصف بعد الإضافة. الـ ID بيتعبّى بالمزامنة.')); body.append(add);
    const wrap = h('div', 'ia-list'); body.append(wrap); const log = h('ul', 'ia-log'); body.append(log);
    const paint = () => {
      wrap.replaceChildren(); const n = (tf.q || '').trim().toLowerCase();
      const rows = teams.filter((t) => (!n || (t.name_ar + ' ' + t.name_en + ' ' + (t.aliases || []).join(' ')).toLowerCase().includes(n))
        && (tf.f === 'all' || (tf.f === 'off' ? t.active === false : tf.f === 'noid' ? !(t.ids && t.ids.sportapi) : (t.region === tf.f || t.kind === tf.f))));
      rows.forEach((t) => wrap.append(teamRow(t)));
      if (!rows.length) wrap.append(h('p', 'note', 'مفيش فرق بالشكل ده.'));
      body.querySelector('.ia-count').textContent = `${rows.length} من ${teams.length}`;
    };
    const cnt = h('span', 'ia-count'); bar.append(cnt);
    q.addEventListener('input', () => { tf.q = q.value; paint(); }); f.addEventListener('change', () => { tf.f = f.value; paint(); });
    go.addEventListener('click', async () => {
      if (!nAr.value.trim() || !nEn.value.trim()) { msg('لازم اسم عربي وإنجليزي.', true); return; }
      let slug = slugify(nEn.value) || 'team-' + Date.now().toString(36); if (teams.some((t) => t.slug === slug)) slug += '-' + Date.now().toString(36).slice(-3);
      const row = { slug, name_ar: nAr.value.trim(), name_en: nEn.value.trim(), kind: nKind.value, region: nReg.value, tier: Number(nTier.value), sort: 200, active: true, aliases: [...new Set([nEn.value.trim(), nAr.value.trim()])], exclude: [], ids: {} };
      const { data, error } = await db.from('interest_teams').insert(row).select().single(); if (error) { msg(errText(error), true); return; }
      teams.push(data); nAr.value = ''; nEn.value = ''; msg('اتضاف «' + data.name_ar + '» ✓'); refreshEngine(); paint();
    });
    sync.addEventListener('click', async () => { sync.disabled = true; log.replaceChildren(); try { await syncIds((t, k) => log.append(h('li', k || '', t))); await fetchAll(); paint(); await refreshEngine(); } catch (e) { log.append(h('li', 'bad', 'فشلت المزامنة: ' + (e.message || e))); } sync.disabled = false; });
    paint();
  }

  /* مزامنة معرّفات SportAPI: من مباريات أيام حقيقية بنربط الفريق بالاسم (تطابق تام بس) ونخزّن الـ id. مفيش كتابة فوق ID موجود. */
  const fixturesOf = async (date) => {
    const { data, error } = await db.functions.invoke('sports-data', { body: { action: 'fixtures', sport: 'football', date } });
    if (error) throw error; return data?.fixtures || [];
  };
  const dayStr = (off) => new Date(Date.now() + off * 864e5).toLocaleDateString('en-CA', { timeZone: 'Africa/Cairo' });
  async function syncIds(say) {
    say('بجيب مباريات من أيام قريبة (من المصدر الحالي)…');
    const found = new Map(); const conflicts = []; let n = 0; let seen = 0;
    for (const off of [-1, 0, 1, 2, 3]) {
      let fx = []; try { fx = await fixturesOf(dayStr(off)); } catch (e) { say('تعذّر جلب يوم ' + dayStr(off) + ': ' + (e.message || e), 'bad'); continue; }
      seen += fx.length;
      for (const f of fx) {
        if (f.source !== 'sportapi') continue;
        for (const [name, id] of [[f.home_team, f.home_id], [f.away_team, f.away_id]]) {
          if (id == null || !name) continue;
          const r = INT.matchTeam(name, `${f.league || ''} ${f.country || ''}`); if (!r || r.how !== 'name') continue; // تطابق تام بس
          const cur = r.t.ids && r.t.ids.sportapi;
          if (cur != null && String(cur) !== String(id)) { conflicts.push(`${r.t.name_ar}: المحفوظ ${cur} ≠ ${id}`); continue; }
          if (cur == null) found.set(r.t.slug, id);
        }
      }
    }
    say(`اتفحص ${seen} مباراة.`);
    for (const [slug, id] of found) {
      const t = teams.find((x) => x.slug === slug); if (!t) continue;
      const { error } = await db.from('interest_teams').update({ ids: { ...(t.ids || {}), sportapi: id }, updated_at: new Date().toISOString() }).eq('slug', slug);
      if (error) say('تعذّر ربط ' + t.name_ar + ': ' + errText(error), 'bad'); else { n++; say(`✓ ${t.name_ar} ← ID ${id}`, 'ok'); }
    }
    conflicts.forEach((c) => say('⚠ تعارض (ما اتغيّرش): ' + c, 'bad'));
    say(n ? `تم ربط ${n} فريق.` : (seen ? 'مفيش فرق جديدة تتربط (يا إما كلهم مربوطين يا إما مش ظاهرين في المباريات دي، أو المصدر الحالي مش SportAPI).' : 'ما جاتش مباريات — جرّب وقت تاني.'), n ? 'ok' : '');
  }

  /* ---------- البطولات ---------- */
  function compRow(c) {
    const r = h('div', 'ia-row' + (c.active === false ? ' off' : '')); r.dataset.id = c.id;
    const act = chkb('ظاهرة', c.active !== false); const ar = input(c.name_ar, 'الاسم بالعربي'); const en = input(c.name_en, 'English name', '', 'ltr');
    const kind = select({ league: 'دوري', cup: 'كأس/أندية', international: 'دولية' }, c.kind); const tier = select(TIER, c.tier);
    const cn = input((c.countries || []).join('، '), 'الدول المسموحة (لو الاسم متكرر)', 'ia-wide', 'ltr');
    const al = input((c.aliases || []).join('، '), 'أسماء البطولة عند المصدر (بفاصلة)', 'ia-wide', 'auto'); const ex = input((c.exclude || []).join('، '), 'استبعاد (كلمات)', 'ia-wide', 'auto');
    const del = h('button', 'btn outline danger', 'حذف'); del.type = 'button';
    const sv = (p) => saveRow('interest_competitions', c, p);
    act.i.addEventListener('change', () => { r.classList.toggle('off', !act.i.checked); sv({ active: act.i.checked }); });
    ar.addEventListener('input', () => sv({ name_ar: ar.value.trim() })); en.addEventListener('input', () => sv({ name_en: en.value.trim() })); kind.addEventListener('change', () => sv({ kind: kind.value })); tier.addEventListener('change', () => sv({ tier: Number(tier.value) }));
    cn.addEventListener('input', () => sv({ countries: list(cn.value) })); al.addEventListener('input', () => sv({ aliases: list(al.value) })); ex.addEventListener('input', () => sv({ exclude: list(ex.value) }));
    del.addEventListener('click', async () => { if (!confirm('حذف بطولة «' + (c.name_ar || c.name_en) + '» من القايمة؟')) return; const { error } = await db.from('interest_competitions').delete().eq('id', c.id); if (error) msg(errText(error), true); else { comps = comps.filter((x) => x.id !== c.id); r.remove(); msg('اتحذفت.'); refreshEngine(); } });
    r.append(act.l, ar, en, kind, tier, cn, al, ex, del); return r;
  }
  function vComps(body) {
    const wrap = h('div', 'ia-list'); const paint = () => { wrap.replaceChildren(); comps.forEach((c) => wrap.append(compRow(c))); if (!comps.length) wrap.append(h('p', 'note', 'مفيش بطولات.')); };
    const add = h('details', 'ia-add'); add.append(h('summary', '', '＋ إضافة بطولة'));
    const fm = h('div', 'ia-form'); const nAr = input('', 'الاسم بالعربي'); const nEn = input('', 'English name', '', 'ltr'); const nKind = select({ league: 'دوري', cup: 'كأس/أندية', international: 'دولية' }, 'league'); const nTier = select(TIER, 3); const nCn = input('', 'الدولة (اختياري)', '', 'ltr');
    const go = h('button', 'btn primary', 'إضافة'); go.type = 'button'; fm.append(nAr, nEn, nKind, nTier, nCn, go); add.append(fm);
    const disc = h('button', 'btn outline', '🔎 اكتشاف البطولات من مباريات النهاردة'); disc.type = 'button'; const dl = h('div', 'ia-disc');
    body.append(add, disc, dl, wrap); paint();
    go.addEventListener('click', async () => {
      if (!nAr.value.trim() || !nEn.value.trim()) { msg('لازم اسم عربي وإنجليزي.', true); return; }
      let slug = slugify(nEn.value) || 'comp-' + Date.now().toString(36); if (comps.some((c) => c.slug === slug)) slug += '-' + Date.now().toString(36).slice(-3);
      const row = { slug, name_ar: nAr.value.trim(), name_en: nEn.value.trim(), kind: nKind.value, country: nCn.value.trim() || null, tier: Number(nTier.value), sort: 200, active: true, aliases: [nEn.value.trim()], exclude: [], countries: nCn.value.trim() ? [nCn.value.trim().toLowerCase()] : [] };
      const { data, error } = await db.from('interest_competitions').insert(row).select().single(); if (error) { msg(errText(error), true); return; }
      comps.push(data); nAr.value = ''; nEn.value = ''; msg('اتضافت ✓'); refreshEngine(); paint();
    });
    disc.addEventListener('click', async () => {
      disc.disabled = true; dl.replaceChildren(h('p', 'note', 'بجيب مباريات النهاردة…'));
      try {
        const fx = await fixturesOf(dayStr(0)); const seen = new Map();
        fx.forEach((f) => { const k = `${f.league}|${f.country || ''}`; if (!f.league) return; const c = INT.classify(f); if (c.comp) return; const e = seen.get(k) || { league: f.league, country: f.country || '', n: 0 }; e.n++; seen.set(k, e); });
        dl.replaceChildren(h('p', 'note', 'بطولات النهاردة اللي مش في القايمة (' + seen.size + '). دوس «أضف» لأي واحدة عايزها:'));
        [...seen.values()].sort((a, b) => b.n - a.n).slice(0, 40).forEach((e) => {
          const row = h('div', 'ia-dr'); const b = h('button', 'btn outline', 'أضف'); b.type = 'button'; row.append(h('b', '', e.league), h('small', '', (e.country || '—') + ' · ' + e.n + ' مباراة'), b); dl.append(row);
          b.addEventListener('click', async () => {
            const slug = (slugify(e.league + ' ' + e.country) || 'comp') + '-' + Date.now().toString(36).slice(-3);
            const { data, error } = await db.from('interest_competitions').insert({ slug, name_ar: e.league, name_en: e.league, kind: 'league', country: e.country || null, tier: 4, sort: 300, active: true, aliases: [e.league], exclude: [], countries: e.country ? [e.country.toLowerCase()] : [] }).select().single();
            if (error) { msg(errText(error), true); return; } comps.push(data); b.disabled = true; b.textContent = 'اتضافت ✓'; paint(); refreshEngine(); msg('اتضافت «' + e.league + '» — عدّل اسمها العربي من القايمة.');
          });
        });
        if (!seen.size) dl.append(h('p', 'note', 'كل بطولات النهاردة مدرجة أو مفيش مباريات.'));
      } catch (e) { dl.replaceChildren(h('p', 'ia-msg bad', 'تعذّر الجلب: ' + (e.message || e))); }
      disc.disabled = false;
    });
  }

  /* ---------- الإعدادات والاستثناءات ---------- */
  function vSettings(body) {
    const s = settings || { mode: 'smart', others: 'collapsed', finals: true, derbies: true, international: true, egypt_league: true, derby_pairs: [] };
    const box = h('div', 'ia-card');
    box.append(h('h3', 'ia-h', 'وضع العرض'));
    const mode = select({ smart: 'ذكي — الأولوية للمصري والكبار، والباقي في «مباريات أخرى»', all: 'عرض كل المباريات (بترتيب الأولوية)' }, s.mode === 'all' ? 'all' : 'smart');
    const oth = select({ collapsed: 'قسم «مباريات أخرى» مطوي (الافتراضي)', show: 'مفتوح مع الباقي', hidden: 'مخفي (بيظهر لو اخترت بطولة أو بحثت)' }, s.others || 'collapsed');
    const f1 = chkb('النهائيات تظهر دايمًا', s.finals !== false); const f2 = chkb('الديربيات والقمم تظهر دايمًا', s.derbies !== false); const f3 = chkb('البطولات الدولية (كؤوس العالم/الأمم…) تظهر دايمًا', s.international !== false); const f4 = chkb('الدوري والكأس المصري دايمًا', s.egypt_league !== false);
    const pairs = h('textarea', 'ia-ta'); pairs.rows = 8; pairs.dir = 'ltr'; pairs.value = (s.derby_pairs || []).map((p) => p.join(' | ')).join('\n'); pairs.placeholder = 'Boca Juniors | River Plate';
    const save = h('button', 'btn primary', 'حفظ الإعدادات'); save.type = 'button';
    const lab = (t, el) => { const l = h('label', 'ia-f'); l.append(h('span', '', t), el); return l; };
    box.append(lab('الوضع', mode), lab('مباريات الفرق غير المدرجة', oth), f1.l, f2.l, f3.l, f4.l, lab('ديربيات إضافية (كل سطر: فريق | فريق)', pairs), save);
    save.addEventListener('click', async () => {
      save.disabled = true;
      const dp = pairs.value.split('\n').map((l) => l.split('|').map((x) => x.trim())).filter((p) => p.length === 2 && p[0] && p[1]);
      const value = { mode: mode.value, others: oth.value, finals: f1.i.checked, derbies: f2.i.checked, international: f3.i.checked, egypt_league: f4.i.checked, derby_pairs: dp };
      const { error } = await db.from('site_settings').upsert({ key: 'interest_settings', value, updated_at: new Date().toISOString() }, { onConflict: 'key' });
      if (error) msg('تعذّر الحفظ: ' + errText(error), true); else { settings = value; msg('اتحفظت الإعدادات ✓ — بتظهر في صفحة المباريات خلال دقايق (كاش المتصفح).'); await refreshEngine(); }
      save.disabled = false;
    });
    body.append(box);
  }

  /* ---------- فحص النتيجة (اختبار قبل الاعتماد) ---------- */
  function vTest(body) {
    body.append(h('p', 'note', 'بيجيب مباريات اليوم الحقيقية من المصدر الحالي ويوريك كل مباراة هتظهر فين وليه، بدون ما يغيّر أي حاجة.'));
    const bar = h('div', 'ia-bar'); const dt = h('input', 'ia-q'); dt.type = 'date'; dt.value = dayStr(0); const go = h('button', 'btn primary', 'افحص'); go.type = 'button'; bar.append(dt, go); body.append(bar);
    const sum = h('div', 'ia-sum'); const out = h('div', 'ia-tests'); body.append(sum, out);
    go.addEventListener('click', async () => {
      go.disabled = true; out.replaceChildren(); sum.textContent = 'جارٍ الجلب…';
      try {
        const fx = INT.dedupe(await fixturesOf(dt.value)); const rows = fx.map((f) => ({ f, c: INT.classify(f) })).sort((a, b) => (b.c.show - a.c.show) || a.c.score - b.c.score);
        const core = rows.filter((r) => r.c.show).length;
        sum.textContent = `${fx.length} مباراة بعد منع التكرار — ${core} في الأساسي، ${fx.length - core} في «مباريات أخرى». الوضع: ${INT.mode() === 'all' ? 'عرض الكل' : 'ذكي'}.`;
        rows.slice(0, 200).forEach(({ f, c }) => {
          const r = h('div', 'ia-t ' + (c.show ? 'in' : 'out')); r.append(h('b', '', `${f.home_team} × ${f.away_team}`), h('small', '', `${f.league || '—'}${f.country ? ' · ' + f.country : ''}`), h('span', 'ia-pill ' + (c.show ? 'ok' : ''), c.show ? 'أساسي' : 'أخرى'), h('small', '', c.reasons.join(' · ') || 'غير مدرجة'), h('small', 'ia-sc', 'درجة ' + c.score.toFixed(1))); out.append(r);
        });
      } catch (e) { sum.textContent = 'تعذّر الجلب: ' + (e.message || e); }
      go.disabled = false;
    });
  }

  function render() {
    root.replaceChildren();
    const top = h('div', 'ia-top'); const st = h('div', 'ia-stat ' + (settings ? 'ok' : 'bad'));
    st.textContent = missing ? '⛔ الجداول مش موجودة — شغّل supabase-interest.sql في Supabase.' : settings ? (settings.mode === 'all' ? '✅ شغّال — وضع عرض كل المباريات' : '✅ شغّال — الوضع الذكي') : '⏸ مقفول — صف الإعدادات مش موجود (شغّل supabase-interest.sql).';
    top.append(st); root.append(top);
    const tabs = h('div', 'ia-tabs'); [['teams', 'الفرق'], ['comps', 'البطولات'], ['settings', 'الاستثناءات والإعدادات'], ['test', 'فحص النتيجة']].forEach(([k, l]) => { const b = h('button', 'ia-t' + (k === tab ? ' on' : ''), l); b.type = 'button'; b.addEventListener('click', () => { tab = k; render(); }); tabs.append(b); });
    root.append(tabs); T.msgEl = h('p', 'ia-msg'); T.msgEl.setAttribute('role', 'status'); root.append(T.msgEl);
    if (missing) return; const body = h('div', 'ia-body'); root.append(body);
    ({ teams: vTeams, comps: vComps, settings: vSettings, test: vTest })[tab](body);
  }
  async function load() { root.replaceChildren(h('p', 'note', 'جارٍ التحميل…')); try { if (INT) await INT.ready; } catch { /* */ } await fetchAll(); render(); }
  window.yrInterestAdmin = { load };
})();
