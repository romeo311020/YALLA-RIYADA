/* الأفلام: movie.html = كروت كل الأفلام، movie.html?m=slug = صفحة الفيلم. التشغيل للمسجّلين فقط (كود المشغّل محمي من قاعدة البيانات: sql/supabase-movies.sql). */
(() => {
  const db = window.yrSupabase; const root = document.getElementById('mv-root'); if (!root) return;
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const https = (u) => { try { const x = new URL(String(u || '')); return x.protocol === 'https:' ? x.href : ''; } catch { return ''; } };
  const nAr = (n) => String(n).replace(/\d/g, (d) => d);
  const bd = (s) => `<bdi>${esc(s)}</bdi>`; // عنوان إنجليزي جوه صفحة عربي من غير ما الأرقام تتلخبط
  const COLS = 'id,slug,title,tagline,description,year,duration_min,genre,age_rating,poster_url,backdrop_url,created_at';
  const srcOf = (raw) => { const s = String(raw || '').trim(); const m = s.match(/src\s*=\s*["']([^"']+)["']/i); return https(m ? m[1].replace(/&amp;/g, '&') : s); };
  const dur = (m) => { if (!m) return ''; const h = Math.floor(m / 60), r = m % 60; return h ? `${nAr(h)} س${r ? ' ' + nAr(r) + ' د' : ''}` : `${nAr(r)} د`; };
  const genres = (g) => String(g || '').split(/[,،]/).map((x) => x.trim()).filter(Boolean);
  const url = (slug) => `movie.html?m=${encodeURIComponent(slug)}`;
  const ICON = {
    share: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="M8.6 10.5l6.8-4M8.6 13.5l6.8 4"/></svg>',
    lock: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="10.5" width="16" height="10" rx="2.5"/><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5"/></svg>',
    play: '<svg viewBox="0 0 24 24" width="40" height="40" fill="currentColor" aria-hidden="true"><path d="M8 5v14l11-7z"/></svg>',
  };
  let movie = null; let sessionOn = false;
  root.addEventListener('load', (e) => { if (e.target && e.target.tagName === 'IMG') e.target.classList.add('in'); }, true);
  root.addEventListener('error', (e) => { if (e.target && e.target.tagName === 'IMG') { e.target.classList.add('in', 'bad'); } }, true);
  const skelList = () => `<div class="mv-sk-feat sk"></div><div class="mv-grid">${'<div class="mv-sk-card"><div class="sk"></div><i class="sk"></i><i class="sk s"></i></div>'.repeat(4)}</div>`;
  const skelDetail = () => '<div class="mv-sk-stage sk"></div><div class="mv-sk-head"><div class="mv-sk-poster sk"></div><div class="mv-sk-lines"><i class="sk"></i><i class="sk b"></i><i class="sk s"></i></div></div>';
  const session = async () => { try { const { data } = await db.auth.getSession(); return !!data?.session; } catch { return false; } };

  /* ---------- قائمة الأفلام (كروت) ---------- */
  async function list() {
    document.title = 'الأفلام | يلا رياضة'; root.innerHTML = skelList();
    const [{ data, error }, sess] = await Promise.all([db.from('movies').select(COLS).eq('is_published', true).order('created_at', { ascending: false }), session()]);
    sessionOn = sess;
    if (error) {
      console.error('Could not load movies:', error);
      root.innerHTML = '<div class="mv-empty" role="alert"><span class="mv-empty-ic">⚠️</span><b>تعذّر تحميل الأفلام</b><p>تحقق من اتصالك وحاول مرة أخرى.</p><button class="mv-retry" type="button">إعادة المحاولة</button></div>';
      root.querySelector('.mv-retry').addEventListener('click', list);
      return;
    }
    if (!data || !data.length) { root.innerHTML = '<div class="mv-empty"><span class="mv-empty-ic">🎬</span><b>لسه مفيش أفلام متاحة</b><p>تابعنا، هنضيف أفلام جديدة قريب.</p></div>'; return; }
    const f = data[0]; const rest = data.slice(1);
    const gset = [...new Set(data.flatMap((m) => genres(m.genre)))].slice(0, 12);
    root.innerHTML = `<header class="mv-top"><span class="mv-kick">يلا رياضة</span><h1>الأفلام</h1><p>أفلام حصرية للأعضاء المسجّلين${sessionOn ? '' : ' — سجّل دخولك عشان تشاهد'}.</p></header>
      <div id="mv-feat">${feat(f)}</div>
      <div class="mv-library-tools"><label class="mv-search"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg><input id="mv-q" type="search" placeholder="ابحث عن فيلم…" autocomplete="off" aria-label="بحث في الأفلام"></label>
      ${gset.length ? `<div class="mv-gen" id="mv-gen" role="group" aria-label="التصنيفات"><button type="button" class="on" data-g="">الكل</button>${gset.map((g) => `<button type="button" data-g="${esc(g)}">${esc(g)}</button>`).join('')}</div>` : ''}</div>
      <h2 class="mv-sec" id="mv-sec">كل الأفلام <span class="mv-cnt" id="mv-cnt"></span></h2><div class="mv-grid" id="mv-grid"></div>`;
    let gSel = '', qSel = '';
    const paint = () => {
      const filtering = !!(gSel || qSel); const q = qSel.toLowerCase();
      const pool = filtering ? data.filter((m) => (!gSel || genres(m.genre).includes(gSel)) && (!q || String(m.title).toLowerCase().includes(q))) : rest;
      document.getElementById('mv-feat').hidden = filtering;
      document.getElementById('mv-sec').hidden = !pool.length && !filtering;
      document.getElementById('mv-cnt').textContent = filtering ? nAr(pool.length) : nAr(data.length);
      document.getElementById('mv-grid').innerHTML = pool.length ? pool.map((m, i) => card(m, i)).join('') : '<div class="mv-empty" style="grid-column:1/-1"><span class="mv-empty-ic">🔎</span><b>مفيش نتيجة</b><p>جرّب كلمة تانية أو تصنيف تاني.</p></div>';
    };
    paint();
    root.querySelector('#mv-q').addEventListener('input', (e) => { qSel = e.target.value.trim(); paint(); });
    const gen = root.querySelector('#mv-gen'); if (gen) gen.addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; gSel = b.dataset.g; gen.querySelectorAll('button').forEach((x) => x.classList.toggle('on', x === b)); paint(); });
  }
  function feat(m) {
    const po = https(m.poster_url); const back = https(m.backdrop_url) || po; const g = genres(m.genre).slice(0, 3);
    return `<a class="mv-feat" href="${url(m.slug)}" ${back ? `style="--mvb:url('${esc(back)}')"` : ''} aria-label="${esc(m.title)}">
      <div class="mv-feat-in">${po ? `<img class="mv-img mv-feat-p" src="${esc(po)}" alt="" decoding="async">` : ''}
      <div class="mv-feat-t"><span class="mv-new">أحدث إضافة</span><h2>${bd(m.title)}</h2>${m.tagline ? `<p>${esc(m.tagline)}</p>` : ''}
      <div class="mv-chips">${[m.year && nAr(m.year), dur(m.duration_min), m.age_rating, ...g].filter(Boolean).map((c) => `<span>${esc(c)}</span>`).join('')}</div>
      <span class="mv-feat-go">${ICON.play.replace('width="40" height="40"', 'width="20" height="20"')} ${sessionOn ? 'شاهد الآن' : 'التفاصيل'}</span></div></div></a>`;
  }
  function card(m, i = 0) {
    const po = https(m.poster_url) || https(m.backdrop_url); const g = genres(m.genre).slice(0, 2);
    return `<a class="mv-card" href="${url(m.slug)}" style="--i:${i}" aria-label="${esc(m.title)}">
      <div class="mv-card-img">${po ? `<img class="mv-img" src="${esc(po)}" alt="" loading="lazy" decoding="async">` : '<span class="mv-noimg">🎬</span>'}
        ${sessionOn ? '' : `<span class="mv-card-lock">${ICON.lock} للأعضاء</span>`}
        <span class="mv-card-play" aria-hidden="true">${ICON.play}</span></div>
      <div class="mv-card-b"><h3>${bd(m.title)}</h3><div class="mv-card-m">${[m.year && nAr(m.year), dur(m.duration_min), ...g].filter(Boolean).map((c) => `<span>${esc(c)}</span>`).join('')}</div></div></a>`;
  }

  /* ---------- صفحة الفيلم ---------- */
  async function detail(slug) {
    root.innerHTML = skelDetail();
    const { data, error } = await db.from('movies').select(COLS).eq('is_published', true).eq('slug', slug).limit(1);
    if (error) {
      console.error('Could not load movie details:', error);
      root.innerHTML = '<div class="mv-empty" role="alert"><span class="mv-empty-ic">⚠️</span><b>تعذّر تحميل تفاصيل الفيلم</b><p>تحقق من اتصالك وحاول مرة أخرى.</p><button class="mv-retry" type="button">إعادة المحاولة</button></div>';
      root.querySelector('.mv-retry').addEventListener('click', () => detail(slug));
      return;
    }
    if (!data || !data[0]) { root.innerHTML = '<div class="mv-empty"><b>الفيلم غير موجود</b><p><a href="movie.html">شوف كل الأفلام</a></p></div>'; return; }
    movie = data[0]; document.title = `${movie.title} | يلا رياضة`; sessionOn = await session();
    const m = movie; const back = https(m.backdrop_url) || https(m.poster_url); const po = https(m.poster_url);
    const facts = [['السنة', m.year && nAr(m.year)], ['المدة', dur(m.duration_min)], ['النوع', genres(m.genre).join('، ')], ['التصنيف العمري', m.age_rating]].filter((x) => x[1]);
    root.innerHTML = `
      <nav class="mv-crumb"><a href="movie.html">← كل الأفلام</a></nav>
      <section class="mv-stage-wrap">
        <div class="mv-stage" id="mv-stage" ${back ? `style="--mvb:url('${esc(back)}')"` : ''}></div>
      </section>
      <section class="mv-head mv-head1">
        <div class="mv-info">
          <span class="mv-new">فيلم</span>
          <h1>${bd(m.title)}</h1>
          ${m.tagline ? `<p class="mv-tag">${esc(m.tagline)}</p>` : ''}
          <div class="mv-chips">${[m.year && nAr(m.year), dur(m.duration_min), m.age_rating, ...genres(m.genre)].filter(Boolean).map((c) => `<span>${esc(c)}</span>`).join('')}</div>
          <div class="mv-actions"><button type="button" class="mv-share" id="mv-share">${ICON.share}<span>مشاركة</span></button></div>
        </div>
      </section>
      ${m.description ? `<section class="mv-box"><h2>قصة الفيلم</h2><p>${esc(m.description).replace(/\n/g, '<br>')}</p></section>` : ''}
      ${facts.length ? `<section class="mv-box"><h2>تفاصيل الفيلم</h2><dl class="mv-facts">${facts.map(([k, v]) => `<div><dt>${k}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl></section>` : ''}
      <section class="mv-more" id="mv-more" hidden><h2>أفلام أخرى</h2><div class="mv-grid" id="mv-more-g"></div></section>`;
    stage(); wireShare(); more();
  }

  function stage() {
    const el = document.getElementById('mv-stage'); if (!el || !movie) return;
    root.classList.remove('is-playing'); const old = document.getElementById('mv-sticky'); if (old) old.remove();
    const po = https(movie.poster_url), back = https(movie.backdrop_url);
    const chips = [movie.year && nAr(movie.year), dur(movie.duration_min), movie.age_rating].filter(Boolean).map((c) => `<span>${esc(c)}</span>`).join('');
    const cover = (inner) => `<div class="mv-cover" style="--mvp:${po ? `url('${esc(po)}')` : 'none'};--mvb:${back || po ? `url('${esc(back || po)}')` : 'none'}">
      <div class="mv-cover-bg" aria-hidden="true"></div>${po ? `<img class="mv-cover-p mv-img" src="${esc(po)}" alt="بوستر ${esc(movie.title)}" decoding="async">` : ''}
      <span class="mv-cover-badge">${sessionOn ? '🎬 جاهز للمشاهدة' : ICON.lock + ' للأعضاء المسجّلين فقط'}</span>
      <div class="mv-cover-in"><h2 class="mv-cover-t">${bd(movie.title)}</h2><div class="mv-cover-c">${chips}</div>${inner}</div></div>`;
    if (!sessionOn) {
      el.innerHTML = cover(`<p class="mv-cover-msg">لازم تسجّل دخولك الأول عشان تشاهد الفيلم — الحساب مجاني وياخد ثواني.</p><button type="button" class="mv-btn mv-cta" data-yr-login>${ICON.lock.replace('width="16" height="16"', 'width="20" height="20"')} سجّل دخولك لمشاهدة الفيلم</button>`);
      const st = document.createElement('div'); st.id = 'mv-sticky'; st.className = 'mv-sticky'; st.innerHTML = `<button type="button" class="mv-btn" data-yr-login>${ICON.lock.replace('width="16" height="16"', 'width="18" height="18"')} سجّل دخولك لمشاهدة الفيلم</button>`; document.body.appendChild(st);
      const cta = el.querySelector('.mv-cta'); if (cta && 'IntersectionObserver' in window) { st.classList.add('off'); new IntersectionObserver(([e]) => st.classList.toggle('off', e.isIntersecting)).observe(cta); }
      return;
    }
    el.innerHTML = cover(`<button type="button" class="mv-play" id="mv-play" aria-label="شغّل الفيلم">${ICON.play}</button><span class="mv-ready-t">شغّل الفيلم</span>`);
    document.getElementById('mv-play').addEventListener('click', async () => {
      el.classList.add('playing'); root.classList.add('is-playing'); const bk = https(movie.backdrop_url) || https(movie.poster_url);
      el.innerHTML = `<div class="mv-boot" role="status" aria-live="polite" ${bk ? `style="--mvb:url('${esc(bk)}')"` : ''}>
        <div class="mv-boot-glow" aria-hidden="true"></div>
        <div class="mv-boot-brand"><span class="mv-boot-brand-mark" aria-hidden="true">ي</span><span>يلا رياضة <i>سينما</i></span></div>
        <div class="mv-loader-emblem" aria-hidden="true"><span class="mv-loader-orbit a"></span><span class="mv-loader-orbit b"></span><span class="mv-emblem-play">${ICON.play.replace('width="40" height="40"', 'width="22" height="22"')}</span></div>
        <div class="mv-boot-copy"><b id="mv-bt">نتأكد من حسابك…</b><span>لحظات ونبدأ العرض</span></div>
        <div class="mv-progress-row"><span>جارٍ تجهيز المشغّل</span><span id="mv-pct">٠٪</span></div>
        <div class="mv-prog" role="progressbar" aria-label="تقدّم تجهيز المشغّل" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0"><i id="mv-pb"></i></div>
      </div>`;
      const step = (t, w) => { const a = document.getElementById('mv-bt'), p = document.getElementById('mv-pb'), pct = document.getElementById('mv-pct'); if (a) a.textContent = t; if (p) { p.style.width = w + '%'; p.parentElement.setAttribute('aria-valuenow', String(w)); } if (pct) pct.textContent = nAr(w) + '٪'; };
      requestAnimationFrame(() => step('نتأكد من حسابك…', 25));
      let q = await db.from('movies').select('embed_html,servers,download_url').eq('id', movie.id).maybeSingle();
      if (q.error) q = await db.from('movies').select('embed_html,servers').eq('id', movie.id).maybeSingle();
      if (q.error) q = await db.from('movies').select('embed_html').eq('id', movie.id).maybeSingle(); // لو الأعمدة الجديدة لسه مش متضافة
      const data = q.data; const error = q.error;
      let list = data && Array.isArray(data.servers) ? data.servers.map((x, i) => ({ name: String((x && x.name) || '').trim() || ('سيرفر ' + (i + 1)), src: https(x && x.src) })).filter((x) => x.src) : [];
      if (!list.length && data) { const u = srcOf(data.embed_html); if (u) list = [{ name: 'سيرفر 1', src: u }]; }
      const src = !error && list.length ? list[0].src : '';
      if (!src) { el.classList.remove('playing'); root.classList.remove('is-playing'); el.innerHTML = '<div class="mv-lock"><div class="mv-lock-in"><h2>الفيلم لسه مش جاهز للعرض</h2><p>جرّب بعد شوية.</p><button type="button" class="mv-btn" id="mv-retry">إعادة المحاولة</button></div></div>'; document.getElementById('mv-retry').addEventListener('click', stage); return; }
      step('نجهّز المشغّل…', 62);
      const frame = document.createElement('div'); frame.className = 'mv-frame'; frame.appendChild(el.firstChild.cloneNode(true)); frame.firstChild.classList.add('over'); el.innerHTML = ''; el.appendChild(frame);
      let cur = 0; const f = document.createElement('iframe'); f.src = src; f.title = movie.title; f.allowFullscreen = true; f.setAttribute('allow', 'autoplay; fullscreen; encrypted-media; picture-in-picture'); f.referrerPolicy = 'origin'; f.setAttribute('scrolling', 'no');
      const t0 = Date.now(); let done = false;
      const fin = () => { if (done) return; done = true; step('جاهز! استمتع بالمشاهدة 🍿', 100); setTimeout(() => { const o = frame.querySelector('.over'); if (o) { o.classList.add('out'); setTimeout(() => o.remove(), 400); } }, Math.max(500, 1200 - (Date.now() - t0))); };
      f.addEventListener('load', fin); setTimeout(fin, 9000); frame.insertBefore(f, frame.firstChild);
      const tools = document.createElement('div'); tools.className = 'mv-tools';
      tools.innerHTML = '<button type="button" class="mv-re" id="mv-fs">⛶ ملء الشاشة</button><button type="button" class="mv-re" id="mv-rl">↻ إعادة تحميل المشغّل</button><span>لو ظهرت رسالة خطأ أو الفيديو ماشتغلش، جرّب إعادة التحميل.</span>'; el.appendChild(tools);
      if (list.length > 1) {
        const bar = document.createElement('div'); bar.className = 'mv-servers'; bar.setAttribute('role', 'tablist'); bar.setAttribute('aria-label', 'سيرفرات المشاهدة');
        bar.innerHTML = '<span class="mv-sv-l">السيرفر:</span>' + list.map((x, i) => `<button type="button" role="tab" class="mv-sv${i === 0 ? ' on' : ''}" data-i="${i}">${esc(x.name)}</button>`).join('');
        bar.addEventListener('click', (e) => { const b = e.target.closest('.mv-sv'); if (!b) return; const i = Number(b.dataset.i); if (i === cur) return; cur = i; bar.querySelectorAll('.mv-sv').forEach((x) => x.classList.toggle('on', x === b)); f.src = 'about:blank'; setTimeout(() => { f.src = list[i].src; }, 120); });
        el.insertBefore(bar, frame);
      }
      const dl = https(data && data.download_url);
      if (dl) { const a = document.createElement('a'); a.className = 'mv-re mv-dl'; a.href = dl; a.target = '_blank'; a.rel = 'noopener noreferrer'; a.setAttribute('download', ''); a.innerHTML = '⬇ تحميل الفيلم'; tools.insertBefore(a, tools.firstChild); }
      tools.querySelector('#mv-rl').addEventListener('click', () => { const u = f.src; f.src = 'about:blank'; setTimeout(() => { f.src = u; }, 150); });
      tools.querySelector('#mv-fs').addEventListener('click', () => { const t = frame.requestFullscreen || frame.webkitRequestFullscreen; if (t) t.call(frame); else if (f.requestFullscreen) f.requestFullscreen(); });
    });
  }

  async function more() {
    const { data } = await db.from('movies').select(COLS).eq('is_published', true).neq('id', movie.id).order('created_at', { ascending: false }).limit(4);
    if (!data || !data.length) return; document.getElementById('mv-more-g').innerHTML = data.map((m, i) => card(m, i)).join(''); document.getElementById('mv-more').hidden = false;
  }

  /* ---------- المشاركة: قايمة التطبيقات + كارت صورة الموقع ---------- */
  function wireShare() {
    const b = document.getElementById('mv-share'); if (!b) return;
    const link = () => `${location.origin}${location.pathname.replace(/[^/]*$/, '')}${url(movie.slug)}`;
    const text = () => `🎬 ${movie.title}${movie.tagline ? ' — ' + movie.tagline : ''}\nشاهده على يلا رياضة 👇`;
    const card = () => {
      const iso = (x) => '⁨' + x + '⁩';
      const sub = [movie.year && nAr(movie.year), dur(movie.duration_min), genres(movie.genre).slice(0, 2).join('، ')].filter(Boolean).map(iso).join('  •  ');
      const d = { type: 'movie', title: iso(movie.title), tag: 'فيلم - شاهده على يلا رياضة', sub, image: https(movie.poster_url) || https(movie.backdrop_url), url: link(), text: `🎬 ${movie.title}${movie.tagline ? ' — ' + movie.tagline : ''}` };
      if (window.yrShareImage) window.yrShareImage(d);
    };
    b.addEventListener('click', () => {
      const old = document.getElementById('mv-sheet'); if (old) { old.remove(); return; }
      const u = link(); const t = text(); const enc = encodeURIComponent;
      const items = [
        ['واتساب', `https://wa.me/?text=${enc(t + '\n' + u)}`, '#25d366', '<path d="M3 21l1.6-4.7A8.5 8.5 0 1 1 8 19.6z"/><path d="M9 9c0 3.3 2.7 6 6 6l1-1.5-2-1-1 .7a4 4 0 0 1-1.7-1.7l.7-1-1-2z"/>'],
        ['تيليجرام', `https://t.me/share/url?url=${enc(u)}&text=${enc(t)}`, '#2aabee', '<path d="M21 4L3 11l6 2.2L18 7l-7.5 7.5V19l3-3 4.5 3z"/>'],
        ['فيسبوك', `https://www.facebook.com/sharer/sharer.php?u=${enc(u)}`, '#1877f2', '<path d="M14 8h3V4h-3a4 4 0 0 0-4 4v2H7v4h3v7h4v-7h3l1-4h-4V8.5c0-.3.2-.5.5-.5z"/>'],
        ['X', `https://twitter.com/intent/tweet?text=${enc(t)}&url=${enc(u)}`, '#e7e7e7', '<path fill="currentColor" stroke="none" d="M18.9 3H22l-7.2 8.2L23 21h-6.6l-5.2-6.8L5 21H2l7.7-8.8L1.5 3h6.8l4.7 6.2z"/>'],
      ];
      const sh = document.createElement('div'); sh.id = 'mv-sheet'; sh.className = 'mv-sheet'; sh.setAttribute('role', 'dialog'); sh.setAttribute('aria-label', 'مشاركة الفيلم');
      sh.innerHTML = `<div class="mv-sheet-bg" data-x></div><div class="mv-sheet-card"><div class="mv-sheet-grip"></div><h3>مشاركة «${bd(movie.title)}»</h3>
        <button type="button" class="mv-sheet-img" id="mv-img">🖼️ <span>كارت صورة احترافي للفيلم</span></button>
        <div class="mv-sheet-row">${items.map(([n, h, c, p]) => `<a class="mv-sh-i" href="${esc(h)}" target="_blank" rel="noopener noreferrer" style="--c:${c}"><span><svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg></span><b>${n}</b></a>`).join('')}</div>
        <div class="mv-sheet-link"><input readonly dir="ltr" value="${esc(u)}" aria-label="رابط الفيلم"><button type="button" id="mv-copy">نسخ الرابط</button></div>
        ${navigator.share ? '<button type="button" class="mv-sheet-native" id="mv-native">مشاركة عبر تطبيقات الجهاز</button>' : ''}</div>`;
      document.body.appendChild(sh); requestAnimationFrame(() => sh.classList.add('on'));
      const close = () => { sh.classList.remove('on'); setTimeout(() => sh.remove(), 220); document.removeEventListener('keydown', esc2); };
      const esc2 = (e) => { if (e.key === 'Escape') close(); }; document.addEventListener('keydown', esc2);
      sh.addEventListener('click', (e) => { if (e.target.closest('[data-x]')) close(); });
      sh.querySelector('#mv-img').addEventListener('click', () => { close(); card(); });
      sh.querySelector('#mv-copy').addEventListener('click', async (e) => { try { await navigator.clipboard.writeText(u); e.target.textContent = 'تم النسخ ✓'; } catch { sh.querySelector('input').select(); e.target.textContent = 'اضغط نسخ'; } });
      const nb = sh.querySelector('#mv-native'); if (nb) nb.addEventListener('click', () => { navigator.share({ title: movie.title, text: t, url: u }).catch(() => {}); });
    });
  }

  async function init() {
    const stk = document.getElementById('mv-sticky'); if (stk) stk.remove();
    if (!db) { root.innerHTML = '<div class="mv-empty">الخدمة غير متاحة حاليًا.</div>'; return; }
    const slug = new URLSearchParams(location.search).get('m');
    if (slug) await detail(slug); else await list();
  }
  init();
  if (db) db.auth.onAuthStateChange((ev) => { if (ev === 'SIGNED_IN' || ev === 'SIGNED_OUT') setTimeout(async () => { if ((await session()) !== sessionOn) init(); }, 60); });
})();

/* v141: ميل ثلاثي الأبعاد خفيف لبوسترات القائمة (ماوس فقط) */
(function(){try{if(!matchMedia('(hover:hover)').matches)return;
document.addEventListener('pointermove',function(e){var c=e.target.closest&&e.target.closest('.mv-card-img');if(!c)return;var r=c.getBoundingClientRect(),x=(e.clientX-r.left)/r.width-.5,y=(e.clientY-r.top)/r.height-.5;c.style.transform='perspective(700px) rotateY('+(x*9)+'deg) rotateX('+(-y*9)+'deg) translateY(-4px)'});
document.addEventListener('pointerout',function(e){var c=e.target.closest&&e.target.closest('.mv-card-img');if(c)c.style.transform=''})}catch(_){}})();
