/* شريط الأخبار العاجلة: الخبر بيتكتب حرف حرف، وبعدها يتبدّل للي بعده */
(() => {
  if (window.__yrTicker || /admin/.test(location.pathname)) return; window.__yrTicker = 1;
  try { if (sessionStorage.getItem('yr-tk-off')) return; } catch { /* اختياري */ }
  try { if (localStorage.getItem('yr-tk-pref') === 'off') return; } catch { /* اختياري */ } // اختيار دائم من حسابي ← التفضيلات
  const start = (db) => {
    db.from('news_ticker').select('id,text,link').eq('is_active', true).order('sort_order', { ascending: true }).order('created_at', { ascending: false }).limit(12).then(({ data, error }) => {
      if (error || !data || !data.length) return;
      const items = data.filter((x) => x && x.text);
      const bar = document.createElement('div'); bar.id = 'yr-ticker'; bar.setAttribute('role', 'region'); bar.setAttribute('aria-label', 'أخبار عاجلة');
      bar.innerHTML = '<div class="tk-lab"><i></i>عاجل</div><div class="tk-txt"><span class="tk-t"></span></div>' + (items.length > 1 ? '<div class="tk-n"></div>' : '') + '<button type="button" class="tk-x" aria-label="إغلاق الشريط">✕</button>';
      const hd = document.querySelector('header.header, .header'); if (hd && hd.parentNode) hd.insertAdjacentElement('afterend', bar); else document.body.prepend(bar);
      const box = bar.querySelector('.tk-txt'); const cnt = bar.querySelector('.tk-n');
      bar.querySelector('.tk-x').addEventListener('click', () => { bar.remove(); try { sessionStorage.setItem('yr-tk-off', '1'); } catch { /* اختياري */ } });
      const reduce = matchMedia('(prefers-reduced-motion:reduce)').matches; let i = 0; let timer = 0; let paused = false;
      bar.addEventListener('pointerenter', () => { paused = true; }); bar.addEventListener('pointerleave', () => { paused = false; });
      const safe = (l) => { l = String(l || '').trim(); if (!l) return ''; if (/^https:\/\//i.test(l)) return l; if (/^[a-z0-9_./?=&#%-]+$/i.test(l)) return l; return ''; };
      const show = () => {
        const it = items[i % items.length]; const href = safe(it.link); const full = String(it.text);
        box.innerHTML = href ? '<a></a>' : '<span></span>'; const el = box.firstChild; if (href) el.href = href;
        if (cnt) cnt.textContent = (i % items.length + 1) + ' / ' + items.length;
        const caret = document.createElement('i'); caret.className = 'tk-caret';
        if (reduce) { el.textContent = full; timer = setTimeout(next, 6000); return; }
        let n = 0; const tn = document.createTextNode(''); el.append(tn, caret);
        const type = () => { if (paused) { timer = setTimeout(type, 200); return; } n += 1; tn.data = full.slice(0, n); if (n < full.length) timer = setTimeout(type, 38); else { caret.remove(); timer = setTimeout(next, Math.max(3500, full.length * 60)); } };
        type();
      };
      const next = () => { if (paused) { timer = setTimeout(next, 500); return; } i += 1; show(); };
      if (items.length === 1 && !reduce) { show(); } else show();
      document.addEventListener('visibilitychange', () => { if (document.hidden) clearTimeout(timer); else { clearTimeout(timer); show(); } });
    });
  };
  let tries = 0; const wait = () => { if (window.yrSupabase) start(window.yrSupabase); else if (++tries < 40) setTimeout(wait, 250); }; wait();
})();
