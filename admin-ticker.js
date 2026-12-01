/* لوحة الشريط العاجل — الكتابة مقصورة على المسؤول بقاعدة البيانات (RLS) */
(() => {
  const db = window.yrSupabase; const $ = (id) => document.getElementById(id); if (!db || !$('tk-form')) return;
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const say = (m, bad) => { const e = $('tk-msg'); e.textContent = m || ''; e.style.color = bad ? '#ef4444' : ''; };
  const okLink = (l) => !l || /^https:\/\//i.test(l) || /^[a-z0-9_./?=&#%-]+$/i.test(l);
  let rows = [];
  async function load() {
    const { data, error } = await db.from('news_ticker').select('*').order('sort_order', { ascending: true }).order('created_at', { ascending: false });
    if (error) { $('tk-list').innerHTML = `<p class="note">تعذر التحميل: ${esc(error.message)} — اتأكد إنك شغّلت <b>sql/supabase-ticker.sql</b>.</p>`; return; }
    rows = data || [];
    $('tk-list').innerHTML = rows.length ? rows.map((r, i) => `<div class="tk-row ${r.is_active ? '' : 'off'}"><div><b>${esc(r.text)}</b>${r.link ? `<small>${esc(r.link)}</small>` : ''}</div>
      <div class="tk-acts"><button class="btn outline" type="button" data-up="${esc(r.id)}" ${i === 0 ? 'disabled' : ''} aria-label="فوق">▲</button><button class="btn outline" type="button" data-dn="${esc(r.id)}" ${i === rows.length - 1 ? 'disabled' : ''} aria-label="تحت">▼</button><button class="btn outline" type="button" data-ed="${esc(r.id)}">تعديل</button><button class="btn outline" type="button" data-tg="${esc(r.id)}">${r.is_active ? 'إخفاء' : 'إظهار'}</button><button class="btn outline" type="button" data-rm="${esc(r.id)}">حذف</button></div></div>`).join('') : '<p class="note">لسه مفيش أخبار في الشريط.</p>';
  }
  $('tk-form').addEventListener('submit', async (e) => {
    e.preventDefault(); const text = $('tk-text').value.trim(), link = $('tk-link').value.trim();
    if (text.length < 3) { say('اكتب الخبر (3 حروف على الأقل).', true); return; }
    if (!okLink(link)) { say('الرابط لازم يبدأ بـ https أو يكون اسم صفحة داخلية.', true); return; }
    const min = rows.length ? Math.min(...rows.map((r) => r.sort_order)) - 1 : 0;
    const { error } = await db.from('news_ticker').insert({ text, link, sort_order: min });
    if (error) { say('تعذر الحفظ: ' + (/row-level|permission/.test(error.message) ? 'ادخل بحساب المسؤول.' : error.message), true); return; }
    $('tk-text').value = ''; $('tk-link').value = ''; say('اتضاف ✅'); load();
  });
  $('tk-list').addEventListener('click', async (e) => {
    const b = e.target.closest('button'); if (!b) return; const id = b.dataset.tg || b.dataset.rm || b.dataset.ed || b.dataset.up || b.dataset.dn; const i = rows.findIndex((x) => x.id === id); if (i < 0) return; const r = rows[i];
    let res;
    if (b.dataset.tg) res = await db.from('news_ticker').update({ is_active: !r.is_active }).eq('id', id);
    else if (b.dataset.rm) { if (!confirm('حذف الخبر ده؟')) return; res = await db.from('news_ticker').delete().eq('id', id); }
    else if (b.dataset.ed) { const t = prompt('نص الخبر:', r.text); if (t === null) return; const l = prompt('الرابط (اختياري):', r.link || ''); if (l === null) return; if (t.trim().length < 3 || !okLink(l.trim())) { say('نص أو رابط غير صالح.', true); return; } res = await db.from('news_ticker').update({ text: t.trim().slice(0, 200), link: l.trim() }).eq('id', id); }
    else { const j = b.dataset.up ? i - 1 : i + 1; const o = rows[j]; if (!o) return; const a = r.sort_order === o.sort_order ? (b.dataset.up ? o.sort_order - 1 : o.sort_order + 1) : o.sort_order; const bb = r.sort_order === o.sort_order ? r.sort_order : r.sort_order; res = await db.from('news_ticker').update({ sort_order: a }).eq('id', r.id); if (!res.error) await db.from('news_ticker').update({ sort_order: bb }).eq('id', o.id); }
    if (res && res.error) say('تعذر التنفيذ: ' + res.error.message, true); load();
  });
  window.yrTickerAdmin = { load };
})();
