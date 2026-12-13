-- يلا رياضة — مصادر المباريات الإضافية (أي API) من لوحة التحكم.
-- شغّله مرة واحدة في Supabase > SQL Editor (آمن لو كررته، وبيحدّث النسخة القديمة).
-- الجدول مقفول بالكامل (RLS من غير سياسات): المفتاح بيتقرأ من الدالة sportsrc بس، ومش بيوصل للمتصفح أبدًا.
create table if not exists public.match_providers (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  kind text not null default 'custom',
  config jsonb,
  secret text not null,
  enabled boolean not null default false,
  sort_order int not null default 10,
  daily_limit int not null default 90,
  last_error text,
  last_error_at timestamptz,
  last_ok_at timestamptz,
  last_count int,
  created_at timestamptz not null default now()
);
alter table public.match_providers add column if not exists config jsonb;
alter table public.match_providers drop constraint if exists match_providers_kind_check;
alter table public.match_providers add constraint match_providers_kind_check check (kind in ('highlightly','highlightly_rapid','custom'));
alter table public.match_providers enable row level security;
revoke all on public.match_providers from anon, authenticated;
notify pgrst, 'reload schema';
