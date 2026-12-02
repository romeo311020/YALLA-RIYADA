/* صور اللاعبين: بنجيبها من ويكيبيديا (مجانًا وبدون مفتاح) ونخزّنها 14 يوم في المتصفح. لو مفيش صورة مؤكدة بنسيب الحرف الأول. */
(() => {
  const KEY = 'yr-ph2:'; const TTL = 14 * 864e5; const mem = new Map();
  const rd = (n) => { if (mem.has(n)) return mem.get(n); try { const o = JSON.parse(localStorage.getItem(KEY + n)); if (o && Date.now() - o.t < TTL) { mem.set(n, o.u); return o.u; } } catch { /* اختياري */ } return undefined; };
  const wr = (n, u) => { mem.set(n, u); try { localStorage.setItem(KEY + n, JSON.stringify({ t: Date.now(), u })); } catch { /* اختياري */ } };
  const one = async (title) => {
    const r = await fetch('https://en.wikipedia.org/api/rest_v1/page/summary/' + encodeURIComponent(title.replace(/ /g, '_')), { headers: { Accept: 'application/json' } });
    if (!r.ok) return null; const j = await r.json();
    const ok = /footbal|soccer/i.test((j.description || '') + ' ' + String(j.extract || '').slice(0, 200));
    return ok && j.thumbnail && /^https:\/\//.test(j.thumbnail.source || '') ? j.thumbnail.source : '';
  };
  async function lookup(name) {
    name = String(name || '').trim(); if (name.length < 3) return '';
    const c = rd(name); if (c !== undefined) return c;
    try { let u = await one(name); if (!u) u = await one(name + ' (footballer)'); u = u || ''; wr(name, u); return u; } catch { return ''; }
  }
  async function fill(root) {
    const els = [...(root || document).querySelectorAll('.ph[data-pn]')].filter((e) => !e.querySelector('img')); let i = 0;
    const worker = async () => { while (i < els.length) { const el = els[i++]; const u = await lookup(el.dataset.pn); if (u && el.isConnected) { const im = new Image(); im.alt = ''; im.referrerPolicy = 'no-referrer'; im.decoding = 'async'; im.onload = () => { el.textContent = ''; el.appendChild(im); }; im.src = u; } } };
    await Promise.all([worker(), worker(), worker(), worker()]);
  }
  window.yrPhotos = { fill, lookup, cached: (n) => rd(String(n || '').trim()) || '' };
})();
