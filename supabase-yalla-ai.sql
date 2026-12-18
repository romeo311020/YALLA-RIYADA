-- يلا رياضة — YALLA AI: قاعدة البيانات (آمنة لإعادة التشغيل، ومش بتلمس أي جدول قديم)
-- شغّله مرة واحدة في Supabase → SQL Editor. مفيش DROP لأي بيانات موجودة.

create extension if not exists pgcrypto;

-- ============ 1) المزودون والموديلات (الإدارة فقط؛ المفاتيح في جدول مقفول) ============
create table if not exists public.ai_providers (
  id uuid primary key default gen_random_uuid(),
  kind text not null unique check (kind in ('gemini','openrouter','zai','cloudflare','sambanova','nvidia')),
  name text not null,
  base_url text,
  account_id text,                       -- Cloudflare فقط
  enabled boolean not null default false,
  status text not null default 'unknown', -- unknown | ok | error
  last_error text,
  last_tested_at timestamptz,
  created_at timestamptz not null default now()
);

-- المفاتيح: RLS مفعّل من غير أي policy = لا أحد من المتصفح يقرأ أو يكتب. الدالة (service role) بس.
create table if not exists public.ai_provider_secrets (
  provider_id uuid primary key references public.ai_providers(id) on delete cascade,
  secret text not null,
  updated_at timestamptz not null default now()
);
alter table public.ai_provider_secrets enable row level security;
revoke all on public.ai_provider_secrets from anon, authenticated;

create table if not exists public.ai_models (
  id uuid primary key default gen_random_uuid(),
  provider_id uuid not null references public.ai_providers(id) on delete cascade,
  model_id text not null,                -- المعرّف الحقيقي عند المزود
  label text not null,                   -- الاسم الظاهر للمستخدم
  vision boolean not null default false,
  streaming boolean not null default true,
  tools boolean not null default false,
  ctx integer,
  enabled boolean not null default false,
  is_default boolean not null default false,
  is_fallback boolean not null default false,
  is_vision boolean not null default false,
  sort integer not null default 100,
  status text not null default 'unknown',
  last_error text,
  last_tested_at timestamptz,
  created_at timestamptz not null default now(),
  unique (provider_id, model_id)
);
create unique index if not exists ai_models_one_default on public.ai_models (is_default) where is_default;
create unique index if not exists ai_models_one_fallback on public.ai_models (is_fallback) where is_fallback;
create unique index if not exists ai_models_one_vision on public.ai_models (is_vision) where is_vision;
create index if not exists ai_models_enabled on public.ai_models (enabled, sort);

