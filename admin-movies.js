/* لوحة الأفلام — الكتابة مقصورة على المسؤول من قاعدة البيانات (RLS)، مش من الواجهة بس */
(() => {
  const db = window.yrSupabase; const $ = (id) => document.getElementById(id); if (!db || !$('mv-form')) return;
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const https = (u) => { try { const x = new URL(String(u || '')); return x.protocol === 'https:' ? x.href : ''; } catch { return ''; } };
  const say = (m, bad) => { const e = $('mv-msg'); e.textContent = m || ''; e.style.color = bad ? '#ef4444' : ''; };
  const srcOf = (raw) => { const s = String(raw || '').trim(); const m = s.match(/src\s*=\s*["']([^"']+)["']/i); return https(m ? m[1].replace(/&amp;/g, '&') : s); };
  let rows = []; let slugTouched = false;
  const F = { title: 'mv-title', slug: 'mv-slug', tagline: 'mv-tagline', description: 'mv-desc', genre: 'mv-genre', age_rating: 'mv-age', poster_url: 'mv-poster', backdrop_url: 'mv-backdrop', embed_html: 'mv-embed' };
  const slugify = (t) => { const x = String(t || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 50); return x.length >= 2 ? x : ''; };

  function refresh() {
    const t = $('mv-title').value.trim(), po = https($('mv-poster').value), src = srcOf($('mv-embed').value);
    if (!slugTouched && !$('mv-id').value) $('mv-slug').value = slugify(t);
    const slug = $('mv-slug').value.trim();
    $('mv-ptitle').textContent = t || 'اسم الفيلم';
    $('mv-pmeta').textContent = [$('mv-year').value, $('mv-genre').value].filter(Boolean).join(' · ');
    const pi = $('mv-pimg'); if (po) { if (!pi.querySelector('img') || pi.querySelector('img').src !== po) pi.innerHTML = `<img alt="" src="${esc(po)}">`; } else pi.innerHTML = '<span>🎬</span>';
    const st = $('mv-embed-st'); const raw = $('mv-embed').value.trim();
    if (!raw) { st.textContent = 'لسه ما اتحطش كود.'; st.className = 'mvA-st'; } else if (src) { st.textContent = '✓ تم التعرف على المشغّل: ' + new URL(src).hostname; st.className = 'mvA-st ok'; } else { st.textContent = '✗ مش لاقي رابط https صالح في الكود ده.'; st.className = 'mvA-st bad'; }
    $('mv-url').textContent = slug ? `رابط الصفحة: movie.html?m=${slug}` : 'اكتب اسم الفيلم (أو اكتب الرابط المختصر بنفسك بحروف إنجليزي).';
    const items = [['اسم الفيلم', !!t], ['البوستر', !!po], ['كود المشغّل', !!src], ['الرابط المختصر', /^[a-z0-9-]{2,60}$/.test(slug)]];
    $('mv-check').innerHTML = items.map(([n, ok]) => `<li class="${ok ? 'ok' : ''}">${n}</li>`).join('');
  }
  function fill(r) {
    $('mv-id').value = r?.id || ''; slugTouched = !!r;
    Object.entries(F).forEach(([k, id]) => { $(id).value = r?.[k] || ''; });
    $('mv-year').value = r?.year || ''; $('mv-dur').value = r?.duration_min || ''; say(''); refresh();
  }
  async function load() {
    const { data, error } = await db.from('movies').select('*').order('created_at', { ascending: false });
    if (error) { $('mv-list').innerHTML = `<p class="note">تعذر تحميل الأفلام: ${esc(error.message)} — تأكد إنك شغّلت ملف <b>sql/supabase-movies.sql</b> في Supabase.</p>`; return; }
    rows = data || []; refresh();
    $('mv-list').innerHTML = rows.length ? rows.map((r) => `<div class="mvA-row">${https(r.poster_url) ? `<img class="mvA-th" src="${esc(r.poster_url)}" alt="">` : '<div class="mvA-th"></div>'}
      <div class="mvA-ri"><b>${esc(r.title)}</b><div class="mvA-tags"><span class="${r.is_published ? 'pub' : 'warn'}">${r.is_published ? 'منشور' : 'مسودة (مخفي)'}</span><span>${r.embed_html ? 'المشغّل جاهز' : 'بدون مشغّل'}</span></div><small>movie.html?m=${esc(r.slug)}</small></div>
      <div class="mvA-acts"><button class="btn outline" type="button" data-mv-e="${esc(r.id)}">تعديل</button><a class="btn outline" href="movie.html?m=${encodeURIComponent(r.slug)}" target="_blank" rel="noopener">فتح</a><button class="btn outline" type="button" data-mv-t="${esc(r.id)}">${r.is_published ? 'إخفاء' : 'نشر'}</button><button class="btn outline danger" type="button" data-mv-d="${esc(r.id)}">حذف</button></div></div>`).join('') : '<p class="note">مفيش أفلام لسه. املأ الفورم فوق واضغط «حفظ ونشر».</p>';
  }
  $('mv-form').addEventListener('input', (e) => { if (e.target.id === 'mv-slug') slugTouched = true; refresh(); });
  $('mv-form').addEventListener('submit', async (e) => {
    e.preventDefault(); const pub = e.submitter && e.submitter.dataset.pub === '1';
    const miss = []; if (!$('mv-title').value.trim()) miss.push('اسم الفيلم'); if (!https($('mv-poster').value)) miss.push('رابط البوستر (https)'); if (!srcOf($('mv-embed').value)) miss.push('كود المشغّل'); if (!/^[a-z0-9-]{2,60}$/.test($('mv-slug').value.trim())) miss.push('الرابط المختصر');
    if (pub && miss.length) { say('ناقص عشان تنشر: ' + miss.join('، '), true); return; }
    if (!$('mv-title').value.trim() || !/^[a-z0-9-]{2,60}$/.test($('mv-slug').value.trim())) { say('اكتب اسم الفيلم والرابط المختصر على الأقل.', true); return; }
    say('جارٍ الحفظ…');
    const rec = { title: $('mv-title').value.trim(), slug: $('mv-slug').value.trim().toLowerCase(), tagline: $('mv-tagline').value.trim(), description: $('mv-desc').value.trim(), genre: $('mv-genre').value.trim(), age_rating: $('mv-age').value.trim(), poster_url: $('mv-poster').value.trim(), backdrop_url: $('mv-backdrop').value.trim(), embed_html: $('mv-embed').value.trim(), year: $('mv-year').value ? Number($('mv-year').value) : null, duration_min: $('mv-dur').value ? Number($('mv-dur').value) : null, is_published: pub };
    const id = $('mv-id').value; const r = id ? await db.from('movies').update(rec).eq('id', id).select('id').maybeSingle() : await db.from('movies').insert(rec).select('id').maybeSingle();
    if (r.error) { say('تعذر الحفظ: ' + (/duplicate/.test(r.error.message) ? 'الرابط المختصر مستخدم قبل كده، غيّره.' : /row-level|permission/.test(r.error.message) ? 'مفيش صلاحية — ادخل بحساب المسؤول.' : r.error.message), true); return; }
    say(pub ? 'تم الحفظ والنشر ✅' : 'تم الحفظ كمسودة ✅'); if (!id) fill(null); await load();
  });
  $('mv-reset').addEventListener('click', () => fill(null));
  $('mv-list').addEventListener('click', async (e) => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.mvE) { const r = rows.find((x) => x.id === b.dataset.mvE); if (r) { fill(r); $('mv-form').scrollIntoView({ behavior: 'smooth' }); } }
    if (b.dataset.mvT) { const r = rows.find((x) => x.id === b.dataset.mvT); if (r) { const { error } = await db.from('movies').update({ is_published: !r.is_published }).eq('id', r.id); if (error) say('تعذر التغيير: ' + error.message, true); load(); } }
    if (b.dataset.mvD) { const r = rows.find((x) => x.id === b.dataset.mvD); if (r && confirm(`حذف الفيلم «${r.title}» نهائيًا؟`)) { await db.from('movies').delete().eq('id', r.id); load(); } }
  });
  window.yrMoviesAdmin = { load }; refresh();
})();
