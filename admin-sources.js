/* مصادر المباريات الإضافية (Highlightly...) + فلترة وترتيب القائمة الاحتياطية — للمسؤول فقط.
   المفتاح بيتحفظ في جدول مقفول على السيرفر ومش بيرجع للمتصفح (آخر 4 حروف بس). */
(() => {
  const db = window.yrSupabase; const $ = (id) => document.getElementById(id); if (!db || !$('sx-list')) return;
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fmt = (v) => v ? new Date(v).toLocaleString('ar-EG-u-nu-latn', { timeZone: 'Africa/Cairo', dateStyle: 'medium', timeStyle: 'short' }) : '';
  const say = (m, bad) => { const e = $('sx-msg'); e.textContent = m || ''; e.style.color = bad ? '#ef4444' : ''; };
  const KINDS = { highlightly: 'Highlightly (مباشر — الأرخص)', highlightly_rapid: 'Highlightly عبر RapidAPI' };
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
  const form = (p) => `<div class="sx-card" data-id="${esc(p?.id || '')}">
    <div class="sx-head"><b>${esc(p?.name || 'مصدر جديد')}</b>${p ? `<span class="ak-pill ${p.enabled ? 'ok' : 'warn'}">${p.enabled ? 'شغّال' : 'موقوف'}</span>${p.last4 ? `<span dir="ltr" class="sx-k">••••${esc(p.last4)}</span>` : ''}` : ''}</div>
    ${p?.last_error ? `<div class="ak-err">⚠️ آخر مشكلة: ${esc(p.last_error)} ${p.last_error_at ? `(${esc(fmt(p.last_error_at))})` : ''}</div>` : p?.last_ok_at ? `<div class="note">✓ آخر نجاح ${esc(fmt(p.last_ok_at))} — ${esc(p.last_count ?? 0)} مباراة</div>` : ''}
    <div class="sx-grid">
      <label>الاسم<input data-f="name" maxlength="60" value="${esc(p?.name || 'Highlightly')}"></label>
      <label>النوع<select data-f="kind">${Object.entries(KINDS).map(([k, v]) => `<option value="${k}"${p?.kind === k ? ' selected' : ''}>${v}</option>`).join('')}</select></label>
      <label>الأولوية (الأقل أولًا)<input data-f="sort_order" type="number" min="0" max="999" value="${esc(p?.sort_order ?? 1)}"></label>
      <label>حد الطلبات اليومي<input data-f="daily_limit" type="number" min="5" value="${esc(p?.daily_limit ?? 90)}"></label>
    </div>
    <label class="sx-key">مفتاح الـ API<input data-f="secret" type="password" autocomplete="off" spellcheck="false" maxlength="200" dir="ltr" placeholder="${p ? 'سيبه فاضي لو مش عايز تغيّره' : 'الصق المفتاح هنا'}"></label>
    <label class="sx-sw"><input data-f="enabled" type="checkbox"${!p || p.enabled ? ' checked' : ''}> مفعّل</label>
    <div class="ak-acts"><button class="btn primary" type="button" data-save>حفظ</button>${p ? '<button class="btn outline" type="button" data-test>اختبار (مباريات النهارده)</button><button class="btn outline" type="button" data-del>حذف</button>' : ''}</div>
    <div class="ak-res sx-res" data-res role="status"></div></div>`;
  let state = null;
  async function load() {
    try {
      state = await call({ action: 'src_list' });
      $('sx-list').innerHTML = (state.providers.length ? state.providers.map(form).join('') : '<p class="note">لسه مفيش مصادر إضافية. اضغط «+ إضافة مصدر».</p>');
      const f = state.filter || {}; $('sx-mode').value = f.mode || 'clean'; $('sx-hide').value = (f.hide || []).join('\n'); $('sx-pin').value = (f.pin || []).join('\n');
      const s = state.sportsrc || {}; $('sx-sr').textContent = `SportSRC: ${s.hasKey ? (s.enabled ? 'مفعّل (آخر خيار بعد المصادر اللي فوق)' : 'مقفول') : 'مفيش مفتاح'}`;
    } catch (e) { $('sx-list').innerHTML = `<p class="note">تعذّر التحميل: ${esc(e.message)}</p>`; }
  }
  $('sx-add').addEventListener('click', () => { if (!$('sx-list').querySelector('.sx-card:not([data-id=""])') && !state?.providers?.length) $('sx-list').innerHTML = ''; $('sx-list').insertAdjacentHTML('afterbegin', form(null)); });
  $('sx-list').addEventListener('click', async (e) => {
    const b = e.target.closest('button'); if (!b) return; const c = b.closest('.sx-card'); const id = c.dataset.id; const res = c.querySelector('[data-res]');
    const show = (m, bad) => { res.textContent = m; res.style.color = bad ? '#ef4444' : '#16a34a'; res.style.whiteSpace = 'pre-line'; };
    const v = (k) => c.querySelector(`[data-f="${k}"]`);
    b.disabled = true;
    try {
      if (b.hasAttribute('data-save')) {
        await call({ action: 'src_save', id: id || undefined, name: v('name').value, kind: v('kind').value, secret: v('secret').value, enabled: v('enabled').checked, sort_order: Number(v('sort_order').value), daily_limit: Number(v('daily_limit').value) });
        say('تم الحفظ ✓'); await load();
      } else if (b.hasAttribute('data-test')) {
        show('جارٍ الاختبار…'); const r = await call({ action: 'src_test', id });
        show(`✓ المصدر شغّال. رجّع ${r.raw} مباراة، بعد التنضيف فضل ${r.kept} (اتشال ${r.dropped}).\n` + (r.sample || []).join('\n')); setTimeout(load, 4000);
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
