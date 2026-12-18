/* لوحة إدارة YALLA AI: المزودون · الموديلات · الاستخدام · الإعدادات · السجلات (كلها عبر دالة yalla-ai للأدمن فقط) */
(() => {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const h = (t, c, txt) => { const e = document.createElement(t); if (c) e.className = c; if (txt != null) e.textContent = txt; return e; };
  const db = window.yrSupabase; let D = null; let tab = 'setup'; let paintSetup = null; let busy = false;
  const KIND_HELP = {
    gemini: 'مفتاح من Google AI Studio.', openrouter: 'مفتاح من openrouter.ai (فيه موديلات مجانية بوسم :free).', zai: 'مفتاح من Z.AI (endpoint: api.z.ai/api/paas/v4).',
    cloudflare: 'API Token (صلاحية Workers AI) + Account ID من لوحة Cloudflare.', sambanova: 'مفتاح من cloud.sambanova.ai.', nvidia: 'مفتاح من build.nvidia.com (NVIDIA NIM).',
  };
  async function call(body) {
    const s = await db.auth.getSession(); const tk = s?.data?.session?.access_token;
    const r = await fetch(`${window.YR_SUPABASE_URL}/functions/v1/yalla-ai`, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tk || window.YR_SUPABASE_PUBLISHABLE_KEY}`, apikey: window.YR_SUPABASE_PUBLISHABLE_KEY }, body: JSON.stringify(body) });
    const j = await r.json().catch(() => null); if (!r.ok) throw new Error((j && j.message) || `خطأ ${r.status}`); return j;
  }
  const msg = (t, err) => { const m = $('yai-msg'); if (!m) return; m.textContent = t || ''; m.className = 'note ya-msg' + (err ? ' err' : t ? ' ok' : ''); if (t) { clearTimeout(msg.t); msg.t = setTimeout(() => { m.textContent = ''; }, 7000); } };
  async function act(btn, fn) { if (busy) return; busy = true; const old = btn && btn.textContent; if (btn) { btn.disabled = true; btn.textContent = '…'; } try { await fn(); } catch (e) { msg(e.message || 'حصل خطأ', true); } finally { busy = false; if (btn) { btn.disabled = false; btn.textContent = old; } } }
  const fmt = (iso) => { if (!iso) return 'لم يُختبر'; try { return new Date(iso).toLocaleString('ar-EG-u-nu-latn', { dateStyle: 'short', timeStyle: 'short' }); } catch { return ''; } };
  const badge = (t, k) => h('span', 'ya-b ' + (k || ''), t);
  const field = (label, input) => { const l = h('label', 'ya-f'); l.append(h('span', '', label), input); return l; };
  const inp = (v, o = {}) => { const i = h('input'); i.type = o.type || 'text'; i.value = v ?? ''; if (o.ph) i.placeholder = o.ph; if (o.max) i.maxLength = o.max; if (o.dir) i.dir = o.dir; i.autocomplete = 'off'; return i; };
  const chk = (label, v) => { const l = h('label', 'ya-c'); const i = h('input'); i.type = 'checkbox'; i.checked = !!v; l.append(i, h('span', '', label)); return { l, i }; };
  const provName = (id) => (D.providers.find((p) => p.id === id) || {}).name || '؟';

  async function load() {
    const root = $('yai-root'); if (!root) return;
    if (!root.dataset.ready) { root.dataset.ready = '1'; root.innerHTML = '<div class="ya-tabs" id="yai-tabs" role="tablist"></div><p class="note ya-msg" id="yai-msg" role="status"></p><div id="yai-body"><p class="note">جارٍ التحميل…</p></div>'; }
    try { D = await call({ action: 'admin_load' }); } catch (e) { $('yai-body').replaceChildren(h('p', 'note ya-msg err', e.message + ' — تأكد إن دالة yalla-ai اتنشرت وإن SQL شغّال.')); return; }
    render();
  }
  function render() {
    const T = [['setup', 'الإعداد'], ['usage', 'الاستخدام'], ['settings', 'الإعدادات'], ['logs', 'السجلات'], ['advanced', 'متقدم']];
    const tabs = $('yai-tabs'); tabs.replaceChildren();
    T.forEach(([k, l]) => { const b = h('button', 'ya-t' + (k === tab ? ' on' : ''), l); b.type = 'button'; b.setAttribute('role', 'tab'); b.setAttribute('aria-selected', k === tab ? 'true' : 'false'); b.addEventListener('click', () => { tab = k; render(); }); tabs.append(b); });
    const body = $('yai-body'); body.replaceChildren(); paintSetup = null; ({ setup: vSetup, usage: vUsage, settings: vSettings, logs: vLogs, advanced: vAdvanced })[tab](body);
  }
  function vAdvanced(root) {
    root.append(h('p', 'note ya-warn', 'ده قسم للخبراء: كل إعدادات المزودين والموديلات بالتفصيل. للاستخدام العادي كفاية تبويب «الإعداد».'));
    const a = h('div'); const b = h('div'); root.append(h('h3', 'ya-h', 'المزودون'), a, h('h3', 'ya-h', 'الموديلات'), b); vProviders(a); vModels(b);
  }

  /* ---------- المزودون ---------- */
  function vProviders(root) {
    root.append(h('p', 'note', 'المفاتيح بتتخزّن في جدول مقفول على السيرفر ومش بترجع للمتصفح أبدًا. تقدر برضو تستخدم Supabase Secrets (مثلًا OPENROUTER_API_KEY) بدل اللوحة.'));
    const grid = h('div', 'ya-grid');
    D.providers.forEach((p) => {
      const c = h('div', 'ya-card'); const top = h('div', 'ya-top'); top.append(h('b', '', p.name));
      top.append(badge(p.status === 'ok' ? 'متصل' : p.status === 'error' ? 'خطأ' : 'لم يُختبر', p.status === 'ok' ? 'ok' : p.status === 'error' ? 'bad' : ''), badge(p.enabled ? 'مفعّل' : 'معطّل', p.enabled ? 'ok' : ''));
      c.append(top, h('p', 'note', KIND_HELP[p.kind] || ''));
      const src = { db: 'محفوظ من اللوحة', env: 'من Supabase Secrets', legacy: 'المفتاح القديم (api_keys: gemini)', none: 'لا يوجد مفتاح' }[p.key_source];
      c.append(h('p', 'ya-ks ' + (p.has_key ? 'ok' : 'bad'), 'المفتاح: ' + src));
      const key = inp('', { type: 'password', ph: p.has_key ? 'اتركه فاضي لو مش هتغيّره' : 'الصق المفتاح هنا', dir: 'ltr' }); key.autocomplete = 'new-password';
      const base = inp(p.base_url || '', { ph: 'https://…', dir: 'ltr' }); const acct = p.kind === 'cloudflare' ? inp(p.account_id || '', { ph: '32 حرف hex', dir: 'ltr' }) : null;
      const en = chk('تفعيل المزود', p.enabled);
      c.append(field('API Key', key), field('Base URL', base)); if (acct) c.append(field('Account ID', acct)); c.append(en.l);
      if (p.last_error) c.append(h('p', 'ya-err', `آخر خطأ: ${p.last_error}`)); c.append(h('p', 'note', 'آخر اختبار: ' + fmt(p.last_tested_at)));
      const acts = h('div', 'ya-acts');
      const save = h('button', 'btn primary', 'حفظ'); save.type = 'button';
      save.addEventListener('click', () => act(save, async () => { const b = { action: 'admin_provider_save', id: p.id, enabled: en.i.checked, base_url: base.value.trim() }; if (acct) b.account_id = acct.value.trim(); if (key.value.trim()) b.secret = key.value.trim(); await call(b); msg('تم الحفظ.'); await load(); }));
      const test = h('button', 'btn outline', 'اختبار الاتصال'); test.type = 'button';
      test.addEventListener('click', () => act(test, async () => { const r = await call({ action: 'admin_provider_test', id: p.id }); msg(r.message, r.ok === false); await load(); }));
      const disc = h('button', 'btn outline', 'اكتشاف الموديلات'); disc.type = 'button'; disc.addEventListener('click', () => act(disc, () => discover(p, c)));
      acts.append(save, test, disc);
      if (p.key_source === 'db') { const clr = h('button', 'btn outline danger', 'حذف المفتاح'); clr.type = 'button'; clr.addEventListener('click', () => { if (confirm('حذف مفتاح ' + p.name + ' من اللوحة؟')) act(clr, async () => { await call({ action: 'admin_provider_save', id: p.id, clear_secret: true }); msg('اتحذف المفتاح.'); await load(); }); }); acts.append(clr); }
      c.append(acts); const slot = h('div', 'ya-disc'); slot.dataset.slot = p.id; c.append(slot); grid.append(c);
    });
    root.append(grid);
  }
  async function discover(p, card) {
    const slot = card.querySelector('.ya-disc'); slot.replaceChildren();
    const r = await call({ action: 'admin_discover', id: p.id });
    if (!r.supported) { slot.append(h('p', 'note ya-msg err', r.note || 'المزود ده مفيهوش اكتشاف تلقائي. أضف الموديل يدويًا من تبويب «الموديلات».')); return; }
    if (r.note) slot.append(h('p', 'note', r.note));
    const list = h('div', 'ya-dl'); const picks = [];
    r.models.forEach((m) => { const row = h('label', 'ya-c'); const i = h('input'); i.type = 'checkbox'; i.disabled = m.exists; row.append(i, h('span', '', `${m.label}${m.vision ? ' · صور' : ''}${m.tools ? ' · أدوات' : ''}${m.exists ? ' (مضاف)' : ''}`)); list.append(row); picks.push([i, m]); });
    const imp = h('button', 'btn primary', 'إضافة المحدد (معطّلة لحد ما تفعّلها)'); imp.type = 'button';
    imp.addEventListener('click', () => act(imp, async () => { const sel = picks.filter(([i]) => i.checked).map(([, m]) => m); const x = await call({ action: 'admin_import', provider_id: p.id, models: sel }); msg(`اتضاف ${x.count} موديل. فعّلهم من تبويب «الموديلات» بعد الاختبار.`); await load(); }));
    slot.append(h('p', 'note', `${r.models.length} موديل متاح`), list, imp);
  }


  /* ---------- الإعداد (الصفحة الرئيسية المبسّطة) ---------- */
  function vSetup(root) {
    const stat = h('div', 'ya-stat'), s1 = h('section', 'ya-step'), s2 = h('section', 'ya-step'), s3 = h('section', 'ya-step');
    const provEl = h('div', 'ya-plist'), modEl = h('div', 'ya-mlist'), logEl = h('ul', 'ya-log');
    s1.append(h('h3', 'ya-sh', '① المفتاح'), h('p', 'note', 'اختار مزود وحط مفتاحه. ابدأ بواحد بس (Gemini أو OpenRouter كفاية).'), provEl);
    const autoBtn = h('button', 'btn primary ya-big', '⚡ اضبط الموديلات تلقائيًا'); autoBtn.type = 'button'; autoBtn.addEventListener('click', () => act(autoBtn, () => autoSetup(logEl)));
    s2.append(h('h3', 'ya-sh', '② الموديلات'), h('p', 'note', 'الزرار بيجيب أحسن الموديلات ويختبرها ويفعّل الشغّال ويحدد الافتراضي. مفيش حاجة بتتمسح.'), autoBtn, logEl, modEl);
    const open = h('a', 'btn outline', 'افتح YALLA AI وجرّبه'); open.href = 'ai.html'; open.target = '_blank'; open.rel = 'noopener';
    s3.append(h('h3', 'ya-sh', '③ جرّب'), h('p', 'note', 'اكتب سؤال عن مباراة. لو في مشكلة بص في تبويب «السجلات».'), open);
    root.append(stat, s1, s2, s3);
    const dot = (ok) => h('span', 'ya-dot ' + (ok ? 'ok' : 'bad'));
    function paint() {
      const live = D.models.filter((m) => m.enabled && m.status === 'ok' && (D.providers.find((p) => p.id === m.provider_id) || {}).enabled && (D.providers.find((p) => p.id === m.provider_id) || {}).has_key);
      const def = D.models.find((m) => m.is_default && m.enabled); const keyed = D.providers.some((p) => p.has_key && p.enabled);
      const on = D.settings.enabled !== false; stat.replaceChildren(); stat.className = 'ya-stat ' + (live.length && on ? 'ok' : 'bad');
      const t = h('div', 'ya-stat-t');
      if (live.length && on) t.append(h('b', '', '✅ YALLA AI شغّال'), h('span', '', def ? `الموديل الأساسي: ${def.label} (${provName(def.provider_id)})` : 'مفيش موديل افتراضي — اضغط «اجعله الافتراضي» تحت.'));
      else { t.append(h('b', '', on ? '⛔ YALLA AI لسه مش شغّال' : '⏸ YALLA AI موقوف من الإعدادات')); const todo = []; if (!keyed) todo.push('ضيف مفتاح مزود (خطوة ①)'); else if (!live.length) todo.push('اضغط «اضبط الموديلات تلقائيًا» (خطوة ②)'); if (!on) todo.push('شغّله من الزرار'); t.append(h('span', '', 'اللي ناقص: ' + (todo.join(' ثم ') || '—'))); }
      const sw = h('button', 'btn outline', on ? 'إيقاف للمستخدمين' : 'تشغيل'); sw.type = 'button'; sw.addEventListener('click', () => act(sw, async () => { await call({ action: 'admin_settings_save', key: 'enabled', value: !on }); D = await call({ action: 'admin_load' }); paint(); }));
      stat.append(t, sw);
      provEl.replaceChildren();
      D.providers.forEach((p) => {
        const row = h('div', 'ya-prow'); const head = h('div', 'ya-prow-h'); head.append(dot(p.has_key && p.enabled), h('b', '', p.name), h('small', '', p.has_key ? (p.enabled ? 'مفتاح موجود' : 'مفتاح موجود (المزود موقوف)') : 'مفيش مفتاح'));
        const b = h('button', 'btn outline', p.has_key ? 'تغيير المفتاح' : 'إضافة مفتاح'); b.type = 'button'; head.append(b); row.append(head);
        const form = h('div', 'ya-pform'); form.hidden = true;
        const key = inp('', { type: 'password', ph: 'الصق المفتاح هنا', dir: 'ltr' }); key.autocomplete = 'new-password';
        const acct = p.kind === 'cloudflare' ? inp(p.account_id || '', { ph: 'Account ID (32 حرف)', dir: 'ltr' }) : null;
        const go = h('button', 'btn primary', 'حفظ واختبار'); go.type = 'button';
        go.addEventListener('click', () => act(go, async () => {
          if (!key.value.trim() && !p.has_key) { msg('الصق المفتاح الأول.', true); return; }
          const body = { action: 'admin_provider_save', id: p.id, enabled: true, base_url: p.base_url }; if (acct) body.account_id = acct.value.trim(); if (key.value.trim()) body.secret = key.value.trim();
          await call(body); key.value = ''; const r = await call({ action: 'admin_provider_test', id: p.id });
          msg(r.ok === false ? 'اتحفظ لكن الاتصال فشل: ' + r.message : 'اتحفظ والاتصال شغّال. دلوقتي اضغط «اضبط الموديلات تلقائيًا».', r.ok === false); D = await call({ action: 'admin_load' }); paint();
        }));
        form.append(h('p', 'note', KIND_HELP[p.kind] || ''), key); if (acct) form.append(acct); form.append(go); row.append(form);
        b.addEventListener('click', () => { form.hidden = !form.hidden; if (!form.hidden) key.focus(); });
        provEl.append(row);
      });
      modEl.replaceChildren(); const act2 = D.models.filter((m) => m.enabled);
      if (!act2.length) { modEl.append(h('p', 'ya-empty', 'مفيش موديلات مفعّلة لسه.')); return; }
      act2.forEach((m) => {
        const row = h('div', 'ya-mrow'); const info = h('div', 'ya-mi'); info.append(h('b', '', m.label), h('small', 'ya-mono', m.model_id), h('small', '', provName(m.provider_id)));
        const bs = h('div', 'ya-mb'); bs.append(badge(m.status === 'ok' ? 'شغّال' : 'مش متأكد', m.status === 'ok' ? 'ok' : 'bad')); if (m.is_default) bs.append(badge('افتراضي', 'ok')); if (m.is_fallback) bs.append(badge('احتياطي')); if (m.is_vision) bs.append(badge('للصور', 'ok')); if (m.vision) bs.append(badge('بيفهم صور'));
        const ac = h('div', 'ya-acts'); const mk = (l, fn) => { const x = h('button', 'btn outline', l); x.type = 'button'; x.addEventListener('click', () => act(x, async () => { try { await fn(); } catch (e) { msg(e.message, true); } D = await call({ action: 'admin_load' }); paint(); })); ac.append(x); };
        if (!m.is_default) mk('اجعله الافتراضي', () => call({ action: 'admin_model_flag', id: m.id, flag: 'default', on: true }));
        if (!m.is_fallback && !m.is_default) mk('احتياطي', () => call({ action: 'admin_model_flag', id: m.id, flag: 'fallback', on: true }));
        if (m.vision && !m.is_vision) mk('للصور', () => call({ action: 'admin_model_flag', id: m.id, flag: 'vision', on: true }));
        mk('إيقاف', () => call({ action: 'admin_model_save', id: m.id, provider_id: m.provider_id, model_id: m.model_id, label: m.label, ctx: m.ctx || '', vision: m.vision, streaming: m.streaming, tools: m.tools, enabled: false }));
        row.append(info, bs, ac); modEl.append(row);
      });
    }
    paintSetup = paint; paint();
  }

  /* ---------- الإعداد التلقائي (بيستخدم نفس أوامر الدالة: اكتشاف/استيراد/اختبار/تفعيل/أعلام) ---------- */
  const SKIP = /embed|image|imagen|veo|tts|audio|aqa|guard|moderat|whisper|rerank|robotics|live|transcri|speech|lyria|diffusion|flux|sora|dall/i;
  const score = (m) => { const t = (m.model_id + ' ' + (m.label || '')).toLowerCase(); let x = 0; if (/flash/.test(t)) x += 3; if (/lite|mini|small|nano|instruct|chat/.test(t)) x += 2; if (/:free|\(free\)/.test(t)) x += 2; if (/pro|opus|thinking|reason|deep|ultra|405b|120b/.test(t)) x -= 2; if (/preview|exp|beta/.test(t)) x -= 1; if (m.tools) x += 1; if (m.vision) x += 0.5; return x; };
  async function autoSetup(logEl) {
    const say = (t, k) => { const li = h('li', k || '', t); logEl.append(li); li.scrollIntoView({ block: 'nearest' }); };
    logEl.replaceChildren(); D = await call({ action: 'admin_load' });
    const provs = D.providers.filter((p) => p.has_key && p.enabled);
    if (!provs.length) { say('مفيش مزود مفعّل وعليه مفتاح. الصق المفتاح في كارت المزود، فعّله، واضغط حفظ، وبعدها ارجع هنا.', 'bad'); return; }
    const passed = [];
    for (const p of provs) {
      say(`▶ ${p.name}: جارٍ اكتشاف الموديلات…`);
      let r; try { r = await call({ action: 'admin_discover', id: p.id }); } catch (e) { say(`✗ ${p.name}: ${e.message}`, 'bad'); continue; }
      if (r.supported && r.models) {
        const pick = r.models.filter((m) => !m.exists && !SKIP.test(m.model_id)).sort((a, b) => score(b) - score(a)).slice(0, 4);
        if (pick.length) { try { await call({ action: 'admin_import', provider_id: p.id, models: pick }); say(`  اتضاف ${pick.length} موديل للاختبار.`); } catch (e) { say(`  تعذّر الإضافة: ${e.message}`, 'bad'); } }
      } else say(`  ${p.name}: ${r.note || 'مفيش اكتشاف تلقائي — أضف موديل يدويًا من تبويب الموديلات ثم أعد المحاولة.'}`, 'bad');
      D = await call({ action: 'admin_load' });
      const mine = D.models.filter((m) => m.provider_id === p.id && !SKIP.test(m.model_id) && m.status !== 'ok').sort((a, b) => score(b) - score(a)).slice(0, 6);
      const okAlready = D.models.filter((m) => m.provider_id === p.id && m.status === 'ok');
      okAlready.forEach((m) => passed.push(m));
      for (const m of mine) {
        let t; try { t = await call({ action: 'admin_model_test', id: m.id }); } catch (e) { t = { ok: false, message: e.message }; }
        if (t.ok) {
          try { await call({ action: 'admin_model_save', id: m.id, provider_id: m.provider_id, model_id: m.model_id, label: m.label, ctx: m.ctx || '', vision: m.vision, streaming: m.streaming, tools: m.tools, enabled: true }); say(`✓ ${m.label} — اشتغل واتفعّل.`, 'ok'); passed.push({ ...m, enabled: true, status: 'ok' }); }
          catch (e) { say(`✗ ${m.label}: ${e.message}`, 'bad'); }
        } else say(`✗ ${m.label} — ${String(t.message || 'فشل').slice(0, 160)}`, 'bad');
      }
    }
    D = await call({ action: 'admin_load' });
    const okEn = D.models.filter((m) => m.enabled && m.status === 'ok').sort((a, b) => score(b) - score(a));
    if (!okEn.length) { say('⚠ ولا موديل نجح في الاختبار. الأسباب فوق. غالبًا حصة المزود (429) أو المفتاح — جرّب مفتاح/مزود تاني.', 'bad'); if (paintSetup) paintSetup(); return; }
    const flag = async (m, f) => { try { await call({ action: 'admin_model_flag', id: m.id, flag: f, on: true }); return true; } catch { return false; } };
    let def = D.models.find((m) => m.is_default && m.enabled); if (!def) { def = okEn[0]; if (await flag(def, 'default')) say(`★ الافتراضي: ${def.label}`, 'ok'); }
    if (!D.models.some((m) => m.is_fallback && m.enabled)) { const fb = okEn.find((m) => m.id !== def.id && m.provider_id !== def.provider_id) || okEn.find((m) => m.id !== def.id); if (fb && await flag(fb, 'fallback')) say(`↺ الاحتياطي: ${fb.label}`, 'ok'); }
    if (!D.models.some((m) => m.is_vision && m.enabled)) { const vm = okEn.find((m) => m.vision); if (vm && await flag(vm, 'vision')) say(`🖼 موديل الصور: ${vm.label}`, 'ok'); else if (!vm) say('مفيش موديل ناجح بيدعم الصور — النص شغال والصور هتتفعّل لما تضيف موديل يدعمها.'); }
    say('✅ خلص. افتح ai.html وجرّب. (علامة «أدوات» بتتاخد من بيانات المزود؛ راجعها من تبويب «متقدم» لو محتاجها.)', 'ok'); if (paintSetup) paintSetup();
  }

  /* ---------- الموديلات ---------- */
  function vModels(root) {
    root.append(h('p', 'note', 'الموديل يظهر للمستخدمين فقط لو هو مفعّل ومزوّده مفعّل وله مفتاح. اختبر الموديل قبل ما تفعّله. الأعلام (افتراضي / احتياطي / صور) تتحدد بعد التفعيل.'));
    const add = h('details', 'ya-add'); add.append(h('summary', '', '＋ إضافة موديل يدويًا'));
    const ps = h('select'); D.providers.forEach((p) => { const o = h('option', '', p.name); o.value = p.id; ps.append(o); });
    const mid = inp('', { ph: 'Model ID عند المزود', dir: 'ltr', max: 200 }); const lab = inp('', { ph: 'الاسم الظاهر', max: 80 }); const ctx = inp('', { ph: 'حد السياق (اختياري)', type: 'number' });
    const v = chk('يدعم الصور', false); const s = chk('يدعم Streaming', true); const t = chk('يدعم الأدوات (Function Calling)', false);
    const go = h('button', 'btn primary', 'إضافة'); go.type = 'button';
    go.addEventListener('click', () => act(go, async () => { await call({ action: 'admin_model_save', provider_id: ps.value, model_id: mid.value, label: lab.value, ctx: ctx.value, vision: v.i.checked, streaming: s.i.checked, tools: t.i.checked, enabled: false }); msg('اتضاف الموديل (معطّل). اختبره وفعّله.'); await load(); }));
    const f = h('div', 'ya-form'); f.append(field('المزود', ps), field('Model ID', mid), field('الاسم', lab), field('السياق', ctx), v.l, s.l, t.l, go); add.append(f); root.append(add);
    if (!D.models.length) { root.append(h('div', 'ya-empty', 'مفيش موديلات لسه. استخدم «اكتشاف الموديلات» في المزودين أو أضف يدويًا.')); return; }
    D.models.forEach((m) => {
      const c = h('div', 'ya-card ya-m'); const top = h('div', 'ya-top'); top.append(h('b', '', m.label), h('small', 'ya-mono', m.model_id), h('small', '', provName(m.provider_id)));
      if (m.is_default) top.append(badge('افتراضي', 'ok')); if (m.is_fallback) top.append(badge('احتياطي')); if (m.is_vision) top.append(badge('Vision افتراضي', 'ok'));
      top.append(badge(m.status === 'ok' ? 'اختبار ناجح' : m.status === 'error' ? 'فشل الاختبار' : 'لم يُختبر', m.status === 'ok' ? 'ok' : m.status === 'error' ? 'bad' : '')); c.append(top);
      const lab2 = inp(m.label, { max: 80 }); const mid2 = inp(m.model_id, { dir: 'ltr', max: 200 }); const ctx2 = inp(m.ctx || '', { type: 'number' });
      const en = chk('مفعّل', m.enabled); const vi = chk('صور', m.vision); const st = chk('Streaming', m.streaming); const to = chk('أدوات', m.tools);
      const f = h('div', 'ya-form'); f.append(field('الاسم', lab2), field('Model ID', mid2), field('السياق', ctx2), en.l, vi.l, st.l, to.l); c.append(f);
      if (m.last_error) c.append(h('p', 'ya-err', `آخر خطأ: ${m.last_error}`));
      const acts = h('div', 'ya-acts');
      const btn = (l, fn, cls) => { const b = h('button', 'btn ' + (cls || 'outline'), l); b.type = 'button'; b.addEventListener('click', () => act(b, fn)); acts.append(b); return b; };
      btn('حفظ', async () => { await call({ action: 'admin_model_save', id: m.id, provider_id: m.provider_id, model_id: mid2.value, label: lab2.value, ctx: ctx2.value, vision: vi.i.checked, streaming: st.i.checked, tools: to.i.checked, enabled: en.i.checked, sort: m.sort }); msg('تم الحفظ.'); await load(); }, 'primary');
      btn('اختبار', async () => { const r = await call({ action: 'admin_model_test', id: m.id }); msg(r.message, !r.ok); await load(); });
      if (m.vision) btn('اختبار الصور', async () => { const r = await call({ action: 'admin_model_test', id: m.id, vision: true }); msg('الصور: ' + r.message, !r.ok); await load(); });
      const flag = (l, f2, on) => btn(l, async () => { await call({ action: 'admin_model_flag', id: m.id, flag: f2, on }); await load(); });
      flag(m.is_default ? 'إلغاء الافتراضي' : 'اجعله افتراضي', 'default', !m.is_default); flag(m.is_fallback ? 'إلغاء الاحتياطي' : 'اجعله احتياطي', 'fallback', !m.is_fallback);
      if (m.vision) flag(m.is_vision ? 'إلغاء Vision' : 'اجعله موديل الصور', 'vision', !m.is_vision);
      const del = btn('حذف', async () => { if (!confirm('حذف الموديل ' + m.label + '؟')) return; await call({ action: 'admin_model_delete', id: m.id }); await load(); }, 'outline danger'); void del;
      c.append(acts); root.append(c);
    });
  }

  /* ---------- الاستخدام ---------- */
  async function vUsage(root) {
    const days = h('select'); [[1, 'آخر 24 ساعة'], [7, 'آخر 7 أيام'], [30, 'آخر 30 يوم']].forEach(([v, l]) => { const o = h('option', '', l); o.value = v; days.append(o); }); days.value = vUsage.days || 7;
    const bar = h('div', 'ya-acts'); bar.append(days); root.append(bar); const out = h('div'); root.append(out); out.append(h('p', 'note', 'جارٍ التحميل…'));
    const run = async () => { vUsage.days = Number(days.value); let u; try { u = await call({ action: 'admin_usage', days: vUsage.days }); } catch (e) { out.replaceChildren(h('p', 'note ya-msg err', e.message)); return; }
      out.replaceChildren(); const tiles = h('div', 'ya-tiles');
      [['استدعاءات المزودين', u.total], ['ناجحة', u.ok], ['فاشلة', u.fail], ['أخطاء 429', u.rate_limited], ['تحويلات لاحتياطي', u.fallbacks], ['Tokens (دخل/خرج)', u.tokens_known ? `${u.prompt_tokens} / ${u.completion_tokens}` : 'غير متاحة']].forEach(([l, v]) => { const t = h('div', 'ya-tile'); t.append(h('small', '', l), h('b', '', String(v))); tiles.append(t); });
      out.append(tiles, h('p', 'note', 'كل «استدعاء» = طلب واحد لمزود (الرد الواحد ممكن يبقى فيه أكتر من استدعاء لو استخدم أدوات أو أعاد المحاولة). ' + (u.truncated ? 'الأرقام مقصوصة على آخر 20,000 سجل.' : '')));
      const bars = (title, obj, labelFn) => { const w = h('div', 'ya-card'); w.append(h('b', '', title)); const mx = Math.max(1, ...Object.values(obj).map((x) => x.total)); const ks = Object.keys(obj).sort(); if (!ks.length) w.append(h('p', 'note', 'لا بيانات.')); ks.forEach((k) => { const x = obj[k]; const r = h('div', 'ya-bar'); const fill = h('i'); fill.style.width = Math.max(3, Math.round(x.total / mx * 100)) + '%'; r.append(h('span', '', labelFn(k)), fill, h('em', '', `${x.total}${x.fail ? ` (فشل ${x.fail})` : ''}`)); w.append(r); }); out.append(w); };
      bars('التوزيع على المزودين', u.by_provider, (k) => (D.providers.find((p) => p.kind === k) || {}).name || k); bars('الاستخدام اليومي', u.by_day, (k) => k);
      const mm = {}; Object.entries(u.by_model).sort((a, b) => b[1].total - a[1].total).slice(0, 12).forEach(([k, v]) => { mm[k] = v; }); bars('أكثر الموديلات استخدامًا', mm, (k) => k);
    };
    days.addEventListener('change', run); run();
  }

  /* ---------- الإعدادات ---------- */
  function vSettings(root) {
    const S = D.settings; const save = async (key, value, btn) => act(btn, async () => { await call({ action: 'admin_settings_save', key, value }); msg('تم الحفظ.'); D = await call({ action: 'admin_load' }); });
    const card = (title) => { const c = h('div', 'ya-card'); c.append(h('b', '', title)); root.append(c); return c; };
    const sv = (c, fn) => { const b = h('button', 'btn primary', 'حفظ'); b.type = 'button'; b.addEventListener('click', () => fn(b)); c.append(b); };
    let c = card('تشغيل YALLA AI'); const on = chk('YALLA AI مفعّل للزوار', S.enabled !== false); c.append(on.l); sv(c, (b) => save('enabled', on.i.checked, b));
    c = card('رسائل الترحيب (سطر لكل رسالة، بتتبدّل تلقائيًا)'); const w = h('textarea'); w.rows = 4; w.value = (S.welcome || []).join('\n'); c.append(w); sv(c, (b) => save('welcome', w.value.split('\n').map((x) => x.trim()).filter(Boolean), b));
    c = card('اقتراحات الأسئلة (سطر لكل اقتراح: العنوان | السؤال)'); const sg = h('textarea'); sg.rows = 6; sg.value = (S.suggestions || []).map((x) => `${x.t} | ${x.q}`).join('\n'); c.append(sg);
    sv(c, (b) => save('suggestions', sg.value.split('\n').map((l) => { const [t, ...q] = l.split('|'); return { t: (t || '').trim(), q: q.join('|').trim() }; }).filter((x) => x.t && x.q), b));
    c = card('حدود الاستخدام'); const L = S.limits || {}; const a1 = inp(L.per_min, { type: 'number' }); const a2 = inp(L.per_day_user, { type: 'number' }); const a3 = inp(L.per_day_guest, { type: 'number' });
    c.append(field('أقصى طلبات في الدقيقة (لكل مستخدم/IP)', a1), field('أقصى أسئلة يوميًا للمسجّل (آخر 24 ساعة)', a2), field('أقصى أسئلة يوميًا للزائر (لكل IP، تقريبي)', a3)); sv(c, (b) => save('limits', { per_min: +a1.value, per_day_user: +a2.value, per_day_guest: +a3.value }, b));
    c = card('إعدادات المرفقات'); const A = S.attachments || {}; const ae = chk('السماح بالمرفقات (للمسجّلين)', A.enabled !== false); const am = inp(A.max_mb, { type: 'number' }); const ai = inp(A.max_images, { type: 'number' });
    c.append(ae.l, field('أقصى حجم للملف (MB، حتى 8)', am), field('أقصى عدد صور/ملفات PDF في الرسالة', ai)); sv(c, (b) => save('attachments', { enabled: ae.i.checked, max_mb: +am.value, max_images: +ai.value }, b));
    c = card('إعدادات المحادثات'); const cx = inp(S.context_messages, { type: 'number' }); c.append(field('عدد الرسائل السابقة اللي بتتبعت للموديل (2–40)', cx)); sv(c, (b) => save('context_messages', +cx.value, b));
    const dm = D.models.find((m) => m.is_default); const fm = D.models.find((m) => m.is_fallback); const vm = D.models.find((m) => m.is_vision);
    c = card('الموديلات الافتراضية'); c.append(h('p', 'note', `الافتراضي: ${dm ? dm.label : 'غير محدد'} · الاحتياطي: ${fm ? fm.label : 'غير محدد'} · موديل الصور: ${vm ? vm.label : 'غير محدد'} — بتتغيّر من تبويب «الموديلات».`));
  }

  /* ---------- السجلات ---------- */
  async function vLogs(root) {
    const pv = h('select'); const all = h('option', '', 'كل المزودين'); all.value = ''; pv.append(all); D.providers.forEach((p) => { const o = h('option', '', p.name); o.value = p.kind; pv.append(o); });
    const st = h('select'); [['', 'الكل'], ['false', 'الفاشلة فقط'], ['true', 'الناجحة فقط']].forEach(([v, l]) => { const o = h('option', '', l); o.value = v; st.append(o); });
    const bar = h('div', 'ya-acts'); bar.append(pv, st); root.append(bar); const out = h('div'); root.append(out);
    const run = async () => {
      out.replaceChildren(h('p', 'note', 'جارٍ التحميل…')); let r; try { r = await call({ action: 'admin_logs', provider: pv.value || undefined, ok: st.value === '' ? undefined : st.value === 'true', limit: 100 }); } catch (e) { out.replaceChildren(h('p', 'note ya-msg err', e.message)); return; }
      out.replaceChildren(); if (!r.logs.length) { out.append(h('div', 'ya-empty', 'مفيش سجلات بالفلتر ده.')); return; }
      const wrap = h('div', 'ya-tw'); const t = h('table'); const hd = h('tr'); ['الوقت', 'المزود', 'الموديل', 'النتيجة', 'الكود', 'زمن (ms)', 'الخطأ'].forEach((x) => hd.append(h('th', '', x))); t.append(hd);
      r.logs.forEach((l) => { const tr = h('tr'); [fmt(l.created_at), (D.providers.find((p) => p.kind === l.provider_kind) || {}).name || l.provider_kind || '', l.model || '', l.ok ? 'نجاح' : 'فشل' + (l.fallback ? ' (احتياطي)' : ''), l.status ?? '', l.latency_ms ?? '', l.error || ''].forEach((x, i) => { const td = h('td', i === 3 ? (l.ok ? 'ya-okc' : 'ya-badc') : '', String(x)); if (i === 2 || i === 6) td.dir = 'auto'; tr.append(td); }); t.append(tr); });
      wrap.append(t); out.append(wrap);
    };
    pv.addEventListener('change', run); st.addEventListener('change', run); run();
  }
  window.yrAiAdmin = { load };
})();
