-- يلا رياضة — نظام أولويات المباريات حسب اهتمامات الجمهور المصري (v131)
-- شغّله مرة واحدة في SQL Editor. آمن لو أعدته (مش بيمسح ولا بيعدّل بياناتك). مش بيمس جداول المباريات ولا المصادر.
-- ملاحظة: الموقع بيفضل زي ما هو (بيعرض كل المباريات) لحد ما يتشغّل الملف ده، لأن النظام الجديد بيشتغل فقط لو صف الإعدادات interest_settings موجود.

create table if not exists public.interest_teams (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9-]{2,60}$'),
  name_ar text not null check (char_length(name_ar) between 1 and 80),
  name_en text not null check (char_length(name_en) between 1 and 80),
  kind text not null default 'club' check (kind in ('club','national')),
  region text not null default 'world' check (region in ('egypt','world')),
  tier smallint not null default 3 check (tier between 1 and 4),   -- 1 أعلى أولوية
  sort int not null default 100,
  active boolean not null default true,
  aliases text[] not null default '{}',
  exclude text[] not null default '{}',   -- كلمات لو ظهرت في اسم البطولة/الدولة نتجاهل المطابقة (فرق بنفس الاسم في دول تانية)
  ids jsonb not null default '{}'::jsonb, -- معرّفات الفريق عند المصادر: {"sportapi": 123}
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table if not exists public.interest_competitions (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9-]{2,60}$'),
  name_ar text not null check (char_length(name_ar) between 1 and 80),
  name_en text not null check (char_length(name_en) between 1 and 80),
  kind text not null default 'league' check (kind in ('league','cup','international')),
  country text,
  tier smallint not null default 3 check (tier between 1 and 4),
  sort int not null default 100,
  active boolean not null default true,
  aliases text[] not null default '{}',
  exclude text[] not null default '{}',
  countries text[] not null default '{}', -- لو متحدد: الدولة لازم تطابق واحدة منهم (لو الدولة معروفة)
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.interest_teams enable row level security;
alter table public.interest_competitions enable row level security;
drop policy if exists "interest_teams read" on public.interest_teams;
create policy "interest_teams read" on public.interest_teams for select to anon, authenticated using (true);
drop policy if exists "interest_teams admin write" on public.interest_teams;
create policy "interest_teams admin write" on public.interest_teams for all to authenticated using (public.is_admin()) with check (public.is_admin());
drop policy if exists "interest_comps read" on public.interest_competitions;
create policy "interest_comps read" on public.interest_competitions for select to anon, authenticated using (true);
drop policy if exists "interest_comps admin write" on public.interest_competitions;
create policy "interest_comps admin write" on public.interest_competitions for all to authenticated using (public.is_admin()) with check (public.is_admin());
grant select on public.interest_teams, public.interest_competitions to anon;
grant select, insert, update, delete on public.interest_teams, public.interest_competitions to authenticated;

