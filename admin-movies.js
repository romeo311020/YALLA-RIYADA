/* لوحة الأفلام — الكتابة مقصورة على المسؤول من قاعدة البيانات (RLS)، مش من الواجهة بس */
(() => {
  const db = window.yrSupabase; const $ = (id) => document.getElementById(id); if (!db || !$('mv-form')) return;
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const https = (u) => { try { const x = new URL(String(u || '')); return x.protocol === 'https:' ? x.href : ''; } catch { return ''; } };
  const say = (m, bad) => { const e = $('mv-msg'); e.textContent = m || ''; e.style.color = bad ? '#ef4444' : ''; };
  const srcOf = (raw) => { const s = String(raw || '').trim(); const m = s.match(/src\s*=\s*["']([^"']+)["']/i); return https(m ? m[1].replace(/&amp;/g, '&') : s); };
  let rows = []; let slugTouched = false; let qAdm = '';
  const F = { title: 'mv-title', slug: 'mv-slug', tagline: 'mv-tagline', description: 'mv-desc', genre: 'mv-genre', age_rating: 'mv-age', poster_url: 'mv-poster', backdrop_url: 'mv-backdrop', download_url: 'mv-dl' };
  const slugify = (t) => { const x = String(t || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 50); return x.length >= 2 ? x : ''; };

  /* ----- السيرفرات: صفوف (اسم + كود) ----- */
  const rowHtml = (n, c, i) => `<div class="mvA-srv"><div class="mvA-srv-h"><b>سيرفر ${i + 1}</b><button type="button" class="mvA-x" data-rm aria-label="حذف السيرفر">✕</button></div><input class="sv-name" maxlength="40" placeholder="اسم السيرفر (مثلاً: سيرفر 1 — جودة عالية)" value="${esc(n)}"><textarea class="sv-code" rows="2" dir="ltr" maxlength="3000" placeholder='<iframe src="https://..."></iframe>'>${esc(c)}</textarea><p class="mvA-st sv-st"></p></div>`;
  const setServers = (list) => { const box = $('mv-servers'); const l = list.length ? list : [{ name: 'سيرفر 1', code: '' }]; box.innerHTML = l.map((x, i) => rowHtml(x.name, x.code, i)).join(''); };
  const servers = () => [...document.querySelectorAll('#mv-servers .mvA-srv')].map((r, i) => { const code = r.querySelector('.sv-code').value.trim(); return { name: r.querySelector('.sv-name').value.trim() || ('سيرفر ' + (i + 1)), code, src: srcOf(code) }; }).filter((x) => x.code);
  function refresh() {
    const sv = servers(); $('mv-embed').value = sv[0] ? sv[0].src : '';
    document.querySelectorAll('#mv-servers .mvA-srv').forEach((r) => { const c = r.querySelector('.sv-code').value.trim(), st = r.querySelector('.sv-st'), u = srcOf(c); if (!c) { st.textContent = 'لسه ما اتحطش كود.'; st.className = 'mvA-st sv-st'; } else if (u) { st.textContent = '✓ تم التعرف: ' + new URL(u).hostname; st.className = 'mvA-st sv-st ok'; } else { st.textContent = '✗ مش لاقي رابط https صالح في الكود ده.'; st.className = 'mvA-st sv-st bad'; } });
    document.querySelectorAll('#mv-servers .mvA-srv-h b').forEach((b, i) => { b.textContent = 'سيرفر ' + (i + 1); });
    const t = $('mv-title').value.trim(), po = https($('mv-poster').value), src = sv.length ? sv[0].src : '';
    if (!slugTouched && !$('mv-id').value) $('mv-slug').value = slugify(t);
    const slug = $('mv-slug').value.trim();
    $('mv-ptitle').textContent = t || 'اسم الفيلم';
    $('mv-pmeta').textContent = [$('mv-year').value, $('mv-genre').value].filter(Boolean).join(' · ');
    const pi = $('mv-pimg'); if (po) { if (!pi.querySelector('img') || pi.querySelector('img').src !== po) pi.innerHTML = `<img alt="" src="${esc(po)}">`; } else pi.innerHTML = '<span>🎬</span>';
    $('mv-url').textContent = slug ? `رابط الصفحة: movie.html?m=${slug}` : 'اكتب اسم الفيلم (أو اكتب الرابط المختصر بنفسك بحروف إنجليزي).';
    const items = [['اسم الفيلم', !!t], ['البوستر', !!po], ['كود المشغّل', !!src], ['الرابط المختصر', /^[a-z0-9-]{2,60}$/.test(slug)]];
    $('mv-check').innerHTML = items.map(([n, ok]) => `<li class="${ok ? 'ok' : ''}">${n}</li>`).join('');
  }
  function fill(r) {
    $('mv-id').value = r?.id || ''; slugTouched = !!r;
    Object.entries(F).forEach(([k, id]) => { $(id).value = r?.[k] || ''; });
    setServers(Array.isArray(r?.servers) && r.servers.length ? r.servers.map((x) => ({ name: x.name, code: x.src })) : r?.embed_html ? [{ name: 'سيرفر 1', code: r.embed_html }] : []);
    $('mv-year').value = r?.year || ''; $('mv-dur').value = r?.duration_min || ''; say(''); refresh();
  }
  async function load() {
    const { data, error } = await db.from('movies').select('*').order('created_at', { ascending: false });
    if (error) { $('mv-list').innerHTML = `<p class="note">تعذر تحميل الأفلام: ${esc(error.message)} — تأكد إنك شغّلت ملف <b>sql/supabase-movies.sql</b> في Supabase.</p>`; return; }
    rows = data || []; refresh();
    const shown = qAdm ? rows.filter((r) => (r.title + ' ' + r.slug).toLowerCase().includes(qAdm)) : rows;
    const pubN = rows.filter((r) => r.is_published).length; const hd = $('mv-stats'); if (hd) hd.textContent = rows.length ? `${rows.length} فيلم · ${pubN} منشور · ${rows.length - pubN} مسودة` : '';
    $('mv-list').innerHTML = shown.length ? shown.map((r) => `<div class="mvA-row">${https(r.poster_url) ? `<img class="mvA-th" src="${esc(r.poster_url)}" alt="">` : '<div class="mvA-th"></div>'}
      <div class="mvA-ri"><b>${esc(r.title)}</b><div class="mvA-tags"><span class="${r.is_published ? 'pub' : 'warn'}">${r.is_published ? 'منشور' : 'مسودة (مخفي)'}</span><span>${r.embed_html ? 'المشغّل جاهز' : 'بدون مشغّل'}</span></div><small>movie.html?m=${esc(r.slug)}</small></div>
      <div class="mvA-acts"><button class="btn outline" type="button" data-mv-e="${esc(r.id)}">تعديل</button><a class="btn outline" href="movie.html?m=${encodeURIComponent(r.slug)}" target="_blank" rel="noopener">فتح</a><button class="btn outline" type="button" data-mv-t="${esc(r.id)}">${r.is_published ? 'إخفاء' : 'نشر'}</button><button class="btn outline danger" type="button" data-mv-d="${esc(r.id)}">حذف</button></div></div>`).join('') : rows.length ? '<p class="note">مفيش نتيجة للبحث ده.</p>' : '<p class="note">مفيش أفلام لسه. املأ الفورم فوق واضغط «حفظ ونشر».</p>';
  }
  $('mv-addsrv').addEventListener('click', () => { const box = $('mv-servers'); if (box.children.length >= 8) return; box.insertAdjacentHTML('beforeend', rowHtml('', '', box.children.length)); refresh(); });
  $('mv-servers').addEventListener('click', (e) => { const x = e.target.closest('[data-rm]'); if (!x) return; const box = $('mv-servers'); if (box.children.length > 1) x.closest('.mvA-srv').remove(); else { box.querySelector('.sv-code').value = ''; } refresh(); });
  $('mv-form').addEventListener('input', (e) => { if (e.target.id === 'mv-slug') slugTouched = true; refresh(); });
  $('mv-form').addEventListener('submit', async (e) => {
    e.preventDefault(); const pub = e.submitter && e.submitter.dataset.pub === '1';
    const miss = []; if (!$('mv-title').value.trim()) miss.push('اسم الفيلم'); if (!https($('mv-poster').value)) miss.push('رابط البوستر (https)'); if (!servers().some((x) => x.src)) miss.push('سيرفر واحد على الأقل بكود صحيح'); if (!/^[a-z0-9-]{2,60}$/.test($('mv-slug').value.trim())) miss.push('الرابط المختصر');
    if (pub && miss.length) { say('ناقص عشان تنشر: ' + miss.join('، '), true); return; }
    if (!$('mv-title').value.trim() || !/^[a-z0-9-]{2,60}$/.test($('mv-slug').value.trim())) { say('اكتب اسم الفيلم والرابط المختصر على الأقل.', true); return; }
    say('جارٍ الحفظ…');
    const rec = { title: $('mv-title').value.trim(), slug: $('mv-slug').value.trim().toLowerCase(), tagline: $('mv-tagline').value.trim(), description: $('mv-desc').value.trim(), genre: $('mv-genre').value.trim(), age_rating: $('mv-age').value.trim(), poster_url: $('mv-poster').value.trim(), backdrop_url: $('mv-backdrop').value.trim(), download_url: https($('mv-dl').value) || '', embed_html: (servers().find((x) => x.src) || {}).src || '', servers: servers().filter((x) => x.src).map((x) => ({ name: x.name.slice(0, 40), src: x.src })), year: $('mv-year').value ? Number($('mv-year').value) : null, duration_min: $('mv-dur').value ? Number($('mv-dur').value) : null, is_published: pub };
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
  const lst = $('mv-list'); if (lst && !$('mv-adm-q')) lst.insertAdjacentHTML('beforebegin', '<div class="mvA-tools"><input id="mv-adm-q" type="search" placeholder="ابحث في الأفلام…" autocomplete="off" aria-label="بحث"><span id="mv-stats" class="mvA-stats"></span></div>');
  const aq = $('mv-adm-q'); if (aq) aq.addEventListener('input', () => { qAdm = aq.value.trim().toLowerCase(); load(); });
  window.yrMoviesAdmin = { load }; setServers([]); refresh();
})();
