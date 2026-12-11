/* محرّك YR AI المشترك (للزر العائم وصفحة المساعد): بث الرد كلمة كلمة + بطاقات المباريات والروابط والمصادر. */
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

  /* سؤال للمساعد. handlers: onStatus(text) / onDelta(text) / onReset(). بيرجّع {reply,matches,links,sources} أو يرمي Error برسالة عربي. */
  async function ask(messages, h = {}) {
    const db = window.yrSupabase; if (!db) throw new Error('الاتصال مش جاهز. حدّث الصفحة.');
    const msgs = messages.slice(-10).map((m) => ({ role: m.role, text: m.text }));
    const base = window.YR_SUPABASE_URL; const apikey = window.YR_SUPABASE_PUBLISHABLE_KEY;
    let token = apikey; try { const s = await db.auth.getSession(); token = s?.data?.session?.access_token || apikey; } catch { /* زائر */ }
    const fail = (m) => { throw new Error(m); };
    let res;
    try { res = await fetch(`${base}/functions/v1/ai-assistant`, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}`, apikey }, body: JSON.stringify({ messages: msgs, stream: true }) }); }
    catch { return fail('مفيش اتصال بالإنترنت. جرّب تاني.'); }
    const ct = res.headers.get('content-type') || '';
    if (!res.ok || !/event-stream/.test(ct)) {
      const j = await res.json().catch(() => null);
      if (res.ok && j && j.reply) { h.onDelta && h.onDelta(j.reply); return j; }
      if (res.status === 404) return fail('المساعد لسه ما اتفعّلش على الموقع.');
      return fail((j && j.message) || 'المساعد مش متاح دلوقتي. جرّب بعد شوية.');
    }
    const rd = res.body.getReader(); const dec = new TextDecoder(); let buf = ''; let done = null; let err = '';
    const onEv = (ev) => {
      const line = ev.split('\n').find((l) => l.startsWith('data:')); if (!line) return;
      let e; try { e = JSON.parse(line.slice(5).trim()); } catch { return; }
      if (e.t === 'status') h.onStatus && h.onStatus(e.text);
      else if (e.t === 'delta') h.onDelta && h.onDelta(e.text);
      else if (e.t === 'reset') h.onReset && h.onReset();
      else if (e.t === 'done') done = e;
      else if (e.t === 'error') err = e.message || '';
    };
    for (;;) {
      let r; try { r = await rd.read(); } catch { break; }
      if (r.done) break;
      buf += dec.decode(r.value, { stream: true }).replace(/\r\n/g, '\n');
      let i; while ((i = buf.indexOf('\n\n')) >= 0) { onEv(buf.slice(0, i)); buf = buf.slice(i + 2); }
    }
    if (buf.trim()) onEv(buf);
    if (done) return done;
    return fail(err || 'انقطع الرد. جرّب تاني.');
  }
  window.yrAI = { ask, extras, el };
})();
