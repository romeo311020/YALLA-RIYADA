-- يلا رياضة — تشديد أمان الأدمن (v128). شغّله مرة واحدة في SQL Editor، آمن لو أعدته. مش بيمسح أي بيانات.

-- 1) مستخدم عادي ما يقدرش ينشئ صف بروفايل لنفسه بدور غير 'user'
drop policy if exists "users insert own profile" on public.profiles;
create policy "users insert own profile" on public.profiles
  for insert to authenticated
  with check (id = (select auth.uid()) and role = 'user');

-- 2) تأكيد إن trigger حماية الحقول موجود (بيمنع تغيير role/email/id لغير الأدمن)
do $$ begin
  if not exists (select 1 from pg_trigger where tgname = 'protect_profile_admin_fields') then
    raise notice 'تحذير: trigger protect_profile_admin_fields مش موجود — شغّل supabase-profile-phone.sql الأول.';
  end if;
end $$;

-- 3) تدقيق (قراءة فقط): جداول public بدون RLS — المفروض النتيجة فاضية
select c.relname as table_without_rls
from pg_class c join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public' and c.relkind = 'r' and not c.relrowsecurity
order by 1;

-- 4) تدقيق (قراءة فقط): مين الأدمن والمحرّرين حاليًا — راجع القايمة بنفسك
select email, role from public.profiles where role in ('admin','editor') order by role, email;
