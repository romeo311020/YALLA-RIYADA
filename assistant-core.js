/* YALLA AI — عناصر الردود المشتركة: بطاقات المباريات والأقسام والمصادر (الطلبات نفسها في ai.js). */
(() => {
  if (window.yrAI) return;
  const el = (t, c, txt) => { const e = document.createElement(t); if (c) e.className = c; if (txt != null) e.textContent = txt; return e; };
  const safeHref = (u) => (/^[a-z-]+\.html(\?[a-z0-9=&_.-]+)?$/i.test(u || '') ? u : 'matches.html');
  const IC = { play: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13l11-6.5z"/></svg>' };

  function matchCard(m) {
    const a = el('a', 'ai-m' + (m.status === 'live' ? ' live' : '')); a.href = safeHref(m.url);
    const t = el('div', 'ai-m-t');
    const sc = /^(\d+) - (\d+)$/.exec(m.score || ''); const mid = el('span', '', sc ? `${sc[2]} - ${sc[1]}` : 'ضد'); if (sc) mid.dir = 'ltr';
    t.append(el('b', '', m.home), mid, el('b', '', m.away));
    const s = el('div', 'ai-m-s'); if (m.league) s.append(el('span', '', m.league)); if (m.when) s.append(el('span', '', m.when));
    if (m.status_ar) s.append(el('em', 'ai-st ' + (m.status || ''), m.status_ar));
    const b = el('span', 'ai-m-b' + (m.has_stream ? ' go' : ''));
    if (m.has_stream) { b.innerHTML = IC.play; b.append(document.createTextNode(m.status === 'finished' ? 'شاهد الملخص' : 'شاهد المباراة')); } else b.textContent = 'تفاصيل المباراة';
    a.append(t, s, b); return a;
  }
  /* بطاقات تحت الرد: مباريات + أقسام + مصادر */
  function extras(h) {
    const frag = document.createDocumentFragment();
    if (h.matches && h.matches.length) { const w = el('div', 'ai-cards'); h.matches.forEach((m) => w.append(matchCard(m))); frag.append(w); }
    if (h.links && h.links.length) {
      const w = el('div', 'ai-cards');
      h.links.forEach((l) => { const a = el('a', 'ai-m ai-l'); a.href = safeHref(l.url); a.append(el('b', '', l.title), el('small', '', l.desc || ''), el('span', 'ai-m-b go', 'افتح ←')); w.append(a); });
      frag.append(w);
    }
    if (h.sources && h.sources.length) {
      const w = el('div', 'ai-src'); w.append(el('small', '', 'المصادر'));
      let n = 0;
      h.sources.forEach((x) => { if (!/^https:\/\//.test(x.url || '')) return; n++; const a = el('a', 'ai-src-c'); a.href = x.url; a.target = '_blank'; a.rel = 'noopener noreferrer'; a.title = x.title || ''; a.append(el('i', '', String(n)), el('span', '', x.title || x.domain || 'مصدر')); w.append(a); });
      if (n) frag.append(w);
    }
    return frag;
  }

  window.yrAI = { extras, el };
})();
