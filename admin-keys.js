/* لوحة مفاتيح الـ API — للمسؤول فقط. المفتاح عمره ما بيرجع للمتصفح: بنعرض آخر 4 حروف وحالته بس. */
(() => {
  const db = window.yrSupabase; const $ = (id) => document.getElementById(id); if (!db || !$('ak-list')) return;
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fmt = (v) => v ? new Date(v).toLocaleString('ar-EG-u-nu-latn', { timeZone: 'Africa/Cairo', dateStyle: 'medium', timeStyle: 'short' }) : '';
  const say = (m, bad) => { const e = $('ak-msg'); e.textContent = m || ''; e.style.color = bad ? '#ef4444' : ''; };
  async function call(body) {
    const { data, error } = await db.functions.invoke('admin-api-keys', { body });
    if (error) {
      let msg = error.message || 'خطأ غير معروف';
      try { const j = await error.context?.json?.(); if (j?.error) msg = j.error; } catch { /* */ }
      if (/failed to send a request/i.test(msg)) msg = 'الدالة admin-api-keys مش منشورة في Supabase لسه.';
      throw new Error(msg);
    }
    if (data?.error) throw new Error(data.error);
    return data;
  }
  const SRC = { db: 'محفوظ هنا', env: 'من Secrets (القديم)', none: 'مش مضاف' };
  function card(s) {
    const pill = !s.last4 ? '<span class="ak-pill off">مش مضاف</span>' : s.enabled ? '<span class="ak-pill ok">مفعّل</span>' : '<span class="ak-pill warn">موقوف</span>';
    return `<div class="ak-card" data-slot="${esc(s.slot)}">
      <div class="ak-head"><b>${esc(String(s.label || '').replace(/API[-\s]?Football/gi, 'مصدر المباريات').replace(/SportSRC/gi, 'سبورت سورس'))}</b><div class="ak-state">${pill}<span>${esc(SRC[s.source] || '')}</span>${s.last4 ? `<span dir="ltr">••••${esc(s.last4)}</span>` : ''}${s.updated_at ? `<span>آخر تعديل ${esc(fmt(s.updated_at))}</span>` : ''}</div></div>
      ${s.last_error ? `<div class="ak-err">⚠️ آخر مشكلة: ${esc(s.last_error)} ${s.last_error_at ? `(${esc(fmt(s.last_error_at))})` : ''}</div>` : ''}
      <div class="ak-row"><input type="password" autocomplete="off" spellcheck="false" maxlength="200" placeholder="${s.last4 ? 'لصق مفتاح جديد للاستبدال' : 'الصق المفتاح هنا'}" data-in><button class="btn primary" type="button" data-save>حفظ</button></div>
      <div class="ak-acts"><button class="btn outline" type="button" data-test ${s.last4 ? '' : 'disabled'}>اختبار المفتاح</button>${s.source === 'db' ? `<button class="btn outline" type="button" data-toggle="${s.enabled ? 0 : 1}">${s.enabled ? 'إيقاف مؤقت' : 'تفعيل'}</button><button class="btn outline" type="button" data-clear>مسح</button>` : ''}</div>
      <div class="ak-res" data-res role="status"></div></div>`;
  }
  async function load() {
    try {
      const d = await call({ action: 'list' });
      $('ak-sql').hidden = d.ready !== false;
      const SPORT = (x) => /sportsrc|sportapi/i.test(x.slot) || /sportsrc|sportapi/i.test(x.label || '');
      $('ak-list').innerHTML = (d.slots.filter(SPORT).map(card).join('') || '<p class="note">لا يوجد مفتاح لمصدر معتمد مضاف هنا. مفتاح SportSRC بيتقرأ من Supabase Secrets (SPORTSRC_KEY). مفتاح SportAPI.ai بيتقرأ من السر SPORTAPI_KEY.</p>') + '<p class="note">المصادر القديمة (مصدر المباريات وغيره) مخفية من اللوحة؛ لم تُحذف مفاتيحها من قاعدة البيانات بعد لأن الموقع ما زال يعتمد عليها لحين ربط البديل.</p>';
      if ($('ak-ai')) $('ak-ai').innerHTML = d.slots.filter((x) => x.slot === 'gemini').map(card).join('') || '<p class="note">مفتاح Gemini مش متاح في القايمة. شغّل supabase-ai.sql ونشّر admin-api-keys.</p>';
      window.yrKeysAdmin.slots = d.slots; document.dispatchEvent(new CustomEvent('yr-keys-loaded'));
    } catch (e) { $('ak-list').innerHTML = `<p class="note">تعذّر التحميل: ${esc(e.message)}</p>`; }
  }
  const onKeyClick = async (e) => {
    const b = e.target.closest('button'); if (!b) return; const c = b.closest('.ak-card'); const slot = c.dataset.slot; const res = c.querySelector('[data-res]');
    const show = (m, bad) => { res.textContent = m; res.style.color = bad ? '#ef4444' : '#16a34a'; };
    b.disabled = true;
    try {
      if (b.hasAttribute('data-save')) {
        const inp = c.querySelector('[data-in]'); const key = inp.value.trim(); if (!key) { show('الصق المفتاح الأول.', true); return; }
        await call({ action: 'save', slot, key }); inp.value = ''; say('اتحفظ ✅ — بيشتغل خلال دقيقة.'); await load();
      } else if (b.hasAttribute('data-test')) {
        show('بجرّب…'); const r = await call({ action: 'test', slot });
        show(r.ok ? `✅ ${r.message}${r.plan ? ` — الخطة: ${r.plan}` : ''}${r.used != null ? ` — استخدمت ${r.used} من ${r.limit} النهارده` : ''}` : `❌ ${r.message}`, !r.ok);
      } else if (b.hasAttribute('data-toggle')) {
        await call({ action: 'toggle', slot, enabled: b.dataset.toggle === '1' }); await load();
      } else if (b.hasAttribute('data-clear')) {
        if (!confirm('تمسح المفتاح ده؟')) return; await call({ action: 'clear', slot }); say('اتمسح.'); await load();
      }
    } catch (err) { show(err.message, true); } finally { b.disabled = false; }
  };
  $('ak-list').addEventListener('click', onKeyClick); if ($('ak-ai')) $('ak-ai').addEventListener('click', onKeyClick);
  window.yrKeysAdmin = { load, slots: [] };
})();
