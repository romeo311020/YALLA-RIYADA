/* مركز الحساب: بيجمع في مكان واحد كل بيانات المستخدم الموجودة فعلًا (من غير بيانات وهمية).
   المصادر: Supabase (push_follows / push_prefs / match_reminders / match_saves / predictions / fixture_overrides)
   + تفضيلات المتصفح (فريقك المفضل، الثيم، شريط الأخبار). كل قراءة محكومة بـ RLS الحالية. */
(() => {
  'use strict';
  const db = window.yrSupabase; const $ = (id) => document.getElementById(id);
  if (!db || !$('acc-tiles')) return;
  const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const nAr = (n) => Number(n).toLocaleString('ar-EG-u-nu-latn');
  const ar = (n) => (window.YR_NAMES ? window.YR_NAMES.team(n) : n) || n;
  const when = (iso) => { try { return new Date(iso).toLocaleString('ar-EG-u-nu-latn', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', hour12: false, timeZone: 'Africa/Cairo' }); } catch { return ''; } };
  const day = (iso) => { try { return new Date(iso).toLocaleDateString('ar-EG-u-nu-latn', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Africa/Cairo' }); } catch { return ''; } };
  const empty = (ico, t, sub) => `<div class="ac-empty"><i aria-hidden="true">${ico}</i><b>${t}</b>${sub ? `<p class="note">${sub}</p>` : ''}</div>`;
  const fail = (t) => `<p class="note ac-err">${t || 'تعذّر التحميل، جرّب تاني.'}</p>`;
  let user = null; let pane = 'overview'; const seq = {};

  /* ---------- أسماء المباريات من النسخ المحفوظة (لو موجودة) ---------- */
  async function titles(ids) {
    const out = new Map(); if (!ids.length) return out;
    try { const r = await db.from('fixture_overrides').select('fixture_id,snapshot').in('fixture_id', ids).limit(200);
      (r.data || []).forEach((o) => { const s = o.snapshot; if (s && s.home_team && s.away_team) out.set(String(o.fixture_id), `${ar(s.home_team)} × ${ar(s.away_team)}`); }); } catch { /* اختياري */ }
    return out;
  }

  /* ---------- الصفحة الرئيسية: ملخصات المساحات + أول سطر ---------- */
  function homeStatic() {
    if (!user) return; const m = user.user_metadata || {}; const nm = m.full_name || m.display_name || m.name || (user.email || '').split('@')[0];
    const set = (id, v) => { const e = $(id); if (e) e.textContent = v || ''; };
    set('tl-profile-n', nm); set('tl-profile-s', providerOf(user)); set('tl-exp', themeNow() === 'light' ? 'مظهر فاتح' : 'مظهر داكن');
    set('tl-sec', user.last_sign_in_at ? 'آخر دخول ' + when(user.last_sign_in_at) : '');
    const P = window.YR_PREFS; const E = window.YR_ENT; const ch = $('tl-world-chips');
    if (ch) { const f = P && E ? P.favs().map((x) => E.get(x)).filter(Boolean) : []; ch.innerHTML = f.length ? f.map((e) => `<span class="pill">${esc(e.ar)}</span>`).join('') : '<span class="pill ghost">اختار فريقك</span>'; }
  }
  async function home(my) {
    homeStatic(); const hs = $('hero-sub'); const P = window.YR_PREFS;
    try {
      const r = await db.from('match_reminders').select('title,kickoff').is('sent_at', null).gte('kickoff', new Date().toISOString()).order('kickoff', { ascending: true }).limit(1);
      if (my !== seq.ov) return; const n = !r.error && r.data && r.data[0];
      if (hs) hs.innerHTML = n ? `<span aria-hidden="true">⏰</span> مباراتك الجاية: <b>${esc(n.title)}</b> · ${esc(when(n.kickoff))}` : (P && !P.favs().length ? '<span aria-hidden="true">⭐</span> اختار فريقك علشان نعرض مبارياته الأول.' : '');
    } catch { if (hs) hs.textContent = ''; }
    try {
      const r = await db.from('push_prefs').select('kinds').eq('user_id', user.id).maybeSingle(); if (my !== seq.ov) return;
      const ks = KS(); const k = (r.data && r.data.kinds) || {}; const on = ks.filter(([x]) => k[x] !== false).length;
      const pushOn = window.yrPush ? await window.yrPush.state() : null;
      const t = $('tl-notif'); if (t) t.textContent = r.error || !ks.length ? '–' : `${nAr(on)}/${nAr(ks.length)}`;
      const sm = $('tl-notif-s'); if (sm) sm.textContent = pushOn === 'on' ? 'أنواع شغّالة · الإشعارات مفعّلة على جهازك' : (pushOn === 'denied' ? 'أنواع شغّالة · الإشعارات محظورة في المتصفح' : 'أنواع شغّالة · فعّلها على جهازك');
    } catch { /* اختياري */ }
  }

  /* ---------- نظرة عامة ---------- */
  const count = async (q) => { try { const r = await q; return r.error ? null : (r.count ?? 0); } catch { return null; } };
  async function overview() {
    const my = (seq.ov = (seq.ov || 0) + 1); const set = (id, v) => { const e = $(id); if (e) e.textContent = v == null ? '–' : nAr(v); };
    const P = window.YR_PREFS; set('ov-favs', P ? P.favs().length : null);
    const [rem, sav] = await Promise.all([
      count(db.from('match_reminders').select('fixture_id', { count: 'exact', head: true }).is('sent_at', null)),
      count(db.from('match_saves').select('fixture_id', { count: 'exact', head: true })),
    ]);
    if (my !== seq.ov) return; set('ov-rem', rem); set('ov-saves', sav);
    set('tl-lib', rem == null && sav == null ? null : (rem || 0) + (sav || 0)); home(my);
    try {
      const r = await db.rpc('my_prediction_stats'); const s = !r.error && Array.isArray(r.data) ? r.data[0] : null;
      set('ov-pts', s ? s.points : null); const l = $('ov-pts-l'); if (l) l.textContent = s && s.rank ? `نقطة · ترتيبك #${nAr(s.rank)}` : 'نقاط التوقعات';
    } catch { set('ov-pts', null); }
    const host = $('ov-activity'); if (!host) return;
    try {
      const r = await db.from('predictions').select('fixture_id,home_team,away_team,pick_home,pick_away,result_home,result_away,points,settled,void,kickoff').order('kickoff', { ascending: false }).limit(5);
      if (my !== seq.ov) return; if (r.error) { host.innerHTML = fail(); return; }
      const rows = r.data || [];
      host.innerHTML = rows.length ? `<ul class="ac-list">${rows.map((p) => `<li><a href="match.html?fixture=${encodeURIComponent(p.fixture_id)}&sport=football"><b>${esc(ar(p.home_team))} × ${esc(ar(p.away_team))}</b><small>توقّعك ${nAr(p.pick_away)} : ${nAr(p.pick_home)}${p.settled && !p.void && p.result_home != null ? ` · النتيجة ${nAr(p.result_away)} : ${nAr(p.result_home)}` : ' · لسه'}</small></a>${p.settled && !p.void && p.points != null ? `<span class="tag">+${nAr(p.points)}</span>` : ''}</li>`).join('')}</ul>` : empty('🎯', 'لسه مفيش نشاط', 'أول ما تتوقع نتيجة مباراة هتظهر هنا. <a class="lnk" href="predictions.html">ابدأ التوقعات</a>');
    } catch { host.innerHTML = fail(); }
  }

  /* ---------- البيانات الشخصية + الأمان (معلومات) ---------- */
  const providerOf = (u) => {
    const providers = ((u.app_metadata && u.app_metadata.providers) || []).map((v) => String(v).toLowerCase());
    if (providers.includes('google')) return 'Google';
    if (providers.includes('facebook')) return 'Facebook';
    return 'البريد الإلكتروني وكلمة المرور';
  };
  const dl = (rows) => rows.filter((r) => r[1]).map(([k, v, ltr]) => `<div><dt>${k}</dt><dd${ltr ? ' dir="ltr"' : ''}>${esc(v)}</dd></div>`).join('');
  function info() {
    if (!user) return; const m = user.user_metadata || {};
    const pi = $('pf-info');
    const baseInfo = [['الاسم', m.full_name || m.display_name || m.name || ''], ['البريد الإلكتروني', user.email || '', 1], ['رقم الهاتف', 'غير مضاف', 1], ['طريقة الدخول', providerOf(user)], ['عضو منذ', user.created_at ? day(user.created_at) : '']];
    if (pi) {
      pi.innerHTML = dl(baseInfo);
      db.from('profiles').select('phone').eq('id', user.id).maybeSingle().then(({ data }) => {
        baseInfo[2][1] = data?.phone || 'غير مضاف';
        pi.innerHTML = dl(baseInfo);
      }).catch(() => {});
    }
    const si = $('sc-info'); if (si) si.innerHTML = dl([['البريد الإلكتروني', user.email || '', 1], ['طريقة الدخول', providerOf(user)], ['آخر دخول', user.last_sign_in_at ? when(user.last_sign_in_at) : ''], ['تأكيد البريد', user.email_confirmed_at || user.confirmed_at ? 'مؤكّد' : 'غير مؤكّد']]);
  }

  /* ---------- اهتماماتي: فريقك في المباريات ---------- */
  function favs() {
    const host = $('in-favs'); const P = window.YR_PREFS; const E = window.YR_ENT; if (!host) return;
    if (!P || !E) { host.innerHTML = fail('تعذّر تحميل قائمة الفرق.'); return; }
    const f = P.favs().map((s) => E.get(s)).filter(Boolean);
    host.innerHTML = f.length ? f.map((e) => `<span class="chip-x"><b>${esc(e.ar)}</b><button type="button" data-rm="${esc(e.slug)}" aria-label="إزالة ${esc(e.ar)}">✕</button></span>`).join('') : '<p class="note">لسه ما اخترتش فريق.</p>';
    const b = $('in-fav-add'); if (b) b.textContent = f.length ? 'تعديل فريقك' : 'اختار فريقك';
    homeStatic();
  }
  document.addEventListener('click', (e) => {
    const P = window.YR_PREFS; if (!P) return;
    const rm = e.target.closest('[data-rm]'); if (rm) { P.set(P.favs().filter((s) => s !== rm.dataset.rm)); return; }
    if (e.target.closest('#in-fav-add')) P.openPicker();
  });

  /* ---------- الإشعارات: أنواع الإشعارات (push_prefs.kinds) ---------- */
  let kinds = {}; let kindsOk = false; let dirty = false;
  const KS = () => window.YR_PUSH_KINDS || [];
  async function notif() {
    const host = $('nt-kinds'); if (!host) return; const save = $('nt-save');
    if (!KS().length) { host.innerHTML = fail(); return; }
    const r = await db.from('push_prefs').select('kinds').eq('user_id', user.id).maybeSingle();
    kindsOk = !r.error; kinds = (r.data && r.data.kinds) || {}; dirty = false;
    if (!kindsOk) { host.innerHTML = fail('تعذّر تحميل تفضيلات الإشعارات.'); if (save) save.disabled = true; return; }
    host.innerHTML = KS().map(([k, t, d]) => `<label class="ac-opt"><span><b>${esc(t)}</b><small>${esc(d)}</small></span><input type="checkbox" class="ac-sw" data-k="${esc(k)}"${kinds[k] !== false ? ' checked' : ''}></label>`).join('');
    if (save) save.disabled = true; const m = $('nt-msg'); if (m) m.textContent = '';
  }
  $('nt-kinds')?.addEventListener('change', (e) => { const c = e.target.closest('[data-k]'); if (!c) return; kinds[c.dataset.k] = c.checked; dirty = true; $('nt-save').disabled = false; $('nt-msg').textContent = ''; });
  $('nt-save')?.addEventListener('click', async () => {
    if (!user || !kindsOk || !dirty) return; const b = $('nt-save'); const m = $('nt-msg'); b.disabled = true; m.textContent = 'جارٍ الحفظ…';
    const clean = {}; KS().forEach(([k]) => { clean[k] = kinds[k] !== false; });
    const { error } = await db.from('push_prefs').upsert({ user_id: user.id, kinds: clean, updated_at: new Date().toISOString() }, { onConflict: 'user_id' });
    if (error) { m.textContent = 'تعذّر الحفظ: ' + error.message; b.disabled = false; } else { kinds = clean; dirty = false; m.textContent = 'تم حفظ التفضيلات ✓'; }
  });

  /* ---------- مفضلتي: التذكيرات والمباريات المحفوظة ---------- */
  const mrow = (id, title, sub, kind) => `<li><a href="match.html?fixture=${encodeURIComponent(id)}&sport=football"><b>${esc(title)}</b>${sub ? `<small>${esc(sub)}</small>` : ''}</a><button type="button" class="ac-x" data-del="${kind}" data-id="${esc(id)}" aria-label="إزالة">✕</button></li>`;
  async function favorites() {
    const my = (seq.fv = (seq.fv || 0) + 1); const a = $('fv-rem'); const b = $('fv-saves');
    const [rm, sv] = await Promise.all([
      db.from('match_reminders').select('fixture_id,title,kickoff').is('sent_at', null).order('kickoff', { ascending: true }).limit(60),
      db.from('match_saves').select('fixture_id,created_at').order('created_at', { ascending: false }).limit(60),
    ]);
    if (my !== seq.fv) return;
    a.innerHTML = rm.error ? fail() : ((rm.data || []).length ? `<ul class="ac-list">${rm.data.map((r) => mrow(r.fixture_id, r.title, when(r.kickoff), 'rem')).join('')}</ul>` : empty('⏰', 'مفيش تذكيرات', 'اضغط على 🔔 في أي مباراة هتبدأ علشان نفكّرك.'));
    if (sv.error) { b.innerHTML = fail(); return; }
    const ids = (sv.data || []).map((x) => x.fixture_id); const names = await titles(ids); (rm.data || []).forEach((r) => { if (!names.has(String(r.fixture_id))) names.set(String(r.fixture_id), r.title); });
    if (my !== seq.fv) return;
    b.innerHTML = ids.length ? `<ul class="ac-list">${sv.data.map((x) => mrow(x.fixture_id, names.get(String(x.fixture_id)) || `مباراة #${x.fixture_id}`, 'حفظتها ' + day(x.created_at), 'sv')).join('')}</ul>` : empty('🔖', 'مفيش مباريات محفوظة', 'احفظ أي مباراة من صفحة المشاهدة وهتلاقيها هنا.');
  }
  document.addEventListener('click', async (e) => {
    const d = e.target.closest('[data-del]'); if (!d || !user) return; d.disabled = true;
    const q = d.dataset.del === 'rem' ? db.from('match_reminders').delete().eq('user_id', user.id).eq('fixture_id', d.dataset.id) : db.from('match_saves').delete().eq('user_id', user.id).eq('fixture_id', d.dataset.id);
    const r = await q; if (r.error) { d.disabled = false; d.title = 'تعذّر الحذف'; return; }
    favorites(); overview();
  });

  /* ---------- التفضيلات والإعدادات ---------- */
  const themeNow = () => (document.documentElement.getAttribute('data-theme') === 'light' ? 'light' : 'dark');
  function settings() {
    document.querySelectorAll('[data-theme-set]').forEach((b) => { const on = b.dataset.themeSet === themeNow(); b.classList.toggle('on', on); b.setAttribute('aria-checked', String(on)); });
    const t = $('pf-ticker'); if (t) { let off = false; try { off = localStorage.getItem('yr-tk-pref') === 'off'; } catch { /* */ } t.checked = !off; }
    const l = $('pf-learn'); if (l) l.checked = window.YR_PREFS ? window.YR_PREFS.learnOn() : true;
  }
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-theme-set]'); if (!b) return;
    if (b.dataset.themeSet !== themeNow()) $('theme')?.click(); settings(); homeStatic();
  });
  $('pf-ticker')?.addEventListener('change', (e) => { try { if (e.target.checked) localStorage.removeItem('yr-tk-pref'); else localStorage.setItem('yr-tk-pref', 'off'); $('pf-msg').textContent = 'تم الحفظ — هيظهر أثره في الصفحة الجاية.'; } catch { $('pf-msg').textContent = 'المتصفح مانع الحفظ.'; } });
  $('pf-learn')?.addEventListener('change', (e) => { window.YR_PREFS?.setLearn(e.target.checked); $('pf-msg').textContent = 'تم الحفظ.'; });

  /* ---------- الأمان: الخروج من كل الأجهزة ---------- */
  $('logout-all')?.addEventListener('click', async () => {
    const b = $('logout-all'); const m = $('sc-msg'); if (!confirm('هتخرج من كل الأجهزة اللي مسجّل عليها. متأكد؟')) return;
    b.disabled = true; m.textContent = 'جارٍ تسجيل الخروج…';
    try { const { error } = await db.auth.signOut({ scope: 'global' }); if (error) throw error; location.href = 'account.html'; }
    catch (err) { b.disabled = false; m.textContent = 'تعذّر الخروج من كل الأجهزة: ' + (err.message || ''); }
  });

  /* ---------- تحميل كل قسم عند فتحه ---------- */
  const LOAD = { overview, interests: favs, notifications: notif, favorites, settings, profile: info, security: info };
  const run = (name) => { pane = name; if (!user) return; try { const f = LOAD[name]; if (f) Promise.resolve(f()).catch(() => {}); } catch { /* */ } };
  document.addEventListener('yr-pane', (e) => run(e.detail));
  document.addEventListener('yr-follows', () => { if (pane === 'overview') overview(); });
  const boot = (u) => { user = u || null; if (user) { info(); run(pane); favs(); settings(); } };
  const wait = (f) => { const E = window.YR_ENT; if (E && E.ready) E.ready.then(f, f); else f(); };
  if (window.YR_PREFS) window.YR_PREFS.onChange(() => { favs(); if (pane === 'overview') overview(); settings(); });
  wait(() => { db.auth.getSession().then(({ data }) => boot(data && data.session && data.session.user)); });
  db.auth.onAuthStateChange((_e, s) => { setTimeout(() => boot(s && s.user), 0); });
})();
