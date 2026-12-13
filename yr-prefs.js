/* تفضيلات المشجّع: بنسأله أول ما يدخل «إنت مشجع مين؟»، وبنتعلّم من اللي بيفتحه، وبنقدّم مباريات فريقه.
   محفوظة في المتصفح (على الجهاز ده). مفيش بيانات بتتبعت لأي حد. */
(() => {
  'use strict';
  const E = window.YR_ENT; if (!E || window.YR_PREFS) return;
  const KF = 'yr_fav_ents', KW = 'yr_ent_w', KA = 'yr_fav_asked', KS = 'yr_fav_sug_no'; const MAX = 5;
  const rd = (k, d) => { try { const v = JSON.parse(localStorage.getItem(k)); return v ?? d; } catch { return d; } };
  const wr = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* اختياري */ } };
  const subs = new Set(); const emit = () => subs.forEach((f) => { try { f(); } catch { /* */ } });
  const eligible = (s) => { const e = E.get(s); return !!e && e.active !== false && e.type !== 'player'; };
  const favs = () => rd(KF, []).filter(eligible).slice(0, MAX);
  const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  /* مزامنة اختيارك مع حسابك (user_metadata.yr_favs): من غير أي جدول جديد. لو مسجّل دخول بيتبعت بعد ثانية من آخر تغيير */
  const db = window.yrSupabase; let cloudUid = null; let cloudT = 0;
  const cloudPush = () => { if (!db || !cloudUid) return; clearTimeout(cloudT); cloudT = setTimeout(() => { try { db.auth.updateUser({ data: { yr_favs: favs() } }).then(() => {}, () => {}); } catch { /* اختياري */ } }, 800); };
  const set = (arr) => { wr(KF, [...new Set(arr)].filter(eligible).slice(0, MAX)); wr(KA, Date.now()); emit(); cloudPush(); };
  const LK = 'yr_fav_learn_off'; const learnOn = () => !rd(LK, false);
  const setLearn = (on) => { wr(LK, !on); emit(); };
  const bump = (slug) => { if (!learnOn() || !eligible(slug)) return; const w = rd(KW, {}); w[slug] = Math.min(50, (w[slug] || 0) + 1); wr(KW, w); };
  const suggest = () => {
    if (!learnOn()) return '';
    const w = rd(KW, {}); const mine = favs(); const no = rd(KS, []);
    const top = Object.entries(w).filter(([s, n]) => n >= 3 && eligible(s) && !mine.includes(s) && !no.includes(s)).sort((a, b) => b[1] - a[1])[0];
    return top ? top[0] : '';
  };
  const learn = (home, away, league) => { [home, away].forEach((n) => { const sl = E.matchTeam(n, league); if (sl) bump(sl); }); };
  const dismissSuggest = (s) => wr(KS, [...rd(KS, []), s]);
  const isMine = (name, league) => { const f = favs(); if (!f.length) return false; const s = E.matchTeam(name, league); return !!s && f.includes(s); };
  /* ---------- نافذة الاختيار ---------- */
  const css = `.yp-ov{position:fixed;inset:0;z-index:2147483000;display:grid;place-items:end center;background:rgba(0,0,0,.55);padding:0}
@media(min-width:700px){.yp-ov{place-items:center}}
.yp-box{width:min(560px,100%);max-height:88vh;display:flex;flex-direction:column;background:var(--panel,#111);color:var(--text,#fff);border:1px solid var(--line,#333);border-radius:22px 22px 0 0;padding:18px 16px 14px;gap:10px}
@media(min-width:700px){.yp-box{border-radius:22px}}
.yp-box h2{margin:0;font-size:19px}.yp-box p{margin:0;color:var(--muted,#999);font-size:13px}
.yp-q{width:100%;padding:11px 14px;border-radius:12px;border:1px solid var(--line,#333);background:var(--panel2,#1a1a1a);color:inherit;font:inherit}
.yp-list{overflow:auto;display:grid;gap:12px;padding:2px;min-height:120px}
.yp-list h3{margin:0 0 6px;font-size:13px;color:var(--muted,#999)}
.yp-chips{display:flex;flex-wrap:wrap;gap:8px}
.yp-chip{padding:8px 14px;border-radius:999px;border:1px solid var(--line,#333);background:var(--panel2,#1a1a1a);color:inherit;font:inherit;font-weight:700;font-size:13px;cursor:pointer}
.yp-chip.on{background:var(--acc,#b6ff3b);color:var(--on-acc,#000);border-color:var(--acc,#b6ff3b)}
.yp-act{display:flex;gap:8px;justify-content:space-between;align-items:center;flex-wrap:wrap}
.yp-act .btn{min-width:110px}.yp-cnt{font-size:12px;color:var(--muted,#999)}
.yp-bar{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:8px 0;padding:10px 12px;border:1px solid var(--line);border-radius:14px;background:var(--panel2);font-size:13px}
.yp-bar b{font-weight:800}.yp-bar .yp-edit{margin-inline-start:auto}
.yp-tag{padding:3px 10px;border-radius:999px;background:var(--acc);color:var(--on-acc);font-weight:800;font-size:12px}`;
  const style = () => { if (document.getElementById('yp-css')) return; const s = document.createElement('style'); s.id = 'yp-css'; s.textContent = css; document.head.append(s); };
  let open = null;
  const openPicker = (why) => {
    if (open) return; style();
    let sel = new Set(favs()); const prev = document.activeElement;
    const ov = document.createElement('div'); ov.className = 'yp-ov'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true'); ov.setAttribute('aria-label', 'اختار فريقك');
    ov.innerHTML = `<div class="yp-box"><h2>إنت مشجع مين؟ ⚽</h2><p>${why ? esc(why) : 'اختار لحد 5 فرق ومنتخبات، وهنعرض مبارياتهم الأول في صفحة المباريات.'}</p><input class="yp-q" type="search" placeholder="ابحث بالعربي أو الإنجليزي…" aria-label="بحث"><div class="yp-list"></div><div class="yp-act"><span class="yp-cnt"></span><span><button type="button" class="btn outline" data-no>مش دلوقتي</button> <button type="button" class="btn primary" data-ok>تم</button></span></div></div>`;
    document.body.append(ov); open = ov;
    const list = ov.querySelector('.yp-list'); const q = ov.querySelector('.yp-q');
    const paint = () => {
      const items = E.search(q.value).filter((e) => e.type !== 'player');
      const G = [['eg', 'الأندية المصرية'], ['arn', 'المنتخبات العربية والأفريقية'], ['eu', 'الأندية الأوروبية والعالمية'], ['wn', 'المنتخبات العالمية']];
      list.innerHTML = G.map(([g, t]) => { const it = items.filter((e) => e.group === g); return it.length ? `<div><h3>${t}</h3><div class="yp-chips">${it.map((e) => `<button type="button" class="yp-chip${sel.has(e.slug) ? ' on' : ''}" data-s="${esc(e.slug)}" aria-pressed="${sel.has(e.slug)}">${esc(e.ar)}</button>`).join('')}</div></div>` : ''; }).join('') || '<p>مفيش نتايج.</p>';
      ov.querySelector('.yp-cnt').textContent = `${sel.size} من ${MAX}`;
    };
    const close = (save) => { if (save) set([...sel]); else wr(KA, Date.now()); ov.remove(); open = null; document.removeEventListener('keydown', onKey); try { prev?.focus?.(); } catch { /* */ } };
    const onKey = (e) => { if (e.key === 'Escape') close(false); };
    document.addEventListener('keydown', onKey);
    list.addEventListener('click', (e) => { const b = e.target.closest('[data-s]'); if (!b) return; const s = b.dataset.s; if (sel.has(s)) sel.delete(s); else if (sel.size < MAX) sel.add(s); else return; paint(); });
    q.addEventListener('input', paint);
    ov.addEventListener('click', (e) => { if (e.target === ov) close(false); if (e.target.closest('[data-no]')) close(false); if (e.target.closest('[data-ok]')) close(true); });
    paint(); setTimeout(() => ov.querySelector('[data-ok]')?.focus(), 50);
  };
  /* ---------- شريط «فريقك» + السؤال أول مرة + اقتراح من السلوك ---------- */
  const mountBar = (beforeEl) => {
    style(); let bar = document.getElementById('yp-bar');
    if (!bar) { bar = document.createElement('div'); bar.id = 'yp-bar'; bar.className = 'yp-bar'; beforeEl.parentNode.insertBefore(bar, beforeEl); bar.addEventListener('click', (e) => {
      if (e.target.closest('[data-pick]')) openPicker();
      const y = e.target.closest('[data-sug-yes]'); if (y) { set([...favs(), y.dataset.sugYes]); }
      const n = e.target.closest('[data-sug-no]'); if (n) { dismissSuggest(n.dataset.sugNo); draw(); }
    }); }
    const draw = () => {
      const f = favs().map(E.get).filter(Boolean); const sg = suggest(); const sgE = sg ? E.get(sg) : null;
      bar.innerHTML = f.length ? `<span>⭐ فريقك:</span>${f.map((e) => `<span class="yp-tag">${esc(e.ar)}</span>`).join('')}<button type="button" class="btn outline yp-edit" data-pick>تعديل</button>`
        : '<span>⭐ اختار فريقك علشان نعرض مبارياته الأول.</span><button type="button" class="btn primary yp-edit" data-pick>اختار فريقك</button>';
      if (sgE && f.length < MAX) bar.innerHTML += `<span style="flex-basis:100%;font-size:12.5px">شكلك بتتابع <b>${esc(sgE.ar)}</b> — نضيفه لفريقك؟ <button type="button" class="chip" data-sug-yes="${esc(sg)}">أيوه</button> <button type="button" class="chip" data-sug-no="${esc(sg)}">لا</button></span>`;
    };
    draw(); subs.add(draw);
    // أول زيارة: نسأل مرة (ولو رفض، نسأل تاني بعد 14 يوم)
    const asked = Number(rd(KA, 0)); if (!favs().length && (!asked || Date.now() - asked > 14 * 864e5)) setTimeout(() => { if (!favs().length && !open) openPicker(); }, 1800);
  };
  if (db) {
    const adopt = (u) => { if (!u) { cloudUid = null; return; } cloudUid = u.id; const cf = u.user_metadata && u.user_metadata.yr_favs; if (Array.isArray(cf) && cf.length && !rd(KF, []).length) { E.ready.then(() => { wr(KF, cf.filter(eligible).slice(0, MAX)); wr(KA, Date.now()); emit(); }); } else if (!Array.isArray(cf) && favs().length) cloudPush(); };
    try { db.auth.getSession().then(({ data }) => adopt(data && data.session && data.session.user), () => {}); db.auth.onAuthStateChange((_e, sess) => { setTimeout(() => adopt(sess && sess.user), 0); }); } catch { /* اختياري */ }
  }
  window.YR_PREFS = { favs, set, isMine, bump, learn, learnOn, setLearn, suggest, openPicker, mountBar, onChange: (f) => { subs.add(f); return () => subs.delete(f); }, MAX };
})();