-- ============ 2) المحادثات (ملك المستخدم) ============
create table if not exists public.ai_conversations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null default 'محادثة جديدة',
  model_id uuid references public.ai_models(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists ai_conv_user on public.ai_conversations (user_id, updated_at desc);

create table if not exists public.ai_messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.ai_conversations(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null check (role in ('user','assistant')),
  content text not null default '',
  meta jsonb not null default '{}'::jsonb,   -- مباريات/روابط/مصادر/اسم الموديل والمزود
  model_label text,
  provider_kind text,
  created_at timestamptz not null default now()
);
create index if not exists ai_msg_conv on public.ai_messages (conversation_id, created_at);
create index if not exists ai_msg_user on public.ai_messages (user_id);

create table if not exists public.ai_attachments (
  id uuid primary key default gen_random_uuid(),
  message_id uuid references public.ai_messages(id) on delete cascade,
  conversation_id uuid not null references public.ai_conversations(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  path text not null,                         -- داخل bucket ai-attachments: {uid}/{conv}/{file}
  name text not null,
  mime text not null,
  size integer not null default 0,
  kind text not null check (kind in ('image','file')),
  created_at timestamptz not null default now()
);
create index if not exists ai_att_msg on public.ai_attachments (message_id);
create index if not exists ai_att_conv on public.ai_attachments (conversation_id);

-- ============ 3) الاستخدام والسجلات ============
create table if not exists public.ai_usage_logs (
  id bigint generated always as identity primary key,
  user_id uuid references auth.users(id) on delete set null,
  provider_kind text,
  model text,
  ok boolean not null default true,
  status integer,
  error text,                                  -- رسالة مختصرة؛ مفيش مفاتيح ولا محتوى رسائل
  latency_ms integer,
  prompt_tokens integer,
  completion_tokens integer,
  fallback boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists ai_usage_created on public.ai_usage_logs (created_at desc);
create index if not exists ai_usage_provider on public.ai_usage_logs (provider_kind, created_at desc);

-- ============ 4) الإعدادات (قراءة عامة، كتابة للأدمن) ============
create table if not exists public.ai_settings (
  key text primary key,
  value jsonb not null default 'null'::jsonb,
  updated_at timestamptz not null default now()
);
insert into public.ai_settings (key, value) values
  ('enabled', 'true'::jsonb),
  ('welcome', '["أهلًا بيك في YALLA AI","اسأل عن أي مباراة أو لاعب أو بطولة","جاهز أحلل لك أي مباراة"]'::jsonb),
  ('suggestions', '[{"t":"مباريات اليوم","q":"إيه أهم مباريات النهارده؟"},{"t":"ترتيب الدوري","q":"اعرض ترتيب الدوري الإنجليزي"},{"t":"الهدافون","q":"مين هدافو الدوري الإسباني؟"},{"t":"مقارنة لاعبين","q":"قارن بين صلاح وهالاند"},{"t":"تاريخ المواجهات","q":"تاريخ مواجهات الأهلي والزمالك"},{"t":"أخبار الانتقالات","q":"إيه آخر أخبار الانتقالات؟"}]'::jsonb),
  ('limits', '{"per_min":8,"per_day_user":80,"per_day_guest":15}'::jsonb),
  ('attachments', '{"enabled":true,"max_mb":6,"max_images":4}'::jsonb),
  ('context_messages', '16'::jsonb)
on conflict (key) do nothing;

-- ============ 5) الصلاحيات RLS ============
alter table public.ai_providers enable row level security;
alter table public.ai_models enable row level security;
alter table public.ai_conversations enable row level security;
alter table public.ai_messages enable row level security;
alter table public.ai_attachments enable row level security;
alter table public.ai_usage_logs enable row level security;
alter table public.ai_settings enable row level security;

-- المزودون/الموديلات: قراءة للأدمن فقط (الكتابة من دالة yalla-ai بصلاحية الخدمة)
drop policy if exists "ai admin read providers" on public.ai_providers;
create policy "ai admin read providers" on public.ai_providers for select to authenticated using (public.is_admin());
drop policy if exists "ai admin read models" on public.ai_models;
create policy "ai admin read models" on public.ai_models for select to authenticated using (public.is_admin());
drop policy if exists "ai admin read logs" on public.ai_usage_logs;
create policy "ai admin read logs" on public.ai_usage_logs for select to authenticated using (public.is_admin());

-- الإعدادات: الكل يقرأ (رسالة ترحيب/اقتراحات…)، الأدمن يعدّل
drop policy if exists "ai read settings" on public.ai_settings;
create policy "ai read settings" on public.ai_settings for select to anon, authenticated using (true);
drop policy if exists "ai admin write settings" on public.ai_settings;
create policy "ai admin write settings" on public.ai_settings for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- المحادثات: كل مستخدم يشوف ويعدّل ويحذف محادثاته بس
drop policy if exists "ai conv select own" on public.ai_conversations;
create policy "ai conv select own" on public.ai_conversations for select to authenticated using (user_id = (select auth.uid()));
drop policy if exists "ai conv insert own" on public.ai_conversations;
create policy "ai conv insert own" on public.ai_conversations for insert to authenticated with check (user_id = (select auth.uid()));
drop policy if exists "ai conv update own" on public.ai_conversations;
create policy "ai conv update own" on public.ai_conversations for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
drop policy if exists "ai conv delete own" on public.ai_conversations;
create policy "ai conv delete own" on public.ai_conversations for delete to authenticated using (user_id = (select auth.uid()));

