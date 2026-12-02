-- شريط الأخبار العاجلة (يظهر أعلى كل صفحات الموقع) — الكتابة للمسؤول فقط
create table if not exists public.news_ticker (
  id uuid primary key default gen_random_uuid(),
  text text not null check (char_length(text) between 3 and 200),
  link text not null default '' check (link = '' or link ~ '^(https://|[a-z0-9_./?=&#%-]+$)'),
  is_active boolean not null default true,
  sort_order int not null default 0,
  created_at timestamptz not null default now()
);
alter table public.news_ticker enable row level security;
drop policy if exists "ticker read" on public.news_ticker;
create policy "ticker read" on public.news_ticker for select to anon, authenticated using (is_active or public.is_admin());
drop policy if exists "ticker admin write" on public.news_ticker;
create policy "ticker admin write" on public.news_ticker for all to authenticated using (public.is_admin()) with check (public.is_admin());
grant select on public.news_ticker to anon;
grant select, insert, update, delete on public.news_ticker to authenticated;
