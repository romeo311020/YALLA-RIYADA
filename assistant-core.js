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

  /* ---------- التشكيلة على الملعب (من مصادر الموقع، أو بحث الويب كبديل) ---------- */
  const LINKW = new Set(['\u062f\u064a', '\u062f\u0627', '\u062f\u0648', '\u062f\u0644', '\u0641\u0627\u0646', '\u0641\u0648\u0646', '\u0627\u0644', '\u0628\u0646', '\u0627\u0628\u0646', '\u0623\u0628\u0648', '\u0627\u0628\u0648', '\u0639\u0628\u062f', 'de', 'da', 'do', 'dos', 'van', 'von', 'der', 'den', 'di', 'del', 'la', 'le', 'el', 'al', 'bin', 'ben', 'abu', 'mc', 'st', 'ter']);
  const arName = (kind, n) => { const N = window.YR_NAMES; try { const f = N && N[kind]; const r = typeof f === 'function' ? f(n) : null; return r || n; } catch { return n; } };
  const shortName = (name) => {
    const full = String(arName('player', name) || '').trim(); const w = full.split(/\s+/).filter(Boolean);
    if (w.length <= 1 || full.length <= 11) return full;
    const out = [w[w.length - 1]]; let i = w.length - 1;
    while (i > 0 && out.length < 3 && (LINKW.has(w[i - 1].toLowerCase()) || out[0].length <= 2)) out.unshift(w[--i]);
    const r = out.join(' '); return r.length > 16 ? w[w.length - 1] : r;
  };
  const SIL = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 21c.7-4.4 4-6.5 8-6.5s7.3 2.1 8 6.5z"/></svg>';
  const httpsOnly = (u) => (/^https:\/\//i.test(u || '') ? u : '');

  function playerDot(p, i) {
    const d = el('div', 'ai-pl'); d.style.setProperty('--d', `${i * 45}ms`);
    const ph = el('span', 'ai-pl-ph'); const src = httpsOnly(p.photo);
    const fb = () => { const sm = d.querySelector('small'); if (sm) sm.remove(); ph.replaceChildren(); ph.classList.add('no'); ph.textContent = p.number != null && p.number !== '' ? String(p.number) : ''; if (ph.textContent === '') ph.innerHTML = SIL; };
    if (src) { const im = document.createElement('img'); im.alt = ''; im.loading = 'lazy'; im.referrerPolicy = 'no-referrer'; im.src = src; im.onerror = fb; ph.append(im); } else fb();
    if (p.captain) ph.append(el('i', 'ai-pl-c', 'C'));
    d.append(ph, el('b', '', shortName(p.name)));
    if (p.number != null && p.number !== '' && src) d.append(el('small', '', String(p.number)));
    return d;
  }

  function placePitch(pitch, start, formation) {
    // grid = "صف:عمود" (صف 1 = الحارس). لو مفيش grid نوزّع حسب الرسم (4-3-3 ...)
    let rows = new Map();
    const ok = start.every((p) => /^\d+:\d+$/.test(p.grid || ''));
    if (ok) start.forEach((p) => { const [r, c] = p.grid.split(':').map(Number); if (!rows.has(r)) rows.set(r, []); rows.get(r).push({ p, c }); });
    else {
      const parts = String(formation || '').split('-').map(Number).filter((n) => n > 0); let k = 0;
      const gk = start.findIndex((p) => /^G/i.test(p.pos || '')); const order = start.slice(); if (gk > 0) order.unshift(order.splice(gk, 1)[0]);
      rows.set(1, [{ p: order[k++], c: 1 }]);
      parts.forEach((n, ri) => { const row = []; for (let c = 1; c <= n && k < order.length; c++) row.push({ p: order[k++], c }); rows.set(ri + 2, row); });
      while (k < order.length) { const r = rows.get(rows.size) || []; r.push({ p: order[k], c: r.length + 1 }); rows.set(rows.size, r); k++; }
    }
    const keys = [...rows.keys()].sort((a, b) => a - b); let i = 0;
    keys.forEach((r, ri) => {
      const row = rows.get(r).sort((a, b) => a.c - b.c); const y = keys.length > 1 ? 90 - (ri / (keys.length - 1)) * 80 : 50;
      row.forEach((o, ci) => { const d = playerDot(o.p, i++); d.style.left = `${((ci + 1) / (row.length + 1)) * 100}%`; d.style.top = `${y}%`; pitch.append(d); });
    });
  }

  function lineupCard(L) {
    const sides = ['home', 'away'].filter((k) => L[k] && Array.isArray(L[k].start) && L[k].start.length >= 11);
    if (!sides.length) return null;
    const wrap = el('section', 'ai-lu');
    const kindTxt = L.src === 'web' ? ['web', '\u062a\u0634\u0643\u064a\u0644\u0629 \u0645\u0646 \u0627\u0644\u0628\u062d\u062b \u0639\u0644\u0649 \u0627\u0644\u0648\u064a\u0628'] : L.status === 'predicted' ? ['pred', '\u062a\u0634\u0643\u064a\u0644\u0629 \u0645\u062a\u0648\u0642\u0651\u0639\u0629'] : ['off', '\u062a\u0634\u0643\u064a\u0644\u0629 \u0631\u0633\u0645\u064a\u0629'];
    const top = el('div', 'ai-lu-top'); top.append(el('span', 'ai-lu-bn ' + kindTxt[0], kindTxt[1]));
    if (L.match && (L.match.home || L.match.away)) top.append(el('b', '', `${arName('team', L.match.home || '')} \u0636\u062f ${arName('team', L.match.away || '')}`));
    wrap.append(top);
    const tabs = el('div', 'ai-lu-tabs'); const stage = el('div', 'ai-lu-stage'); const foot = el('div', 'ai-lu-foot');
    const show = (k) => {
      const T = L[k]; stage.replaceChildren(); foot.replaceChildren();
      [...tabs.children].forEach((b) => b.setAttribute('aria-selected', String(b.dataset.k === k)));
      const hd = el('div', 'ai-lu-hd'); hd.append(el('b', '', arName('team', T.name || '')));
      if (T.formation) { const f = el('span', 'ai-lu-fm', T.formation); f.dir = 'ltr'; hd.append(f); }
      const pitch = el('div', 'ai-pitch'); const ln = el('i', 'ai-pitch-ln'); pitch.append(ln);
      placePitch(pitch, T.start, T.formation); stage.append(hd, pitch);
      if (T.coach) { const c = el('div', 'ai-lu-co'); c.append(el('small', '', '\u0627\u0644\u0645\u062f\u0631\u0628'), el('b', '', arName('player', T.coach))); foot.append(c); }
      if (Array.isArray(T.subs) && T.subs.length) {
        const b = el('div', 'ai-lu-bench'); b.append(el('small', '', '\u0627\u0644\u0627\u062d\u062a\u064a\u0627\u0637\u064a'));
        const l = el('div', 'ai-lu-bl'); T.subs.slice(0, 15).forEach((p) => { const s = el('span', 'ai-lu-b'); if (p.number != null && p.number !== '') s.append(el('i', '', String(p.number))); s.append(document.createTextNode(shortName(p.name))); l.append(s); });
        b.append(l); foot.append(b);
      }
    };
    if (sides.length > 1) sides.forEach((k) => { const b = el('button', 'ai-lu-tab', arName('team', L[k].name || (k === 'home' ? '\u0627\u0644\u0645\u0636\u064a\u0641' : '\u0627\u0644\u0636\u064a\u0641'))); b.type = 'button'; b.dataset.k = k; b.setAttribute('role', 'tab'); b.onclick = () => show(k); tabs.append(b); });
    if (sides.length > 1) wrap.append(tabs);
    wrap.append(stage, foot);
    if (L.url) { const a = el('a', 'ai-lu-link', '\u0627\u0641\u062a\u062d \u0635\u0641\u062d\u0629 \u0627\u0644\u0645\u0628\u0627\u0631\u0627\u0629 \u2190'); a.href = safeHref(L.url); wrap.append(a); }
    show(sides[0]); return wrap;
  }

  /* بطاقات تحت الرد: مباريات + أقسام + مصادر */
  function extras(h) {
    const frag = document.createDocumentFragment();
    if (h.lineup) { const c = lineupCard(h.lineup); if (c) frag.append(c); }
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
