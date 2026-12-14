/* مصادر البيانات في لوحة التحكم: تبويبات + حالة عامة + مصادر إضافية بأي مصدر (قوالب أو إعداد يدوي) + فلترة.
   المفتاح بيتحفظ في جدول مقفول على السيرفر ومش بيرجع للمتصفح (آخر 4 حروف بس). */
(() => {
  const db = window.yrSupabase; const $ = (id) => document.getElementById(id); if (!db || !$('sx-list')) return;
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fmt = (v) => v ? new Date(v).toLocaleString('ar-EG-u-nu-latn', { timeZone: 'Africa/Cairo', dateStyle: 'medium', timeStyle: 'short' }) : '';
  const say = (m, bad) => { const e = $('sx-msg'); e.textContent = m || ''; e.style.color = bad ? '#ef4444' : ''; };
  const hlMap = { id: 'id', home: 'homeTeam.name', away: 'awayTeam.name', home_logo: 'homeTeam.logo', away_logo: 'awayTeam.logo', league: 'league.name', country: 'league.country.name', league_logo: 'league.logo', kickoff: 'date', status: 'state.description', minute: 'state.clock', score: 'state.score.current' };
  /* قوالب جاهزة: بتملا الإعدادات تلقائي. المسارات بصيغة a.b.c (والبدائل بعلامة |). */
  const PRESETS = {
    highlightly: { label: 'هايلايتلي (مباشر)', kind: 'highlightly', note: 'المفتاح من لوحة highlightly.net (soccer.highlightly.net).' },
    highlightly_rapid: { label: 'هايلايتلي عبر RapidAPI', kind: 'highlightly_rapid', note: 'مفتاح RapidAPI بتاعك (X-RapidAPI-Key).' },
    api_football: { label: 'مصدر مباريات (حساب تاني)', kind: 'custom', note: 'مفتاح من dashboard.api-football.com. ده حساب تاني غير الأساسي.', config: { url: 'https://v3.football.api-sports.io/fixtures?date={date}&timezone=Africa/Cairo', auth: { in: 'header', name: 'x-apisports-key' }, list: 'response', map: { id: 'fixture.id', home: 'teams.home.name', away: 'teams.away.name', home_logo: 'teams.home.logo', away_logo: 'teams.away.logo', league: 'league.name', country: 'league.country', league_logo: 'league.logo', kickoff: 'fixture.date', status: 'fixture.status.short', minute: 'fixture.status.elapsed', home_score: 'goals.home', away_score: 'goals.away' } } },
    football_data: { label: 'football-data.org', kind: 'custom', note: 'مفتاح مجاني من football-data.org (بيغطي البطولات الكبرى بس).', config: { url: 'https://api.football-data.org/v4/matches?dateFrom={date}&dateTo={date}', auth: { in: 'header', name: 'X-Auth-Token' }, list: 'matches', map: { id: 'id', home: 'homeTeam.name', away: 'awayTeam.name', home_logo: 'homeTeam.crest', away_logo: 'awayTeam.crest', league: 'competition.name', country: 'competition.area.name', league_logo: 'competition.emblem', kickoff: 'utcDate', status: 'status', home_score: 'score.fullTime.home', away_score: 'score.fullTime.away' } } },
    custom: { label: 'مخصّص (أي مصدر بصيغة JSON)', kind: 'custom', note: 'املا الإعدادات المتقدمة تحت. استخدم {date} في الرابط للتاريخ (YYYY-MM-DD) أو {date_compact} (YYYYMMDD).', config: { url: 'https://', auth: { in: 'header', name: 'x-api-key' }, list: '', map: {} } },
  };
  const FIELDS = [['home', 'الفريق الأول *', 'teams.home.name'], ['away', 'الفريق التاني *', 'teams.away.name'], ['kickoff', 'وقت البداية', 'fixture.date'], ['status', 'الحالة', 'fixture.status.short'], ['home_score', 'أهداف الأول', 'goals.home'], ['away_score', 'أهداف التاني', 'goals.away'], ['score', 'أو نتيجة نصية «1 - 0»', 'score.current'], ['minute', 'الدقيقة', 'fixture.status.elapsed'], ['league', 'البطولة', 'league.name'], ['country', 'الدولة', 'league.country'], ['league_logo', 'شعار البطولة', 'league.logo'], ['home_logo', 'شعار الأول', 'teams.home.logo'], ['away_logo', 'شعار التاني', 'teams.away.logo'], ['id', 'رقم المباراة', 'fixture.id']];
  async function call(body) {
    const { data, error } = await db.functions.invoke('sportsrc', { body });
    if (error) {
      let msg = error.message || 'خطأ غير معروف';
      try { const j = await error.context?.json?.(); if (j?.error) msg = j.error; } catch { /* */ }
      if (/failed to send a request/i.test(msg)) msg = 'الدالة sportsrc مش منشورة بالنسخة الجديدة لسه.';
      throw new Error(msg);
    }
    if (data?.error) throw new Error(data.error);
    return data;
  }
  let state = null;
  const presetOf = (p) => (!p ? 'highlightly' : p.kind !== 'custom' ? p.kind : (p.config?.url || '').includes('api-sports.io') ? 'api_football' : (p.config?.url || '').includes('football-data.org') ? 'football_data' : 'custom');
  const cfgOf = (p, key) => (p?.config && p.kind === 'custom' ? p.config : (PRESETS[key]?.config || { url: '', auth: { in: 'header', name: 'x-api-key' }, list: '', map: {} }));
  function advanced(cfg, show) {
    const m = cfg.map || {}; const a = cfg.auth || {};
    return `<details class="sx-adv"${show ? ' open' : ''}><summary>إعدادات متقدمة (الرابط ومسارات الحقول)</summary>
      <div class="sx-adv-body">
        <label>رابط المصدر (استخدم {date} للتاريخ)<input data-c="url" dir="ltr" value="${esc(cfg.url || '')}" placeholder="https://api.example.com/matches?date={date}"></label>
        <div class="sx-grid">
          <label>مكان المفتاح<select data-c="auth_in"><option value="header"${a.in !== 'query' ? ' selected' : ''}>في الهيدر (Header)</option><option value="query"${a.in === 'query' ? ' selected' : ''}>في الرابط (Query)</option></select></label>
          <label>اسم حقل المفتاح<input data-c="auth_name" dir="ltr" value="${esc(a.name || 'x-api-key')}" placeholder="x-api-key"></label>
          <label>مسار قائمة المباريات<input data-c="list" dir="ltr" value="${esc(cfg.list || '')}" placeholder="response"></label>
          <label>لو المباريات جوه مجموعات: مسارها<input data-c="group" dir="ltr" value="${esc(cfg.group || '')}" placeholder="matches"></label>
        </div>
        <div class="sx-grid sx-fields">${FIELDS.map(([k, l, ph]) => `<label>${l}<input data-m="${k}" dir="ltr" value="${esc(m[k] || '')}" placeholder="${esc(ph)}"></label>`).join('')}</div>
        <p class="note">المسار = أسماء الحقول بالنقط، مثال <code dir="ltr">teams.home.name</code>. للبطولة داخل مجموعة استخدم <code dir="ltr">$g.league.name</code>. البدائل بعلامة <code dir="ltr">|</code>. بعد الحفظ دوس «اختبار»: هيورّيك أول مباراة كما وصلت عشان تظبط المسارات.</p>
      </div></details>`;
  }
  const form = (p) => {
    const pk = presetOf(p); const pr = PRESETS[pk]; const isNew = !p;
    const cfg = cfgOf(p, pk); const showAdv = pk === 'custom' || isNew && false;
    const showCfg = p ? p.kind === 'custom' : false;
    return `<div class="sx-card" data-id="${esc(p?.id || '')}">
    <div class="sx-head"><b>${esc(p?.name || 'مصدر جديد')}</b>${p ? `<span class="ak-pill ${p.enabled ? 'ok' : 'warn'}">${p.enabled ? 'شغّال' : 'موقوف'}</span><span class="sx-k" dir="ltr">••••${esc(p.last4 || '')}</span>` : ''}</div>
    ${p?.last_error ? `<div class="ak-err">⚠️ آخر مشكلة: ${esc(p.last_error)} ${p.last_error_at ? `(${esc(fmt(p.last_error_at))})` : ''}</div>` : p?.last_ok_at ? `<div class="note">✓ آخر نجاح ${esc(fmt(p.last_ok_at))} — ${esc(p.last_count ?? 0)} مباراة</div>` : ''}
    <div class="sx-grid">
      <label>القالب<select data-f="preset">${Object.entries(PRESETS).map(([k, v]) => `<option value="${k}"${k === pk ? ' selected' : ''}>${esc(v.label)}</option>`).join('')}</select></label>
      <label>الاسم<input data-f="name" maxlength="60" value="${esc(p?.name || pr.label)}"></label>
      <label>الأولوية (الأقل أولًا)<input data-f="sort_order" type="number" min="0" max="999" value="${esc(p?.sort_order ?? 1)}"></label>
      <label>حد الطلبات اليومي<input data-f="daily_limit" type="number" min="5" value="${esc(p?.daily_limit ?? 90)}"></label>
    </div>
    <p class="note" data-pnote>${esc(pr.note)}</p>
    <label class="sx-key">مفتاح المصدر<input data-f="secret" type="password" autocomplete="off" spellcheck="false" maxlength="200" dir="ltr" placeholder="${p ? 'سيبه فاضي لو مش عايز تغيّره' : 'الصق المفتاح هنا'}"></label>
    <div data-adv-host>${showCfg || isNew ? advanced(cfg, pk === 'custom') : ''}</div>
    <label class="sx-sw"><input data-f="enabled" type="checkbox"${!p || p.enabled ? ' checked' : ''}> مفعّل</label>
    <div class="ak-acts"><button class="btn primary" type="button" data-save>حفظ</button>${p ? '<button class="btn outline" type="button" data-test>اختبار (مباريات النهارده)</button><button class="btn outline" type="button" data-del>حذف</button>' : ''}</div>
    <div class="ak-res sx-res" data-res role="status"></div></div>`;
  };
  function readCfg(c) {
    const host = c.querySelector('[data-adv-host]'); if (!host.children.length) return undefined;
    const v = (k) => (host.querySelector(`[data-c="${k}"]`)?.value || '').trim(); const map = {};
    host.querySelectorAll('[data-m]').forEach((i) => { if (i.value.trim()) map[i.dataset.m] = i.value.trim(); });
    return { url: v('url'), auth: { in: v('auth_in') || 'header', name: v('auth_name') || 'x-api-key' }, list: v('list'), group: v('group') || undefined, map };
  }
  function renderStatus() {
    const k = (window.yrKeysAdmin && window.yrKeysAdmin.slots) || []; const chip = (ok, txt) => `<span class="ds-chip ${ok === true ? 'ok' : ok === false ? 'bad' : 'off'}">${ok === true ? '●' : ok === false ? '●' : '○'} ${esc(txt)}</span>`;
    const by = (s) => k.find((x) => x.slot === s);
    const st = (s, name) => { const x = by(s); if (!x || !x.last4) return chip(null, `${name}: مش مضاف`); if (!x.enabled) return chip(null, `${name}: موقوف`); return chip(x.last_error ? false : true, `${name}: ${x.last_error ? 'فيه مشكلة' : 'شغّال'}`); };
    const n = state ? state.providers.filter((p) => p.enabled).length : 0;
    $('ds-status').innerHTML = [st('football_primary', 'مصدر المباريات الأساسي'), st('football_backup', 'الاحتياطي'), chip(n ? true : null, `مصادر إضافية: ${n}`), st('sportsrc', 'سبورت سورس'), st('gemini', 'الذكاء الاصطناعي')].join('');
  }
  async function load() {
    try {
      state = await call({ action: 'src_list' });
      $('sx-list').innerHTML = state.providers.length ? state.providers.map(form).join('') : '<p class="note">لسه مفيش مصادر إضافية. اضغط «+ إضافة مصدر».</p>';
      const f = state.filter || {}; $('sx-mode').value = f.mode || 'major'; $('sx-hide').value = (f.hide || []).join('\n'); $('sx-pin').value = (f.pin || []).join('\n');
      const s = state.sportsrc || {}; $('sx-sr').textContent = `سبورت سورس: ${s.hasKey ? (s.enabled ? 'مفعّل (آخر خيار بعد المصادر اللي فوق)' : 'مقفول') : 'مفيش مفتاح'}`;
      try { const r = await db.from('site_settings').select('value').eq('key', 'fixtures_primary').maybeSingle(); const m = r.data?.value?.mode === 'extra' ? 'extra' : 'api'; document.querySelector(`input[name="ds-primary"][value="${m}"]`).checked = true; } catch { /* */ }
    } catch (e) { $('sx-list').innerHTML = `<p class="note">تعذّر التحميل: ${esc(e.message)}</p>`; state = null; }
    renderStatus();
  }
  document.querySelectorAll('.ds-tabs [data-ds]').forEach((b) => b.addEventListener('click', () => {
    document.querySelectorAll('.ds-tabs [data-ds]').forEach((x) => x.classList.toggle('on', x === b));
    document.querySelectorAll('.ds-pane').forEach((p) => { p.hidden = p.dataset.p !== b.dataset.ds; });
  }));
  document.addEventListener('yr-keys-loaded', renderStatus);
  document.querySelectorAll('input[name="ds-primary"]').forEach((r) => r.addEventListener('change', async () => {
    try { const { error } = await db.from('site_settings').upsert({ key: 'fixtures_primary', value: { mode: r.value }, updated_at: new Date().toISOString() }, { onConflict: 'key' }); if (error) throw error; say(r.value === 'extra' ? 'تمام: مصادرك الإضافية هتبقى الأولى (الموقع هيشوف التغيير خلال دقايق).' : 'تمام: مصدر المباريات رجع هو الأول.'); } catch (e) { say('تعذّر الحفظ: ' + (e.message || e), true); }
  }));
  $('sx-add').addEventListener('click', () => { if (!state?.providers?.length) $('sx-list').innerHTML = ''; $('sx-list').insertAdjacentHTML('afterbegin', form(null)); });
  $('sx-list').addEventListener('change', (e) => {
    if (e.target.dataset.f !== 'preset') return; const c = e.target.closest('.sx-card'); const pr = PRESETS[e.target.value]; if (!pr) return;
    c.querySelector('[data-pnote]').textContent = pr.note;
    const nameI = c.querySelector('[data-f="name"]'); if (!nameI.value.trim() || Object.values(PRESETS).some((x) => x.label === nameI.value)) nameI.value = pr.label;
    c.querySelector('[data-adv-host]').innerHTML = pr.config ? advanced(pr.config, e.target.value === 'custom') : '';
  });
  $('sx-list').addEventListener('click', async (e) => {
    const b = e.target.closest('button'); if (!b) return; const c = b.closest('.sx-card'); const id = c.dataset.id; const res = c.querySelector('[data-res]');
    const show = (m, bad) => { res.textContent = m; res.style.color = bad ? '#ef4444' : '#16a34a'; };
    const v = (k) => c.querySelector(`[data-f="${k}"]`);
    b.disabled = true;
    try {
      if (b.hasAttribute('data-save')) {
        const pk = v('preset').value; const pr = PRESETS[pk]; const config = pr.kind === 'custom' ? readCfg(c) : undefined;
        await call({ action: 'src_save', id: id || undefined, name: v('name').value, kind: pr.kind, config, secret: v('secret').value, enabled: v('enabled').checked, sort_order: Number(v('sort_order').value), daily_limit: Number(v('daily_limit').value) });
        say('تم الحفظ ✓ — دوس «اختبار» عشان تتأكد.'); await load();
      } else if (b.hasAttribute('data-test')) {
        show('جارٍ الاختبار…'); const r = await call({ action: 'src_test', id });
        res.style.whiteSpace = 'pre-line'; show(`✓ المصدر شغّال. رجّع ${r.raw} مباراة، بعد التنضيف فضل ${r.kept} (اتشال ${r.dropped}).\n` + (r.hint ? `ℹ️ ${r.hint}\n` : '') + (r.sample || []).join('\n'));
        if (r.raw_sample) { const d = document.createElement('details'); d.className = 'sx-raw'; d.innerHTML = '<summary>أول مباراة كما وصلت من المصدر (لضبط المسارات)</summary><pre dir="ltr"></pre>'; d.querySelector('pre').textContent = r.raw_sample; res.append(d); }
        setTimeout(() => { load(); }, 6000);
      } else if (b.hasAttribute('data-del')) {
        if (!confirm('تحذف المصدر ده؟')) { b.disabled = false; return; }
        await call({ action: 'src_delete', id }); say('اتحذف'); await load();
      }
    } catch (err) { show(err.message, true); }
    b.disabled = false;
  });
  $('sx-fsave').addEventListener('click', async (e) => {
    const lines = (id) => $(id).value.split('\n').map((x) => x.trim()).filter(Boolean);
    e.target.disabled = true;
    try { await call({ action: 'filter_set', mode: $('sx-mode').value, hide: lines('sx-hide'), pin: lines('sx-pin') }); say('اتحفظت إعدادات الفلترة ✓ (بتظهر بعد دقايق بسبب الكاش)'); } catch (err) { say(err.message, true); }
    e.target.disabled = false;
  });
  load();
})();
