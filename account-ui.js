/* حسابي: التنقل بين الأقسام + بانر الإشعارات */
(() => {
  'use strict';
  if (!document.getElementById('acc-tiles')) return;
  const panes = [...document.querySelectorAll('[data-pane-body]')];

  /* ----- اللوحات: كل مساحة بتفتح فوق الصفحة الرئيسية (ورجوع واضح) ----- */
  const scrim = document.getElementById('sheet-scrim'); let opener = null;
  const root = document.documentElement;
  const sheetOf = (n) => panes.find((p) => p.dataset.paneBody === n);
  const show = (name) => {
    const sh = name && name !== 'overview' ? sheetOf(name) : null;
    panes.forEach((p) => { p.hidden = p !== sh; });
    if (scrim) scrim.hidden = !sh; root.classList.toggle('sheet-open', !!sh);
    if (sh) { sh.scrollTop = 0; const b = sh.querySelector('.sheet-body'); if (b) b.scrollTop = 0; setTimeout(() => sh.querySelector('h3')?.focus({ preventScroll: true }), 30); }
    else if (opener) { try { opener.focus({ preventScroll: true }); } catch { /* */ } opener = null; }
    document.dispatchEvent(new CustomEvent('yr-pane', { detail: sh ? name : 'overview' }));
  };
  const close = () => { history.replaceState(null, '', location.pathname); show(''); };
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-pane]');
    if (b) { opener = b.closest('.tile') || opener; history.replaceState(null, '', '#' + b.dataset.pane); show(b.dataset.pane); return; }
    if (e.target.closest('[data-back]') || e.target === scrim) { close(); return; }
    const t = e.target.closest('[data-sub]'); if (t) {
      const box = t.closest('[data-subs]'); if (!box) return;
      box.querySelectorAll('[data-sub]').forEach((x) => x.setAttribute('aria-selected', String(x === t)));
      box.querySelectorAll('[data-sub-body]').forEach((x) => { x.hidden = x.dataset.subBody !== t.dataset.sub; });
    }
  });
  document.addEventListener('keydown', (e) => {
    const open = panes.find((p) => !p.hidden); if (!open) return;
    if (e.key === 'Escape') { if (document.querySelector('.yp-ov')) return; close(); return; }
    if (e.key !== 'Tab') return;
    const f = [...open.querySelectorAll('a[href],button:not([disabled]),input:not([disabled]):not([type=hidden]),select,textarea,summary,[tabindex="0"]')].filter((x) => x.offsetParent !== null);
    if (!f.length) return; const first = f[0]; const last = f[f.length - 1];
    if (e.shiftKey && (document.activeElement === first || document.activeElement === open)) { last.focus(); e.preventDefault(); }
    else if (!e.shiftKey && document.activeElement === last) { first.focus(); e.preventDefault(); }
  });
  window.addEventListener('hashchange', () => show(location.hash.slice(1)));
  show(location.hash.slice(1));

  /* ----- بانر الإشعارات ----- */
  const boxes = [...document.querySelectorAll('[data-ac-notify]')]; if (!boxes.length) return;
  let busy = false;
  const draw = (cls, ico, title, sub, action) => {
    boxes.forEach((box) => { box.className = 'ac-notify ' + cls; box.innerHTML = `<div class="ico" aria-hidden="true">${ico}</div><div class="txt"><b>${title}</b><small>${sub}</small></div>${action || ''}`; });
  };
  async function paint(msg) {
    const p = window.yrPush;
    if (!p) { draw('is-off', '🔔', 'الإشعارات', 'اختار فرقك ولاعبينك المفضّلين.', '<a class="go" href="notifications.html">إدارة</a>'); return; }
    const st = await p.state();
    if (st === 'on') draw('is-on', '✅', 'الإشعارات شغّالة على جهازك', msg || 'هتوصلك أخبار وأهداف فرقك ولاعبينك.', '<a class="go" href="notifications.html">إدارة</a>');
    else if (st === 'denied') draw('is-bad', '🔕', 'الإشعارات محظورة', 'فعّلها من إعدادات المتصفح (قفل العنوان ← الإشعارات ← سماح) وحدّث الصفحة.', '<a class="go" href="notifications.html">التفاصيل</a>');
    else if (st === 'ios-install') draw('is-off', '📲', 'ثبّت التطبيق الأول', 'على الآيفون: مشاركة ← «إضافة إلى الشاشة الرئيسية»، وافتح التطبيق من هناك وفعّل الإشعارات.', '');
    else if (st === 'unsupported') draw('is-off', '🔕', 'المتصفح مش بيدعم الإشعارات', 'جرّب Chrome أو ثبّت التطبيق على جهازك.', '');
    else draw('', '🔔', 'فعّل الإشعارات واوصلك كل جديد', msg || 'أهداف وأخبار فرقك ولاعبينك لحظة بلحظة.', '<button class="go" data-ac-go type="button">فعّل الآن</button>');
  }
  document.addEventListener('click', async (e) => {
    if (!e.target.closest('[data-ac-go]') || busy) return; busy = true;
    const btn = e.target.closest('[data-ac-go]'); btn.disabled = true; btn.textContent = '...';
    const r = await window.yrPush.enable(); busy = false;
    await paint(r.ok ? '' : (r.msg || 'تعذّر التفعيل.'));
  });
  document.addEventListener('yr-push-change', () => paint());
  paint();
  window.addEventListener('load', () => setTimeout(() => paint(), 600)); // لو notify-prompt اتحمّل متأخر
})();
