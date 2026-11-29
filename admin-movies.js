/* لوحة الأفلام — الكتابة مقصورة على المسؤول من قاعدة البيانات (RLS)، مش من الواجهة بس */
(() => {
  const db = window.yrSupabase; const $ = (id) => document.getElementById(id); if (!db || !$('mv-form')) return;
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const say = (m) => { $('mv-msg').textContent = m || ''; };
  let rows = [];
  const F = { title: 'mv-title', slug: 'mv-slug', tagline: 'mv-tagline', description: 'mv-desc', genre: 'mv-genre', age_rating: 'mv-age', poster_url: 'mv-poster', backdrop_url: 'mv-backdrop', embed_html: 'mv-embed' };
  function fill(r) {
    $('mv-id').value = r?.id || '';
    Object.entries(F).forEach(([k, id]) => { $(id).value = r?.[k] || ''; });
    $('mv-year').value = r?.year || ''; $('mv-dur').value = r?.duration_min || ''; $('mv-pub').checked = !!r?.is_published; say('');
  }
  async function load() {
    const { data, error } = await db.from('movies').select('*').order('created_at', { ascending: false });
    if (error) { $('mv-list').innerHTML = `<p class="note">تعذر تحميل الأفلام: ${esc(error.message)}. تأكد إنك شغّلت sql/supabase-movies.sql.</p>`; return; }
    rows = data || [];
    $('mv-list').innerHTML = rows.length ? rows.map((r) => `<div class="admin-row"><div><b>${esc(r.title)}</b><small> · ${r.is_published ? 'منشور' : 'مسودة'} · ${r.embed_html ? 'المشغّل جاهز' : 'بدون مشغّل'} · movie.html?m=${esc(r.slug)}</small></div><div class="admin-actions"><button class="btn outline" type="button" data-mv-e="${esc(r.id)}">تعديل</button><button class="btn outline" type="button" data-mv-t="${esc(r.id)}">${r.is_published ? 'إخفاء' : 'نشر'}</button><button class="btn outline danger" type="button" data-mv-d="${esc(r.id)}">حذف</button></div></div>`).join('') : '<p class="note">مفيش أفلام لسه.</p>';
  }
  $('mv-form').addEventListener('submit', async (e) => {
    e.preventDefault(); say('جارٍ الحفظ…');
    const rec = { title: $('mv-title').value.trim(), slug: $('mv-slug').value.trim().toLowerCase(), tagline: $('mv-tagline').value.trim(), description: $('mv-desc').value.trim(), genre: $('mv-genre').value.trim(), age_rating: $('mv-age').value.trim(), poster_url: $('mv-poster').value.trim(), backdrop_url: $('mv-backdrop').value.trim(), embed_html: $('mv-embed').value.trim(), year: $('mv-year').value ? Number($('mv-year').value) : null, duration_min: $('mv-dur').value ? Number($('mv-dur').value) : null, is_published: $('mv-pub').checked };
    const id = $('mv-id').value; const r = id ? await db.from('movies').update(rec).eq('id', id).select('id').maybeSingle() : await db.from('movies').insert(rec).select('id').maybeSingle();
    if (r.error) { say('تعذر الحفظ: ' + (/duplicate/.test(r.error.message) ? 'الرابط المختصر مستخدم قبل كده.' : r.error.message)); return; }
    say('تم الحفظ ✅'); if (!id) fill(null); await load();
  });
  $('mv-reset').addEventListener('click', () => fill(null));
  $('mv-list').addEventListener('click', async (e) => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.mvE) { const r = rows.find((x) => x.id === b.dataset.mvE); if (r) { fill(r); $('mv-form').scrollIntoView({ behavior: 'smooth' }); } }
    if (b.dataset.mvT) { const r = rows.find((x) => x.id === b.dataset.mvT); if (r) { await db.from('movies').update({ is_published: !r.is_published }).eq('id', r.id); load(); } }
    if (b.dataset.mvD) { const r = rows.find((x) => x.id === b.dataset.mvD); if (r && confirm(`حذف الفيلم «${r.title}»؟`)) { await db.from('movies').delete().eq('id', r.id); load(); } }
  });
  window.yrMoviesAdmin = { load };
})();
