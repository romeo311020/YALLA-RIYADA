/* فلترة المباريات القادمة من المصدر الاحتياطي (SportSRC) — إعدادات تُحفظ عبر دالة sportsrc. */
(() => {
  const db = window.yrSupabase; const $ = (id) => document.getElementById(id); if (!db || !$('sx-fsave')) return;
  const say = (m, bad) => { const e = $('sx-msg'); e.textContent = m || ''; e.style.color = bad ? 'var(--live)' : ''; };
  async function call(body) {
    const { data, error } = await db.functions.invoke('sportsrc', { body });
    if (error) {
      let msg = error.message || 'خطأ غير معروف';
      try { const j = await error.context?.json?.(); if (j?.error) msg = j.error; } catch { /* */ }
      throw new Error(msg);
    }
    if (data?.error) throw new Error(data.error);
    return data;
  }
  async function load() {
    try {
      const st = await call({ action: 'filter_get' }); const f = st.filter || {};
      $('sx-mode').value = f.mode || 'major'; $('sx-hide').value = (f.hide || []).join('\n'); $('sx-pin').value = (f.pin || []).join('\n');
    } catch (e) { say('تعذّر تحميل إعدادات الفلترة: ' + e.message, true); }
  }
  $('sx-fsave').addEventListener('click', async (e) => {
    const lines = (id) => $(id).value.split('\n').map((x) => x.trim()).filter(Boolean);
    e.target.disabled = true;
    try { await call({ action: 'filter_set', mode: $('sx-mode').value, hide: lines('sx-hide'), pin: lines('sx-pin') }); say('اتحفظت إعدادات الفلترة ✓ (بتظهر بعد دقايق بسبب الكاش)'); } catch (err) { say(err.message, true); }
    e.target.disabled = false;
  });
  window.yrSourcesFilter = { load };
})();
