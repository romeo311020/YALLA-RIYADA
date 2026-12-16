/* غرفة التحكم: الساعة، القائمة القابلة للطي، الرئيسية، فحص الصحة الفعلي، المباريات المباشرة، مصادر البيانات.
   كل رقم هنا من قاعدة البيانات أو من اختبار فعلي. أي فحص فشل أو لم يُجرَ يظهر كما هو، ولا تُعرض حالة «تعمل» بدون اختبار. */
(() => {
  const db = window.yrSupabase; const $ = (id) => document.getElementById(id); if (!db) return;
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const nf = new Intl.NumberFormat('ar-EG-u-nu-latn');
  const cairo = (off = 0) => new Date(Date.now() + off * 864e5).toLocaleDateString('en-CA', { timeZone: 'Africa/Cairo' });
  const tmo = (p, ms = 9000) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error('انتهت المهلة — لا يوجد رد')), ms))]);
  const ic = (n) => `<svg class="ic" aria-hidden="true"><use href="#i-${n}"/></svg>`;
  async function fn(name, body) {
    const { data, error } = await db.functions.invoke(name, { body });
    if (error) {
      let msg = error.message || 'خطأ غير معروف';
      try { const j = await error.context?.json?.(); if (j?.error) msg = j.error; } catch { /* */ }
      if (/failed to send a request/i.test(msg)) msg = `الدالة ${name} غير منشورة أو لا يمكن الوصول إليها`;
      else if (/non-2xx/i.test(msg)) msg = `الدالة ${name} أرجعت خطأ`;
      throw new Error(msg);
    }
    if (data?.error) throw new Error(data.error);
    return data;
  }

  /* ---------- الساعة + القائمة + الحساب ---------- */
  const tick = () => {
    const d = new Date();
    if ($('cc-time')) $('cc-time').textContent = d.toLocaleTimeString('ar-EG-u-nu-latn', { timeZone: 'Africa/Cairo', hour: '2-digit', minute: '2-digit' });
    if ($('cc-date')) $('cc-date').textContent = d.toLocaleDateString('ar-EG-u-nu-latn', { timeZone: 'Africa/Cairo', weekday: 'long', day: 'numeric', month: 'long' });
  };
  tick(); setInterval(tick, 20000);
  const side = () => document.body;
  try { if (localStorage.getItem('cc-collapsed') === '1') side().classList.add('cc-mini'); } catch { /* */ }
  const syncCollapse = () => { const b = $('adm-collapse'); if (b) b.setAttribute('aria-pressed', String(side().classList.contains('cc-mini'))); };
  syncCollapse();
  document.addEventListener('click', (e) => {
    if (e.target.closest('#adm-collapse')) {
      side().classList.toggle('cc-mini'); syncCollapse();
      try { localStorage.setItem('cc-collapsed', side().classList.contains('cc-mini') ? '1' : '0'); } catch { /* */ }
    }
    if (e.target.closest('#cc-refresh')) refreshCurrent();
  });
  db.auth.getSession().then(({ data }) => {
    const u = data?.session?.user; if (!u) return;
    const n = u.user_metadata?.full_name || u.user_metadata?.name || (u.email || '').split('@')[0] || 'مسؤول';
    if ($('cc-me-n')) $('cc-me-n').textContent = n; if ($('cc-me-i')) $('cc-me-i').textContent = [...n][0] || '؟';
  }).catch(() => {});
  const current = () => (document.querySelector('.admin-pane:not([hidden])') || {}).id?.replace('pane-', '') || 'overview';
  function refreshCurrent() {
    const b = $('cc-refresh'); if (b) b.classList.add('spin');
    const t = current(); const jobs = { overview: loadDashboard, live: loadLive, sources: loadSources };
    Promise.resolve((jobs[t] || loadDashboard)(true)).finally(() => b && b.classList.remove('spin'));
  }

  /* ---------- جلب المباريات: sports-data (المصدر المسؤول) ثم المصدر القديم الانتقالي إن لم تُنشر الدالة أو لا يوجد مفتاح ---------- */
  let sdErr = '';
  async function fixtures(date) {
    try { const r = await tmo(fn('sports-data', { action: 'fixtures', date })); if (r && Array.isArray(r.data)) return { list: r.data, from: r.source || 'sports-data', via: 'sports-data' }; } catch (e) { if (!/غير منشورة|مفتاح المصدر|not.*found/i.test(e.message)) sdErr = e.message; }
    let first = null; let err = null;
    try { first = await tmo(fn('football-matches', { action: 'fixtures', sport: 'football', date })); } catch (e) { err = e; }
    if (first && Array.isArray(first.fixtures) && first.fixtures.length) return { list: first.fixtures, from: 'legacy' };
    try { const r = await tmo(fn('sportsrc', { action: 'fixtures', date })); if (r && Array.isArray(r.fixtures) && r.fixtures.length) return { list: r.fixtures, from: 'sportsrc' }; } catch { /* */ }
    if (err && !first) return { list: [], from: null, error: err.message };
    return { list: first?.fixtures || [], from: 'legacy' };
  }
  const ST = { live: ['مباشر', 'live'], scheduled: ['لم تبدأ', 'up'], finished: ['انتهت', 'fin'], postponed: ['مؤجلة', 'off'], cancelled: ['ملغاة', 'off'] };
  const names = (x) => (window.YR_NAMES ? { h: window.YR_NAMES.team(x.home_team), a: window.YR_NAMES.team(x.away_team) } : { h: x.home_team, a: x.away_team });
  const lg = (x) => (window.YR_NAMES?.league ? window.YR_NAMES.league(x.league_label || x.league || '') : (x.league_label || x.league || ''));
  const clock = (x) => (x.kickoff ? new Date(x.kickoff).toLocaleTimeString('ar-EG-u-nu-latn', { timeZone: 'Africa/Cairo', hour: '2-digit', minute: '2-digit' }) : '');
  function row(x) {
    const s = ST[x.status] || ST.scheduled; const n = names(x);
    const sc = (x.status === 'scheduled' || x.home_score == null) ? clock(x) || '—' : `${x.home_score} - ${x.away_score}`;
    const crest = (u, t) => (u ? `<img src="${esc(u)}" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.replaceWith(Object.assign(document.createElement('i'),{textContent:'${esc([...String(t || '؟')][0] || '؟')}'}))">` : `<i>${esc([...String(t || '؟')][0] || '؟')}</i>`);
    return `<div class="cc-m" data-s="${s[1]}"><span class="cc-m-lg">${esc(lg(x))}</span>
      <span class="cc-m-t">${crest(x.home_logo, n.h)}<b>${esc(n.h)}</b></span>
      <span class="cc-m-sc" dir="ltr">${esc(sc)}</span>
      <span class="cc-m-t">${crest(x.away_logo, n.a)}<b>${esc(n.a)}</b></span>
      <span class="cc-m-st"><em>${s[0]}</em>${x.status === 'live' && x.minute ? `<small dir="ltr">${esc(x.minute)}'</small>` : ''}</span></div>`;
  }

  /* ---------- الرئيسية ---------- */
  const tile = (label, val, sub, tone) => `<div class="cc-tile" data-t="${tone || ''}"><small>${label}</small><b>${val}</b><span>${sub || ''}</span></div>`;
  async function cnt(table, q) { try { let r = db.from(table).select('*', { count: 'exact', head: true }); if (q) r = q(r); const { count, error } = await r; return error ? null : count; } catch { return null; } }
  let dashBusy = false;
  async function loadDashboard() {
    if (dashBusy) return; dashBusy = true;
    const ops = $('cc-ops'); if (ops) ops.innerHTML = '<div class="cc-tile"><small>جارٍ التحميل…</small><b>—</b></div>';
    $('cc-live-list').innerHTML = '<p class="note">جارٍ التحميل…</p>';
    const [fx, news, orders, pushSubs] = await Promise.all([
      fixtures(cairo(0)),
      cnt('news'), cnt('orders', (r) => r.eq('status', 'new')), cnt('push_subscriptions'),
    ]);
    const list = fx.list || []; const live = list.filter((x) => x.status === 'live');
    const leagues = new Set(list.map((x) => x.league_label || x.league)).size;
    const v = (n) => (n == null ? '—' : nf.format(n));
    if ($('cc-bell-n')) { $('cc-bell-n').hidden = !orders; $('cc-bell-n').textContent = orders || ''; }
    const ob = $('orders-badge'); if (ob) { ob.hidden = !orders; ob.textContent = orders || ''; }
    ops.innerHTML = [
      tile('مباريات مباشرة الآن', fx.error ? '—' : nf.format(live.length), fx.error ? 'تعذّر جلب المباريات' : (live.length ? 'جارية حاليًا' : 'لا توجد مباراة جارية'), live.length ? 'live' : ''),
      tile('مباريات اليوم', fx.error ? '—' : nf.format(list.length), fx.via === 'sports-data' ? 'من المصدر المسؤول' : 'من المصدر الانتقالي'),
      tile('بطولات اليوم', fx.error ? '—' : nf.format(leagues), 'بطولة بها مباريات'),
      tile('الأخبار المنشورة', v(news), 'إجمالي الأخبار'),
      tile('طلبات جديدة', v(orders), orders ? 'بانتظار المراجعة' : 'لا توجد طلبات جديدة', orders ? 'warn' : ''),
      tile('مشتركو الإشعارات', v(pushSubs), 'أجهزة مشتركة'),
    ].join('');
    const show = (live.length ? live : list.filter((x) => x.status !== 'finished')).slice(0, 8);
    $('cc-live-list').innerHTML = fx.error ? `<p class="cc-empty bad">تعذّر جلب المباريات: ${esc(fx.error)}</p>` : show.length ? show.map(row).join('') : '<p class="cc-empty">لا توجد مباريات جارية أو قادمة اليوم في المصدر.</p>';
    dashBusy = false;
    loadHealth(fx); loadActivity(); loadAnalytics();
  }
  async function loadActivity() {
    const ol = $('cc-activity'); if (!ol) return;
    const { data, error } = await db.from('admin_audit').select('actor_email,action,target,created_at').order('created_at', { ascending: false }).limit(8);
    if (error) { ol.innerHTML = `<li class="cc-empty bad">تعذّر تحميل السجل: ${esc(error.message)}</li>`; return; }
    ol.innerHTML = (data || []).length ? data.map((r) => `<li><i></i><div><b>${esc(r.action || '')}${r.target ? ` · ${esc(String(r.target).slice(0, 40))}` : ''}</b><small>${esc((r.actor_email || '').split('@')[0])} — ${esc(new Date(r.created_at).toLocaleString('ar-EG-u-nu-latn', { timeZone: 'Africa/Cairo', dateStyle: 'medium', timeStyle: 'short' }))}</small></div></li>`).join('') : '<li class="cc-empty">لا توجد عمليات مسجّلة بعد.</li>';
  }
  function bars(title, rows, unit) {
    const max = Math.max(1, ...rows.map((r) => r.v)); const total = rows.reduce((a, r) => a + r.v, 0);
    const W = 280; const H = 84; const bw = W / rows.length;
    return `<figure class="cc-ch"><figcaption><b>${title}</b><span>${nf.format(total)} ${unit}</span></figcaption>
      <svg viewBox="0 0 ${W} ${H + 14}" role="img" aria-label="${title}: ${nf.format(total)} ${unit}">${rows.map((r, i) => { const h = Math.round((r.v / max) * H); return `<rect x="${(i * bw + 2).toFixed(1)}" y="${H - h}" width="${(bw - 4).toFixed(1)}" height="${Math.max(h, r.v ? 2 : 1)}" rx="2"><title>${r.d}: ${nf.format(r.v)}</title></rect>`; }).join('')}<line x1="0" x2="${W}" y1="${H + .5}" y2="${H + .5}"/></svg></figure>`;
  }
  async function loadAnalytics() {
    const host = $('cc-an'); if (!host) return;
    const days = Array.from({ length: 14 }, (_, i) => cairo(i - 13));
    const [st, nw, od] = await Promise.all([
      db.from('site_stats').select('day,hits').gte('day', days[0]).limit(5000),
      db.from('news').select('created_at').gte('created_at', new Date(Date.now() - 14 * 864e5).toISOString()).limit(2000),
      db.from('orders').select('created_at').gte('created_at', new Date(Date.now() - 14 * 864e5).toISOString()).limit(2000),
    ]);
    const by = (arr, f) => { const m = Object.fromEntries(days.map((d) => [d, 0])); (arr || []).forEach((r) => { const k = f(r); if (k in m) m[k] += (r.hits ?? 1); }); return days.map((d) => ({ d, v: m[d] })); };
    const toDay = (r) => new Date(r.created_at).toLocaleDateString('en-CA', { timeZone: 'Africa/Cairo' });
    const out = [];
    out.push(st.error ? '<p class="cc-empty">الزيارات: غير متاحة (جدول site_stats)</p>' : bars('الزيارات', by(st.data, (r) => r.day), 'زيارة'));
    out.push(nw.error ? '' : bars('الأخبار المنشورة', by(nw.data, toDay), 'خبر'));
    out.push(od.error ? '' : bars('الطلبات', by(od.data, toDay), 'طلب'));
    host.innerHTML = out.join('');
  }

  /* ---------- الصحة: فحوص فعلية فقط ---------- */
  const hrow = (lv, t, d) => `<li class="cc-h" data-l="${lv}"><i aria-hidden="true"></i><div><b>${esc(t)}</b><small>${esc(d)}</small></div><em>${{ ok: 'يعمل', warn: 'تنبيه', bad: 'متوقف', unk: 'غير مختبر' }[lv]}</em></li>`;
  async function loadHealth(fx) {
    const ul = $('cc-health'); if (!ul) return; ul.innerHTML = hrow('unk', 'جارٍ الفحص…', '');
    const rows = []; let worst = 'ok';
    const bump = (l) => { const o = { ok: 0, unk: 1, warn: 2, bad: 3 }; if (o[l] > o[worst]) worst = l; };
    const add = (l, t, d) => { rows.push(hrow(l, t, d)); bump(l); };
    // قاعدة البيانات
    try { const t0 = performance.now(); const { error } = await tmo(db.from('site_settings').select('key', { head: true, count: 'exact' })); const ms = Math.round(performance.now() - t0); error ? add('bad', 'قاعدة البيانات', error.message) : add('ok', 'قاعدة البيانات', `استجابة خلال ${ms} مللي ثانية`); } catch (e) { add('bad', 'قاعدة البيانات', e.message); }
    // SportSRC
    try {
      const st = await tmo(fn('sportsrc', { action: 'status' }));
      if (!st.hasKey) add('bad', 'SportSRC', 'المفتاح غير مضاف.');
      else {
        let acc = null; try { acc = await tmo(fn('sportsrc', { action: 'test', type: 'account' })); } catch (e) { acc = { err: e.message }; }
        if (acc.err) add('bad', 'SportSRC', acc.err);
        else if (acc.status >= 200 && acc.status < 300) { const low = acc.remaining != null && acc.limit && acc.remaining < acc.limit * 0.1; add(!st.enabled ? 'warn' : low ? 'warn' : 'ok', 'SportSRC', `${st.enabled ? 'مفعّل' : 'مقفول'} — المتبقي اليوم: ${acc.remaining ?? '—'} من ${acc.limit ?? '—'}`); }
        else add('bad', 'SportSRC', `رد المصدر برمز ${acc.status}`);
      }
    } catch (e) { add('bad', 'SportSRC', e.message); }
    try {
      const sa = await tmo(fn('sports-data', { action: 'test', source: 'sportapi' }), 12000);
      if (sa.ok) add('ok', 'SportAPI.ai', `نجح الاختبار — ${nf.format(sa.count ?? 0)} مباراة اليوم — المتبقي: ${sa.remaining ?? '—'} من ${sa.limit ?? '—'}`);
      else add(/غير مضاف/.test(sa.error || '') ? 'unk' : 'bad', 'SportAPI.ai', sa.error || 'فشل الاختبار');
    } catch (e) { add('unk', 'SportAPI.ai', /غير منشورة/.test(e.message) ? 'دالة sports-data غير منشورة بعد — لم يُختبر.' : e.message); }
    // مصدر المباريات الحالي
    if (fx) { if (fx.error) add('bad', 'مصدر جدول المباريات الحالي (انتقالي)', fx.error); else add(fx.list.length ? 'ok' : 'warn', 'مصدر جدول المباريات الحالي (انتقالي)', fx.list.length ? `${nf.format(fx.list.length)} مباراة اليوم${fx.from === 'sportsrc' ? ' (من SportSRC)' : ''}` : 'رد فارغ لليوم.'); }
    // نسخة احتياطية
    const snap = await db.from('fixture_overrides').select('fixture_id', { count: 'exact', head: true }).not('snapshot', 'is', null);
    snap.error ? add('warn', 'المباريات المحفوظة', 'غير متاحة (شغّل supabase-snapshot.sql)') : add(snap.count ? 'ok' : 'warn', 'المباريات المحفوظة', `${nf.format(snap.count || 0)} مباراة محفوظة كنسخة احتياطية`);
    ul.innerHTML = rows.join('');
    const sys = $('cc-sys'); if (sys) { sys.dataset.l = worst; sys.querySelector('em').textContent = { ok: 'كل الفحوص ناجحة', warn: 'يوجد تنبيه', bad: 'يوجد عطل', unk: 'لم يُفحص' }[worst]; }
  }

  /* ---------- المباريات المباشرة ---------- */
  const lv = { f: 'live', list: [], from: null };
  async function loadLive() {
    const host = $('lv-list'); if (!host) return; host.innerHTML = '<p class="note">جارٍ التحميل…</p>';
    const off = Number($('lv-day').value) || 0; const r = await fixtures(cairo(off));
    lv.list = r.list; lv.from = r.from; lv.via = r.via; lv.err = r.error; paintLive();
  }
  function paintLive() {
    const host = $('lv-list'); const q = ($('lv-q').value || '').trim().toLowerCase();
    if (lv.err) { host.innerHTML = `<p class="cc-empty bad">تعذّر جلب المباريات: ${esc(lv.err)}</p>`; return; }
    const pick = { live: (x) => x.status === 'live', up: (x) => x.status === 'scheduled', fin: (x) => x.status === 'finished', all: () => true }[lv.f];
    const rows = lv.list.filter(pick).filter((x) => { if (!q) return true; const n = names(x); return `${n.h} ${n.a} ${lg(x)} ${x.home_team} ${x.away_team}`.toLowerCase().includes(q); });
    host.innerHTML = rows.length ? rows.map(row).join('') : `<p class="cc-empty">${lv.f === 'live' ? 'لا توجد مباريات جارية الآن.' : 'لا توجد مباريات مطابقة.'}</p>`;
    $('lv-note').textContent = lv.via === 'sports-data' ? `المصدر المسؤول: ${lv.from === 'sportapi' ? 'SportAPI.ai' : 'SportSRC'}. الكاش 30 ثانية للمباريات المباشرة.` : lv.from === 'sportsrc' ? 'المصدر: SportSRC (قائمة احتياطية).' : lv.from ? 'المصدر: المصدر القديم (انتقالي): دالة sports-data غير منشورة أو لا يوجد مفتاح.' : '';
  }
  document.addEventListener('click', (e) => { const b = e.target.closest('#lv-seg [data-f]'); if (!b) return; lv.f = b.dataset.f; document.querySelectorAll('#lv-seg [data-f]').forEach((x) => x.classList.toggle('on', x === b)); paintLive(); });
  document.addEventListener('input', (e) => { if (e.target.id === 'lv-q') paintLive(); });
  document.addEventListener('change', (e) => { if (e.target.id === 'lv-day') loadLive(); });

  /* ---------- مصادر البيانات ---------- */
  const pill = (id, s, t) => { const p = $(id); if (p) { p.dataset.s = s; p.textContent = t; } };
  async function testSportsrc() {
    const set = (k, v) => { const e = $(k); if (e) e.textContent = v; };
    pill('cs-sr-pill', 'unk', 'جارٍ الفحص…'); set('cs-sr-msg', '');
    const at = new Date().toLocaleTimeString('ar-EG-u-nu-latn', { timeZone: 'Africa/Cairo', hour: '2-digit', minute: '2-digit' });
    try {
      const st = await tmo(fn('sportsrc', { action: 'status' }));
      set('cs-sr-key', st.hasKey ? 'مضاف' : 'غير مضاف'); set('cs-sr-on', st.enabled ? 'مفعّل' : 'مقفول');
      if (!st.hasKey) { pill('cs-sr-pill', 'bad', 'لا يوجد مفتاح'); set('cs-sr-msg', 'أضف المفتاح كسر SPORTSRC_KEY في Supabase.'); set('cs-sr-at', at); return; }
      const acc = await tmo(fn('sportsrc', { action: 'test', type: 'account' }));
      let rem = acc.remaining; let lim = acc.limit; if (rem == null) { try { const d = JSON.parse(String(acc.body).replace(/^\/\/.*\n/, '')); const x = d.data ?? d; rem = x.remaining; lim = x.limit_daily; } catch { /* */ } } set('cs-sr-rem', `${rem ?? '—'} / ${lim ?? '—'}`); set('cs-sr-at', at);
      if (acc.status >= 200 && acc.status < 300) { pill('cs-sr-pill', st.enabled ? 'ok' : 'warn', st.enabled ? 'متصل' : 'متصل (مقفول)'); set('cs-sr-msg', 'نجح الاختبار الفعلي لحساب المصدر.'); }
      else { pill('cs-sr-pill', 'bad', 'فشل'); set('cs-sr-msg', `رد المصدر برمز ${acc.status}.`); }
    } catch (e) { pill('cs-sr-pill', 'bad', 'فشل'); set('cs-sr-msg', e.message); set('cs-sr-at', at); }
  }
  async function testSportapi() {
    const set = (k, v) => { const e = $(k); if (e) e.textContent = v; };
    pill('cs-sa-pill', 'unk', 'جارٍ الفحص…'); set('cs-sa-msg', '');
    const at = new Date().toLocaleTimeString('ar-EG-u-nu-latn', { timeZone: 'Africa/Cairo', hour: '2-digit', minute: '2-digit' });
    try {
      const r = await tmo(fn('sports-data', { action: 'test', source: 'sportapi' }), 15000); set('cs-sa-at', at);
      if (r.ok) { set('cs-sa-key', 'مضاف'); set('cs-sa-n', String(r.count ?? 0)); set('cs-sa-rem', `${r.remaining ?? '—'} / ${r.limit ?? '—'}`); pill('cs-sa-pill', 'ok', 'متصل'); set('cs-sa-msg', 'نجح الاختبار الفعلي (جلب مباريات اليوم).'); }
      else { set('cs-sa-key', /غير مضاف/.test(r.error || '') ? 'غير مضاف' : 'مضاف'); pill('cs-sa-pill', 'bad', 'فشل'); set('cs-sa-msg', r.error || 'فشل الاختبار'); }
    } catch (e) { pill('cs-sa-pill', 'bad', 'فشل'); set('cs-sa-msg', /غير منشورة/.test(e.message) ? 'دالة sports-data غير منشورة في Supabase بعد.' : e.message); set('cs-sa-at', at); }
  }
  let cfg = null;
  async function loadCfg() {
    const msg = $('cs-cfg-msg');
    try {
      cfg = await tmo(fn('sports-data', { action: 'config_get' }));
      document.querySelectorAll('#cs-matrix select[data-kind]').forEach((sel) => {
        const k = sel.dataset.kind;
        [...sel.options].forEach((o) => { o.disabled = !cfg.caps[o.value].includes(k) || !cfg.keys[o.value]; o.textContent = (o.value === 'sportapi' ? 'SportAPI.ai' : 'SportSRC') + (!cfg.keys[o.value] ? ' (بلا مفتاح)' : cfg.premium[o.value].includes(k) ? ' (خطة مدفوعة)' : ''); });
        sel.value = cfg.config[k]; sel.disabled = false; sel.style.opacity = 1;
      });
      msg.textContent = ''; $('cs-save').disabled = false;
    } catch (e) {
      document.querySelectorAll('#cs-matrix select[data-kind]').forEach((s) => { s.disabled = true; s.style.opacity = .6; });
      $('cs-save').disabled = true; msg.textContent = /غير منشورة/.test(e.message) ? 'دالة sports-data غير منشورة في Supabase بعد، لذلك الاختيار مقفول.' : e.message;
    }
  }
  document.addEventListener('click', async (e) => {
    if (e.target.closest('#cs-sr-test')) testSportsrc();
    if (e.target.closest('#cs-sa-test')) testSportapi();
    if (e.target.closest('#cs-samples-btn')) {
      const b = $('cs-samples-btn'); const m = $('cs-samples-msg'); b.disabled = true; m.textContent = 'جارٍ الجمع… (قد يستغرق نصف دقيقة)';
      try { const r = await tmo(fn('sports-data', { action: 'samples' }), 60000); const blob = new Blob([JSON.stringify(r, null, 2)], { type: 'application/json' }); const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'sports-samples.json'; document.body.appendChild(a); a.click(); a.remove(); m.textContent = 'تم تنزيل الملف sports-samples.json — أرسله في الشات.'; } catch (err) { m.textContent = err.message; }
      b.disabled = false; return;
    }
    const sv = e.target.closest('#cs-save'); if (!sv) return;
    const body = {}; document.querySelectorAll('#cs-matrix select[data-kind]').forEach((s) => { body[s.dataset.kind] = s.value; });
    sv.disabled = true; const msg = $('cs-cfg-msg');
    try { await fn('sports-data', { action: 'config_set', config: body }); msg.textContent = 'تم الحفظ ✓'; } catch (err) { msg.textContent = err.message; }
    sv.disabled = false;
  });
  async function loadSources() { if (window.__srcLoad) window.__srcLoad(); if (window.yrSourcesFilter) window.yrSourcesFilter.load(); loadCfg(); testSportapi(); return testSportsrc(); }

  window.yrCC = { loadDashboard, loadLive, loadSources };
})();
