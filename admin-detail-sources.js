/* مصادر التشكيلات والأحداث (PitchAPI / GOAL API) داخل «مصادر البيانات الرياضية».
   كل شيء يمر عبر دالة sports-data (للمسؤول فقط). المفتاح لا يرجع للمتصفح أبدًا: بنعرض آخر 4 حروف بس. */
(() => {
  const db = window.yrSupabase; const root = document.getElementById('dsx-root'); if (!db || !root) return;
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fmt = (v) => (v ? new Date(v).toLocaleString('ar-EG-u-nu-latn', { timeZone: 'Africa/Cairo', dateStyle: 'medium', timeStyle: 'short' }) : '—');
  const NAMES = { pitchapi: 'PitchAPI', goalapi: 'GOAL API' };
  const TEAMS = ['Al Ahly', 'Zamalek', 'Pyramids FC', 'Al Masry', 'Ismaily', 'Al Ittihad Alexandria', 'Modern Sport', 'ENPPI', 'Ceramica Cleopatra', 'National Bank of Egypt', 'Real Madrid', 'Barcelona', 'Liverpool', 'Manchester City', 'Manchester United', 'Arsenal', 'Chelsea', 'Bayern Munich', 'Paris Saint-Germain', 'Inter Milan', 'AC Milan', 'Juventus', 'Atletico Madrid', 'Tottenham', 'Borussia Dortmund', 'Napoli', 'Benfica', 'Ajax', 'Galatasaray', 'Al Nassr', 'Al Hilal', 'Inter Miami', 'Egypt', 'Brazil', 'Argentina', 'Portugal', 'France', 'Spain', 'Germany', 'Morocco', 'Saudi Arabia', 'England', 'Italy', 'Netherlands'];
  const COMPS = ['Egyptian Premier League', 'English Premier League', 'Spanish La Liga', 'UEFA Champions League', 'CAF Champions League', 'Saudi Pro League', 'Italian Serie A', 'German Bundesliga', 'French Ligue 1', 'FIFA World Cup', 'Africa Cup of Nations'];
  let st = null; let lastReport = null;
  async function call(body, timeout = 45000) {
    const ctl = new Promise((_, rej) => setTimeout(() => rej(new Error('انتهت المهلة، حاول تاني.')), timeout));
    const run = (async () => {
      const { data, error } = await db.functions.invoke('sports-data', { body });
      if (error) {
        let msg = error.message || 'خطأ غير معروف';
        try { const j = await error.context?.json?.(); if (j?.error) msg = j.error; } catch { /* */ }
        if (/failed to send a request/i.test(msg)) msg = 'دالة sports-data مش منشورة بآخر نسخة في Supabase.';
        throw new Error(msg);
      }
      if (data?.error) throw new Error(data.error);
      return data;
    })();
    return Promise.race([run, ctl]);
  }
  const pillOf = (s) => {
    if (!s.hasKey) return ['off', 'بلا مفتاح'];
    if (!s.enabled) return ['off', 'موقوف'];
    if (s.last_test && s.last_test.ok === false) return ['bad', 'فشل آخر اختبار'];
    if (s.last_error_at && (!s.last_ok_at || new Date(s.last_error_at) > new Date(s.last_ok_at))) return ['bad', 'آخر طلب فشل'];
    if (s.last_ok_at) return ['ok', 'متصل'];
    return ['unk', 'لم يُفحص'];
  };
  function card(p, s, roles) {
    const [ps, pt] = pillOf(s); const role = roles.primary === p ? 'أساسي' : roles.fallback === p ? 'احتياطي' : 'غير مستخدم';
    const key = s.hasKey ? `••••${esc(s.last4)} <small class="cc-mut">(${s.keySource === 'db' ? 'محفوظ هنا' : 'من Secrets'})</small>` : 'غير مضاف';
    return `<article class="cc-card cc-src dsx-card" data-p="${p}">
      <header><div><span class="cc-eyebrow">${p === roles.primary ? 'PRIMARY' : p === roles.fallback ? 'FALLBACK' : 'DETAILS SOURCE'}</span><h2>${NAMES[p]} <span class="dsx-role">${role}</span></h2></div><span class="cc-pill" data-s="${ps}">${pt}</span></header>
      <label class="switch-row dsx-sw"><span><strong>Lineups &amp; Match Events</strong><small>مفتاح واحد: بيشغّل أو بيوقف التشكيلات والأحداث مع بعض</small></span><input type="checkbox" role="switch" data-en ${s.enabled ? 'checked' : ''} ${s.hasKey ? '' : 'disabled'}><i class="switch" aria-hidden="true"></i></label>
      <dl class="cc-kv">
        <div><dt>المفتاح</dt><dd>${key}</dd></div>
        <div><dt>طلبات النهارده</dt><dd dir="ltr">${s.used_today ?? 0} / ${esc(s.daily_limit)}</dd></div>
        <div><dt>آخر اتصال ناجح</dt><dd>${esc(fmt(s.last_ok_at))}</dd></div>
        <div><dt>آخر خطأ</dt><dd>${s.last_error ? `${esc(s.last_error)} <small class="cc-mut">${esc(fmt(s.last_error_at))}</small>` : '—'}</dd></div>
        ${s.last_test?.remaining != null ? `<div><dt>المتبقي حسب المزوّد</dt><dd dir="ltr">${esc(s.last_test.remaining)} / ${esc(s.last_test.limit ?? '—')}</dd></div>` : ''}
      </dl>
      <div class="dsx-key"><input type="password" autocomplete="off" spellcheck="false" maxlength="300" placeholder="${s.hasKey ? 'الصق مفتاح جديد للاستبدال' : 'الصق المفتاح هنا'}" aria-label="مفتاح ${NAMES[p]}" data-in><button type="button" class="btn primary" data-act="save-key">حفظ المفتاح</button>${s.keySource === 'db' ? '<button type="button" class="btn outline" data-act="clear-key">حذف</button>' : ''}</div>
      <p class="cc-msg" data-msg role="status"></p>
      <div class="cc-acts"><button type="button" class="btn primary" data-act="test" ${s.hasKey ? '' : 'disabled'}>اختبار الاتصال</button><button type="button" class="btn outline" data-act="coverage" ${s.hasKey ? '' : 'disabled'}>فحص التغطية</button></div>
      <details class="adv"><summary>إعدادات متقدمة</summary>
        <div class="dsx-adv"><label>الحد اليومي للطلبات<input type="number" min="10" max="100000" value="${esc(s.daily_limit)}" data-lim="daily_limit" dir="ltr"></label><label>الحد في الدقيقة<input type="number" min="1" max="2400" value="${esc(s.minute_limit)}" data-lim="minute_limit" dir="ltr"></label></div>
        <label class="switch-row"><span><strong>عكس اتجاه الملعب (يمين/شمال)</strong><small>لو لاعبي الأطراف ظاهرين معكوسين في تشكيلة حقيقية</small></span><input type="checkbox" role="switch" data-flip ${s.flip_width ? 'checked' : ''}><i class="switch" aria-hidden="true"></i></label>
        <button type="button" class="btn outline" data-act="save-adv">حفظ الإعدادات المتقدمة</button>
      </details>
    </article>`;
  }
  function paint() {
    const roles = st.config; const sel = (id, val, none) => `<select id="${id}" aria-label="${id}"><option value="pitchapi">PitchAPI</option><option value="goalapi">GOAL API</option>${none ? '<option value="none">بدون احتياطي</option>' : ''}</select>`;
    root.innerHTML = `<div class="cc-note"><b>LINEUPS &amp; MATCH EVENTS</b><span>مصدران إضافيان للتشكيلات وأحداث المباراة <u>فقط</u>. الجدول والنتائج والمواعيد والترتيب تفضل من SportAPI.ai و SportSRC. لو المصدرين وقفوا أو ما فيهمش بيانات، الصفحة بتكمل بالمصدر الحالي زي ما كانت.</span></div>
      <section class="cc-card dsx-roles"><header><div><span class="cc-eyebrow">ROUTING</span><h2>المصدر الأساسي والاحتياطي</h2></div><button type="button" class="btn primary" data-act="save-roles">حفظ</button></header>
        <div class="dsx-roles-row"><label>الأساسي${sel('dsx-primary', roles.primary, false)}</label><label>الاحتياطي${sel('dsx-fallback', roles.fallback, true)}</label></div>
        <p class="note">الاحتياطي بيشتغل تلقائيًا بس لو الأساسي فيه خطأ حقيقي (مفتاح/حد/اتصال) أو ما لقاش المباراة عنده. «التشكيلة لسه ما اتعلنتش» مش خطأ ومش بتشغّل الاحتياطي.</p><p class="cc-msg" id="dsx-roles-msg" role="status"></p></section>
      <div class="cc-src-grid">${['pitchapi', 'goalapi'].map((p) => card(p, st.sources[p], roles)).join('')}</div>
      <section class="cc-card" id="dsx-cov"><header><div><span class="cc-eyebrow">COVERAGE REPORT</span><h2>تقرير التغطية الحقيقي</h2></div></header>
        <p class="note">بيسأل المزوّد نفسه عن آخر أيام: هل فيه مباريات فرقك وبطولاتك؟ وبيجرّب جلب تشكيلات وأحداث عيّنات منتهية. اضغط «فحص التغطية» في كارت المصدر. (بيستهلك طلبات قليلة: يوم لكل يوم مفحوص + حوالي 12).</p>
        <div class="cc-filters"><label class="dsx-days">عدد الأيام <select id="dsx-days"><option>1</option><option selected>3</option><option>5</option></select></label>
        <input id="dsx-fid" type="text" inputmode="numeric" dir="ltr" placeholder="الصق رابط المباراة أو رقمها، مثال: 5000012345" aria-label="رقم المباراة"><button type="button" class="btn outline" data-act="probe">فحص مباراة</button></div>
        <div id="dsx-out" class="dsx-out" aria-live="polite"></div></section>`;
    root.querySelector('#dsx-primary').value = roles.primary; root.querySelector('#dsx-fallback').value = roles.fallback;
  }
  async function load() {
    root.innerHTML = '<p class="note">جارٍ تحميل مصادر التشكيلات والأحداث…</p>';
    try { st = await call({ action: 'detail_get' }, 20000); paint(); } catch (e) { root.innerHTML = `<p class="note">تعذّر التحميل: ${esc(e.message)}</p>`; }
  }
  const msgOf = (el) => el.closest('.dsx-card')?.querySelector('[data-msg]');
  const say = (el, t, bad) => { const m = msgOf(el); if (m) { m.textContent = t || ''; m.style.color = bad ? 'var(--live,#e5646e)' : ''; } };
  function renderReport(r) {
    const rows = (o, f) => Object.entries(o).map(([k, v]) => f(k, v)).join('');
    const teamRows = rows(r.teams || {}, (k, v) => `<tr><td dir="ltr">${esc(k)}</td><td>${v.matches ? `<b class="dsx-ok">${v.matches}</b>` : '<span class="dsx-no">0</span>'}</td><td>${v.partial ? esc(v.partial) : '—'}</td><td dir="ltr">${esc(v.example || v.partial_example || '—')}</td></tr>`);
    const compRows = rows(r.competitions || {}, (k, v) => `<tr><td dir="ltr">${esc(k)}</td><td>${v.found ? `<b class="dsx-ok">موجودة</b>${v.country_unverified ? ' <small class="cc-mut">(الاسم بدون دولة)</small>' : ''}` : '<span class="dsx-no">لم تظهر</span>'}</td><td dir="ltr">${esc((v.names || []).join(' · ') || '—')}</td></tr>`);
    const sm = (r.samples || []).map((s) => `<tr><td dir="ltr">${esc(s.match)}</td><td dir="ltr">${esc(s.league || '')}</td><td>${typeof s.lineups === 'string' ? esc(s.lineups) : `${esc((s.lineups.status || []).join('/'))} · ${esc((s.lineups.formation || []).join(' | '))} · ${s.lineups.pitch ? 'ملعب ✓' : 'بدون إحداثيات'}`}</td><td>${s.events == null ? '—' : typeof s.events === 'string' ? esc(s.events) : `${s.events.count} (${esc((s.events.types || []).join(','))})${Object.keys(s.events.unmapped || {}).length ? ` <small class="cc-mut">غير معروف: ${esc(Object.keys(s.events.unmapped).join(','))}</small>` : ''}`}</td></tr>`).join('');
    return `<div class="dsx-rep"><h3>${esc(r.label)} — ${esc(fmt(r.generated_at))}</h3>
      <p class="note">الأيام المفحوصة: ${esc((r.days || []).join(' · '))} — إجمالي مباريات المزوّد: <b>${esc(r.total_matches)}</b></p>
      ${(r.errors || []).length ? `<div class="dsx-err"><b>أخطاء أثناء الفحص:</b><ul>${r.errors.map((e) => `<li>${esc(e.step)}: ${esc(e.error)}${e.status ? ` (${esc(e.status)})` : ''}</li>`).join('')}</ul></div>` : ''}
      <h4>الفرق (مباريات مطابقة تمامًا / جزئية)</h4><div class="dsx-tw"><table><thead><tr><th>الفريق</th><th>مطابقة</th><th>جزئية</th><th>مثال</th></tr></thead><tbody>${teamRows}</tbody></table></div>
      <h4>البطولات</h4><div class="dsx-tw"><table><thead><tr><th>البطولة</th><th>الحالة</th><th>اسمها عند المزوّد</th></tr></thead><tbody>${compRows}</tbody></table></div>
      <h4>عيّنات تشكيلات وأحداث فعلية</h4>${sm ? `<div class="dsx-tw"><table><thead><tr><th>المباراة</th><th>البطولة</th><th>التشكيلة</th><th>الأحداث</th></tr></thead><tbody>${sm}</tbody></table></div>` : '<p class="note">لا توجد مباريات للفرق المستهدفة في الأيام المفحوصة لعمل عيّنات. جرّب أيام أكتر.</p>'}
      <p class="note">${esc((r.notes || []).join(' '))}</p>
      <div class="cc-acts"><button type="button" class="btn outline" data-act="dl-json">تنزيل التقرير JSON</button><button type="button" class="btn outline" data-act="dl-md">تنزيل التقرير نصيًا</button></div></div>`;
  }
  const download = (name, text, type) => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name; document.body.appendChild(a); a.click(); a.remove(); };
  const toMd = (r) => [`# تقرير تغطية ${r.label}`, `التاريخ: ${r.generated_at}`, `الأيام: ${(r.days || []).join(', ')} — مباريات المزوّد: ${r.total_matches}`, '', '## الفرق', ...Object.entries(r.teams || {}).map(([k, v]) => `- ${k}: مطابقة ${v.matches} / جزئية ${v.partial}${v.example ? ` (${v.example})` : ''}`), '', '## البطولات', ...Object.entries(r.competitions || {}).map(([k, v]) => `- ${k}: ${v.found ? 'موجودة' + (v.country_unverified ? ' (الاسم بدون دولة)' : '') + ' — ' + (v.names || []).join(' · ') : 'لم تظهر'}`), '', '## عيّنات', ...(r.samples || []).map((s) => `- ${s.match} [${s.league}] تشكيلة: ${typeof s.lineups === 'string' ? s.lineups : JSON.stringify(s.lineups)} | أحداث: ${s.events == null ? '—' : typeof s.events === 'string' ? s.events : JSON.stringify(s.events)}`), '', ...(r.errors || []).map((e) => `خطأ ${e.step}: ${e.error}`), '', ...(r.notes || [])].join('\n');
  root.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-act]'); if (!b) return; const act = b.dataset.act; const card = b.closest('.dsx-card'); const p = card?.dataset.p;
    if (act === 'dl-json' && lastReport) return download(`coverage-${lastReport.provider}.json`, JSON.stringify(lastReport, null, 2), 'application/json');
    if (act === 'dl-md' && lastReport) return download(`coverage-${lastReport.provider}.txt`, toMd(lastReport), 'text/plain;charset=utf-8');
    b.disabled = true;
    try {
      if (act === 'save-roles') { const m = root.querySelector('#dsx-roles-msg'); try { st = await call({ action: 'detail_set', config: { primary: root.querySelector('#dsx-primary').value, fallback: root.querySelector('#dsx-fallback').value } }); paint(); root.querySelector('#dsx-roles-msg').textContent = 'اتحفظ ✓'; } catch (er) { m.textContent = er.message; m.style.color = 'var(--live,#e5646e)'; } }
      else if (act === 'save-key') { const inp = card.querySelector('[data-in]'); const v = inp.value.trim(); if (!v) return say(b, 'الصق المفتاح الأول.', true); try { await call({ action: 'detail_key_set', provider: p, key: v }); inp.value = ''; st = await call({ action: 'detail_get' }); paint(); root.querySelector(`[data-p="${p}"] [data-msg]`).textContent = 'اتحفظ المفتاح ✓ — اضغط «اختبار الاتصال» قبل التفعيل.'; } catch (er) { say(b, er.message, true); } }
      else if (act === 'clear-key') { if (!window.confirm(`حذف مفتاح ${NAMES[p]}؟ هيتوقف المصدر.`)) return; await call({ action: 'detail_key_clear', provider: p }); st = await call({ action: 'detail_get' }); paint(); }
      else if (act === 'test') { say(b, 'جارٍ الاختبار الفعلي…'); try { const r = await call({ action: 'detail_test', provider: p }, 25000); st = await call({ action: 'detail_get' }); paint(); const m = root.querySelector(`[data-p="${p}"] [data-msg]`); m.textContent = r.ok ? `نجح الاتصال الفعلي (${r.count} مباراة اليوم، ${r.ms}ms).` : `فشل: ${r.error}`; m.style.color = r.ok ? '' : 'var(--live,#e5646e)'; } catch (er) { say(b, er.message, true); } }
      else if (act === 'save-adv') { const cfg = { daily_limit: Number(card.querySelector('[data-lim=daily_limit]').value), minute_limit: Number(card.querySelector('[data-lim=minute_limit]').value), flip_width: card.querySelector('[data-flip]').checked }; try { st = await call({ action: 'detail_set', config: { [p]: cfg } }); paint(); root.querySelector(`[data-p="${p}"] [data-msg]`).textContent = 'اتحفظت الإعدادات ✓'; } catch (er) { say(b, er.message, true); } }
      else if (act === 'coverage') { const out = root.querySelector('#dsx-out'); out.innerHTML = '<p class="note">جارٍ سؤال المزوّد… (ممكن ياخد حوالي نص دقيقة)</p>'; out.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); try { lastReport = await call({ action: 'detail_coverage', provider: p, teams: TEAMS, competitions: COMPS, days: Number(root.querySelector('#dsx-days').value) }, 120000); out.innerHTML = renderReport(lastReport); } catch (er) { out.innerHTML = `<p class="note" style="color:var(--live,#e5646e)">${esc(er.message)}</p>`; } }
      else if (act === 'probe') { const out = root.querySelector('#dsx-out'); const raw = String(root.querySelector('#dsx-fid').value || ''); const mm = raw.match(/fixture=(\d+)/i) || raw.match(/\/match\/(\d+)/i) || raw.match(/(\d{6,})/); const id = mm ? mm[1] : raw.replace(/\D/g, ''); if (!id) { out.innerHTML = '<p class="note">اكتب رقم المباراة أولًا.</p>'; return; } out.innerHTML = '<p class="note">جارٍ الفحص…</p>'; try { const r = await call({ action: 'detail_probe', fid: Number(id) }, 60000); out.innerHTML = `<pre dir="ltr" class="dsx-pre">${esc(JSON.stringify(r, null, 2))}</pre>`; } catch (er) { out.innerHTML = `<p class="note" style="color:var(--live,#e5646e)">${esc(er.message)}</p>`; } }
    } finally { b.disabled = false; }
  });
  root.addEventListener('change', async (e) => {
    const t = e.target.closest('[data-en]'); if (!t) return; const p = t.closest('.dsx-card').dataset.p; t.disabled = true;
    try { st = await call({ action: 'detail_set', config: { [p]: { enabled: t.checked } } }); paint(); const m = root.querySelector(`[data-p="${p}"] [data-msg]`); if (m) m.textContent = t.checked ? 'اتفعّل: التشكيلات والأحداث شغّالين.' : 'اتوقّف: التشكيلات والأحداث موقوفين.'; }
    catch (er) { t.checked = !t.checked; say(t, er.message, true); t.disabled = false; }
  });
  window.yrDetailSources = { load };
})();
