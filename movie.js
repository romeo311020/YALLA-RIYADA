/* صفحة الفيلم: الفيلم بيتشغّل للمسجّلين بس. كود المشغّل نفسه مش بيوصل للزائر من قاعدة البيانات (انظر sql/supabase-movies.sql). */
(() => {
  const db = window.yrSupabase; const root = document.getElementById('mv-root'); if (!root) return;
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const https = (u) => { try { const x = new URL(String(u || '')); return x.protocol === 'https:' ? x.href : ''; } catch { return ''; } };
  const nAr = (n) => String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[d]);
  const COLS = 'id,slug,title,tagline,description,year,duration_min,genre,age_rating,poster_url,backdrop_url';
  // نقبل كود iframe كامل أو رابط، ونبني الـ iframe بنفسنا (مفيش HTML خام بيتحط في الصفحة)
  const srcOf = (raw) => { const s = String(raw || '').trim(); const m = s.match(/src\s*=\s*["']([^"']+)["']/i); return https(m ? m[1].replace(/&amp;/g, '&') : s); };
  const dur = (m) => { if (!m) return ''; const h = Math.floor(m / 60), r = m % 60; return h ? `${nAr(h)} س${r ? ' ' + nAr(r) + ' د' : ''}` : `${nAr(r)} د`; };
  let movie = null;

  async function load() {
    if (!db) { root.innerHTML = '<div class="mv-empty">الخدمة غير متاحة حاليًا.</div>'; return; }
    const slug = new URLSearchParams(location.search).get('m');
    let q = db.from('movies').select(COLS).eq('is_published', true);
    q = slug ? q.eq('slug', slug).limit(1) : q.order('created_at', { ascending: false }).limit(1);
    const { data, error } = await q;
    if (error || !data || !data[0]) { root.innerHTML = '<div class="mv-empty"><b>مفيش فيلم متاح دلوقتي</b><p>هنعلن عن الفيلم الجديد قريب.</p></div>'; return; }
    movie = data[0]; document.title = `${movie.title} | يلا رياضة`; paint();
  }

  async function session() { try { const { data } = await db.auth.getSession(); return data?.session || null; } catch { return null; } }

  async function paint() {
    const m = movie; const bd = https(m.backdrop_url) || https(m.poster_url); const po = https(m.poster_url);
    const chips = [m.year && nAr(m.year), dur(m.duration_min), m.age_rating, ...String(m.genre || '').split(/[,،]/).map((x) => x.trim()).filter(Boolean)].filter(Boolean);
    root.innerHTML = `
      <section class="mv-hero">
        ${bd ? `<div class="mv-bg" style="background-image:url('${esc(bd)}')" aria-hidden="true"></div>` : ''}
        <div class="mv-hero-in">
          ${po ? `<img class="mv-poster" src="${esc(po)}" alt="بوستر ${esc(m.title)}" width="220" height="330" decoding="async">` : ''}
          <div class="mv-info">
            <span class="mv-new">جديد</span>
            <h1>${esc(m.title)}</h1>
            ${m.tagline ? `<p class="mv-tag">${esc(m.tagline)}</p>` : ''}
            <div class="mv-chips">${chips.map((c) => `<span>${esc(c)}</span>`).join('')}</div>
          </div>
        </div>
      </section>
      <section class="mv-stage" id="mv-stage"><div class="mv-skel"><i></i></div></section>
      ${m.description ? `<section class="mv-desc"><h2>قصة الفيلم</h2><p>${esc(m.description).replace(/\n/g, '<br>')}</p></section>` : ''}`;
    stage(await session());
  }

  async function stage(sess) {
    const el = document.getElementById('mv-stage'); if (!el || !movie) return;
    const bd = https(movie.backdrop_url) || https(movie.poster_url);
    const bg = bd ? `style="--mvb:url('${esc(bd)}')"` : '';
    if (!sess) {
      el.innerHTML = `<div class="mv-lock" ${bg}><div class="mv-lock-in"><span class="mv-lock-ic" aria-hidden="true"><svg viewBox="0 0 24 24" width="34" height="34" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="10.5" width="16" height="10" rx="2.5"/><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5"/></svg></span><h2>الفيلم للأعضاء المسجّلين فقط</h2><p>سجّل دخولك أو اعمل حساب مجاني في ثواني، وتقدر تشاهد الفيلم كامل هنا.</p><button type="button" class="mv-btn" data-yr-login>تسجيل الدخول / إنشاء حساب</button></div></div>`;
      return;
    }
    el.innerHTML = `<div class="mv-ready" ${bg}><button type="button" class="mv-play" id="mv-play" aria-label="شغّل الفيلم"><svg viewBox="0 0 24 24" width="40" height="40" fill="currentColor" aria-hidden="true"><path d="M8 5v14l11-7z"/></svg></button><span class="mv-ready-t">شغّل الفيلم</span></div>`;
    document.getElementById('mv-play').addEventListener('click', async () => {
      el.innerHTML = '<div class="mv-load"><i></i><span>جارٍ تجهيز الفيلم…</span></div>';
      const { data, error } = await db.from('movies').select('embed_html').eq('id', movie.id).maybeSingle();
      const src = !error && data ? srcOf(data.embed_html) : '';
      if (!src) { el.innerHTML = '<div class="mv-empty"><b>الفيلم لسه مش جاهز للعرض</b><p>رابط المشغّل لم يُضاف بعد. جرّب بعد شوية.</p></div>'; return; }
      el.innerHTML = '<div class="mv-frame"></div>';
      const f = document.createElement('iframe'); f.src = src; f.title = movie.title; f.allowFullscreen = true; f.setAttribute('allow', 'autoplay; fullscreen; encrypted-media; picture-in-picture'); f.referrerPolicy = 'no-referrer-when-downgrade'; f.setAttribute('scrolling', 'no'); f.loading = 'eager';
      el.firstChild.appendChild(f);
    });
  }

  load();
  if (db) db.auth.onAuthStateChange((ev) => { if (movie && (ev === 'SIGNED_IN' || ev === 'SIGNED_OUT')) setTimeout(async () => stage(await session()), 50); });
})();
