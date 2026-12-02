/* بحث عام في كل الصفحات: أخبار + أفلام + مباريات/فرق (بيفتح صفحة المباريات بنتيجة البحث) */
(() => {
  if (window.__yrGS) return; window.__yrGS = 1;
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const clean = (q) => q.replace(/[%_,()\\]/g, ' ').trim().slice(0, 40);
  const PAGES = [['matches.html', 'المباريات'], ['news.html', 'الأخبار'], ['leagues.html', 'الدوريات والترتيب'], ['transfers.html', 'الانتقالات'], ['movie.html', 'الأفلام'], ['store.html', 'المتجر'], ['account.html', 'حسابي']];
  let ov = null; let timer = 0; let seq = 0;
  function build() {
    ov = document.createElement('div'); ov.id = 'gs'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true'); ov.setAttribute('aria-label', 'بحث في الموقع'); ov.hidden = true;
    ov.innerHTML = '<div class="gs-box"><div class="gs-in"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg><input id="gs-q" type="search" maxlength="40" placeholder="ابحث عن فريق أو مباراة أو خبر أو فيلم…" autocomplete="off" enterkeyhint="search" aria-label="بحث"><button type="button" id="gs-x" aria-label="إغلاق">✕</button></div><div id="gs-res" class="gs-res"></div></div>';
    document.body.appendChild(ov);
    ov.addEventListener('click', (e) => { if (e.target === ov || e.target.closest('#gs-x')) close(); else if (e.target.closest('a')) close(); });
    const q = ov.querySelector('#gs-q');
    q.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(() => run(q.value), 260); });
    q.addEventListener('keydown', (e) => { if (e.key === 'Enter') { const a = ov.querySelector('.gs-res a'); if (a) { location.href = a.href; } } });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !ov.hidden) close(); });
    home();
  }
  function home() { ov.querySelector('#gs-res').innerHTML = '<div class="gs-h">انتقال سريع</div><div class="gs-chips">' + PAGES.map(([u, t]) => `<a href="${u}">${t}</a>`).join('') + '</div>'; }
  function open() { if (!ov) build(); ov.hidden = false; document.documentElement.classList.add('gs-lock'); setTimeout(() => ov.querySelector('#gs-q').focus(), 30); }
  function close() { if (ov) ov.hidden = true; document.documentElement.classList.remove('gs-lock'); }
  async function run(raw) {
    const q = clean(raw); const box = ov.querySelector('#gs-res');
    if (q.length < 2) { home(); return; }
    const my = ++seq; box.innerHTML = '<div class="gs-h">جاري البحث…</div>';
    const db = window.yrSupabase; let news = []; let movies = [];
    if (db) {
      const [n, m] = await Promise.all([
        db.from('news').select('id,title').eq('is_published', true).ilike('title', `%${q}%`).order('created_at', { ascending: false }).limit(5).then((r) => r.data || [], () => []),
        db.from('movies').select('slug,title,year').eq('is_published', true).ilike('title', `%${q}%`).limit(4).then((r) => r.data || [], () => []),
      ]);
      news = n; movies = m;
    }
    if (my !== seq) return;
    const pg = PAGES.filter(([, t]) => t.includes(q));
    let h = `<a class="gs-row gs-main" href="matches.html?q=${encodeURIComponent(q)}"><b>⚽ ابحث في المباريات والفرق</b><span>«${esc(q)}»</span></a>`;
    if (news.length) h += '<div class="gs-h">أخبار</div>' + news.map((x) => `<a class="gs-row" href="article.html?id=${encodeURIComponent(x.id)}"><span>📰</span><b>${esc(x.title)}</b></a>`).join('');
    if (movies.length) h += '<div class="gs-h">أفلام</div>' + movies.map((x) => `<a class="gs-row" href="movie.html?m=${encodeURIComponent(x.slug)}"><span>🎬</span><b dir="auto">${esc(x.title)}</b>${x.year ? `<small>${esc(x.year)}</small>` : ''}</a>`).join('');
    if (pg.length) h += '<div class="gs-h">صفحات</div><div class="gs-chips">' + pg.map(([u, t]) => `<a href="${u}">${t}</a>`).join('') + '</div>';
    if (!news.length && !movies.length) h += '<p class="gs-none">مفيش أخبار أو أفلام بالاسم ده. جرّب البحث في المباريات فوق.</p>';
    box.innerHTML = h;
  }
  document.addEventListener('click', (e) => { if (e.target.closest('#gs-open')) { e.preventDefault(); open(); } });
  document.addEventListener('keydown', (e) => { if (e.key === '/' && !/INPUT|TEXTAREA|SELECT/.test((document.activeElement || {}).tagName || '') && !(document.activeElement || {}).isContentEditable) { e.preventDefault(); open(); } });
})();

/* شريط بحث ظاهر تحت الهيدر في كل الأقسام (صفحة المباريات ليها شريطها الخاص) */
(() => {
  const put = () => {
    if (document.getElementById('gs-bar') || document.getElementById('match-search')) return true;
    const hd = document.querySelector('header.header, .header'); if (!hd) return false;
    const b = document.createElement('button'); b.type = 'button'; b.id = 'gs-bar'; b.className = 'gs-bar'; b.setAttribute('aria-label', 'بحث في الموقع');
    b.innerHTML = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg><span>ابحث عن فريق أو مباراة أو خبر أو فيلم…</span><kbd>/</kbd>';
    b.addEventListener('click', () => document.getElementById('gs-open') ? document.getElementById('gs-open').click() : null);
    hd.insertAdjacentElement('afterend', b); return true;
  };
  let n = 0; const t = setInterval(() => { if (put() || ++n > 20) clearInterval(t); }, 150);
})();
