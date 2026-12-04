-- يلا رياضة — التحكم في الأخبار: تثبيت + خبر مميز + جدولة النشر
-- شغّله مرة واحدة في Supabase > SQL Editor (آمن لو أعدت تشغيله). محتاج supabase-news-upgrade.sql و supabase-editor-role.sql متشغّلين قبله.
alter table public.news add column if not exists is_pinned boolean not null default false;
alter table public.news add column if not exists is_featured boolean not null default false;
alter table public.news add column if not exists publish_at timestamptz;

-- الزائر يشوف بس الأخبار المنشورة اللي ميعاد نشرها جه. المحرر/المسؤول يشوف الكل (بما فيها المجدولة).
drop policy if exists "public read published news" on public.news;
create policy "public read published news" on public.news for select to anon, authenticated
  using ((is_published and (publish_at is null or publish_at <= now())) or public.is_editor());

create or replace function public.news_view(p_id uuid) returns void language sql security definer set search_path = public as $$
  update public.news set views = views + 1 where id = p_id and is_published and (publish_at is null or publish_at <= now());
$$;
notify pgrst, 'reload schema';
