(() => {
  'use strict';

  const db = window.yrSupabase;
  const host = document.getElementById('news-list');
  if (!host) return;

  const escapeHtml = (value) => String(value ?? '').replace(/[&<>"']/g, (character) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  })[character]);
  const safeHttpsUrl = (value) => {
    try {
      const url = new URL(value);
      return url.protocol === 'https:' ? url.href : '';
    } catch {
      return '';
    }
  };
  const formatDate = (value) => {
    const date = value ? new Date(value) : null;
    return date && !Number.isNaN(date.getTime())
      ? date.toLocaleString('ar-EG-u-nu-latn', { timeZone: 'Africa/Cairo', dateStyle: 'medium', timeStyle: 'short' })
      : 'تاريخ النشر غير متاح';
  };

  const shareBtn = (title, url, img) => `<button type="button" class="news-share" data-share-img="${escapeHtml(img || '')}" data-share-title="${escapeHtml(title)}" data-share-url="${escapeHtml(url)}" aria-label="مشاركة الخبر"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="M8.6 10.5l6.8-4M8.6 13.5l6.8 4"/></svg><span>مشاركة</span></button>`;
  const artUrl = (id) => `article.html?id=${encodeURIComponent(id)}`;
  const siteNews = (id) => `${location.origin}${location.pathname.replace(/[^/]*$/, '')}article.html?id=${encodeURIComponent(id)}`;
  const snippet = (n) => n.excerpt || String(n.body || '').replace(/[#>*\[\]!()]/g, '').replace(/\s+/g, ' ').slice(0, 130);
  const manualCard = (n) => `<article class="news-card" id="n-${escapeHtml(n.id)}">
        ${n.safeImage ? `<a class="news-card-image" href="${artUrl(n.id)}" aria-label="${escapeHtml(n.title)}"><img src="${escapeHtml(n.safeImage)}" alt="" loading="lazy"></a>` : ''}
        <div class="news-card-content">
          <div class="news-meta"><span class="tag excl">${n.is_pinned ? '📌 مثبّت' : '★ حصري'}</span><time>${escapeHtml(formatDate(n.created_at))}</time></div>
          <h2><a href="${artUrl(n.id)}">${escapeHtml(n.title)}</a></h2>
          <p>${escapeHtml(snippet(n))}${snippet(n).length >= 130 ? '…' : ''}</p>
          <div class="news-actions"><a class="news-read-more" href="${artUrl(n.id)}">اقرأ الخبر ←</a>${shareBtn(n.title, siteNews(n.id), n.safeImage)}</div>
        </div>
      </article>`;
  const featureCard = (n) => `<article class="news-feature${n.safeImage ? '' : ' no-image'}">
        ${n.safeImage ? `<a class="news-card-image" href="${artUrl(n.id)}" aria-label="${escapeHtml(n.title)}"><img src="${escapeHtml(n.safeImage)}" alt=""></a>` : ''}
        <div class="news-card-content">
          <div class="news-meta"><span class="tag excl">${n.is_pinned ? '📌 مثبّت' : '★ حصري على يلا رياضة'}</span>${n.category ? `<span class="tag">${escapeHtml(n.category)}</span>` : ''}</div>
          <h2><a href="${artUrl(n.id)}">${escapeHtml(n.title)}</a></h2>
          <p>${escapeHtml(snippet(n))}${snippet(n).length >= 130 ? '…' : ''}</p>
          <div class="news-meta"><time>${escapeHtml(formatDate(n.created_at))}</time><a class="news-read-more" href="${artUrl(n.id)}">اقرأ الخبر ←</a>${shareBtn(n.title, siteNews(n.id), n.safeImage)}</div>
        </div>
      </article>`;
  const apiCard = (article) => `<article class="news-card">
        ${article.safeImage ? `<a class="news-card-image" href="${escapeHtml(article.safeUrl)}" target="_blank" rel="noopener noreferrer" tabindex="-1" aria-hidden="true"><img src="${escapeHtml(article.safeImage)}" alt="" loading="lazy"></a>` : ''}
        <div class="news-card-content">
          <div class="news-meta"><span class="tag">الصحافة</span><time>${escapeHtml(formatDate(article.publishedAt))}</time></div>
          <h2><a href="${escapeHtml(article.safeUrl)}" target="_blank" rel="noopener noreferrer">${escapeHtml(article.title)}</a></h2>
          ${article.description ? `<p>${escapeHtml(article.description)}</p>` : ''}
          <div class="news-actions"><a class="news-read-more" href="${escapeHtml(article.safeUrl)}" target="_blank" rel="noopener noreferrer">اقرأ المزيد ↗</a>${shareBtn(article.title, article.safeUrl, article.safeImage)}</div>
        </div>
      </article>`;

  let manual = []; let cat = 'all'; let apiHtml = '';
  const paint = () => {
    const list = cat === 'all' ? manual : manual.filter((n) => n.category === cat);
    const cats = [...new Set(manual.map((n) => n.category).filter(Boolean))];
    const chips = cats.length > 1 ? `<div class="news-cats">${['all', ...cats].map((c) => `<button type="button" class="chip${cat === c ? ' active' : ''}" data-cat="${escapeHtml(c)}">${c === 'all' ? 'كل الأخبار' : escapeHtml(c)}</button>`).join('')}</div>` : '';
    // الخبر المميز (⭐) الأحدث يتصدّر؛ لو مفيش، المثبّت؛ لو مفيش، الأحدث. وبعده المثبّتات ثم باقي الأخبار.
    const first = list.find((n) => n.is_featured) || list.find((n) => n.is_pinned) || list[0];
    const others = list.filter((n) => n !== first);
    const rest = [...others.filter((n) => n.is_pinned), ...others.filter((n) => !n.is_pinned)];
    host.className = '';
    host.innerHTML = chips + (first ? featureCard(first) : '') + (rest.length ? `<div class="news-grid">${rest.map(manualCard).join('')}</div>` : '')
      + (!first && !apiHtml ? (window.yrEmpty ? window.yrEmpty('matches', 'لا توجد أخبار حاليًا', 'ارجع بعد شوية، بنحدّث الأخبار باستمرار.') : '<p class="note">لا توجد أخبار حاليًا.</p>') : '') + apiHtml;
  };
  async function loadNews() {
    if (!db) { host.innerHTML = window.yrEmpty ? window.yrEmpty('error', 'تعذّر تحميل الأخبار', 'إعدادات الاتصال غير مكتملة.') : '<p class="note">لا يمكن تحميل الأخبار حاليًا.</p>'; return; }
    host.setAttribute('aria-busy', 'true');
    host.innerHTML = '<div class="skeleton-list" aria-hidden="true"><div></div><div></div><div></div></div>';
    // أخبار الموقع الحصرية تظهر فورًا، وأخبار الصحافة تتحمّل بعدها (فشلها أو بطؤها لا يعطّل الصفحة)
    let r = await db.from('news').select('id,title,body,image_url,source_url,created_at,category,excerpt,is_pinned,is_featured,publish_at').eq('is_published', true).order('created_at', { ascending: false }).limit(30);
    if (r.error) r = await db.from('news').select('id,title,body,image_url,source_url,created_at,category,excerpt').eq('is_published', true).order('created_at', { ascending: false }).limit(30);
    if (r.error) r = await db.from('news').select('id,title,body,image_url,source_url,created_at').eq('is_published', true).order('created_at', { ascending: false }).limit(30);
    if (r.error) {
      console.error('Could not load site news:', r.error);
      host.removeAttribute('aria-busy');
      host.innerHTML = '<div class="news-state"><b>تعذّر تحميل الأخبار</b><p>تحقق من اتصالك وحاول مرة أخرى.</p><button type="button" data-news-retry>إعادة المحاولة</button></div>';
      host.querySelector('[data-news-retry]').addEventListener('click', loadNews);
      return;
    }
    manual = (r.data || []).filter((n) => !n.publish_at || new Date(n.publish_at).getTime() <= Date.now()).map((n) => ({ ...n, safeImage: safeHttpsUrl(n.image_url) }));
    host.removeAttribute('aria-busy');
    paint();
    const want = new URLSearchParams(location.search).get('n');
    if (want) { location.replace(artUrl(want)); return; }
    try {
      const feed = await Promise.race([db.functions.invoke('sports-news', { body: {} }), new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), 9000))]);
      if (feed.error || feed.data?.error) throw (feed.error || new Error(feed.data.error));
      const articles = (Array.isArray(feed.data?.articles) ? feed.data.articles : []).map((a) => ({ ...a, safeUrl: safeHttpsUrl(a.url), safeImage: safeHttpsUrl(a.image) })).filter((a) => a.safeUrl);
      if (articles.length) { apiHtml = `<h2 class="news-section-title">من الصحافة الرياضية</h2><div class="news-grid">${articles.map(apiCard).join('')}</div>`; paint(); }
    } catch (err) { console.error('Could not load sports news:', err); }
  }
  host.addEventListener('click', (e) => { const c = e.target.closest('[data-cat]'); if (c) { cat = c.dataset.cat; paint(); } });
  host.addEventListener('click', (e) => {
    const b = e.target.closest('.news-share'); if (!b) return;
    e.preventDefault(); e.stopPropagation(); window.yrShareBloom({ type: 'news', title: b.dataset.shareTitle, image: b.dataset.shareImg, url: b.dataset.shareUrl });
  });

  loadNews();
})();
