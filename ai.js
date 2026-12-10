/* صفحة YR AI الكاملة: محادثات محفوظة على الجهاز + بث الرد لحظة بلحظة */
(() => {
  'use strict';
  const $ = (id) => document.getElementById(id); const root = $('yrai');
  const KEY = 'yr_ai_convs'; const LAST = 'yr_ai_last';
  const SUG = [['📅', 'مباريات اليوم', 'إيه أهم مباريات النهارده؟'], ['🗓️', 'مباريات بكرة', 'إيه مباريات بكرة؟'], ['📊', 'ترتيب الدوريات', 'اعرض ترتيب الدوري الإنجليزي'], ['⚽', 'الهدافين', 'مين هداف الدوري الإسباني؟'], ['🌐', 'عن الموقع', 'عرّفني بموقع يلا رياضة وبتعمل إيه؟'], ['🧠', 'سؤال كروي', 'اشرح لي نظام دوري أبطال أوروبا الجديد']];
  const el = (t, c, txt) => { const e = document.createElement(t); if (c) e.className = c; if (txt != null) e.textContent = txt; return e; };
  const canFocus = matchMedia('(hover:hover) and (pointer:fine)').matches; // الموبايل: الكيبورد ما يفتحش لوحده
  const focusQ = () => { if (canFocus) q.focus({ preventScroll: true }); };
  let convs = []; let cur = null; let busy = false;
  try { const j = JSON.parse(localStorage.getItem(KEY) || '[]'); if (Array.isArray(j)) convs = j; } catch { /* */ }
  const persist = () => { try { localStorage.setItem(KEY, JSON.stringify(convs.slice(0, 30))); } catch { /* */ } };

  /* مقاسات الصفحة: ارتفاع الهيدر والشريط السفلي */
  function fit() {
    const h = $('shared-header'); const tb = document.querySelector('.tabbar');
    const hh = h ? h.getBoundingClientRect().height : 64; const t = tb && getComputedStyle(tb).display !== 'none' ? tb.getBoundingClientRect().height : 0;
    root.style.setProperty('--hh', Math.round(hh) + 'px'); root.style.setProperty('--tb', Math.round(t) + 'px');
  }
  addEventListener('resize', fit); setTimeout(fit, 300); setTimeout(fit, 1200); fit();

  const msgsEl = $('yrMsgs'); const scroller = $('yrScroll'); const welcome = $('yrWelcome'); const q = $('yrQ'); const sendBtn = $('yrSend');
  const down = () => { scroller.scrollTop = scroller.scrollHeight; };
  const closeSide = () => { $('yrSide').classList.remove('open'); $('yrScrim').classList.remove('on'); };

  function msgRow(m, live) {
    const me = m.role === 'user'; const row = el('div', 'yrai-m ' + (me ? 'me' : 'bot') + (m.err ? ' err' : ''));
    row.append(el('div', 'yrai-av', me ? 'أنت' : 'YR'));
    const c = el('div', 'yrai-c'); const t = el('div', 'yrai-t', m.text); c.append(t);
    if (!me && !live) c.append(window.yrAI.extras(m));
    row.append(c); return { row, t, c };
  }
  function render() {
    msgsEl.replaceChildren(); const list = cur ? cur.messages : [];
    welcome.hidden = list.length > 0;
    list.forEach((m) => msgsEl.append(msgRow(m).row)); if (list.length) down(); else scroller.scrollTop = 0;
  }
  function renderHist() {
    const h = $('yrHist'); h.replaceChildren();
    if (!convs.length) { h.append(el('div', 'yrai-empty', 'محادثاتك هتظهر هنا')); return; }
    convs.slice(0, 20).forEach((c) => {
      const r = el('div', 'yrai-h' + (cur && cur.id === c.id ? ' on' : ''));
      const b = el('button', 't', c.title); b.type = 'button'; b.addEventListener('click', () => { open(c.id); closeSide(); });
      const x = el('button', 'x', '✕'); x.type = 'button'; x.setAttribute('aria-label', 'حذف المحادثة'); x.addEventListener('click', (e) => { e.stopPropagation(); convs = convs.filter((k) => k.id !== c.id); persist(); if (cur && cur.id === c.id) { cur = null; render(); } renderHist(); });
      r.append(b, x); h.append(r);
    });
  }
  function open(id) { cur = convs.find((c) => c.id === id) || null; try { localStorage.setItem(LAST, cur ? cur.id : ''); } catch { /* */ } render(); renderHist(); }
  function fresh() { cur = null; try { localStorage.setItem(LAST, ''); } catch { /* */ } render(); renderHist(); focusQ(); }

  async function ask(text) {
    text = String(text || '').trim().slice(0, 400); if (!text || busy) return;
    busy = true; sendBtn.disabled = true; q.value = ''; q.style.height = 'auto'; welcome.hidden = true;
    if (!cur) { cur = { id: String(Date.now()), title: text.slice(0, 40), messages: [] }; convs.unshift(cur); try { localStorage.setItem(LAST, cur.id); } catch { /* */ } }
    const um = { role: 'user', text }; cur.messages.push(um); msgsEl.append(msgRow(um).row); renderHist();
    const live = msgRow({ role: 'assistant', text: '' }, true); const dots = el('span', 'ai-dots'); dots.innerHTML = '<i></i><i></i><i></i>'; const st = el('small', 'ai-status', 'بفكّر…');
    live.t.append(dots, st); msgsEl.append(live.row); down();
    let buf = ''; let started = false;
    const show = () => { if (!started) { live.t.replaceChildren(); started = true; } live.t.textContent = buf; down(); };
    let out = null; let err = '';
    try {
      out = await window.yrAI.ask(cur.messages.slice(-10).map((m) => ({ role: m.role, text: m.text })), {
        onStatus: (s) => { if (!started) st.textContent = s; },
        onDelta: (d) => { buf += d; show(); },
        onReset: () => { buf = ''; started = false; live.t.replaceChildren(dots, st); },
      });
    } catch (e) { err = e.message || 'حصلت مشكلة. جرّب تاني.'; }
    const am = out && out.reply ? { role: 'assistant', text: out.reply, matches: out.matches || [], links: out.links || [], sources: out.sources || [] } : { role: 'assistant', text: err || 'حصلت مشكلة. جرّب تاني.', err: true };
    live.row.replaceWith(msgRow(am).row);
    if (!am.err) cur.messages.push(am); else cur.messages.pop(); // الخطأ مش بيتحفظ في السجل (والسؤال الفاشل بيتشال عشان تقدر تعيده)
    cur.messages = cur.messages.slice(-40); convs = [cur, ...convs.filter((k) => k.id !== cur.id)]; persist(); renderHist(); down();
    busy = false; sendBtn.disabled = false; focusQ();
  }

  /* ربط الواجهة */
  const sug = $('yrSug'); SUG.forEach(([i, t, p]) => { const b = el('button', 'yrai-s'); b.type = 'button'; b.append(el('span', '', i), el('b', '', t), el('small', '', p)); b.addEventListener('click', () => ask(p)); sug.append(b); });
  $('yrForm').addEventListener('submit', (e) => { e.preventDefault(); ask(q.value); });
  q.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); ask(q.value); } });
  q.addEventListener('input', () => { q.style.height = 'auto'; q.style.height = Math.min(q.scrollHeight, 140) + 'px'; });
  $('yrNew').addEventListener('click', () => { fresh(); closeSide(); }); $('yrNew2').addEventListener('click', fresh);
  $('yrMenu').addEventListener('click', () => { $('yrSide').classList.add('open'); $('yrScrim').classList.add('on'); fit(); });
  $('yrScrim').addEventListener('click', closeSide);
  $('yrClearAll').addEventListener('click', () => { if (!convs.length || !confirm('مسح كل المحادثات من الجهاز ده؟')) return; convs = []; persist(); fresh(); });
  let last = ''; try { last = localStorage.getItem(LAST) || ''; } catch { /* */ }
  cur = convs.find((c) => c.id === last) || null; render(); renderHist();
  const pre = new URLSearchParams(location.search).get('q'); if (pre) setTimeout(() => ask(pre), 600);
})();
