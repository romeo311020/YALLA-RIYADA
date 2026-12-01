/* Yalla Riyada — Broadcast Ticker / Arabic typing mode */
(() => {
  if (window.__yrTicker || /admin/i.test(location.pathname)) return;
  window.__yrTicker = true;

  try { if (sessionStorage.getItem('yr-tk-off') === '1') return; } catch (_) {}

  const safeLink = (value) => {
    const link = String(value || '').trim();
    if (!link) return '';
    try {
      const url = new URL(link, location.href);
      if (url.protocol !== 'https:' && url.origin !== location.origin) return '';
      if (url.protocol !== 'https:' && url.protocol !== 'http:') return '';
      return url.href;
    } catch (_) { return ''; }
  };

  const start = async (db) => {
    const { data, error } = await db.from('news_ticker')
      .select('id,text,link').eq('is_active', true)
      .order('sort_order', { ascending: true })
      .order('created_at', { ascending: false }).limit(12);
    if (error || !Array.isArray(data)) return;
    const items = data.filter(item => item && typeof item.text === 'string' && item.text.trim());
    if (!items.length || document.getElementById('yr-ticker')) return;

    const bar = document.createElement('section');
    bar.id = 'yr-ticker';
    bar.setAttribute('role', 'region');
    bar.setAttribute('aria-label', 'آخر الأخبار الرياضية');
    bar.innerHTML = `
      <div class="tk-brand">
        <span class="tk-live"><i aria-hidden="true"></i> LIVE</span>
        <span class="tk-label">عاجل</span>
      </div>
      <div class="tk-main">
        <span class="tk-kicker">آخر الأخبار</span>
        <div class="tk-txt" aria-live="polite" aria-atomic="true"><span class="tk-t"></span></div>
      </div>
      <div class="tk-meta"><span class="tk-n" aria-label="ترتيب الخبر"></span></div>
      <div class="tk-controls">
        <button class="tk-nav tk-prev" type="button" aria-label="الخبر السابق" title="الخبر السابق">›</button>
        <button class="tk-nav tk-next" type="button" aria-label="الخبر التالي" title="الخبر التالي">‹</button>
        <button class="tk-x" type="button" aria-label="إغلاق الشريط" title="إغلاق">×</button>
      </div>`;
    document.body.prepend(bar);

    const textBox = bar.querySelector('.tk-txt');
    const counter = bar.querySelector('.tk-n');
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const typeDelay = 34;
    let index = 0, timer = null, paused = false, hidden = document.hidden, token = 0;

    const clear = () => { if (timer) clearTimeout(timer); timer = null; };
    const close = () => {
      clear(); bar.remove();
      try { sessionStorage.setItem('yr-tk-off', '1'); } catch (_) {}
    };
    const schedule = (fn, delay) => {
      clear();
      if (!paused && !hidden) timer = setTimeout(fn, delay);
    };

    function render() {
      clear();
      const currentToken = ++token;
      const item = items[index];
      const message = item.text.trim();
      const href = safeLink(item.link);
      textBox.replaceChildren();
      const node = document.createElement(href ? 'a' : 'span');
      if (href) {
        node.href = href;
        if (new URL(href).origin !== location.origin) {
          node.target = '_blank';
          node.rel = 'noopener noreferrer';
        }
      }
      textBox.appendChild(node);
      counter.textContent = `${String(index + 1).padStart(2, '0')} / ${String(items.length).padStart(2, '0')}`;

      if (reduceMotion) {
        node.textContent = message;
        schedule(next, 6500);
        return;
      }

      const content = document.createTextNode('');
      const caret = document.createElement('i');
      caret.className = 'tk-caret';
      caret.setAttribute('aria-hidden', 'true');
      node.append(content, caret);
      let charIndex = 0;

      const type = () => {
        if (currentToken !== token) return;
        if (paused || hidden) return;
        charIndex++;
        content.data = message.slice(0, charIndex);
        if (charIndex < message.length) {
          timer = setTimeout(type, typeDelay);
        } else {
          caret.remove();
          schedule(next, Math.max(4200, Math.min(message.length * 45, 8000)));
        }
      };
      type();
    }

    function next() { index = (index + 1) % items.length; render(); }
    function previous() { index = (index - 1 + items.length) % items.length; render(); }

    bar.querySelector('.tk-x').addEventListener('click', close);
    bar.querySelector('.tk-next').addEventListener('click', next);
    bar.querySelector('.tk-prev').addEventListener('click', previous);
    bar.addEventListener('pointerenter', () => { paused = true; clear(); });
    bar.addEventListener('pointerleave', () => { paused = false; render(); });
    bar.addEventListener('focusin', () => { paused = true; clear(); });
    bar.addEventListener('focusout', (event) => {
      if (!bar.contains(event.relatedTarget)) { paused = false; render(); }
    });
    document.addEventListener('visibilitychange', () => {
      hidden = document.hidden;
      if (hidden) clear();
      else if (!paused) render();
    });

    render();
  };

  let attempts = 0;
  const waitForClient = () => {
    if (window.yrSupabase) start(window.yrSupabase);
    else if (++attempts < 40) setTimeout(waitForClient, 250);
  };
  waitForClient();
})();