-- الرسائل: قراءة وحذف لصاحبها. الإدخال بيتم من الدالة (بعد التحقق)، مش من المتصفح.
drop policy if exists "ai msg select own" on public.ai_messages;
create policy "ai msg select own" on public.ai_messages for select to authenticated using (user_id = (select auth.uid()));
drop policy if exists "ai msg delete own" on public.ai_messages;
create policy "ai msg delete own" on public.ai_messages for delete to authenticated using (user_id = (select auth.uid()));

drop policy if exists "ai att select own" on public.ai_attachments;
create policy "ai att select own" on public.ai_attachments for select to authenticated using (user_id = (select auth.uid()));
drop policy if exists "ai att delete own" on public.ai_attachments;
create policy "ai att delete own" on public.ai_attachments for delete to authenticated using (user_id = (select auth.uid()));

-- ============ 6) البحث في المحادثات (RLS شغال: security invoker) ============
create or replace function public.ai_search_conversations(q text)
returns setof public.ai_conversations
language sql stable security invoker set search_path = public
as $$
  select c.* from public.ai_conversations c
  where c.user_id = (select auth.uid())
    and length(coalesce(trim(q), '')) >= 2
    and (c.title ilike '%' || replace(replace(trim(q), '%', ''), '_', '') || '%'
         or exists (select 1 from public.ai_messages m where m.conversation_id = c.id
                    and m.content ilike '%' || replace(replace(trim(q), '%', ''), '_', '') || '%'))
  order by c.updated_at desc limit 40;
$$;
grant execute on function public.ai_search_conversations(text) to authenticated;

-- ============ 7) تخزين المرفقات (خاص؛ كل مستخدم في مجلده) ============
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('ai-attachments', 'ai-attachments', false, 8388608,
  array['image/jpeg','image/png','image/webp','text/plain','text/csv','text/markdown','application/pdf'])
on conflict (id) do update set public = false, file_size_limit = 8388608,
  allowed_mime_types = array['image/jpeg','image/png','image/webp','text/plain','text/csv','text/markdown','application/pdf'];

drop policy if exists "ai att upload own folder" on storage.objects;
create policy "ai att upload own folder" on storage.objects for insert to authenticated
  with check (bucket_id = 'ai-attachments' and (storage.foldername(name))[1] = (select auth.uid())::text);
drop policy if exists "ai att read own folder" on storage.objects;
create policy "ai att read own folder" on storage.objects for select to authenticated
  using (bucket_id = 'ai-attachments' and (storage.foldername(name))[1] = (select auth.uid())::text);
drop policy if exists "ai att delete own folder" on storage.objects;
create policy "ai att delete own folder" on storage.objects for delete to authenticated
  using (bucket_id = 'ai-attachments' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- ============ 8) المزودون الستة (صفوف فاضية ومعطّلة — المفاتيح من لوحة التحكم) ============
insert into public.ai_providers (kind, name, base_url) values
  ('gemini', 'Google Gemini', 'https://generativelanguage.googleapis.com/v1beta'),
  ('openrouter', 'OpenRouter', 'https://openrouter.ai/api/v1'),
  ('zai', 'Z.AI — GLM', 'https://api.z.ai/api/paas/v4'),
  ('cloudflare', 'Cloudflare Workers AI', 'https://api.cloudflare.com/client/v4'),
  ('sambanova', 'SambaNova Cloud', 'https://api.sambanova.ai/v1'),
  ('nvidia', 'NVIDIA NIM', 'https://integrate.api.nvidia.com/v1')
on conflict (kind) do nothing;