-- الأندية والمنتخبات (من قايمتك). معرّفات الفرق (ids) فاضية — بتتعبّى من لوحة التحكم بزرار «مزامنة المعرّفات».
insert into public.interest_teams (slug,name_ar,name_en,kind,region,tier,sort,aliases,exclude) values
  ('al-ahly','الأهلي','Al Ahly','club','egypt',1,1,array['Al Ahly SC','Al-Ahly','Al Ahly Cairo','Ahly','الأهلي','النادي الأهلي']::text[],array['libya','benghazi','tripoli','saudi','sudan','jeddah']::text[]),
  ('zamalek','الزمالك','Zamalek','club','egypt',1,2,array['Zamalek SC','Al Zamalek','الزمالك','نادي الزمالك']::text[],array['sudan']::text[]),
  ('pyramids','بيراميدز','Pyramids FC','club','egypt',2,3,array['Pyramids','Pyramids FC','بيراميدز']::text[],'{}'::text[]),
  ('al-masry','المصري البورسعيدي','Al Masry','club','egypt',3,4,array['Al Masry SC','Al-Masry','Masry','المصري','المصري البورسعيدي','النادي المصري']::text[],array['libya']::text[]),
  ('ismaily','الإسماعيلي','Ismaily','club','egypt',3,5,array['Ismaily SC','Ismaily','الإسماعيلي','الاسماعيلي']::text[],'{}'::text[]),
  ('ittihad-alex','الاتحاد السكندري','Al Ittihad Alexandria','club','egypt',3,6,array['Al Ittihad Alexandria','Ittihad Alexandria','Ittihad Alex','Al Ittihad Alexandria Club','الاتحاد السكندري','اتحاد الإسكندرية']::text[],'{}'::text[]),
  ('modern-sport','مودرن سبورت','Modern Sport','club','egypt',3,7,array['Modern Sport FC','Modern Sport','Modern Future','Future FC','مودرن سبورت','مودرن فيوتشر','فيوتشر']::text[],'{}'::text[]),
  ('enppi','إنبي','ENPPI','club','egypt',3,8,array['ENPPI','ENPPI Club','Enppi SC','إنبي','انبي']::text[],'{}'::text[]),
  ('ceramica-cleopatra','سيراميكا كليوباترا','Ceramica Cleopatra','club','egypt',3,9,array['Ceramica Cleopatra','Ceramica Cleopatra FC','Cleopatra FC','سيراميكا كليوباترا','سيراميكا']::text[],'{}'::text[]),
  ('national-bank-egypt','البنك الأهلي','National Bank of Egypt','club','egypt',3,10,array['National Bank of Egypt','National Bank of Egypt SC','NBE','Bank Al Ahly','البنك الأهلي']::text[],'{}'::text[]),
  ('real-madrid','ريال مدريد','Real Madrid','club','world',2,20,array['Real Madrid','Real Madrid CF','ريال مدريد']::text[],'{}'::text[]),
  ('barcelona','برشلونة','Barcelona','club','world',2,21,array['Barcelona','FC Barcelona','Barca','برشلونة']::text[],array['ecuador','liga pro','guayas']::text[]),
  ('liverpool','ليفربول','Liverpool','club','world',2,22,array['Liverpool','Liverpool FC','ليفربول']::text[],array['uruguay','apertura','clausura','intermedia']::text[]),
  ('man-city','مانشستر سيتي','Manchester City','club','world',2,23,array['Manchester City','Man City','مانشستر سيتي']::text[],'{}'::text[]),
  ('man-united','مانشستر يونايتد','Manchester United','club','world',2,24,array['Manchester United','Man United','Man Utd','مانشستر يونايتد']::text[],'{}'::text[]),
  ('arsenal','أرسنال','Arsenal','club','world',2,25,array['Arsenal','Arsenal FC','أرسنال','ارسنال']::text[],array['argentina']::text[]),
  ('chelsea','تشيلسي','Chelsea','club','world',2,26,array['Chelsea','Chelsea FC','تشيلسي']::text[],'{}'::text[]),
  ('bayern','بايرن ميونخ','Bayern Munich','club','world',2,27,array['Bayern Munich','Bayern Munchen','FC Bayern Munchen','FC Bayern Munich','Bayern','بايرن ميونخ','بايرن ميونيخ']::text[],'{}'::text[]),
  ('psg','باريس سان جيرمان','Paris Saint-Germain','club','world',2,28,array['Paris Saint-Germain','Paris Saint Germain','Paris SG','PSG','باريس سان جيرمان']::text[],'{}'::text[]),
  ('inter','إنتر ميلان','Inter Milan','club','world',3,29,array['Inter Milan','Internazionale','FC Internazionale','Inter','إنتر ميلان','انتر ميلان']::text[],array['brazil','limeira','miami']::text[]),
  ('ac-milan','ميلان','AC Milan','club','world',3,30,array['AC Milan','Milan','ميلان']::text[],'{}'::text[]),
  ('juventus','يوفنتوس','Juventus','club','world',3,31,array['Juventus','Juventus FC','يوفنتوس']::text[],array['brazil','sao paulo']::text[]),
  ('atletico','أتلتيكو مدريد','Atletico Madrid','club','world',3,32,array['Atletico Madrid','Atletico de Madrid','Atlético Madrid','Atletico','أتلتيكو مدريد','اتلتيكو مدريد']::text[],'{}'::text[]),
  ('tottenham','توتنهام','Tottenham','club','world',3,33,array['Tottenham','Tottenham Hotspur','Spurs','توتنهام']::text[],'{}'::text[]),
  ('dortmund','بوروسيا دورتموند','Borussia Dortmund','club','world',3,34,array['Borussia Dortmund','Dortmund','BVB','بوروسيا دورتموند','دورتموند']::text[],'{}'::text[]),
  ('napoli','نابولي','Napoli','club','world',3,35,array['Napoli','SSC Napoli','نابولي']::text[],'{}'::text[]),
  ('benfica','بنفيكا','Benfica','club','world',3,36,array['Benfica','SL Benfica','بنفيكا']::text[],array['angola','luanda']::text[]),
  ('ajax','أياكس','Ajax','club','world',3,37,array['Ajax','AFC Ajax','Ajax Amsterdam','أياكس']::text[],array['south africa','cape town']::text[]),
  ('galatasaray','غلطة سراي','Galatasaray','club','world',3,38,array['Galatasaray','Galatasaray SK','غلطة سراي','جالطه سراي']::text[],'{}'::text[]),
  ('al-nassr','النصر','Al Nassr','club','world',3,39,array['Al Nassr','Al-Nassr','Al Nassr FC','النصر السعودي','النصر']::text[],array['libya','benghazi']::text[]),
  ('al-hilal','الهلال','Al Hilal','club','world',3,40,array['Al Hilal','Al-Hilal','Al Hilal SFC','Al Hilal Riyadh','الهلال السعودي','الهلال']::text[],array['sudan','omdurman','khartoum']::text[]),
  ('inter-miami','إنتر ميامي','Inter Miami','club','world',3,41,array['Inter Miami','Inter Miami CF','إنتر ميامي']::text[],'{}'::text[]),
  ('egypt','منتخب مصر','Egypt','national','egypt',1,50,array['Egypt','Egypt National Team','منتخب مصر','المنتخب المصري','الفراعنة']::text[],'{}'::text[]),
  ('brazil','منتخب البرازيل','Brazil','national','world',2,51,array['Brazil','منتخب البرازيل','البرازيل']::text[],'{}'::text[]),
  ('argentina','منتخب الأرجنتين','Argentina','national','world',2,52,array['Argentina','منتخب الأرجنتين','الأرجنتين']::text[],'{}'::text[]),
  ('portugal','منتخب البرتغال','Portugal','national','world',2,53,array['Portugal','منتخب البرتغال','البرتغال']::text[],'{}'::text[]),
  ('france','منتخب فرنسا','France','national','world',2,54,array['France','منتخب فرنسا','فرنسا']::text[],'{}'::text[]),
  ('spain','منتخب إسبانيا','Spain','national','world',2,55,array['Spain','منتخب إسبانيا','منتخب اسبانيا','إسبانيا']::text[],'{}'::text[]),
  ('germany','منتخب ألمانيا','Germany','national','world',2,56,array['Germany','منتخب ألمانيا','ألمانيا']::text[],'{}'::text[]),
  ('morocco','منتخب المغرب','Morocco','national','world',2,57,array['Morocco','منتخب المغرب','المغرب']::text[],'{}'::text[]),
  ('saudi-arabia','منتخب السعودية','Saudi Arabia','national','world',3,58,array['Saudi Arabia','Saudi National Team','منتخب السعودية','السعودية']::text[],'{}'::text[]),
  ('england','منتخب إنجلترا','England','national','world',2,59,array['England','منتخب إنجلترا','منتخب انجلترا','إنجلترا']::text[],'{}'::text[]),
  ('italy','منتخب إيطاليا','Italy','national','world',3,60,array['Italy','منتخب إيطاليا','منتخب ايطاليا','إيطاليا']::text[],'{}'::text[]),
  ('netherlands','منتخب هولندا','Netherlands','national','world',3,61,array['Netherlands','Holland','منتخب هولندا','هولندا']::text[],'{}'::text[])
