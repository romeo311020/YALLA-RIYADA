-- يلا رياضة — صفحة الأفلام (فيلم للأعضاء المسجّلين فقط). شغّله مرة واحدة في Supabase > SQL Editor (آمن لو أعدت تشغيله).
-- يتطلب: supabase-admin-upgrade.sql (دالة is_admin).

create table if not exists public.movies (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9-]{2,60}$'),
  title text not null check (char_length(title) between 1 and 160),
  tagline text not null default '' check (char_length(tagline) <= 200),
  description text not null default '' check (char_length(description) <= 4000),
  year int check (year between 1900 and 2100),
  duration_min int check (duration_min between 1 and 600),
  genre text not null default '' check (char_length(genre) <= 120),
  age_rating text not null default '' check (char_length(age_rating) <= 12),
  poster_url text not null default '' check (poster_url = '' or poster_url ~* '^https://'),
  backdrop_url text not null default '' check (backdrop_url = '' or backdrop_url ~* '^https://'),
  embed_html text not null default '' check (char_length(embed_html) <= 4000),   -- كود المشغّل (iframe) — للمسجّلين فقط
  is_published boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.movies enable row level security;
drop policy if exists "movies read" on public.movies;
create policy "movies read" on public.movies for select to anon, authenticated using (is_published or public.is_admin());
drop policy if exists "movies admin write" on public.movies;
create policy "movies admin write" on public.movies for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- الزائر يقرأ كل الأعمدة ما عدا embed_html (كود المشغّل). المسجّل يقرأ الكل.
revoke all on public.movies from anon, authenticated;
grant select (id, slug, title, tagline, description, year, duration_min, genre, age_rating, poster_url, backdrop_url, is_published, created_at, updated_at) on public.movies to anon;
grant select, insert, update, delete on public.movies to authenticated;

create or replace function public.movies_touch() returns trigger language plpgsql as $$
begin new.updated_at := now(); return new; end $$;
drop trigger if exists movies_touch on public.movies;
create trigger movies_touch before update on public.movies for each row execute function public.movies_touch();


-- ===== v146: عدّة سيرفرات لكل فيلم =====
-- [{"name":"سيرفر 1","src":"https://..."}, ...]  — المسجّل فقط يقرأه (الزائر مالوش صلاحية على العمود ده)
alter table public.movies add column if not exists servers jsonb not null default '[]'::jsonb;
alter table public.movies drop constraint if exists movies_servers_chk;
alter table public.movies add constraint movies_servers_chk check (jsonb_typeof(servers) = 'array' and jsonb_array_length(servers) <= 8);

-- ===== v147: رابط تحميل الفيلم (للمسجّلين فقط — الزائر مالوش صلاحية على العمود ده) =====
alter table public.movies add column if not exists download_url text not null default '';
