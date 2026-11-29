/* بانر الفيلم الجديد: بيظهر بس لو فيه فيلم منشور، ويودّي لصفحة الفيلم */
(() => {
  const db = window.yrSupabase; const host = document.querySelector('.mhero'); if (!db || !host) return;
  db.from('movies').select('slug,title,tagline,poster_url,backdrop_url').eq('is_published', true).order('created_at', { ascending: false }).limit(1).then(({ data }) => {
    const m = data && data[0]; if (!m) return;
    const ok = (u) => { try { return new URL(u).protocol === 'https:' ? u : ''; } catch { return ''; } };
    const po = ok(m.poster_url) || ok(m.backdrop_url);
    const a = document.createElement('a'); a.className = 'mvp'; a.href = `movie.html?m=${encodeURIComponent(m.slug)}`;
    a.innerHTML = `${po ? '<img alt="" decoding="async">' : ''}<span class="mvp-tx"><b class="mvp-k">🎬 فيلم جديد</b><strong></strong><small></small></span><span class="mvp-go">شاهد الآن</span>`;
    if (po) a.querySelector('img').src = po;
    a.querySelector('strong').innerHTML = '<bdi></bdi>'; a.querySelector('bdi').textContent = m.title; a.querySelector('small').textContent = m.tagline || 'متاح للأعضاء المسجّلين';
    host.before(a);
  }).catch(() => {});
})();
