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


  /* أسماء اللاعبين: عربي من قاموس الموقع (names-ar.js) + اختصار ذكي للاسم الطويل (بنعرض اسم العيلة) */
  const NM = window.YR_NAMES;
  const arPl = (n) => { try { return (NM && NM.player ? NM.player(String(n || '')) : String(n || '')) || String(n || ''); } catch { return String(n || ''); } };
  const arTm = (n) => { try { return (NM && NM.team ? NM.team(String(n || '')) : String(n || '')) || String(n || ''); } catch { return String(n || ''); } };
  const LINK = new Set(['دي', 'دا', 'دو', 'دل', 'فان', 'فون', 'دي', 'ال', 'بن', 'ابن', 'أبو', 'ابو', 'عبد', 'de', 'da', 'do', 'dos', 'van', 'von', 'der', 'den', 'di', 'del', 'la', 'le', 'el', 'al', 'bin', 'ben', 'abu', 'mc', 'st', 'ter']);
  const shortName = (full) => {
    const w = String(full || '').trim().split(/\s+/).filter(Boolean); if (!w.length) return '';
    if (w.length === 1 || String(full).length <= 11) return w.join(' ');
    const out = [w[w.length - 1]]; let i = w.length - 1;
    while (i > 0 && out.length < 3 && (LINK.has(w[i - 1].toLowerCase()) || out[0].length <= 2)) out.unshift(w[--i]);
    const r = out.join(' '); return r.length > 16 ? w[w.length - 1] : r;
  };
  const SIL = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8.5" r="4" fill="currentColor"/><path d="M4 21c0-4.4 3.6-7.5 8-7.5s8 3.1 8 7.5z" fill="currentColor"/></svg>';
  const safeImg = (u) => { try { const x = new URL(String(u || '')); return x.protocol === 'https:' ? x.href : ''; } catch { return ''; } };
  /* تشكيلة على ملعب جوه رد الشات (بيانات حقيقية من مصادر الموقع بس). بتتبني بـ textContent فقط. */
  function lineupCard(L) {
    const has = (t) => t && Array.isArray(t.start) && t.start.length; const ok = L && (has(L.home) || has(L.away));
    if (!ok) return null;
    const card = el('section', 'ai-lu'); const pred = L.status === 'predicted';
    const sides = [['home', L.home], ['away', L.away]].filter(([, t]) => has(t)); const wraps = {}; const first = sides[0][0];
    const ban = el('div', 'ai-lu-ban ' + (pred ? 'pred' : 'off'));
    const bt = el('div'); const web = L.src === 'web';
    bt.append(el('b', '', (web ? 'من الويب · ' : '') + (pred ? 'تشكيلة متوقعة — غير رسمية' : 'التشكيلة الرسمية')), el('small', '', web ? (sides.length < 2 ? 'تشكيلة فريق واحد بس لقيناها. ' : '') + 'مش من مصادر الموقع. تأكد منها من المصادر تحت لأنها ممكن تتغيّر.' : pred ? 'بتتغيّر أول ما تتعلن التشكيلة الرسمية.' : 'تم الإعلان عنها رسميًا.'));
    ban.append(el('i'), bt);
    const head = el('div', 'ai-lu-head');
    const sw = el('div', 'ai-lu-sw'); sw.setAttribute('role', 'tablist');
    
    const stage = el('div', 'ai-lu-stage');
    const build = (key, t) => {
      const w = el('div', 'ai-lu-side'); w.hidden = key !== first; wraps[key] = w;
      const grid = t.start.every((p) => /^\d+:\d+$/.test(String(p.grid || '')));
      if (grid) {
        const pitch = el('div', 'ai-pitch'); pitch.dir = 'ltr';
        ['mid', 'circle', 'box top', 'box bottom'].forEach((c) => pitch.append(el('i', 'ap-' + c.replace(' ', ' ap-'))));
        const rows = new Map(); t.start.forEach((p) => { const [r, c] = String(p.grid).split(':').map(Number); if (!rows.has(r)) rows.set(r, []); rows.get(r).push({ ...p, c }); });
        const rmax = Math.max(...rows.keys(), 1); let k = 0;
        [...rows.keys()].sort((a, b) => a - b).forEach((r) => {
          const arr = rows.get(r).sort((a, b) => a.c - b.c);
          arr.forEach((p, i) => {
            const x = arr.length === 1 ? 50 : 14 + (i / (arr.length - 1)) * 72; const y = rmax === 1 ? 50 : 88 - ((r - 1) / (rmax - 1)) * 76;
            const d = el('div', 'ai-pl ' + (key === 'home' ? 'h' : 'a')); d.style.left = x.toFixed(1) + '%'; d.style.top = y.toFixed(1) + '%'; d.style.setProperty('--d', (k++ * 55) + 'ms');
            const hasNo = !(p.number === '' || p.number == null); const img = safeImg(p.photo);
            const n = el('span', 'ai-pl-n' + (img ? ' ph' : ''));
            const fallback = () => { n.classList.remove('ph'); n.replaceChildren(); if (hasNo) n.textContent = String(p.number); else n.innerHTML = SIL; };
            if (img) { const im = new Image(); im.alt = ''; im.loading = 'lazy'; im.decoding = 'async'; im.referrerPolicy = 'no-referrer'; im.onerror = fallback; im.src = img; n.append(im); if (hasNo) n.append(el('b', 'ai-pl-no', String(p.number))); }
            else if (hasNo) n.textContent = String(p.number); else n.innerHTML = SIL;
            if (p.captain) n.append(el('i', 'ai-pl-c', 'C'));
            const full = arPl(p.name); const nm = el('span', 'ai-pl-t', shortName(full)); nm.title = full;
            d.append(n, nm);
            pitch.append(d);
          });
        });
        pitch.append(el('span', 'ai-pitch-f', t.formation || ''), el('span', 'ai-pitch-b', 'YALLA RIYADA'));
        w.append(pitch);
      } else {
        const ul = el('ul', 'ai-lu-list'); t.start.forEach((p) => { const li = el('li'); li.append(el('b', '', String(p.number ?? '')), document.createTextNode(' ' + arPl(p.name))); ul.append(li); }); w.append(ul);
      }
      const meta = el('div', 'ai-lu-meta'); if (t.coach) meta.append(el('span', '', 'المدرب: ' + t.coach));
      if (t.subs && t.subs.length) meta.append(el('span', '', 'الاحتياط: ' + t.subs.map((p) => (p.number ? p.number + ' ' : '') + shortName(arPl(p.name))).join('، ')));
      if (meta.childNodes.length) w.append(meta);
      stage.append(w);
    };
    sides.forEach(([key, t]) => {
      const b = el('button', 'ai-lu-tab' + (key === first ? ' on' : '')); b.type = 'button'; b.dataset.k = key;
      b.append(el('span', '', arTm(t.name) || (key === 'home' ? 'الفريق الأول' : 'الفريق الثاني')), el('em', '', t.formation || '')); sw.append(b); build(key, t);
    });
    sw.addEventListener('click', (e) => {
      const b = e.target.closest('.ai-lu-tab'); if (!b) return;
      sw.querySelectorAll('.ai-lu-tab').forEach((x) => x.classList.toggle('on', x === b));
      Object.keys(wraps).forEach((k2) => { wraps[k2].hidden = k2 !== b.dataset.k; });
      const side = wraps[b.dataset.k]; side.classList.remove('re'); void side.offsetWidth; side.classList.add('re');
    });
    if (sides.length > 1) head.append(sw);
    card.append(ban, head, stage);
    if (L.url && /^match\.html\?[a-z0-9=&_.-]+$/i.test(L.url)) { const a = el('a', 'ai-lu-go', 'افتح صفحة المباراة ←'); a.href = L.url; card.append(a); }
    return card;
  }
  /* بطاقات تحت الرد: مباريات + أقسام + مصادر */
  function extras(h) {
    const frag = document.createDocumentFragment();
    if (h.lineup) { const lc = lineupCard(h.lineup); if (lc) frag.append(lc); }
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