on conflict (slug) do nothing;

insert into public.interest_competitions (slug,name_ar,name_en,kind,country,tier,sort,aliases,exclude,countries) values
  ('egyptian-premier-league','الدوري المصري الممتاز','Egyptian Premier League','league','egypt',1,1,array['Egyptian Premier League','Egypt Premier League','Premier League Egypt','Premier League','الدوري المصري']::text[],array['women','u21','u19','cup']::text[],array['egypt']::text[]),
  ('caf-champions-league','دوري أبطال أفريقيا','CAF Champions League','cup',null,1,2,array['CAF Champions League','African Champions League','دوري أبطال أفريقيا']::text[],array['women']::text[],'{}'::text[]),
  ('uefa-champions-league','دوري أبطال أوروبا','UEFA Champions League','cup',null,1,3,array['UEFA Champions League','Champions League','دوري أبطال أوروبا']::text[],array['caf','afc','concacaf','women','africa','asia','arab','oceania','conmebol','youth','u19','u21']::text[],'{}'::text[]),
  ('fifa-world-cup','كأس العالم','FIFA World Cup','international',null,1,4,array['FIFA World Cup','World Cup','كأس العالم']::text[],array['women','u17','u20','u21','club','beach','futsal','youth']::text[],'{}'::text[]),
  ('africa-cup-of-nations','كأس الأمم الأفريقية','Africa Cup of Nations','international',null,1,5,array['Africa Cup of Nations','Cup of Nations','AFCON','كأس الأمم الأفريقية']::text[],array['women','u17','u20','u23','youth','qualif']::text[],'{}'::text[]),
  ('english-premier-league','الدوري الإنجليزي الممتاز','English Premier League','league','england',2,6,array['English Premier League','Premier League England','Premier League','الدوري الإنجليزي']::text[],array['women','u21','u18','u23','cup','egypt','saudi','qatar','ghana','nigeria']::text[],array['england','united kingdom']::text[]),
  ('la-liga','الدوري الإسباني','Spanish La Liga','league','spain',2,7,array['La Liga','LaLiga','Spanish La Liga','الدوري الإسباني']::text[],array['women','la liga 2','laliga 2','segunda','hypermotion','primera rfef','u19']::text[],array['spain']::text[]),
  ('arab-cup','كأس العرب','Arab Cup','international',null,2,8,array['Arab Cup','FIFA Arab Cup','كأس العرب']::text[],array['women','u17','u20','u23','youth']::text[],'{}'::text[]),
  ('saudi-pro-league','الدوري السعودي','Saudi Pro League','league','saudi arabia',3,9,array['Saudi Pro League','Saudi Professional League','Roshn Saudi League','دوري روشن','الدوري السعودي']::text[],array['women','division 1','first division','u21','u19']::text[],array['saudi']::text[]),
  ('serie-a','الدوري الإيطالي','Italian Serie A','league','italy',3,10,array['Serie A','الدوري الإيطالي']::text[],array['women','serie b','serie c','primavera','brazil']::text[],array['italy']::text[]),
  ('bundesliga','الدوري الألماني','German Bundesliga','league','germany',3,11,array['Bundesliga','German Bundesliga','الدوري الألماني']::text[],array['2. bundesliga','women','austria','3. liga','u19']::text[],array['germany']::text[]),
  ('ligue-1','الدوري الفرنسي','French Ligue 1','league','france',3,12,array['Ligue 1','French Ligue 1','الدوري الفرنسي']::text[],array['women','ligue 2','u19','ivory','ivoire','senegal','tunisia','morocco','cameroon']::text[],array['france']::text[])
