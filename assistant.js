/* مساعد يلا رياضة (Gemini) — شات عائم. الردود بتيجي من دالة ai-assistant، والروابط بتيجي من بياناتنا بس. */
(() => {
  if (/admin/.test(location.pathname) || window.__yrAI) return; window.__yrAI = 1;
  const KEY = 'yr_ai_chat'; const MAX = 8;
  const SUG = ['ماتش الريال إمتا وأتفرج إزاي؟', 'إيه مباريات النهارده؟', 'ترتيب الدوري الإنجليزي', 'هداف الدوري الإسباني', 'عرّفني بالموقع'];
  const IC = { spark: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2l1.8 5.2L19 9l-5.2 1.8L12 16l-1.8-5.2L5 9l5.2-1.8zM19 14l.9 2.6L22.5 17.5l-2.6.9L19 21l-.9-2.6-2.6-.9 2.6-.9z"/></svg>', x: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" fill="none"/></svg>', send: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 11.5L21 3l-6.5 18-3-7.5z"/></svg>', play: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13l11-6.5z"/></svg>' };
  let hist = []; let busy = false; let root; let log; let input; let sendBtn;
  const load = () => { try { const j = JSON.parse(sessionStorage.getItem(KEY) || '[]'); return Array.isArray(j) ? j.slice(-30) : []; } catch { return []; } };
  const save = () => { try { sessionStorage.setItem(KEY, JSON.stringify(hist.slice(-30))); } catch { /* اختياري */ } };
  const el = (t, c, txt) => { const e = document.createElement(t); if (c) e.className = c; if (txt != null) e.textContent = txt; return e; };
  const safeHref = (u) => (/^[a-z-]+\.html(\?[a-z0-9=&_.-]+)?$/i.test(u || '') ? u : 'matches.html');

  function card(m) {
    const a = el('a', 'ai-m' + (m.status === 'live' ? ' live' : '')); a.href = safeHref(m.url);
    const t = el('div', 'ai-m-t'); const sc = /^(\d+) - (\d+)$/.exec(m.score || ''); const mid = el('span', '', sc ? `${sc[2]} - ${sc[1]}` : 'ضد'); if (sc) mid.dir = 'ltr';
    t.append(el('b', '', m.home), mid, el('b', '', m.away));
    const s = el('div', 'ai-m-s'); if (m.league) s.append(el('span', '', m.league)); if (m.when) s.append(el('span', '', m.when));
    const st = el('em', 'ai-st ' + (m.status || ''), m.status_ar || ''); if (m.status_ar) s.append(st);
    const b = el('span', 'ai-m-b' + (m.has_stream ? ' go' : ''));
    if (m.has_stream) { b.innerHTML = IC.play; b.append(document.createTextNode(m.status === 'finished' ? 'شاهد الملخص' : 'شاهد المباراة')); } else b.textContent = 'تفاصيل المباراة';
    a.append(t, s, b); return a;
  }
  function bubble(h) {
    const row = el('div', 'ai-row ' + (h.role === 'user' ? 'me' : 'bot')); row.append(el('div', 'ai-b', h.text));
    if (h.matches && h.matches.length) { const w = el('div', 'ai-cards'); h.matches.forEach((m) => w.append(card(m))); row.append(w); }
    if (h.links && h.links.length) { const w = el('div', 'ai-cards'); h.links.forEach((l) => { const a = el('a', 'ai-m ai-l'); a.href = safeHref(l.url); const b = el('b', '', l.title); const d = el('small', '', l.desc || ''); const go = el('span', 'ai-m-b go', 'افتح ←'); a.append(b, d, go); w.append(a); }); row.append(w); }
    if (h.sources && h.sources.length) { const w = el('div', 'ai-src'); w.append(el('small', '', 'مصادر البحث:')); h.sources.forEach((x) => { if (!/^https:\/\//.test(x.url || '')) return; const a = el('a', '', x.title || 'مصدر'); a.href = x.url; a.target = '_blank'; a.rel = 'noopener noreferrer'; w.append(a); }); row.append(w); }
    return row;
  }
  const scroll = () => { log.scrollTop = log.scrollHeight; };
  function paint() {
    log.replaceChildren();
    const hi = el('div', 'ai-hi'); hi.append(el('b', '', 'أهلًا! أنا مساعد يلا رياضة ⚽'), el('p', '', 'اسألني عن مواعيد المباريات ونتايجها وإزاي تتفرج عليها، وهفتحلك صفحة المباراة بضغطة.'));
    const chips = el('div', 'ai-chips'); SUG.forEach((q) => { const c = el('button', 'ai-chip', q); c.type = 'button'; c.addEventListener('click', () => ask(q)); chips.append(c); }); hi.append(chips);
    log.append(hi); hist.forEach((h) => log.append(bubble(h))); scroll();
  }
  async function ask(q) {
    q = String(q || '').trim().slice(0, 300); if (!q || busy) return;
    const db = window.yrSupabase; busy = true; sendBtn.disabled = true; input.value = '';
    hist.push({ role: 'user', text: q }); log.append(bubble(hist[hist.length - 1])); save();
    const wait = el('div', 'ai-row bot'); const dots = el('div', 'ai-b ai-dots'); dots.innerHTML = '<i></i><i></i><i></i>'; wait.append(dots); log.append(wait); scroll();
    let out = null; let err = '';
    try {
      const msgs = hist.slice(-MAX).map((h) => ({ role: h.role, text: h.text }));
      const { data, error } = await db.functions.invoke('ai-assistant', { body: { messages: msgs } });
      if (error) { try { const j = await error.context?.json?.(); err = j?.message || ''; } catch { /* */ } if (!err) err = /failed to send|not found|404/i.test(error.message || '') ? 'المساعد لسه ما اتفعّلش على الموقع.' : 'المساعد مش متاح دلوقتي. جرّب بعد شوية.'; }
      else if (data?.message && !data.reply) err = data.message; else out = data;
    } catch { err = 'مفيش اتصال. جرّب تاني.'; }
    wait.remove();
    const h = out && out.reply ? { role: 'assistant', text: out.reply, matches: Array.isArray(out.matches) ? out.matches.slice(0, 4) : [], links: Array.isArray(out.links) ? out.links.slice(0, 3) : [], sources: Array.isArray(out.sources) ? out.sources.slice(0, 3) : [] } : { role: 'assistant', text: err || 'حصلت مشكلة. جرّب تاني.' };
    hist.push(h); log.append(bubble(h)); save(); scroll(); busy = false; sendBtn.disabled = false; try { input.focus({ preventScroll: true }); } catch { /* */ }
  }
  function open(on) {
    root.classList.toggle('open', on); fab.setAttribute('aria-expanded', String(on)); try { sessionStorage.setItem(KEY + '_o', on ? '1' : ''); } catch { /* */ }
    document.body.classList.toggle('ai-lock', on && matchMedia('(max-width:760px)').matches);
    if (on) { scroll(); setTimeout(() => { try { input.focus({ preventScroll: true }); } catch { /* */ } }, 250); }
  }
  let fab;
  function build() {
    fab = el('button', 'ai-fab'); fab.type = 'button'; fab.setAttribute('aria-label', 'اسأل مساعد يلا رياضة'); fab.setAttribute('aria-expanded', 'false'); fab.innerHTML = IC.spark; fab.append(el('span', '', 'اسأل المساعد'));
    root = el('section', 'ai-panel'); root.setAttribute('role', 'dialog'); root.setAttribute('aria-label', 'مساعد يلا رياضة');
    const head = el('header', 'ai-head'); const ti = el('div', 'ai-ti'); ti.innerHTML = IC.spark; const tt = el('div'); tt.append(el('b', '', 'مساعد يلا رياضة'), el('small', '', 'مدعوم بـ Gemini · بيجاوب من بيانات الموقع')); ti.append(tt);
    const clr = el('button', 'ai-ic', 'مسح'); clr.type = 'button'; clr.addEventListener('click', () => { hist = []; save(); paint(); });
    const cl = el('button', 'ai-ic'); cl.type = 'button'; cl.setAttribute('aria-label', 'إغلاق'); cl.innerHTML = IC.x; cl.addEventListener('click', () => open(false));
    head.append(ti, clr, cl);
    log = el('div', 'ai-log'); log.setAttribute('aria-live', 'polite');
    const form = el('form', 'ai-form'); input = el('input'); input.type = 'text'; input.maxLength = 300; input.placeholder = 'اكتب سؤالك عن الكورة…'; input.autocomplete = 'off'; input.setAttribute('aria-label', 'سؤالك');
    sendBtn = el('button', 'ai-send'); sendBtn.type = 'submit'; sendBtn.setAttribute('aria-label', 'إرسال'); sendBtn.innerHTML = IC.send;
    form.append(input, sendBtn); form.addEventListener('submit', (e) => { e.preventDefault(); ask(input.value); });
    const foot = el('p', 'ai-foot', 'ردود الذكاء الاصطناعي ممكن تغلط. اتأكد من الموعد في صفحة المباراة.');
    root.append(head, log, form, foot); fab.addEventListener('click', () => open(!root.classList.contains('open')));
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && root.classList.contains('open')) open(false); });
    document.body.append(fab, root); hist = load(); paint();
    let was = ''; try { was = sessionStorage.getItem(KEY + '_o') || ''; } catch { /* */ } if (was) open(true);
  }
  const css = document.createElement('link'); css.rel = 'stylesheet'; css.href = 'assistant.css'; document.head.appendChild(css);
  let tries = 0; const t = setInterval(() => { if (window.yrSupabase) { clearInterval(t); build(); } else if (++tries > 60) clearInterval(t); }, 150);
})();
