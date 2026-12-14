/* YR AI — زر صغير عائم بيودّي لقسم المساعد (ai.html). المحادثة نفسها في الصفحة الكاملة. */
(() => {
  if (/admin|password-reset|ai\.html/.test(location.pathname) || window.__yrAI) return; window.__yrAI = 1;
  const css = document.createElement('link'); css.rel = 'stylesheet'; css.href = 'assistant.css'; document.head.appendChild(css);
  const a = document.createElement('a'); a.className = 'ai-fab'; a.href = 'ai.html'; a.setAttribute('aria-label', 'المساعد الذكي — المساعد الذكي'); a.title = 'المساعد الذكي — المساعد الذكي';
  a.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2l1.8 5.2L19 9l-5.2 1.8L12 16l-1.8-5.2L5 9l5.2-1.8zM19 14l.9 2.6L22.5 17.5l-2.6.9L19 21l-.9-2.6-2.6-.9 2.6-.9z"/></svg>';
  document.body.appendChild(a);
})();
