/* تغطية المباريات: القايمة اللي بتظهر مبارياتها في الموقع (أندية + منتخبات + لاعبين) — قابلة للتعديل.
   بتتخزّن في site_settings.entities، والوضع (المختارة فقط / الكل) في site_settings.matches_filter. */
(() => {
  const db = window.yrSupabase; const $ = (id) => document.getElementById(id); const E = window.YR_ENT; if (!db || !E || !$('cv-list')) return;
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const say = (m, bad) => { const e = $('cv-msg'); e.textContent = m || ''; e.style.color = bad ? '#ef4444' : ''; };
  let rows = []; let tab = 'club';
  const TYPES = { club: 'الأندية', national: 'المنتخبات', player: 'اللاعبون' };
  const slugify = (en) => String(en).toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40);
  const row = (e, i) => `<div class="cv-row${e.active === false ? ' off' : ''}" data-i="${i}">
    <label class="cv-on"><input type="checkbox" data-k="active"${e.active === false ? '' : ' checked'}> ظاهر</label>
    <input data-k="ar" value="${esc(e.ar)}" placeholder="الاسم بالعربي" aria-label="الاسم بالعربي">
    <input data-k="en" dir="ltr" value="${esc(e.en)}" placeholder="English name" aria-label="English name">
    <input data-k="alias" dir="auto" value="${esc((e.alias || []).join('، '))}" placeholder="مرادفات (اختياري، بفاصلة)" aria-label="مرادفات">
    <button type="button" class="btn outline" data-del>حذف</button></div>`;
  const paint = () => {
    document.querySelectorAll('#cv-tabs [data-cv]').forEach((b) => b.classList.toggle('on', b.dataset.cv === tab));
    const list = rows.map((e, i) => [e, i]).filter(([e]) => e.type === tab);
    $('cv-list').innerHTML = list.length ? list.map(([e, i]) => row(e, i)).join('') : '<p class="note">مفيش حاجة هنا. دوس «+ إضافة».</p>';
    $('cv-count').textContent = `${rows.filter((e) => e.active !== false).length} ظاهر من ${rows.length}`;
  };
  async function load() {
    try { await E.ready; } catch { /* */ }
    rows = E.all().map((e) => ({ ...e, alias: [...(e.alias || [])] }));
    try { const r = await db.from('site_settings').select('value').eq('key', 'matches_filter').maybeSingle(); $('cv-mode').value = r.data?.value?.mode === 'all' ? 'all' : 'listed'; } catch { /* */ }
    paint();
  }
  $('cv-tabs').addEventListener('click', (e) => { const b = e.target.closest('[data-cv]'); if (b) { tab = b.dataset.cv; paint(); } });
  $('cv-list').addEventListener('input', (e) => {
    const r = e.target.closest('.cv-row'); if (!r) return; const x = rows[Number(r.dataset.i)]; const k = e.target.dataset.k; if (!x || !k) return;
    if (k === 'active') { x.active = e.target.checked; r.classList.toggle('off', !x.active); $('cv-count').textContent = `${rows.filter((y) => y.active !== false).length} ظاهر من ${rows.length}`; }
    else if (k === 'alias') x.alias = e.target.value.split(/[،,]/).map((s) => s.trim()).filter(Boolean); else x[k] = e.target.value;
  });
  $('cv-list').addEventListener('click', (e) => { const b = e.target.closest('[data-del]'); if (!b) return; const i = Number(b.closest('.cv-row').dataset.i); if (!confirm('تحذف «' + (rows[i].ar || rows[i].en) + '» من القايمة؟')) return; rows.splice(i, 1); paint(); });
  $('cv-add').addEventListener('click', () => { rows.push({ slug: 'new-' + Date.now().toString(36), type: tab, group: tab === 'player' ? 'wp' : tab === 'national' ? 'wn' : 'eu', ar: '', en: '', alias: [], wiki: '', not: [], active: true }); paint(); $('cv-list').lastElementChild?.querySelector('[data-k=ar]')?.focus(); });
  $('cv-reset').addEventListener('click', () => { if (!confirm('ترجّع القايمة الأصلية (اللي اتفقنا عليها)؟ تعديلاتك هتتمسح بعد ما تدوس حفظ.')) return; rows = E.defaults(); paint(); say('اتحمّلت القايمة الأصلية — دوس «حفظ» لتثبيتها.'); });
  $('cv-save').addEventListener('click', async (e) => {
    const bad = rows.find((x) => !x.ar.trim() || !x.en.trim()); if (bad) { say('كل صف لازم يكون له اسم عربي وإنجليزي.', true); return; }
    const used = new Set(); const out = rows.map((x, i) => { let slug = /^[a-z0-9-]{2,40}$/.test(x.slug) && !x.slug.startsWith('new-') ? x.slug : (slugify(x.en) || 'e-' + i); while (used.has(slug)) slug += '-' + i; used.add(slug); return { slug, type: x.type, group: x.group, ar: x.ar.trim(), en: x.en.trim(), alias: x.alias, wiki: x.wiki || '', not: x.not || [], active: x.active !== false, order: i }; });
    e.target.disabled = true;
    try {
      const now = new Date().toISOString();
      let r = await db.from('site_settings').upsert({ key: 'entities', value: out, updated_at: now }, { onConflict: 'key' }); if (r.error) throw r.error;
      r = await db.from('site_settings').upsert({ key: 'matches_filter', value: { mode: $('cv-mode').value }, updated_at: now }, { onConflict: 'key' }); if (r.error) throw r.error;
      E.setList(E.clean(out)); say('اتحفظ ✓ — التغيير بيظهر في صفحة المباريات خلال دقايق (كاش المتصفح).');
    } catch (err) { say('تعذّر الحفظ: ' + (err.message || err), true); }
    e.target.disabled = false;
  });
  window.yrCoverageAdmin = { load };
})();
