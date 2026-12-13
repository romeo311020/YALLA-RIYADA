/* حسابي: التنقل بين الأقسام + بانر الإشعارات */
(() => {
  'use strict';
  if (!document.getElementById('acc-tiles')) return;
  const panes = [...document.querySelectorAll('[data-pane-body]')];

  /* ----- الأقسام (مركز الحساب) ----- */
  const NAV = [...document.querySelectorAll('.ac-nv')];
  const show = (name) => {
    const ok = panes.some((p) => p.dataset.paneBody === name); const cur = ok ? name : 'overview';
    panes.forEach((p) => { p.hidden = p.dataset.paneBody !== cur; });
    NAV.forEach((b) => { const on = b.dataset.pane === cur; b.classList.toggle('on', on); b.setAttribute('aria-selected', String(on)); b.tabIndex = on ? 0 : -1; });
    try { NAV.find((b) => b.classList.contains('on'))?.scrollIntoView({ inline: 'center', block: 'nearest' }); } catch { /* اختياري */ }
    document.dispatchEvent(new CustomEvent('yr-pane', { detail: cur }));
  };
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-pane]'); if (!b) return;
    history.replaceState(null, '', '#' + b.dataset.pane); show(b.dataset.pane);
    const m = document.querySelector('.ac-main'); if (m && m.getBoundingClientRect().top < 0) window.scrollTo({ top: m.offsetTop - 80, behavior: 'smooth' });
  });
  document.getElementById('acc-tiles')?.addEventListener('keydown', (e) => {
    if (!['ArrowDown', 'ArrowUp', 'ArrowLeft', 'ArrowRight'].includes(e.key)) return;
    const i = NAV.findIndex((b) => b.classList.contains('on')); const d = e.key === 'ArrowUp' || e.key === 'ArrowRight' ? -1 : 1;
    const n = NAV[(i + d + NAV.length) % NAV.length]; n.focus(); n.click(); e.preventDefault();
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
