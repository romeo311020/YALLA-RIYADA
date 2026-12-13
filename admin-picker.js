/* منتقي المباريات في لوحة التحكم: بدل القائمة الطويلة، كروت بحث + فلاتر + عدد السيرفرات.
   بيشتغل فوق الـ <select> الموجود (من غير ما يغيّر منطقه): اختيار كارت = تغيير قيمة الـ select + حدث change. */
(() => {
  'use strict';
  const cache = window.yrFxCache; const client = window.yrSupabase; if (!cache) return;
  const E = window.YR_ENT;
  const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const ar = (n) => (window.YR_NAMES ? window.YR_NAMES.team(n) : n) || n;
  const norm = (s) => String(s || '').toLowerCase().replace(/[ً-ْـ]/g, '').replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').trim();
  const tm = (f) => new Intl.DateTimeFormat('ar-EG-u-nu-latn', { hour: '2-digit', minute: '2-digit', hour12: false, timeZone: 'Africa/Cairo' }).format(new Date(f.kickoff));
  const isTop = (f) => !!E && E.ready !== false && !!(E.matchTeam(f.home_team, f.league) || E.matchTeam(f.away_team, f.league));
  const counts = new Map(); let countsFor = '';
  async function loadCounts(ids) {
    const key = ids.join(','); if (!client || !ids.length || key === countsFor) return; countsFor = key;
    try { const r = await client.from('match_sources').select('fixture_id,active').in('fixture_id', ids.map(Number).filter(Number.isFinite)).limit(2000);
      counts.clear(); (r.data || []).forEach((x) => { if (x.active === false) return; const k = String(x.fixture_id); counts.set(k, (counts.get(k) || 0) + 1); }); } catch { /* اختياري */ }
  }
  function enhance(select) {
    if (!select || select.dataset.pk) return; select.dataset.pk = '1'; select.required = false; /* مخفي: required كان هيمنع الإرسال بصمت */
    const root = document.createElement('div'); root.className = 'pk';
    root.innerHTML = '<div class="pk-sel" hidden></div><div class="pk-tools"><input class="pk-q" type="search" placeholder="ابحث بالفريق أو البطولة…" aria-label="بحث في المباريات"><div class="pk-chips"><button type="button" class="on" data-f="all">الكل</button><button type="button" data-f="top">⭐ المهمة</button><button type="button" data-f="live">🔴 مباشر</button><button type="button" data-f="src">فيها سيرفرات</button></div></div><div class="pk-list" role="listbox"></div>';
    const lab = select.closest('label'); (lab || select).after(root); select.hidden = true; select.style.display = 'none';
    if (lab) { [...lab.childNodes].forEach((n) => { if (n.nodeType === 1 && n !== select) n.style.display = 'none'; }); const t = lab.firstChild; if (t && t.nodeType === 3) { const h = document.createElement('b'); h.className = 'pk-h'; h.textContent = t.textContent.trim(); lab.insertBefore(h, select); t.remove(); } select.style.display = 'none'; }
    const q = root.querySelector('.pk-q'); const list = root.querySelector('.pk-list'); const bar = root.querySelector('.pk-sel'); let flt = 'all'; let last = null; let open = true;
    const items = () => [...select.options].filter((o) => o.value && cache.has(o.value)).map((o) => cache.get(o.value));
    const paint = () => {
      const cur = select.value; const all = items(); const term = norm(q.value);
      let rows = all.filter((f) => !term || norm(`${f.home_team} ${f.away_team} ${ar(f.home_team)} ${ar(f.away_team)} ${f.league_label || f.league}`).includes(term));
      if (flt === 'top') rows = rows.filter(isTop); if (flt === 'live') rows = rows.filter((f) => f.status === 'live'); if (flt === 'src') rows = rows.filter((f) => counts.get(String(f.fixture_id)));
      rows.sort((a, b) => (b.status === 'live') - (a.status === 'live') || isTop(b) - isTop(a) || new Date(a.kickoff || 0) - new Date(b.kickoff || 0));
      const c = cache.get(cur);
      bar.hidden = !c; if (c) bar.innerHTML = `<span>المحدد:</span><b>${esc(ar(c.home_team))} × ${esc(ar(c.away_team))}</b><small>${esc(c.league_label || c.league || '')}</small><button type="button" data-chg>${open ? 'إخفاء القائمة' : 'تغيير'}</button>`;
      list.hidden = !open && !!c; q.parentElement.hidden = !open && !!c;
      list.innerHTML = rows.map((f) => {
        const id = String(f.fixture_id); const n = counts.get(id) || 0; const live = f.status === 'live'; const fin = f.status === 'finished';
        const sc = f.home_score != null && f.away_score != null ? `<b class="pk-sc" dir="ltr">${esc(f.away_score)} : ${esc(f.home_score)}</b>` : `<b class="pk-sc">${esc(tm(f))}</b>`;
        return `<button type="button" role="option" aria-selected="${id === cur}" class="pk-c${id === cur ? ' on' : ''}${live ? ' live' : ''}" data-id="${esc(id)}"><span class="pk-t"><b>${esc(ar(f.home_team))}</b><i>×</i><b>${esc(ar(f.away_team))}</b></span><span class="pk-m">${esc(f.league_label || f.league || '')}${live ? ' · <em>مباشر</em>' : fin ? ' · انتهت' : ''}</span>${sc}<span class="pk-n${n ? ' ok' : ''}">${n ? n + ' سيرفر' : 'بدون سيرفر'}</span></button>`;
      }).join('') || '<p class="pk-empty">مفيش مباريات مطابقة.</p>';
    };
    root.addEventListener('click', (e) => {
      const f = e.target.closest('[data-f]'); if (f) { flt = f.dataset.f; root.querySelectorAll('[data-f]').forEach((b) => b.classList.toggle('on', b === f)); open = true; paint(); return; }
      if (e.target.closest('[data-chg]')) { open = !open; paint(); return; }
      const c = e.target.closest('[data-id]'); if (!c) return; select.value = c.dataset.id; last = select.value; open = false; select.dispatchEvent(new Event('change', { bubbles: true })); paint();
    });
    q.addEventListener('input', () => { open = true; paint(); });
    const refresh = async () => { await loadCounts(items().map((f) => String(f.fixture_id))); paint(); };
    new MutationObserver(() => { open = true; refresh(); }).observe(select, { childList: true });
    setInterval(() => { if (select.value !== last) { last = select.value; if (!select.value) open = true; paint(); } }, 500);
    refresh();
  }
  const init = () => ['ws-fixture', 'stream-fixture-id', 'lineup-fixture-select', 'match-import'].forEach((id) => enhance(document.getElementById(id)));
  init(); window.yrEnhancePickers = init;
})();