on conflict (slug) do nothing;

-- الإعدادات العامة (صف site_settings). وجوده هو اللي بيشغّل النظام في صفحة المباريات.
--   mode: smart (ذكي: أولوية + باقي المباريات في قسم «مباريات أخرى») | all (كل المباريات بترتيب الأولوية)
--   others: collapsed (قسم مطوي) | hidden (مخفي — لسه بيظهر لو اخترت بطولة أو بحثت) | show (مفتوح)
insert into public.site_settings (key, value) values ('interest_settings', '{"mode":"smart","others":"collapsed","finals":true,"derbies":true,"international":true,"egypt_league":true,"derby_pairs":[["Boca Juniors","River Plate"],["Celtic","Rangers"],["Roma","Lazio"],["Sevilla","Real Betis"],["Olympiacos","Panathinaikos"],["Fenerbahce","Galatasaray"],["Esperance","Club Africain"],["Wydad","Raja"],["Orlando Pirates","Kaizer Chiefs"],["Al Hilal","Al Nassr"],["Al Ahly","Zamalek"],["Real Madrid","Barcelona"],["Manchester United","Manchester City"],["Liverpool","Everton"],["Arsenal","Tottenham"],["Inter Milan","AC Milan"],["Real Madrid","Atletico Madrid"],["Borussia Dortmund","Schalke 04"],["Paris Saint-Germain","Marseille"]]}'::jsonb)
on conflict (key) do nothing;
