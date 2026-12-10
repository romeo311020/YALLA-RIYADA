/* مساعد يلا رياضة (YR AI) — الشات العائم. الرد بيظهر لحظة بلحظة، والروابط من بياناتنا بس. */
(() => {
  if (/admin|password-reset|ai\.html/.test(location.pathname) || window.__yrAI) return; window.__yrAI = 1;
  const KEY = 'yr_ai_chat'; const MAX = 8;
  const SUG = ['ماتش الريال إمتا وأتفرج إزاي؟', 'إيه مباريات النهارده؟', 'ترتيب الدوري الإنجليزي', 'هداف الدوري الإسباني', 'عرّفني بالموقع'];
  const IC = { spark: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2l1.8 5.2L19 9l-5.2 1.8L12 16l-1.8-5.2L5 9l5.2-1.8zM19 14l.9 2.6L22.5 17.5l-2.6.9L19 21l-.9-2.6-2.6-.9 2.6-.9z"/></svg>', x: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" fill="none"/></svg>', send: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 11.5L21 3l-6.5 18-3-7.5z"/></svg>', big: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 4h6v6M10 20H4v-6M20 4l-7 7M4 20l7-7" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" fill="none"/></svg>' };
  let hist = []; let busy = false; let root; let log; let input; let sendBtn; let fab;
  const el = (t, c, txt) => { const e = document.createElement(t); if (c) e.className = c; if (txt != null) e.textContent = txt; return e; };
  const load = () => { try { const j = JSON.parse(sessionStorage.getItem(KEY) || '[]'); return Array.isArray(j) ? j.slice(-30) : []; } catch { return []; } };
  const save = () => { try { sessionStorage.setItem(KEY, JSON.stringify(hist.slice(-30))); } catch { /* اختياري */ } };

  function bubble(h) {
    const row = el('div', 'ai-row ' + (h.role === 'user' ? 'me' : 'bot')); row.append(el('div', 'ai-b', h.text));
    if (h.role !== 'user') row.append(window.yrAI.extras(h));
    return row;
  }
  const scroll = () => { log.scrollTop = log.scrollHeight; };
  function paint() {
    log.replaceChildren();
    const hi = el('div', 'ai-hi'); hi.append(el('b', '', 'أهلًا! أنا YR AI ⚽'), el('p', '', 'اسألني عن مواعيد المباريات ونتايجها والترتيب والهدافين وإزاي تتفرج، وهفتحلك الصفحة بضغطة.'));
    const chips = el('div', 'ai-chips'); SUG.forEach((q) => { const c = el('button', 'ai-chip', q); c.type = 'button'; c.addEventListener('click', () => ask(q)); chips.append(c); }); hi.append(chips);
    log.append(hi); hist.forEach((h) => log.append(bubble(h))); scroll();
  }
  async function ask(q) {
    q = String(q || '').trim().slice(0, 300); if (!q || busy) return;
    busy = true; sendBtn.disabled = true; input.value = '';
    hist.push({ role: 'user', text: q }); log.append(bubble(hist[hist.length - 1])); save();
    const row = el('div', 'ai-row bot'); const b = el('div', 'ai-b'); const dots = el('span', 'ai-dots'); dots.innerHTML = '<i></i><i></i><i></i>'; const st = el('small', 'ai-status', 'بفكّر…'); b.append(dots, st); row.append(b); log.append(row); scroll();
    let text = ''; let started = false;
    const show = () => { if (!started) { b.replaceChildren(); started = true; } b.textContent = text; scroll(); };
    let out = null; let err = '';
    try {
      out = await window.yrAI.ask(hist.slice(-MAX).map((h) => ({ role: h.role, text: h.text })), {
        onStatus: (s) => { if (!started) st.textContent = s; },
        onDelta: (d) => { text += d; show(); },
        onReset: () => { text = ''; started = false; b.replaceChildren(dots, st); },
      });
    } catch (e) { err = e.message || 'حصلت مشكلة. جرّب تاني.'; }
    const h = out && out.reply ? { role: 'assistant', text: out.reply, matches: out.matches || [], links: out.links || [], sources: out.sources || [] } : { role: 'assistant', text: err || 'حصلت مشكلة. جرّب تاني.' };
    row.replaceWith(bubble(h)); hist.push(h); save(); scroll(); busy = false; sendBtn.disabled = false; try { input.focus({ preventScroll: true }); } catch { /* */ }
  }
  function open(on) {
    root.classList.toggle('open', on); fab.setAttribute('aria-expanded', String(on)); try { sessionStorage.setItem(KEY + '_o', on ? '1' : ''); } catch { /* */ }
    document.body.classList.toggle('ai-lock', on && matchMedia('(max-width:760px)').matches);
    if (on) { scroll(); setTimeout(() => { try { input.focus({ preventScroll: true }); } catch { /* */ } }, 250); }
  }
  function build() {
    fab = el('button', 'ai-fab'); fab.type = 'button'; fab.setAttribute('aria-label', 'اسأل YR AI'); fab.setAttribute('aria-expanded', 'false'); fab.innerHTML = IC.spark; fab.append(el('span', '', 'اسأل YR AI'));
    root = el('section', 'ai-panel'); root.setAttribute('role', 'dialog'); root.setAttribute('aria-label', 'YR AI');
    const head = el('header', 'ai-head'); const ti = el('div', 'ai-ti'); ti.innerHTML = IC.spark; const tt = el('div'); tt.append(el('b', '', 'YR AI'), el('small', '', 'مساعد يلا رياضة · مدعوم بـ Gemini')); ti.append(tt);
    const full = el('a', 'ai-ic'); full.href = 'ai.html'; full.setAttribute('aria-label', 'فتح بالشاشة الكاملة'); full.title = 'شاشة كاملة'; full.innerHTML = IC.big;
    const clr = el('button', 'ai-ic', 'مسح'); clr.type = 'button'; clr.addEventListener('click', () => { hist = []; save(); paint(); });
    const cl = el('button', 'ai-ic'); cl.type = 'button'; cl.setAttribute('aria-label', 'إغلاق'); cl.innerHTML = IC.x; cl.addEventListener('click', () => open(false));
    head.append(ti, full, clr, cl);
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
  const core = document.createElement('script'); core.src = 'assistant-core.js'; core.onload = () => {
    let tries = 0; const t = setInterval(() => { if (window.yrSupabase) { clearInterval(t); build(); } else if (++tries > 60) clearInterval(t); }, 150);
  }; document.head.appendChild(core);
})();
