-- يلا رياضة — مصدرا التشكيلات والأحداث: PitchAPI (أساسي) و GOAL API (احتياطي)
-- شغّله مرة واحدة في Supabase > SQL Editor. آمن لو أعدت تشغيله. لا يلمس أي جدول موجود.
-- كل الجداول مقفولة تمامًا عن المتصفح (لا سياسات)؛ الوصول من دالة sports-data فقط (service role).

-- 1) مفاتيح المزوّدين (لا ترجع للمتصفح أبدًا)
create table if not exists public.detail_provider_secrets (
  provider text primary key check (provider in ('pitchapi','goalapi')),
  secret text not null,
  updated_at timestamptz not null default now()
);

-- 2) حالة الاتصال: آخر نجاح / آخر خطأ / آخر اختبار
create table if not exists public.detail_source_status (
  provider text primary key check (provider in ('pitchapi','goalapi')),
  last_ok_at timestamptz,
  last_error text,
  last_error_at timestamptz,
  last_http int,
  last_test jsonb,
  updated_at timestamptz not null default now()
);

-- 3) ربط المباراة نفسها بمعرّفاتها عند كل مزوّد (يُحفظ عند أول ربط ناجح فلا نعيد البحث)
create table if not exists public.match_source_map (
  fixture_id bigint not null,
  provider text not null check (provider in ('pitchapi','goalapi')),
  ext_id text not null,
  home_ext text,
  away_ext text,
  confidence text,
  matched_at timestamptz not null default now(),
  primary key (fixture_id, provider)
);

-- 4) البيانات النهائية للمباراة بعد انتهائها (لا طلبات إضافية للمزوّد بعدها)
create table if not exists public.match_detail_store (
  fixture_id bigint not null,
  kind text not null check (kind in ('events','lineups')),
  provider text not null check (provider in ('pitchapi','goalapi')),
  payload jsonb not null,
  finalized boolean not null default false,
  updated_at timestamptz not null default now(),
  primary key (fixture_id, kind)
);

alter table public.detail_provider_secrets enable row level security;
alter table public.detail_source_status enable row level security;
alter table public.match_source_map enable row level security;
alter table public.match_detail_store enable row level security;
revoke all on public.detail_provider_secrets, public.detail_source_status, public.match_source_map, public.match_detail_store from anon, authenticated;

-- 5) الإعداد الافتراضي: المصدران موقوفان حتى تضيف المفتاح وتفعّلهما من اللوحة. PitchAPI أساسي و GOAL API احتياطي.
insert into public.site_settings (key, value)
values ('detail_sources', '{"pitchapi":{"enabled":false,"daily_limit":5000,"minute_limit":100,"flip_width":false},"goalapi":{"enabled":false,"daily_limit":500,"minute_limit":20,"flip_width":false},"primary":"pitchapi","fallback":"goalapi"}'::jsonb)
on conflict (key) do nothing;

-- فحص بعد التشغيل (اختياري): لازم يرجع 4 صفوف rowsecurity = true
select tablename, rowsecurity from pg_tables where schemaname='public' and tablename in ('detail_provider_secrets','detail_source_status','match_source_map','match_detail_store');
