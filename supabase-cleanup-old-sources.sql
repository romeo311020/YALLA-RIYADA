-- يلا رياضة — تنظيف المصادر القديمة (شغّله يدويًا في Supabase → SQL Editor بعد ما تتأكد إن SportAPI.ai و SportSRC شغّالين).
-- لا يلمس: المقالات، المباريات اليدوية، التوقعات، المستخدمين، الروابط، حساب الأدمن.
-- 1) نسخة احتياطية أولًا
create table if not exists public._backup_match_providers as select * from public.match_providers;
create table if not exists public._backup_api_keys as select * from public.api_keys;
-- 2) حذف مصادر المباريات الإضافية (Highlightly / مخصّص / football-data)
drop table if exists public.match_providers;
-- 3) حذف مفاتيح المصادر القديمة من لوحة المفاتيح (الأسرار في Edge Functions → Secrets تُحذف يدويًا: GNEWS_API_KEY, API_FOOTBALL_KEY, FOOTBALL_DATA_KEY, SPORTSTATS_KEY)
delete from public.api_keys where slot not in ('sportsrc', 'sportapi', 'gemini');
-- 4) كاش المصدر القديم
delete from public.api_cache where key not like 'fx3:%';
-- 5) إعدادات قديمة
delete from public.site_settings where key in ('fixtures_primary');
