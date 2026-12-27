/* YALLA AI — واجهة المحادثة: محادثات محفوظة (Supabase + RLS)، بث الرد، مرفقات، اختيار موديل.
   كل الطلبات لدالة yalla-ai؛ مفيش مفاتيح في المتصفح. */
(() => {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const db = window.yrSupabase; const BASE = window.YR_SUPABASE_URL; const ANON = window.YR_SUPABASE_PUBLISHABLE_KEY;
  const el = (t, c, txt) => { const e = document.createElement(t); if (c) e.className = c; if (txt != null) e.textContent = txt; return e; };
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const LS = { get: (k) => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch { /* */ } } };
  const DEFAULT_TITLE = 'محادثة جديدة';
  const IC = {
    copy: '<svg viewBox="0 0 24 24"><rect x="8" y="8" width="11" height="11" rx="2.5" stroke="currentColor" stroke-width="1.8" fill="none"/><path d="M5 15V6.5A1.5 1.5 0 016.5 5H15" stroke="currentColor" stroke-width="1.8" fill="none" stroke-linecap="round"/></svg>',
    ok: '<svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5" stroke="currentColor" stroke-width="2.4" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    redo: '<svg viewBox="0 0 24 24"><path d="M20 6v5h-5M4 18v-5h5" stroke="currentColor" stroke-width="1.9" fill="none" stroke-linecap="round" stroke-linejoin="round"/><path d="M19 11a7 7 0 00-12-3L4 11M5 13a7 7 0 0012 3l3-3" stroke="currentColor" stroke-width="1.9" fill="none" stroke-linecap="round"/></svg>',
    edit: '<svg viewBox="0 0 24 24"><path d="M4 20h4L19 9l-4-4L4 16z" stroke="currentColor" stroke-width="1.8" fill="none" stroke-linejoin="round"/></svg>',
    del: '<svg viewBox="0 0 24 24"><path d="M5 7h14M10 7V4.5h4V7M7 7l1 12.5h8L17 7" stroke="currentColor" stroke-width="1.8" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    doc: '<svg viewBox="0 0 24 24" style="width:16px;height:16px"><path d="M7 3.5h7l4 4V20.5H7z" stroke="currentColor" stroke-width="1.8" fill="none" stroke-linejoin="round"/></svg>',
    stop: '<svg viewBox="0 0 24 24"><rect x="6" y="6" width="12" height="12" rx="2.5"/></svg>',
  };

  /* ---------- الحالة ---------- */
  const S = { boot: null, models: [], sel: '', user: null, conv: null, msgs: [], older: null, busy: false, abort: null, atts: [], guest: [], rowsById: new Map(), ctxFx: 0 };
  const root = $('yai'); const scroller = $('yScroll'); const thread = $('yThread'); const q = $('yQ'); const sendBtn = $('ySend');

  /* ---------- مقاسات الصفحة (الهيدر / الشريط السفلي / الكيبورد) ---------- */
  function fit() {
    const h = $('shared-header'); const tb = document.querySelector('.tabbar');
    const hh = h ? h.getBoundingClientRect().height : 64; const t = tb && getComputedStyle(tb).display !== 'none' ? Math.max(0, Math.round(window.innerHeight - tb.getBoundingClientRect().top)) : 0;
    const vv = window.visualViewport; const kb = vv ? Math.max(0, window.innerHeight - vv.height - vv.offsetTop) : 0;
    root.style.setProperty('--hh', Math.round(hh) + 'px'); root.style.setProperty('--tb', Math.round(kb > 80 ? kb : t) + 'px');
  }
  addEventListener('resize', fit); window.visualViewport?.addEventListener('resize', fit); window.visualViewport?.addEventListener('scroll', fit);
  if ('ResizeObserver' in window) { const ro = new ResizeObserver(fit); $('shared-header') && ro.observe($('shared-header')); const tb = document.querySelector('.tabbar'); tb && ro.observe(tb); }
  [0, 300, 1200].forEach((ms) => setTimeout(fit, ms));

  /* ---------- أدوات ---------- */
  const nearBottom = () => scroller.scrollHeight - scroller.scrollTop - scroller.clientHeight < 140;
  const down = (force) => { if (force || nearBottom()) scroller.scrollTop = scroller.scrollHeight; };
  const rel = (iso) => {
    const d = new Date(iso); if (isNaN(d)) return ''; const m = (Date.now() - d) / 60000;
    if (m < 1) return 'الآن'; if (m < 60) return `منذ ${Math.floor(m)} دقيقة`; if (m < 1440) return `منذ ${Math.floor(m / 60)} ساعة`;
    return d.toLocaleDateString('ar-EG-u-nu-latn', { day: 'numeric', month: 'short' });
  };
  let noticeTimer = 0;
  function notice(text, o = {}) {
    const n = $('yNotice'); n.replaceChildren(); n.className = 'yai-notice' + (o.err ? ' err' : ''); n.append(el('span', '', text));
    (o.actions || []).forEach((a) => { const b = a.href ? el('a', '', a.label) : el('button', '', a.label); if (a.href) b.href = a.href; else { b.type = 'button'; b.addEventListener('click', () => { hideNotice(); a.fn(); }); } n.append(b); });
    const x = el('button', 'x', '✕'); x.type = 'button'; x.setAttribute('aria-label', 'إغلاق'); x.addEventListener('click', hideNotice); n.append(x); n.hidden = false;
    clearTimeout(noticeTimer); if (!o.sticky) noticeTimer = setTimeout(hideNotice, 9000);
  }
  const hideNotice = () => { $('yNotice').hidden = true; };
  const needLogin = (why) => notice(why || 'سجّل دخولك لاستخدام الميزة دي.', { actions: [{ label: 'تسجيل الدخول', href: 'account.html' }] });

  /* ---------- الطلبات ---------- */
  async function token() { try { const s = await db.auth.getSession(); return s?.data?.session?.access_token || ANON; } catch { return ANON; } }
  async function post(body, signal) {
    const t = await token();
    return fetch(`${BASE}/functions/v1/yalla-ai`, { method: 'POST', signal, headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${t}`, apikey: ANON }, body: JSON.stringify(body) });
  }
  async function api(body) { const r = await post(body); const j = await r.json().catch(() => null); return { ok: r.ok, status: r.status, j }; }

  /* ---------- Markdown آمن (بنعمل escape الأول، وبعدين بنضيف وسوم من عندنا بس) ---------- */
  const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const inline = (s) => esc(s).replace(/`([^`\n]+)`/g, '<code>$1</code>').replace(/\*\*([^*\n]+)\*\*/g, '<strong>$1</strong>').replace(/(^|[\s(])\*([^*\n]+)\*(?=[\s).,!?؟،:]|$)/g, '$1<em>$2</em>');
  function md(src) {
    const out = []; const parts = String(src).split(/```/);
    parts.forEach((part, pi) => {
      if (pi % 2) { out.push('<pre><code>' + esc(part.replace(/^[^\n]*\n/, '').replace(/\n$/, '')) + '</code></pre>'); return; }
      const lines = part.split('\n'); let i = 0;
      const isSep = (l) => /^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)+\|?\s*$/.test(l || '');
      const cells = (l) => l.trim().replace(/^\||\|$/g, '').split('|').map((c) => c.trim());
      while (i < lines.length) {
        const l = lines[i];
        if (!l.trim()) { i++; continue; }
        let m;
        if ((m = /^(#{1,4})\s+(.+)$/.exec(l))) { out.push(`<h${Math.min(4, m[1].length + 1)}>${inline(m[2])}</h${Math.min(4, m[1].length + 1)}>`); i++; continue; }
        if (/^\s*([-*_])\1{2,}\s*$/.test(l)) { out.push('<hr>'); i++; continue; }
        if (l.includes('|') && isSep(lines[i + 1])) {
          const head = cells(l); i += 2; const rows = [];
          while (i < lines.length && lines[i].includes('|') && lines[i].trim()) { rows.push(cells(lines[i])); i++; }
          out.push('<div class="yai-tw"><table><thead><tr>' + head.map((c) => `<th>${inline(c)}</th>`).join('') + '</tr></thead><tbody>' + rows.map((r) => '<tr>' + head.map((_, k) => `<td>${inline(r[k] || '')}</td>`).join('') + '</tr>').join('') + '</tbody></table></div>'); continue;
        }
        if (/^\s*>\s?/.test(l)) { const b = []; while (i < lines.length && /^\s*>\s?/.test(lines[i])) { b.push(lines[i].replace(/^\s*>\s?/, '')); i++; } out.push('<blockquote>' + b.map(inline).join('<br>') + '</blockquote>'); continue; }
        if (/^\s*[-*•]\s+/.test(l)) { const b = []; while (i < lines.length && /^\s*[-*•]\s+/.test(lines[i])) { b.push(lines[i].replace(/^\s*[-*•]\s+/, '')); i++; } out.push('<ul>' + b.map((x) => `<li>${inline(x)}</li>`).join('') + '</ul>'); continue; }
        if (/^\s*\d+[.)]\s+/.test(l)) { const b = []; while (i < lines.length && /^\s*\d+[.)]\s+/.test(lines[i])) { b.push(lines[i].replace(/^\s*\d+[.)]\s+/, '')); i++; } out.push('<ol>' + b.map((x) => `<li>${inline(x)}</li>`).join('') + '</ol>'); continue; }
        const p = []; while (i < lines.length && lines[i].trim() && !/^(#{1,4}\s|\s*[-*•]\s|\s*\d+[.)]\s|\s*>)/.test(lines[i]) && !(lines[i].includes('|') && isSep(lines[i + 1]))) { p.push(lines[i]); i++; }
        if (!p.length) { p.push(lines[i]); i++; }
        out.push('<p>' + p.map(inline).join('<br>') + '</p>');
      }
    });
    return out.join('');
  }

  /* ---------- الرسائل ---------- */
  async function signedUrls(paths) {
    if (!paths.length) return {};
    try { const { data } = await db.storage.from('ai-attachments').createSignedUrls(paths, 3600); const m = {}; (data || []).forEach((x) => { if (x.signedUrl) m[x.path] = x.signedUrl; }); return m; } catch { return {}; }
  }
  function attachBlock(list, urls) {
    const w = el('div', 'yai-imgs');
    list.forEach((a) => {
      if (a.kind === 'image' && urls[a.path]) { const im = el('img'); im.loading = 'lazy'; im.alt = a.name; im.src = urls[a.path]; im.addEventListener('click', () => window.open(urls[a.path], '_blank', 'noopener')); w.append(im); }
      else { const f = el('span', 'yai-file'); f.innerHTML = IC.doc; f.append(el('span', '', a.name)); w.append(f); }
    });
    return w;
  }
  function actionBtn(icon, label, fn) { const b = el('button'); b.type = 'button'; b.title = label; b.setAttribute('aria-label', label); b.innerHTML = icon; b.addEventListener('click', () => fn(b)); return b; }
  async function copyText(t) { try { await navigator.clipboard.writeText(t); return true; } catch { const a = el('textarea'); a.value = t; a.style.cssText = 'position:fixed;opacity:0'; document.body.append(a); a.select(); let ok = false; try { ok = document.execCommand('copy'); } catch { /* */ } a.remove(); return ok; } }
  function userRow(m, urls = {}) {
    const row = el('div', 'yai-m user'); row.dataset.id = m.id || '';
    if (m.atts && m.atts.length) row.append(attachBlock(m.atts, urls));
    if (m.content) row.append(el('div', 'yai-ub', m.content));
    return row;
  }
  function botRow(m, isLast) {
    const row = el('div', 'yai-m bot' + (m.err ? ' err' : '')); row.dataset.id = m.id || '';
    const mark = el('span', 'yai-mark sm'); mark.innerHTML = 'YR<i>AI</i>';
    const c = el('div', 'yai-bc'); const t = el('div', 'yai-t'); if (m.err) t.textContent = m.content; else t.innerHTML = md(m.content); c.append(t);
    if (!m.err) {
      const meta = m.meta || {}; if (window.yrAI) c.append(window.yrAI.extras({ matches: meta.matches || [], links: meta.links || [], sources: meta.sources || [], lineup: meta.lineup || null }));
      const acts = el('div', 'yai-acts');
      acts.append(actionBtn(IC.copy, 'نسخ الإجابة', async (b) => { if (await copyText(m.content)) { b.innerHTML = IC.ok; b.classList.add('ok'); setTimeout(() => { b.innerHTML = IC.copy; b.classList.remove('ok'); }, 1400); } }));
      if (isLast) acts.append(actionBtn(IC.redo, 'إعادة توليد الإجابة', () => regenerate()));
      if (m.model_label) acts.append(el('span', 'tag', m.model_label));
      c.append(acts);
    }
    row.append(mark, c); return { row, t, c };
  }
  function renderThread() {
    thread.replaceChildren(); S.rowsById.clear();
    const lastBot = [...S.msgs].reverse().find((m) => m.role === 'assistant');
    S.msgs.forEach((m) => {
      if (m.role === 'user') thread.append(userRow(m, m._urls || {}));
      else thread.append(botRow(m, m === lastBot && !S.busy).row);
    });
    $('yWelcome').hidden = S.msgs.length > 0; down(true);
  }
  function lastIsUnanswered() { return S.user && S.msgs.length && S.msgs[S.msgs.length - 1].role === 'user'; }

  /* ---------- النماذج ---------- */
  const mdl = () => S.models.find((m) => m.id === S.sel) || null;
  function paintModel() {
    const m = mdl(); $('yModelL').textContent = m ? m.label : (S.boot ? 'غير متاح' : '…');
    $('yModel').disabled = !S.models.length; sendBtn.disabled = S.busy ? false : !S.models.length;
  }
  function pickModel(id, silent) {
    if (!S.models.some((m) => m.id === id)) return; S.sel = id; LS.set('yr_ai_model', id); paintModel(); closeMenus();
    if (!silent && S.conv && S.user) db.from('ai_conversations').update({ model_id: id }).eq('id', S.conv.id).then(() => {});
  }
  function buildModelMenu() {
    const m = $('yModelMenu'); m.replaceChildren();
    if (!S.models.length) { m.append(el('div', 'none', 'مفيش موديلات متاحة دلوقتي. الإدارة لسه ما فعّلتهاش.')); return; }
    S.models.forEach((x) => {
      const b = el('button', 'mi' + (x.id === S.sel ? ' on' : '')); b.type = 'button'; b.setAttribute('role', 'option'); b.setAttribute('aria-selected', x.id === S.sel ? 'true' : 'false');
      const r1 = el('div', 'r1'); r1.append(el('b', '', x.label));
      if (x.is_default) r1.append(el('span', 'yai-b ac', 'افتراضي')); if (x.is_fallback) r1.append(el('span', 'yai-b', 'احتياطي')); if (x.vision) r1.append(el('span', 'yai-b', 'صور'));
      b.append(r1, el('small', '', x.provider + ' · متاح')); b.addEventListener('click', () => pickModel(x.id)); m.append(b);
    });
  }
  const bestVision = () => S.models.find((m) => m.is_vision && m.vision) || S.models.find((m) => m.vision) || null;

  /* ---------- القوائم المنبثقة ---------- */
  function place(pop, anchor) {
    pop.hidden = false; const mainR = $('yMain').getBoundingClientRect(); const a = anchor.getBoundingClientRect();
    if (matchMedia('(max-width:760px)').matches && pop.id === 'yModelMenu') return;
    pop.style.bottom = Math.round(mainR.bottom - a.top + 8) + 'px'; pop.style.top = 'auto';
    const left = Math.max(12, Math.min(a.left - mainR.left, mainR.width - pop.offsetWidth - 12)); pop.style.left = left + 'px'; pop.style.right = 'auto';
  }
  function closeMenus() { $('yPlusMenu').hidden = true; $('yModelMenu').hidden = true; $('yPlus').setAttribute('aria-expanded', 'false'); $('yModel').setAttribute('aria-expanded', 'false'); }
  document.addEventListener('click', (e) => { if (!e.target.closest('.yai-pop,#yPlus,#yModel')) closeMenus(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') { closeMenus(); closeDrawer(); } });
  $('yPlus').addEventListener('click', () => {
    if (!S.user) return needLogin('سجّل دخولك لإرسال الصور والملفات.');
    if (!S.boot?.attachments?.enabled) return notice('المرفقات متوقفة حاليًا من الإدارة.');
    const open = $('yPlusMenu').hidden; closeMenus(); if (open) { place($('yPlusMenu'), $('yPlus')); $('yPlus').setAttribute('aria-expanded', 'true'); }
  });
  $('yModel').addEventListener('click', () => { const open = $('yModelMenu').hidden; closeMenus(); if (open) { buildModelMenu(); place($('yModelMenu'), $('yModel')); $('yModel').setAttribute('aria-expanded', 'true'); } });
  $('yPlusMenu').addEventListener('click', (e) => { const b = e.target.closest('[data-pick]'); if (!b) return; closeMenus(); ({ img: $('fImg'), cam: $('fCam'), doc: $('fDoc') })[b.dataset.pick].click(); });

  /* ---------- المرفقات ---------- */
  const EXT = { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp', txt: 'text/plain', csv: 'text/csv', md: 'text/markdown', pdf: 'application/pdf' };
  const IMGS = ['image/jpeg', 'image/png', 'image/webp'];
  const mimeOf = (f) => { const e = (f.name.split('.').pop() || '').toLowerCase(); const t = f.type === 'text/x-markdown' ? 'text/markdown' : f.type; return Object.values(EXT).includes(t) ? t : (EXT[e] || ''); };
  async function shrink(file) {
    if (!IMGS.includes(file.type) || typeof createImageBitmap !== 'function') return file;
    try {
      const bmp = await createImageBitmap(file); const sc = Math.min(1, 1600 / Math.max(bmp.width, bmp.height)); if (sc === 1 && file.size < 1.5e6) return file;
      const c = document.createElement('canvas'); c.width = Math.round(bmp.width * sc); c.height = Math.round(bmp.height * sc); const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(bmp, 0, 0, c.width, c.height);
      const blob = await new Promise((r) => c.toBlob(r, 'image/jpeg', 0.85)); if (!blob || blob.size >= file.size) return file;
      return new File([blob], file.name.replace(/\.\w+$/, '') + '.jpg', { type: 'image/jpeg' });
    } catch { return file; }
  }
  function paintAtts() {
    const w = $('yAtt'); w.replaceChildren(); w.hidden = !S.atts.length;
    S.atts.forEach((a) => {
      const d = el('div', 'yai-a' + (a.kind === 'image' ? '' : ' doc') + (a.state === 'up' ? ' up' : '') + (a.state === 'bad' ? ' bad' : ''));
      if (a.kind === 'image' && a.preview) { const im = el('img'); im.src = a.preview; im.alt = a.name; d.append(im); } else { d.innerHTML = IC.doc; d.append(el('span', '', a.name)); }
      const x = el('button', '', '✕'); x.type = 'button'; x.setAttribute('aria-label', 'حذف المرفق'); x.addEventListener('click', () => removeAtt(a)); d.append(x); w.append(d);
    });
  }
  function removeAtt(a) {
    S.atts = S.atts.filter((x) => x !== a); if (a.preview) URL.revokeObjectURL(a.preview); paintAtts();
    if (a.path) db.storage.from('ai-attachments').remove([a.path]).then(() => {}, () => {});
  }
  async function addFiles(files) {
    if (!S.user) return needLogin('سجّل دخولك لإرسال الصور والملفات.');
    const cfg = S.boot?.attachments || {}; if (!cfg.enabled) return notice('المرفقات متوقفة حاليًا من الإدارة.');
    for (const f of [...files]) {
      const mime = mimeOf(f);
      if (!mime) { notice('نوع الملف غير مدعوم. المدعوم: JPG وPNG وWEBP وTXT وCSV وMD وPDF.', { err: true }); continue; }
      const media = S.atts.filter((a) => a.mime !== 'text/plain' && a.mime !== 'text/csv' && a.mime !== 'text/markdown').length;
      if ((IMGS.includes(mime) || mime === 'application/pdf') && media >= cfg.max_images) { notice(`أقصى عدد ${cfg.max_images} صور في الرسالة.`, { err: true }); continue; }
      const a = { name: f.name.slice(0, 80), mime, kind: IMGS.includes(mime) ? 'image' : 'file', state: 'up', preview: IMGS.includes(mime) ? URL.createObjectURL(f) : '', path: '', size: 0 };
      S.atts.push(a); paintAtts();
      try {
        let file = await shrink(f); if (IMGS.includes(mime) && file !== f) a.mime = file.type;
        if (file.size > cfg.max_mb * 1048576) throw new Error(`حجم الملف أكبر من ${cfg.max_mb}MB.`);
        const conv = await ensureConv(); const safe = (file.name || 'file').replace(/[^A-Za-z0-9._-]+/g, '_').replace(/^_+/, '').slice(-80) || 'file';
        const path = `${S.user.id}/${conv.id}/${crypto.randomUUID()}-${safe}`;
        const { error } = await db.storage.from('ai-attachments').upload(path, file, { contentType: a.mime, upsert: false }); if (error) throw new Error('تعذّر رفع الملف. جرّب تاني.');
        a.path = path; a.size = file.size; a.state = 'ok';
      } catch (e) { a.state = 'bad'; notice(e.message || 'تعذّر رفع الملف.', { err: true }); setTimeout(() => removeAtt(a), 2500); }
      paintAtts();
    }
    const v = bestVision(); const m = mdl();
    if (S.atts.some((a) => a.kind === 'image' && a.state === 'ok') && m && !m.vision) {
      if (v) notice(`الموديل «${m.label}» مبيحلّلش الصور.`, { sticky: true, actions: [{ label: `استخدم «${v.label}»`, fn: () => pickModel(v.id) }] });
      else notice('مفيش موديل بيدعم الصور متاح دلوقتي.', { err: true, sticky: true });
    }
  }
  ['fImg', 'fCam', 'fDoc'].forEach((id) => $(id).addEventListener('change', (e) => { addFiles(e.target.files); e.target.value = ''; }));
  q.addEventListener('paste', (e) => { const fs = [...(e.clipboardData?.files || [])]; if (fs.length) { e.preventDefault(); addFiles(fs); } });
  let dragN = 0;
  ['dragenter', 'dragover'].forEach((ev) => $('yMain').addEventListener(ev, (e) => { if ([...(e.dataTransfer?.types || [])].includes('Files')) { e.preventDefault(); dragN++; $('yDrop').hidden = false; $('yBox').classList.add('drag'); } }));
  ['dragleave', 'drop'].forEach((ev) => $('yMain').addEventListener(ev, (e) => { if (ev === 'drop') { e.preventDefault(); addFiles(e.dataTransfer?.files || []); } dragN = 0; $('yDrop').hidden = true; $('yBox').classList.remove('drag'); }));

  /* ---------- المحادثات (قاعدة البيانات) ---------- */
  async function createConv() {
    const { data, error } = await db.from('ai_conversations').insert({ user_id: S.user.id, title: DEFAULT_TITLE, model_id: S.sel || null }).select('id,title,model_id,updated_at').single();
    if (error) throw new Error('تعذّر إنشاء المحادثة. جرّب تاني.'); return data;
  }
  async function ensureConv() { if (!S.conv) { S.conv = await createConv(); LS.set('yr_ai_last', S.conv.id); } return S.conv; }
  const PAGE = 30;
  async function loadMessages(before) {
    let qy = db.from('ai_messages').select('id,role,content,meta,model_label,provider_kind,created_at').eq('conversation_id', S.conv.id).order('created_at', { ascending: false }).limit(PAGE);
    if (before) qy = qy.lt('created_at', before);
    const { data, error } = await qy; if (error) throw error;
    const rows = (data || []).reverse(); const ids = rows.map((r) => r.id);
    let atts = []; if (ids.length) { const r = await db.from('ai_attachments').select('message_id,path,name,mime,kind').in('message_id', ids); atts = r.data || []; }
    const urls = await signedUrls(atts.filter((a) => a.kind === 'image').map((a) => a.path));
    rows.forEach((r) => { r.atts = atts.filter((a) => a.message_id === r.id); r._urls = urls; });
    return { rows, more: (data || []).length === PAGE };
  }
  async function openConv(id) {
    if (!S.user) return; closeDrawer();
    const { data } = await db.from('ai_conversations').select('id,title,model_id,updated_at').eq('id', id).maybeSingle();
    if (!data) { LS.set('yr_ai_last', ''); return fresh(); }
    S.conv = data; LS.set('yr_ai_last', id); hideNotice();
    try { const { rows, more } = await loadMessages(); S.msgs = rows; S.older = more ? rows[0]?.created_at : null; } catch { notice('تعذّر تحميل المحادثة.', { err: true }); S.msgs = []; }
    $('yMore').hidden = !S.older; $('yConvTitle').textContent = data.title === DEFAULT_TITLE ? 'مساعدك الذكي في عالم كرة القدم' : data.title;
    if (data.model_id) pickModel(data.model_id, true);
    renderThread(); renderList();
  }
  $('yMoreBtn').addEventListener('click', async () => {
    if (!S.older || !S.conv) return; const h0 = scroller.scrollHeight;
    try { const { rows, more } = await loadMessages(S.older); S.msgs = [...rows, ...S.msgs]; S.older = more ? rows[0]?.created_at : null; $('yMore').hidden = !S.older; renderThread(); scroller.scrollTop = scroller.scrollHeight - h0; } catch { notice('تعذّر تحميل الرسائل الأقدم.', { err: true }); }
  });
  async function fresh() {
    if (S.busy) return;
    if (S.conv && S.user && !S.msgs.length) { const old = S.conv.id; db.from('ai_conversations').delete().eq('id', old).then(() => {}); }
    S.conv = null; S.msgs = []; S.guest = []; try { sessionStorage.removeItem('yr_ai_guest'); } catch { /* */ } S.older = null; $('yMore').hidden = true; LS.set('yr_ai_last', '');
    S.atts.forEach((a) => a.preview && URL.revokeObjectURL(a.preview)); S.atts = []; paintAtts(); hideNotice();
    $('yConvTitle').textContent = 'مساعدك الذكي في عالم كرة القدم'; renderThread(); closeDrawer(); if (matchMedia('(hover:hover) and (pointer:fine)').matches) q.focus();
    const dm = S.models.find((m) => m.is_default); const saved = LS.get('yr_ai_model'); pickModel(S.models.some((m) => m.id === saved) ? saved : (dm || S.models[0] || {}).id, true);
  }

  /* ---------- Drawer ---------- */
  let listTimer = 0;
  function openDrawer() { $('yDrawer').classList.add('open'); $('yDrawer').setAttribute('aria-hidden', 'false'); $('yScrim').classList.add('on'); $('yMenu').setAttribute('aria-expanded', 'true'); renderList(); setTimeout(() => $('yS').focus({ preventScroll: true }), 280); }
  function closeDrawer() { $('yDrawer').classList.remove('open'); $('yDrawer').setAttribute('aria-hidden', 'true'); $('yScrim').classList.remove('on'); $('yMenu').setAttribute('aria-expanded', 'false'); }
  async function renderList() {
    const list = $('yList'); $('yGuest').hidden = !!S.user; $('yS').closest('label').hidden = !S.user; $('yNew').hidden = false;
    if (!S.user) { list.replaceChildren(); return; }
    const term = $('yS').value.trim(); let rows = [];
    try {
      if (term.length >= 2) { const r = await db.rpc('ai_search_conversations', { q: term }); rows = r.data || []; }
      else { const r = await db.from('ai_conversations').select('id,title,updated_at').neq('title', DEFAULT_TITLE).order('updated_at', { ascending: false }).limit(50); rows = r.data || []; }
    } catch { rows = []; }
    list.replaceChildren();
    if (!rows.length) { list.append(el('div', 'yai-empty', term ? 'مفيش نتايج للبحث ده.' : 'لسه معندكش محادثات. ابدأ أول سؤال!')); return; }
    rows.filter((c) => c.title !== DEFAULT_TITLE).forEach((c) => list.append(convItem(c)));
  }
  function convItem(c) {
    const it = el('div', 'yai-c' + (S.conv && S.conv.id === c.id ? ' on' : '')); it.setAttribute('role', 'listitem');
    const open = el('button', 'o'); open.type = 'button'; open.append(el('b', '', c.title), el('small', '', rel(c.updated_at))); open.addEventListener('click', () => openConv(c.id));
    const ren = el('button', 'ib'); ren.type = 'button'; ren.title = 'إعادة تسمية'; ren.setAttribute('aria-label', 'إعادة تسمية المحادثة'); ren.innerHTML = IC.edit;
    const del = el('button', 'ib del'); del.type = 'button'; del.title = 'حذف'; del.setAttribute('aria-label', 'حذف المحادثة'); del.innerHTML = IC.del;
    ren.addEventListener('click', () => {
      const inp = el('input', 'rn'); inp.value = c.title; inp.maxLength = 80; inp.setAttribute('aria-label', 'اسم المحادثة'); it.replaceChildren(inp); inp.focus(); inp.select();
      const save = async () => { const v = inp.value.trim().slice(0, 80); if (v && v !== c.title) { const { error } = await db.from('ai_conversations').update({ title: v }).eq('id', c.id); if (error) notice('تعذّرت إعادة التسمية.', { err: true }); else if (S.conv && S.conv.id === c.id) { S.conv.title = v; $('yConvTitle').textContent = v; } } renderList(); };
      inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); save(); } if (e.key === 'Escape') renderList(); }); inp.addEventListener('blur', save, { once: true });
    });
    del.addEventListener('click', () => {
      const cf = el('div', 'cf'); cf.append(el('span', '', 'حذف المحادثة نهائيًا؟'));
      const yes = el('button', 'y', 'حذف'); yes.type = 'button'; const no = el('button', '', 'إلغاء'); no.type = 'button'; cf.append(yes, no); it.replaceChildren(cf); yes.focus();
      no.addEventListener('click', renderList);
      yes.addEventListener('click', async () => {
        yes.disabled = true; const r = await api({ action: 'delete_conversation', id: c.id });
        if (!r.ok) { notice('تعذّر الحذف. جرّب تاني.', { err: true }); return renderList(); }
        if (S.conv && S.conv.id === c.id) { S.conv = null; S.msgs = []; LS.set('yr_ai_last', ''); $('yConvTitle').textContent = 'مساعدك الذكي في عالم كرة القدم'; renderThread(); }
        renderList();
      });
    });
    it.append(open, ren, del); return it;
  }
  $('yS').addEventListener('input', () => { clearTimeout(listTimer); listTimer = setTimeout(renderList, 250); });
  $('yMenu').addEventListener('click', openDrawer); $('yClose').addEventListener('click', closeDrawer); $('yScrim').addEventListener('click', closeDrawer);
  $('yNew').addEventListener('click', fresh); $('yNew2').addEventListener('click', fresh);

  /* ---------- الإرسال والبث ---------- */
  function setBusy(b) { S.busy = b; sendBtn.classList.toggle('stop', b); sendBtn.innerHTML = b ? IC.stop : '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 11.5L21 3l-6.5 18-3-7.5z"/></svg>'; sendBtn.setAttribute('aria-label', b ? 'إيقاف' : 'إرسال'); paintModel(); $('yModel').disabled = b || !S.models.length; }
  async function send(text, o = {}) {
    if (S.busy) return;
    text = String(text || '').trim().slice(0, 4000); const regen = o.regenerate === true;
    if (!regen && !text && !S.atts.length) return;
    if (!S.models.length) return notice('YALLA AI لسه ما اتفعّلش. جرّب بعد شوية.', { err: true });
    if (S.atts.some((a) => a.state === 'up')) return notice('استنى الرفع يخلص.');
    if (S.atts.some((a) => a.state === 'bad')) return notice('فيه مرفق فشل رفعه. احذفه أو أعد رفعه.', { err: true });
    hideNotice(); closeMenus();
    const atts = regen ? [] : S.atts.filter((a) => a.state === 'ok').map((a) => ({ path: a.path, name: a.name, mime: a.mime, size: a.size, kind: a.kind }));
    const nonVision = atts.some((a) => IMGS.includes(a.mime) || a.mime === 'application/pdf') && mdl() && !mdl().vision;
    if (nonVision) { const v = bestVision(); return notice(`الموديل «${mdl().label}» مبيحلّلش الصور.`, { sticky: true, err: !v, actions: v ? [{ label: `استخدم «${v.label}» وأرسل`, fn: () => { pickModel(v.id); send(text, o); } }] : [] }); }
    const firstMsg = !S.msgs.length;
    try { if (S.user) await ensureConv(); } catch (e) { return notice(e.message, { err: true }); }
    const urls = {}; atts.forEach((a) => { const l = S.atts.find((x) => x.path === a.path); if (l && l.preview) urls[a.path] = l.preview; });
    if (regen) { const i = S.msgs.map((m) => m.role).lastIndexOf('assistant'); if (i >= 0 && i === S.msgs.length - 1) S.msgs.pop(); }
    else { S.msgs.push({ role: 'user', content: text, atts: atts.map((a) => ({ ...a })), _urls: urls }); if (!S.user) { S.guest.push({ role: 'user', text }); } }
    if (S.user && firstMsg && !regen && S.conv.title === DEFAULT_TITLE) { const t = (text || atts[0]?.name || 'مرفق').slice(0, 40); S.conv.title = t; $('yConvTitle').textContent = t; db.from('ai_conversations').update({ title: t }).eq('id', S.conv.id).then(() => {}); }
    renderThread(); q.value = ''; q.style.height = 'auto'; const sent = S.atts; S.atts = []; paintAtts();
    setBusy(true);
    const live = botRow({ role: 'assistant', content: '' }, false); live.c.querySelectorAll('.yai-acts').forEach((x) => x.remove());
    const typing = el('div', 'yai-typing'); const dots = el('span', 'ai-dots'); dots.innerHTML = '<i></i><i></i><i></i>'; const st = el('small', '', 'بفكّر…'); typing.append(dots, st); live.t.replaceChildren(typing); thread.append(live.row); down(true);
    let buf = ''; let raf = 0; let started = false;
    const paint = () => { raf = 0; if (!started) { started = true; } live.t.innerHTML = md(buf) + ''; down(); };
    S.abort = new AbortController(); let res; let final = null; let err = null;
    try {
      res = await post({ action: 'chat', conversation_id: S.conv ? S.conv.id : undefined, message: text, attachments: atts, model_id: S.sel, regenerate: regen, guest_history: S.user ? undefined : S.guest.slice(0, -1).slice(-10), context: S.ctxFx > 0 ? { fixture_id: S.ctxFx } : undefined }, S.abort.signal);
      const ct = res.headers.get('content-type') || '';
      if (!/event-stream/.test(ct)) { const j = await res.json().catch(() => null); err = { pre: true, code: j?.error, message: j?.message || 'المساعد مش متاح دلوقتي. جرّب بعد شوية.', suggest: j?.suggest }; }
      else {
        const rd = res.body.getReader(); const dec = new TextDecoder(); let b = '';
        const onEv = (ev) => {
          const line = ev.split('\n').find((l) => l.startsWith('data:')); if (!line) return; let e; try { e = JSON.parse(line.slice(5).trim()); } catch { return; }
          if (e.t === 'status') { if (!started) st.textContent = e.text; }
          else if (e.t === 'delta') { buf += e.text; if (!raf) raf = requestAnimationFrame(paint); }
          else if (e.t === 'reset') { buf = ''; started = false; live.t.replaceChildren(typing); }
          else if (e.t === 'done') final = e; else if (e.t === 'error') err = e;
        };
        for (;;) { const r = await rd.read(); if (r.done) break; b += dec.decode(r.value, { stream: true }).replace(/\r\n/g, '\n'); let i; while ((i = b.indexOf('\n\n')) >= 0) { onEv(b.slice(0, i)); b = b.slice(i + 2); } }
        if (b.trim()) onEv(b);
      }
    } catch (e) { if (e.name === 'AbortError') err = { aborted: true }; else err = { message: 'مفيش اتصال بالإنترنت. جرّب تاني.' }; }
    if (raf) cancelAnimationFrame(raf); S.abort = null; live.row.remove();
    if (final) {
      const m = { id: final.message_id, role: 'assistant', content: final.reply, meta: { matches: final.matches, links: final.links, sources: final.sources, lineup: final.lineup || null }, model_label: final.model?.label };
      S.msgs.push(m); if (!S.user) { S.guest.push({ role: 'assistant', text: final.reply }); try { sessionStorage.setItem('yr_ai_guest', JSON.stringify(S.guest.slice(-20))); } catch { /* */ } }
      if (final.fallback) notice(`اتحوّل تلقائيًا للموديل الاحتياطي «${final.model.label}» لأن الموديل الأساسي مكانش متاح.`);
      sent.forEach((a) => a.preview && setTimeout(() => URL.revokeObjectURL(a.preview), 60000));
      if (S.user) { S.conv.updated_at = new Date().toISOString(); }
    } else if (err && err.aborted) { /* أوقف المستخدم الرد */ }
    else if (err && err.pre) {
      // الطلب اتقفل قبل البدء (ما اتحفظش): نرجّع السؤال والمرفقات
      if (!regen) { S.msgs.pop(); if (!S.user) S.guest.pop(); q.value = text; S.atts = sent; paintAtts(); }
      const acts = []; if (err.suggest) acts.push({ label: `استخدم «${err.suggest.label}»`, fn: () => { pickModel(err.suggest.id); send(text, o); } });
      if (err.code === 'login_required') acts.push({ label: 'تسجيل الدخول', href: 'account.html' });
      notice(err.message, { err: true, actions: acts, sticky: acts.length > 0 });
    } else if (err) {
      S.msgs.push({ role: 'assistant', content: err.message || 'حصلت مشكلة. جرّب تاني.', err: true, _retry: true });
    }
    setBusy(false); renderThread();
    if (S.msgs.length && S.msgs[S.msgs.length - 1]._retry) { const rb = el('button', 'yai-retry', 'إعادة المحاولة'); rb.type = 'button'; rb.addEventListener('click', () => { S.msgs.pop(); if (S.user) regenerate(); else { const last = [...S.msgs].reverse().find((m) => m.role === 'user'); S.msgs.pop(); S.guest.pop(); send(last ? last.content : ''); } }); thread.lastElementChild.querySelector('.yai-bc').append(rb); }
    if (S.user) renderList();
  }
  function regenerate() { if (S.user && S.conv) send('', { regenerate: true }); else { const last = [...S.msgs].reverse().find((m) => m.role === 'user'); if (!last) return; const i = S.msgs.lastIndexOf(last); S.msgs = S.msgs.slice(0, i); S.guest = S.guest.slice(0, -2); send(last.content); } }
  sendBtn.addEventListener('click', (e) => { if (S.busy) { e.preventDefault(); S.abort && S.abort.abort(); } });
  $('yForm').addEventListener('submit', (e) => { e.preventDefault(); if (!S.busy) send(q.value); });
  q.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && matchMedia('(hover:hover) and (pointer:fine)').matches) { e.preventDefault(); if (!S.busy) send(q.value); } });
  q.addEventListener('input', () => { q.style.height = 'auto'; q.style.height = Math.min(q.scrollHeight, 140) + 'px'; });

  /* ---------- شاشة البداية ---------- */
  let helloTimer = 0;
  function paintWelcome() {
    const b = S.boot || {}; const w = (b.welcome && b.welcome.length ? b.welcome : ['أهلًا بيك في YALLA AI']); const h = $('yHello'); let i = 0; h.textContent = w[0];
    clearInterval(helloTimer); if (w.length > 1 && !reduce) helloTimer = setInterval(() => { if (!S.msgs.length) { h.classList.add('swap'); setTimeout(() => { i = (i + 1) % w.length; h.textContent = w[i]; h.classList.remove('swap'); }, 350); } }, 4200);
    const s = $('ySug'); s.replaceChildren(); (b.suggestions || []).slice(0, 6).forEach((x) => { const bt = el('button', '', x.t); bt.type = 'button'; bt.title = x.q; bt.addEventListener('click', () => send(x.q)); s.append(bt); });
  }

  /* ---------- التشغيل ---------- */
  async function boot() {
    if (!db) { notice('الاتصال مش جاهز. حدّث الصفحة.', { err: true, sticky: true }); return; }
    try { const s = await db.auth.getSession(); S.user = s?.data?.session?.user || null; } catch { S.user = null; }
    const r = await api({ action: 'bootstrap' });
    if (!r.ok || !r.j) { notice('YALLA AI مش متاح دلوقتي. جرّب بعد شوية.', { err: true, sticky: true }); paintModel(); return; }
    S.boot = r.j; S.models = r.j.models || [];
    if (!r.j.enabled) { notice('YALLA AI متوقف مؤقتًا من الإدارة.', { err: true, sticky: true }); S.models = []; }
    else if (!S.models.length) notice('YALLA AI لسه ما اتفعّلش. الإدارة محتاجة تضيف مزود وموديل.', { sticky: true });
    const saved = LS.get('yr_ai_model'); const dm = S.models.find((m) => m.is_default);
    S.sel = (S.models.find((m) => m.id === saved) || dm || S.models[0] || {}).id || ''; paintModel(); paintWelcome();
    if (S.user) {
      const last = LS.get('yr_ai_last'); if (last) await openConv(last);
    } else { try { const g = JSON.parse(sessionStorage.getItem('yr_ai_guest') || '[]'); if (Array.isArray(g) && g.length) { S.guest = g; S.msgs = g.map((m) => ({ role: m.role, content: m.text })); renderThread(); } } catch { /* */ } }
    const qp = new URLSearchParams(location.search); const fx = Number(qp.get('fx')); if (Number.isInteger(fx) && fx > 0) S.ctxFx = fx;
    const pre = (qp.get('q') || '').slice(0, 300); if (pre && S.models.length) setTimeout(() => send(pre), 500);
  }
  paintModel(); renderThread(); boot();
})();
