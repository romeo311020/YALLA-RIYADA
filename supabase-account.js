(() => {
  'use strict';

  const db = window.yrSupabase;
  const $ = (id) => document.getElementById(id);
  const authPanel = $('account-auth');
  const dashboard = $('account-dashboard');
  const loginForm = $('account-form');
  const message = $('account-message');
  const tabs = [$('signin-tab'), $('signup-tab')];
  const nameField = $('name-field');
  const confirmField = $('confirm-field');
  const password = $('password');
  const submit = $('account-submit');
  const googleButton = $('google-signin');
  const facebookButton = $('facebook-signin');
  let mode = 'signin';

  const normalizePhone = (value) => String(value || '').trim().replace(/[\s().-]/g, '');
  const validPhone = (value) => {
    const phone = normalizePhone(value);
    if (!phone) return true;
    if (/^01[0125][0-9]{8}$/.test(phone)) return true;
    return /^\+[1-9][0-9]{7,14}$/.test(phone);
  };

  const arabicAuthError = (error) => {
    const code = String(error?.code || '').toLowerCase();
    const raw = String(error?.message || '').toLower();
    if (code === 'invalid_credentials' || raw.includes('invalid login credentials')) return 'البريد الإلكتروني أو كلمة المرور غير صحيحة.';
    if (raw.includes('email not confirmed')) return 'البريد الإلكتروني يحتاج إلى تأكيد حسب إعدادات المشروع الحالية.';
    if (raw.includes('user already registered') || raw.includes('already been registered')) return 'يوجد حساب مسجل بهذا البريد بالفعل. جرّب تسجيل الدخول.';
    if (raw.includes('signup is disabled')) return 'إنشاء الحسابات غير متاح حاليًا.';
    if (raw.includes('password should be')) return 'كلمة المرور لا تستوفي المتطلبات الأمنية الحالية.';
    if (raw.includes('rate limit') || code.includes('rate')) return 'تم إرسال طلبات كثيرة جدًا. انتظر قليلًا ثم حاول مرة أخرى.';
    if (raw.includes('network') || raw.includes('fetch')) return 'تعذّر الاتصال بالخدمة. تحقق من الإنترنت وحاول مرة أخرى.';
    return error?.message ? `تعذّر إكمال العملية: ${error.message}` : 'تعذّر إكمال العملية. حاول مرة أخرى.';
  };

  document.querySelectorAll('[data-password-toggle]').forEach((button) => {
    button.addEventListener('click', () => {
      const input = $(button.dataset.passwordToggle);
      if (!input) return;
      const visible = input.type === 'text';
      input.type = visible ? 'password' : 'text';
      button.textContent = visible ? 'إظهار' : 'إخفاء';
      button.setAttribute('aria-label', visible ? 'إظهار كلمة المرور' : 'إخفاء كلمة المرور');
      button.setAttribute('aria-pressed', String(!visible));
      input.focus();
    });
  });

  const setMessage = (element, text, isError = false) => {
    element.textContent = text;
    element.classList.toggle('account-message-error', isError);
  };

  const setBusy = (busy, buttons = [submit, googleButton, facebookButton, ...tabs, $('forgot-password')]) => {
    buttons.forEach((button) => { button.disabled = busy; });
  };

  const setMode = (nextMode) => {
    mode = nextMode;
    const signingUp = mode === 'signup';
    nameField.hidden = !signingUp;
    confirmField.hidden = !signingUp;
    $('signup-phone-field').hidden = !signingUp;
    $('full-name').required = signingUp;
    $('confirm-password').required = signingUp;
    password.autocomplete = signingUp ? 'new-password' : 'current-password';
    submit.textContent = signingUp ? 'إنشاء حساب' : 'تسجيل الدخول';
    $('account-heading').textContent = signingUp ? 'أنشئ حسابك وابدأ رحلتك' : 'سجّل دخولك إلى حسابك';
    $('forgot-password').hidden = signingUp;
    $('remember-row').hidden = signingUp;
    tabs.forEach((tab, index) => {
      const active = (index === 0 && !signingUp) || (index === 1 && signingUp);
      tab.classList.toggle('active', active);
      tab.setAttribute('aria-selected', String(active));
    });
    setMessage(message, '');
  };

  tabs[0].addEventListener('click', () => setMode('signin'));
  tabs[1].addEventListener('click', () => setMode('signup'));

  if (!db) {
    setMessage(message, 'خدمة الحساب غير مفعّلة بعد. أضف بيانات مشروع Supabase في ملف الإعدادات.', true);
    setBusy(true);
    $('profile-save').disabled = true;
    $('password-save').disabled = true;
    return;
  }

  /* ---------- الملف الشخصي ---------- */
  // ملاحظة: الاسم المعدَّل يُحفظ في display_name (مفتاح خاص بنا) حتى لا يمسحه تسجيل الدخول بجوجل،
  // وصورة جوجل تُقرأ فقط ولا نعدّلها أبدًا.
  let shownUserId = null;
  let editing = false;
  const httpsUrl = (value) => { try { const u = new URL(value); return u.protocol === 'https:' ? u.href : ''; } catch { return ''; } };
  const providersOf = (user) => (user.app_metadata?.providers || [user.app_metadata?.provider]).filter(Boolean);
  const displayNameOf = (user) => {
    const m = user.user_metadata || {};
    return String(m.display_name || m.full_name || m.name || (user.email || '').split('@')[0] || 'مستخدم').trim();
  };
  const setEditing = (on, user) => {
    editing = on;
    $('profile-form').hidden = !on;
    $('profile-actions').hidden = on;
    if (on && user) {
      $('profile-name').value = displayNameOf(user);
      $('profile-email').value = user.email || '';
      db.from('profiles').select('phone').eq('id', user.id).maybeSingle().then(({ data }) => {
        $('profile-phone').value = data?.phone || '';
      }).catch(() => { $('profile-phone').value = ''; });
      $('profile-name').focus();
    }
  };
  let currentUser = null;
  const safeReturnTarget = () => {
    try {
      const next = localStorage.getItem('yr-next');
      if (!next) return '';
      localStorage.removeItem('yr-next');
      const u = new URL(next, window.location.origin);
      if (u.origin !== window.location.origin) return '';
      if (!/^[^?#]+\.html$/i.test(u.pathname.split('/').pop() || '') && u.pathname.split('/').pop() !== '') return '';
      if (u.pathname.split('/').pop() === 'account.html') return '';
      return u.pathname.split('/').pop() + u.search + u.hash;
    } catch {
      return '';
    }
  };
  try {
    const params = new URLSearchParams(window.location.search);
    const oauthError = params.get('error_description') || params.get('error');
    if (oauthError) setMessage(message, oauthError.toLowerCase().includes('cancel') ? 'تم إلغاء تسجيل الدخول من مزوّد الحساب.' : 'تعذّر إكمال تسجيل الدخول عبر مزوّد الحساب.', true);
  } catch { /* */ }
  const showUser = (user) => {
    const isSignedIn = Boolean(user);
    authPanel.hidden = isSignedIn;
    dashboard.hidden = !isSignedIn;
    document.querySelector('.ac')?.classList.toggle('signed-in', isSignedIn);
    if (!user) { shownUserId = null; currentUser = null; setEditing(false); return; }
    currentUser = user;
    const next = safeReturnTarget();
    if (next) { location.replace(next); return; }
    if (shownUserId !== user.id) { shownUserId = user.id; setEditing(false); setMessage($('profile-message'), ''); }

    const name = displayNameOf(user);
    const picture = httpsUrl(user.user_metadata?.avatar_url || user.user_metadata?.picture || '');
    const img = $('profile-avatar-img');
    if (picture) { img.src = picture; img.hidden = false; $('profile-initial').hidden = true; }
    else { img.removeAttribute('src'); img.hidden = true; $('profile-initial').hidden = false; }
    $('profile-initial').textContent = name.slice(0, 1).toUpperCase();
    img.onerror = () => { img.hidden = true; $('profile-initial').hidden = false; };
    $('profile-title').textContent = name;
    $('profile-email-text').textContent = user.email || '';
    const providers = providersOf(user);
    $('profile-provider').textContent = providers.includes('google') ? 'حساب Google'
      : providers.includes('facebook') ? 'حساب Facebook'
      : 'حساب بالبريد الإلكتروني';
    $('profile-since').textContent = user.created_at
      ? `عضو منذ ${new Date(user.created_at).toLocaleDateString('ar-EG-u-nu-latn', { month: 'long', year: 'numeric' })}`
      : '';
    const hasPassword = providers.includes('email');
    $('password-block').hidden = !hasPassword;
    $('google-note').hidden = hasPassword;
    $('avatar-note').hidden = !picture;
    if (editing) return; // لا نقاطع المستخدم وهو يكتب
    $('profile-name').value = name;
    $('profile-email').value = user.email || '';
    db.from('profiles').select('phone').eq('id', user.id).maybeSingle().then(({ data }) => {
      if (currentUser?.id === user.id && !editing) $('profile-phone').value = data?.phone || '';
    }).catch(() => {});

    // هل هو مسؤول؟ (القراءة محمية بسياسات قاعدة البيانات)
    $('profile-admin').hidden = true; $('admin-link').hidden = true;
    db.from('profiles').select('role').eq('id', user.id).maybeSingle().then(({ data }) => {
      if (currentUser?.id === user.id && (data?.role === 'admin' || data?.role === 'editor')) { $('profile-admin').hidden = data.role !== 'admin'; $('admin-link').hidden = false; $('admin-link').querySelector('b').textContent = data.role === 'admin' ? 'لوحة التحكم' : 'لوحة الأخبار'; }
    }).catch(() => {});
  };

  loginForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (!loginForm.reportValidity()) return;

    const email = $('email').value.trim();
    const currentPassword = password.value;
    const signupPhone = normalizePhone($('signup-phone').value);
    if (mode === 'signup' && !validPhone(signupPhone)) {
      setMessage(message, 'رقم الهاتف غير صحيح. استخدم صيغة مصرية مثل 01012345678 أو رقمًا دوليًا مثل +966501234567.', true);
      $('signup-phone').focus();
      return;
    }
    if (mode === 'signup' && currentPassword !== $('confirm-password').value) {
      setMessage(message, 'كلمتا المرور غير متطابقتين.', true);
      $('confirm-password').focus();
      return;
    }

    setBusy(true);
    setMessage(message, mode === 'signup' ? 'جارٍ إنشاء حسابك...' : 'جارٍ تسجيل الدخول...');
    try {
      const result = mode === 'signup'
        ? await db.auth.signUp({
          email,
          password: currentPassword,
          options: { data: { full_name: $('full-name').value.trim(), display_name: $('full-name').value.trim(), phone: signupPhone }, emailRedirectTo: window.location.href.split(/[?#]/)[0] },
        })
        : await db.auth.signInWithPassword({ email, password: currentPassword });

      if (result.error) {
        setMessage(message, arabicAuthError(result.error), true);
      } else if (mode === 'signup' && !result.data.session) {
        setMessage(message, 'تم إرسال طلب إنشاء الحساب، لكن إعداد المشروع يحتاج تفعيل الدخول المباشر. راجع إعداد Confirm Email في Supabase.', true);
      } else {
        setMessage(message, mode === 'signup' ? 'تم إنشاء الحساب وتسجيل الدخول بنجاح.' : 'تم تسجيل الدخول بنجاح.');
        if (mode === 'signup' && result.data.session?.user && signupPhone) {
          await db.from('profiles').upsert({
            id: result.data.session.user.id,
            email,
            phone: signupPhone,
          }, { onConflict: 'id' });
        }
        showUser(result.data.user);
      }
    } catch (error) {
      setMessage(message, `تعذّرت العملية بسبب مشكلة في الاتصال: ${error.message}`, true);
    } finally {
      setBusy(false);
    }
  });

  $('forgot-password').addEventListener('click', async () => {
    if (!$('email').reportValidity()) {
      $('email').focus();
      return;
    }
    setBusy(true);
    setMessage(message, 'جارٍ إرسال رابط استعادة كلمة المرور...');
    try {
      const redirectTo = new URL('password-reset.html', window.location.href).href;
      const { error } = await db.auth.resetPasswordForEmail($('email').value.trim(), { redirectTo });
      if (error) throw error;
      setMessage(message, 'إذا كان البريد مسجلًا، ستصلك رسالة فيها رابط آمن لتعيين كلمة مرور جديدة.');
    } catch (error) {
      setMessage(message, `تعذّر إرسال رابط الاستعادة: ${error.message}`, true);
    } finally {
      setBusy(false);
    }
  });

  googleButton.addEventListener('click', async () => {
    setBusy(true);
    setMessage(message, 'جارٍ تحويلك إلى Google...');
    try {
      const { error } = await db.auth.signInWithOAuth({
        provider: 'google',
        options: { redirectTo: window.location.href.split(/[?#]/)[0] },
      });
      if (error) throw error;
    } catch (error) {
      setMessage(message, `تعذّر تسجيل الدخول باستخدام Google: ${arabicAuthError(error)}`, true);
      setBusy(false);
    }
  });

  facebookButton.addEventListener('click', async () => {
    setBusy(true);
    setMessage(message, 'جارٍ تحويلك إلى Facebook...');
    try {
      const { error } = await db.auth.signInWithOAuth({
        provider: 'facebook',
        options: { redirectTo: window.location.href.split(/[?#]/)[0], queryParams: { prompt: 'select_account' } },
      });
      if (error) throw error;
    } catch (error) {
      setMessage(message, `تعذّر تسجيل الدخول باستخدام Facebook: ${arabicAuthError(error)}`, true);
      setBusy(false);
    }
  });

  $('edit-profile').addEventListener('click', () => { setMessage($('profile-message'), ''); setEditing(true, currentUser); });
  $('profile-cancel').addEventListener('click', () => { setEditing(false); setMessage($('profile-message'), ''); if (currentUser) showUser(currentUser); });

  $('profile-form').addEventListener('submit', async (event) => {
    event.preventDefault();
    if (!event.currentTarget.reportValidity()) return;
    const saveButton = $('profile-save');
    const newName = $('profile-name').value.trim();
    const newPhone = normalizePhone($('profile-phone').value);
    if (!newName) { $('profile-name').focus(); return; }
    if (!validPhone(newPhone)) {
      setMessage($('profile-message'), 'رقم الهاتف غير صحيح. استخدم 01012345678 أو صيغة دولية تبدأ بعلامة +.', true);
      $('profile-phone').focus();
      return;
    }
    setBusy(true, [saveButton, $('profile-cancel')]);
    setMessage($('profile-message'), 'جارٍ حفظ بياناتك...');
    try {
      const { data: cur, error: curError } = await db.auth.getUser();
      if (curError) throw curError;
      // ندمج مع البيانات الحالية فلا تضيع الصورة أو أي حقل آخر
      const { data, error } = await db.auth.updateUser({
        data: { ...(cur.user.user_metadata || {}), display_name: newName, full_name: newName },
      });
      if (error) throw error;
      const profileResult = await db.from('profiles').upsert({
        id: cur.user.id,
        email: cur.user.email,
        phone: newPhone || null,
      }, { onConflict: 'id' });
      if (profileResult.error) throw profileResult.error;
      setEditing(false);
      showUser(data.user);
      setMessage($('profile-message'), 'تم حفظ بيانات حسابك.');
    } catch (error) {
      setMessage($('profile-message'), `تعذّر حفظ البيانات: ${error.message}`, true);
    } finally {
      setBusy(false, [saveButton, $('profile-cancel')]);
    }
  });

  $('password-form').addEventListener('submit', async (event) => {
    event.preventDefault();
    if (!event.currentTarget.reportValidity()) return;
    if ($('new-password').value !== $('confirm-new-password').value) {
      setMessage($('password-message'), 'كلمتا المرور غير متطابقتين.', true);
      $('confirm-new-password').focus();
      return;
    }

    const saveButton = $('password-save');
    setBusy(true, [saveButton]);
    setMessage($('password-message'), 'جارٍ تحديث كلمة المرور...');
    try {
      const { error } = await db.auth.updateUser({ password: $('new-password').value });
      if (error) throw error;
      event.currentTarget.reset();
      setMessage($('password-message'), 'تم تحديث كلمة المرور بنجاح.');
    } catch (error) {
      setMessage($('password-message'), `تعذّر تحديث كلمة المرور: ${error.message}`, true);
    } finally {
      setBusy(false, [saveButton]);
    }
  });

  $('logout').addEventListener('click', async () => {
    const button = $('logout');
    setBusy(true, [button]);
    try {
      const { error } = await db.auth.signOut();
      if (error) throw error;
      showUser(null);
      setMessage(message, 'تم تسجيل الخروج.');
    } catch (error) {
      setMessage($('profile-message'), `تعذّر تسجيل الخروج: ${error.message}`, true);
    } finally {
      setBusy(false, [button]);
    }
  });

  // طلباتي
  const ST = { new: 'جديد', confirmed: 'مؤكد', shipped: 'في الشحن', delivered: 'تم التسليم', cancelled: 'ملغي' };
  const loadMyOrders = async () => {
    const host = $('my-orders'); if (!host) return;
    const { data, error } = await db.from('orders').select('order_no,product_name,quantity,total,status,created_at').order('created_at', { ascending: false }).limit(20);
    const st = document.getElementById('st-orders'); if (st) st.textContent = error ? '–' : String((data || []).length);
    if (error || !data?.length) { host.innerHTML = error ? '' : '<div class="ac-empty"><i aria-hidden="true">🛍️</i><b>مفيش طلبات لسه</b><p class="note">أول ما تطلب من المتجر هتلاقيها هنا.</p><a class="btn primary" href="store.html">روح للمتجر</a></div>'; return; }
    host.innerHTML = `<div class="follow-box my-orders"><div class="follow-head"><span class="kicker">MY ORDERS</span><h3>طلباتي</h3></div>${data.map((o) => `<div class="my-order st-${o.status}"><div><b>#${o.order_no} · ${escapeHtml(o.product_name)} × ${o.quantity}</b><small>${new Date(o.created_at).toLocaleDateString('ar-EG-u-nu-latn', { day: 'numeric', month: 'long' })}${o.total != null ? ` · ${Number(o.total).toLocaleString('ar-EG-u-nu-latn')} ج.م` : ''}</small></div><span class="tag">${ST[o.status] || o.status}</span></div>`).join('')}</div>`;
  };
  const escapeHtml = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const loadStats = async (user) => {
    try {
      const [t, f] = await Promise.all([db.from('push_targets').select('id,kind'), db.from('push_follows').select('target_id').eq('user_id', user.id)]);
      if (t.error || f.error) return;
      const kinds = new Map((t.data || []).map((x) => [x.id, x.kind])); const mine = (f.data || []).map((x) => kinds.get(x.target_id));
      $('st-teams').textContent = String(mine.filter((k) => k === 'team').length); $('st-players').textContent = String(mine.filter((k) => k === 'player').length);
    } catch { /* اختياري */ }
  };
  db.auth.onAuthStateChange((_e, session) => { if (session?.user) setTimeout(() => { loadMyOrders(); loadStats(session.user); }, 0); });

  db.auth.getSession().then(({ data, error }) => {
    if (error) setMessage(message, `تعذّر التحقق من حالة الحساب: ${error.message}`, true);
    showUser(data?.session?.user || null);
    if (data?.session?.user) { loadMyOrders(); loadStats(data.session.user); }
  }).catch((error) => {
    setMessage(message, `تعذّر التحقق من حالة الحساب: ${error.message}`, true);
  });

  db.auth.onAuthStateChange((_event, session) => showUser(session?.user || null));
})();
