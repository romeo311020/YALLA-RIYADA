// يلا رياضة — مصدر SportSRC (اختياري). للأدمن فقط حاليًا: حالة التشغيل + تشغيل/إيقاف + اختبار الاتصال.
// المفتاح سر في Supabase (SPORTSRC_KEY) ولا يصل للمتصفح أبدًا. الخاصية مقفولة افتراضيًا.
const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type', 'Access-Control-Allow-Methods': 'POST, OPTIONS' };
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...cors, 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' } });
// deno-lint-ignore no-explicit-any
type Any = any;
const BASE = 'https://api.sportsrc.org/v3/';
const ALLOWED = new Set(['account', 'matches', 'detail', 'sports']); // المجانية فقط في الاختبار

// أسماء البطولات والدول بالعربي (للقائمة الاحتياطية). المرتّب أولًا = الأشهر.
// ترتيب الأهمية = ترتيب السطر (الأقل أولًا). كل بطولة مش هنا بتنزل لآخر القائمة.
const LEAGUE_RULES: [RegExp | null, RegExp, string][] = [
  [/^egypt$/i, /premier/i, 'الدوري المصري الممتاز'], [null, /uefa champions league|^champions league$/i, 'دوري أبطال أوروبا'],
  [/^england$/i, /^premier league$/i, 'الدوري الإنجليزي الممتاز'], [/^spain$/i, /la ?liga(?! ?2)|primera divisi[oó]n$/i, 'الدوري الإسباني'],
  [/^italy$/i, /^serie a$/i, 'الدوري الإيطالي'], [/^germany$/i, /^bundesliga$/i, 'الدوري الألماني'], [/^france$/i, /^ligue 1$/i, 'الدوري الفرنسي'],
  [/^saudi/i, /^(saudi )?(pro(fessional)? league|premier league|roshn saudi league)$/i, 'الدوري السعودي'], [null, /caf champions|african champions/i, 'دوري أبطال أفريقيا'],
  [null, /europa league/i, 'الدوري الأوروبي'], [null, /conference league/i, 'دوري المؤتمر الأوروبي'], [null, /caf confederation|confederation cup/i, 'كأس الكونفدرالية الأفريقية'],
  [/^egypt$/i, /super/i, 'السوبر المصري'], [/^egypt$/i, /league cup/i, 'كأس الرابطة المصرية'], [/^egypt$/i, /^egypt cup$|^cup$/i, 'كأس مصر'],
  [null, /world cup/i, 'كأس العالم'], [null, /africa cup of nations|afcon/i, 'كأس أمم أفريقيا'], [null, /nations league/i, 'دوري الأمم'], [null, /euro(pean)? championship|^euro$/i, 'كأس الأمم الأوروبية'], [null, /copa america/i, 'كوبا أمريكا'],
  [/^england$/i, /fa cup/i, 'كأس الاتحاد الإنجليزي'], [/^england$/i, /league cup|carabao/i, 'كأس الرابطة الإنجليزية'], [/^spain$/i, /copa del rey/i, 'كأس ملك إسبانيا'], [/^italy$/i, /coppa italia/i, 'كأس إيطاليا'], [/^germany$/i, /dfb.?pokal/i, 'كأس ألمانيا'], [/^france$/i, /coupe de france/i, 'كأس فرنسا'],
  [/^portugal$/i, /primeira liga|liga portugal$/i, 'الدوري البرتغالي'], [/^netherlands$/i, /eredivisie/i, 'الدوري الهولندي'], [/^turkey$/i, /s[uü]per lig/i, 'الدوري التركي'], [/^belgium$/i, /pro league|first division a/i, 'الدوري البلجيكي'],
  [/^morocco$/i, /botola|pro/i, 'الدوري المغربي'], [/^tunisia$/i, /ligue 1|pro 1/i, 'الدوري التونسي'], [/^algeria$/i, /ligue 1|ligue professionnelle/i, 'الدوري الجزائري'],
  [/^brazil$/i, /s[eé]rie a|brasileir/i, 'الدوري البرازيلي'], [/^argentina$/i, /liga profesional|primera divisi[oó]n/i, 'الدوري الأرجنتيني'], [null, /libertadores/i, 'كوبا ليبرتادوريس'],
  [null, /club world cup/i, 'كأس العالم للأندية'], [null, /super cup/i, 'السوبر'], [null, /friendl/i, 'مباريات ودية'], [null, /afc champions/i, 'دوري أبطال آسيا'],
  [/^usa$|^united states$/i, /major league soccer|^mls$/i, 'الدوري الأمريكي'], [/^scotland$/i, /premiership/i, 'الدوري الاسكتلندي'], [/^qatar$/i, /stars league|qsl/i, 'دوري نجوم قطر'], [/^(uae|united arab emirates)$/i, /pro league/i, 'دوري الإمارات'],
];
const COUNTRY_AR: Record<string, string> = { Egypt: 'مصر', 'Saudi Arabia': 'السعودية', Morocco: 'المغرب', Tunisia: 'تونس', Algeria: 'الجزائر', England: 'إنجلترا', Spain: 'إسبانيا', Italy: 'إيطاليا', Germany: 'ألمانيا', France: 'فرنسا', Portugal: 'البرتغال', Netherlands: 'هولندا', Belgium: 'بلجيكا', Turkey: 'تركيا', Brazil: 'البرازيل', Argentina: 'الأرجنتين', USA: 'أمريكا', 'United States': 'أمريكا', Scotland: 'اسكتلندا', Greece: 'اليونان', Russia: 'روسيا', Ukraine: 'أوكرانيا', Qatar: 'قطر', UAE: 'الإمارات', 'United Arab Emirates': 'الإمارات', Jordan: 'الأردن', Iraq: 'العراق', Libya: 'ليبيا', Sudan: 'السودان', Kuwait: 'الكويت', Japan: 'اليابان', 'South Korea': 'كوريا الجنوبية', China: 'الصين', Mexico: 'المكسيك', Colombia: 'كولومبيا', Chile: 'تشيلي', Uruguay: 'أوروجواي', Switzerland: 'سويسرا', Austria: 'النمسا', Denmark: 'الدنمارك', Sweden: 'السويد', Norway: 'النرويج', Poland: 'بولندا', World: 'العالم', Europe: 'أوروبا', Africa: 'أفريقيا' };
// فرق مهمة: مباراتها تتقدّم حتى لو بطولتها مش في القائمة
const FAMOUS = /real madrid|barcelona|manchester (city|united)|liverpool|arsenal|chelsea|tottenham|bayern|dortmund|paris saint|psg|juventus|inter milan|internazionale|ac milan|napoli|atl[eé]tico madrid|al ahly|zamalek|pyramids|al[- ]hilal|al[- ]nassr|al[- ]ittihad|al[- ]ahli|الأهلي|الزمالك|ريال مدريد|برشلونة|ليفربول|بيراميدز/i;
// بطولات/فرق مش عايزينها: سيدات، شباب، احتياطي، درجات أدنى، هواة، بطولات وهمية
const JUNK_LEAGUE = /women|femin|femen|ladies|girls|\bwfc\b|nwsl|سيدات|\bu-?\d{2}\b|under[- ]?\d{2}|youth|junior|juvenil|reserve|primavera|academy|amateur|futsal|beach|e-?sports?|e-?football|virtual|simulated|cyber|\bsrl\b|\bregional\b|\bcopa federaci/i;
const LOWER_LEAGUE = /(division|divisi[oó]n|divis[aã]o|liga|league|serie)\s*(2|ii|two|b|c|3|iii|d)\b|\b(2|3)\.\s*(bundesliga|liga)|bundesliga 2|ligue 2|la ?liga ?2|segunda|championship|league (one|two|1|2)|national league|second|2nd|third|3rd|\bd2\b|\bd3\b|primera (b|nacional|rfef)|\bserie [bcd]\b|reserve|promotion|relegation play|lower|\bpro league 2\b/i;
const JUNK_TEAM = /\b(women|w|u-?\d{2}|ii|iii|b|reserves?|youth)\s*$|\(w\)|castilla|next gen|\bjong\b|\bres\.?$/i;
type Filt = { mode: string; hide: string[]; pin: string[] };
const leagueAr = (name: string, country: string): { label: string; rank: number } => {
  const i = LEAGUE_RULES.findIndex(([c, n]) => (!c || c.test(country)) && n.test(name));
  if (i >= 0) return { label: LEAGUE_RULES[i][2], rank: i };
  const c = COUNTRY_AR[country] ?? (country && !/^world$/i.test(country) ? country : '');
  return { label: c ? `${name} · ${c}` : name, rank: 1000 };
};
// تحويل العناصر الخام لقائمة الموقع + فلترة + ترتيب (نفس منطق الـ API الأساسي: الدوريات الكبرى والفرق المهمة أولًا)
type Raw = { name: string; country: string; logo: string | null; fx: Any };
const finalize = (raw: Raw[], f: Filt) => {
  const fixtures: Any[] = []; const lg = new Map<string, string>(); const rank = new Map<string, number>(); let dropped = 0;
  const low = (s: string) => s.toLowerCase();
  for (const it of raw) {
    const la = leagueAr(it.name, it.country);
    const fam = FAMOUS.test(`${it.fx.home_team} ${it.fx.away_team}`);
    const lname = `${it.name} ${it.country}`; const hidden = f.hide.some((h) => h && low(lname).includes(low(h)));
    const pinI = f.pin.findIndex((p) => p && low(lname).includes(low(p)));
    const junk = JUNK_LEAGUE.test(it.name) || JUNK_TEAM.test(String(it.fx.home_team).trim()) || JUNK_TEAM.test(String(it.fx.away_team).trim());
    const lower = la.rank >= 1000 && LOWER_LEAGUE.test(it.name) || /الدرجة الثانية/.test(la.label);
    const unknown = la.rank >= 1000;
    let drop = hidden;
    if (!drop && pinI < 0 && f.mode !== 'all') drop = junk || lower || (f.mode === 'major' && unknown && !fam);
    if (drop) { dropped++; continue; }
    let r = pinI >= 0 ? -100 + pinI : la.rank;
    if (unknown && pinI < 0) r = fam ? 600 : (junk || lower ? 2000 : 1000);
    const lkey = 'sr:' + it.name + '|' + it.country;
    lg.set(lkey, la.label); rank.set(lkey, Math.min(rank.get(lkey) ?? 9999, r));
    fixtures.push({ ...it.fx, league: it.name, league_key: lkey, league_label: la.label, league_logo: it.logo, _r: r - (fam ? 3 : 0) });
  }
  fixtures.sort((a, b) => a._r - b._r || String(a.kickoff).localeCompare(String(b.kickoff)));
  fixtures.forEach((x) => { delete x._r; });
  return { fixtures, leagues: [...lg].sort((a, b) => (rank.get(a[0]) ?? 9999) - (rank.get(b[0]) ?? 9999)).map(([k, l]) => ({ key: k, label: l })), dropped };
};
const hash = (s: string) => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0) % 900000000; };
// ===== محوّل عام: أي API بإعدادات (رابط + مكان المفتاح + مسارات الحقول) بدل كود لكل مصدر =====
type Cfg = { url: string; auth?: { in?: string; name?: string; prefix?: string }; headers?: Record<string, string>; list: string; group?: string; map: Record<string, string>; page?: { offset_param?: string; limit_param?: string; limit?: number; total?: string } };
const HLMAP = { id: 'id', home: 'homeTeam.name', away: 'awayTeam.name', home_logo: 'homeTeam.logo', away_logo: 'awayTeam.logo', league: 'league.name', country: 'league.country.name', league_logo: 'league.logo', kickoff: 'date', status: 'state.description', minute: 'state.clock', score: 'state.score.current' };
const PRESETS: Record<string, Cfg> = {
  highlightly: { url: 'https://soccer.highlightly.net/matches?date={date}&timezone=Africa/Cairo', auth: { in: 'header', name: 'x-rapidapi-key' }, list: 'data', map: HLMAP, page: { offset_param: 'offset', limit_param: 'limit', limit: 100, total: 'pagination.total' } },
  highlightly_rapid: { url: 'https://football-highlights-api.p.rapidapi.com/matches?date={date}&timezone=Africa/Cairo', auth: { in: 'header', name: 'x-rapidapi-key' }, headers: { 'x-rapidapi-host': 'football-highlights-api.p.rapidapi.com' }, list: 'data', map: HLMAP, page: { offset_param: 'offset', limit_param: 'limit', limit: 100, total: 'pagination.total' } },
};
const getPath = (o: Any, path: string): Any => {
  for (const alt of String(path || '').split('|')) {
    let cur = o; for (const k of alt.trim().split('.')) { if (cur == null || k === '') { cur = undefined; break; } cur = cur[k]; }
    if (cur != null && cur !== '') return cur;
  }
  return undefined;
};
const SHORT_LIVE = new Set(['1h', '2h', 'ht', 'et', 'bt', 'p', 'live', 'int', 'susp', 'in_play', 'paused', 'inprogress', 'in progress']);
const SHORT_DONE = new Set(['ft', 'aet', 'pen', 'finished', 'ended', 'full time', 'after extra time', 'after penalties', 'awarded']);
const SHORT_SCHED = new Set(['ns', 'tbd', 'timed', 'scheduled', 'not started', 'upcoming', 'notstarted']);
const mapStatus = (raw: Any): string => {
  const s = String(raw ?? '').trim().toLowerCase(); if (!s) return 'scheduled';
  if (SHORT_SCHED.has(s)) return 'scheduled'; if (SHORT_DONE.has(s)) return 'finished'; if (SHORT_LIVE.has(s)) return 'live';
  if (['pst', 'postponed', 'suspended'].includes(s) || /postpon/.test(s)) return 'postponed';
  if (['canc', 'abd', 'awd', 'wo', 'cancelled', 'canceled'].includes(s) || /cancel|abandon|walkover/.test(s)) return 'cancelled';
  if (/not started|scheduled|upcoming|to be|tbd/.test(s)) return 'scheduled';
  if (/finish|ended|full.?time|after/.test(s)) return 'finished';
  if (/half|live|progress|extra|penalt|break|first|second|^\d/.test(s)) return 'live';
  return 'scheduled';
};
const toIso = (v: Any): string | null => {
  if (v == null || v === '') return null; let n = Number(v);
  if (Number.isFinite(n) && String(v).trim() !== '') { if (n < 1e11) n *= 1000; const d = new Date(n); return Number.isNaN(d.getTime()) ? null : d.toISOString(); }
  const d = new Date(String(v)); return Number.isNaN(d.getTime()) ? null : d.toISOString();
};
const toScore = (v: Any): [number | null, number | null] => { if (v && typeof v === 'object') { const h = Number(v.home), a = Number(v.away); return Number.isFinite(h) && Number.isFinite(a) ? [h, a] : [null, null]; } const m = /(\d+)\s*[-:]\s*(\d+)/.exec(String(v ?? '')); return m ? [Number(m[1]), Number(m[2])] : [null, null]; };
const numOrNull = (v: Any): number | null => (v == null || v === '' || !Number.isFinite(Number(v)) ? null : Number(v));
const safeUrl = (raw: string): URL => {
  let u: URL; try { u = new URL(raw); } catch { throw new Error('الرابط مش صحيح'); }
  const h = u.hostname.toLowerCase();
  if (u.protocol !== 'https:') throw new Error('الرابط لازم يبدأ بـ https://');
  if (!h.includes('.') || /^\d+\.\d+\.\d+\.\d+$/.test(h) || h.includes(':') || /(^|\.)(localhost|local|internal|lan|home|corp)$/.test(h) || h.endsWith('.supabase.co') || h.endsWith('.supabase.in')) throw new Error('الرابط ده غير مسموح');
  return u;
};
const cleanCfg = (c: Any): Cfg => {
  if (!c || typeof c !== 'object') throw new Error('الإعدادات ناقصة');
  const str = (x: Any, n = 300) => String(x ?? '').trim().slice(0, n);
  const url = str(c.url, 600); safeUrl(url.replace(/\{(date|date_compact|key)\}/g, '1'));
  const map: Record<string, string> = {}; for (const k of ['id', 'home', 'away', 'home_logo', 'away_logo', 'league', 'country', 'league_logo', 'kickoff', 'status', 'minute', 'home_score', 'away_score', 'score']) { const v = str(c.map?.[k], 120); if (v) map[k] = v; }
  if (!map.home || !map.away) throw new Error('لازم تحدد مسار اسم الفريقين (home / away)');
  if (!c.list || !str(c.list, 120)) throw new Error('لازم تحدد مسار قائمة المباريات (list)');
  const headers: Record<string, string> = {}; for (const [k, v] of Object.entries(c.headers ?? {}).slice(0, 8)) { const kk = String(k).trim(), vv = String(v ?? '').trim(); if (/^[\w-]{1,60}$/.test(kk) && vv.length <= 200 && !/[\r\n]/.test(vv)) headers[kk] = vv; }
  const auth = { in: c.auth?.in === 'query' ? 'query' : 'header', name: str(c.auth?.name, 60) || 'x-api-key', prefix: str(c.auth?.prefix, 20) };
  if (!/^[\w-]{1,60}$/.test(auth.name)) throw new Error('اسم حقل المفتاح غلط');
  const page = c.page?.limit_param || c.page?.offset_param ? { offset_param: str(c.page.offset_param, 30), limit_param: str(c.page.limit_param, 30), limit: Math.max(10, Math.min(500, Number(c.page.limit) || 100)), total: str(c.page.total, 60) } : undefined;
  return { url, auth, headers, list: str(c.list, 120), group: str(c.group, 120) || undefined, map, page };
};
const providerCfg = (p: Any): Cfg => (p.kind === 'custom' ? cleanCfg(p.config) : PRESETS[p.kind]);
// تحويل ردّ أي مصدر لنفس شكل الموقع
const normalizeItem = (m: Any, g: Any, M: Record<string, string>, pid: string): Raw | null => {
  const get = (k: string) => { const path = M[k]; if (!path) return undefined; return path.startsWith('$g.') ? getPath(g, path.slice(3)) : getPath(m, path); };
  const home = String(get('home') ?? '').trim(), away = String(get('away') ?? '').trim(); if (!home || !away) return null;
  const kick = toIso(get('kickoff')); const st = mapStatus(get('status'));
  let [hs, as] = toScore(get('score')); const h2 = numOrNull(get('home_score')), a2 = numOrNull(get('away_score')); if (h2 != null && a2 != null) { hs = h2; as = a2; }
  const clock = Number(String(get('minute') ?? '').replace(/\D/g, ''));
  const rid = String(get('id') ?? '') || `${home}|${away}|${kick ?? ''}`;
  return { name: String(get('league') ?? 'كرة القدم'), country: String(get('country') ?? ''), logo: (get('league_logo') as string) ?? null, fx: {
    fixture_id: 3000000000 + hash(pid + ':' + rid), sr_id: '', sport: 'football', kickoff: kick, status: st, status_note: st === 'postponed' ? 'مؤجلة' : '',
    minute: st === 'live' && clock ? clock : null, home_team: home, away_team: away, home_id: null, away_id: null,
    home_logo: (get('home_logo') as string) ?? null, away_logo: (get('away_logo') as string) ?? null,
    home_score: st === 'scheduled' ? null : hs, away_score: st === 'scheduled' ? null : as, source: 'custom' } };
};

const cairoDay = (iso: string) => { try { return new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Cairo' }).format(new Date(iso)); } catch { return ''; } };

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return json({ error: 'طريقة الطلب غير مدعومة.' }, 405);
  const url = Deno.env.get('SUPABASE_URL'); const sk = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? Deno.env.get('ADMIN_SERVICE_KEY');
  if (!url || !sk) return json({ error: 'مفتاح الخدمة غير متاح للدالة.' }, 503);
  // deno-lint-ignore no-explicit-any
  const make = (globalThis as any).__yrCreateClient ?? (await import('npm:@supabase/supabase-js@2')).createClient;
  const admin = make(url, sk, { auth: { persistSession: false, autoRefreshToken: false } });
  let body: Any; try { body = await req.json(); } catch { return json({ error: 'صيغة الطلب غير صالحة.' }, 400); }
  const action = String(body?.action ?? '');
  const PUBLIC = action === 'fixtures'; // قائمة المباريات الاحتياطية متاحة للزوار (مخزّنة مؤقتًا)
  const token = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '').trim();
  let who: Any = { user: { id: '' } };
  if (!PUBLIC) {
    if (!token) return json({ error: 'سجّل الدخول أولًا.' }, 401);
    const r = await admin.auth.getUser(token);
    if (r.error || !r.data?.user) return json({ error: 'الجلسة غير صالحة.' }, 401);
    who = r.data;
  }
  if (action !== 'streams' && !PUBLIC) {
    const { data: prof } = await admin.from('profiles').select('role').eq('id', who.user.id).maybeSingle();
    if (prof?.role !== 'admin') return json({ error: 'هذه العملية للمسؤولين فقط.' }, 403);
  }
  // حماية الحصة (1000 طلب/يوم): سقف يومي ودقيقي لكل الطلبات الخارجة، وسقف لكل مستخدم/زائر.
  const cairo = (off = 0) => new Date(Date.now() + off * 864e5 + 2 * 3600e3).toISOString().slice(0, 10);
  const take = async (scope: string, dayLim: number, minLim: number): Promise<boolean> => {
    try { const r = await admin.rpc('take_api_budget', { p_sport: scope, p_day: cairo(), p_minute: new Date().toISOString().slice(0, 16), p_day_limit: dayLim, p_min_limit: minLim }); return r.error ? true : r.data === 'ok'; } catch (_) { return true; }
  };
  const upstream = async (url: string, k: string) => { if (!(await take('sr', 800, 25))) throw new Error('budget'); return await fetch(url, { headers: { 'X-API-KEY': k, Accept: 'application/json' } }); };
  const dateOk = (d: string) => d >= cairo(-3) && d <= cairo(8);
  // المفتاح من لوحة التحكم (جدول api_keys) أولًا، وبعدها السر القديم SPORTSRC_KEY
  let key = Deno.env.get('SPORTSRC_KEY') ?? '';
  try { const kr = await admin.from('api_keys').select('secret').eq('slot', 'sportsrc').eq('enabled', true).maybeSingle(); if (kr.data?.secret) key = String(kr.data.secret); } catch { /* الجدول مش موجود لسه */ }
  const getOn = async () => { const r = await admin.from('site_settings').select('value').eq('key', 'sportsrc_enabled').maybeSingle(); return r.data?.value?.on === true; };


  /* ---------- قائمة مباريات احتياطية بنفس شكل الموقع: مصادر الأدمن (Highlightly...) بالترتيب، وبعدها SportSRC ---------- */
  const getFilter = async (): Promise<Filt> => {
    try { const r = await admin.from('site_settings').select('value').eq('key', 'fixtures_filter').maybeSingle(); const v = r.data?.value ?? {};
      const arr = (x: Any) => (Array.isArray(x) ? x.map((y: Any) => String(y).trim().slice(0, 60)).filter(Boolean).slice(0, 60) : []);
      return { mode: ['clean', 'major', 'all'].includes(v.mode) ? v.mode : 'major', hide: arr(v.hide), pin: arr(v.pin) };
    } catch { return { mode: 'major', hide: [], pin: [] }; }
  };
  const loadProviders = async (): Promise<Any[]> => { try { const r = await admin.from('match_providers').select('*').order('sort_order', { ascending: true }).order('created_at', { ascending: true }); return r.error ? [] : (r.data ?? []); } catch { return []; } };
  const recordProv = async (id: string, patch: Any) => { try { await admin.from('match_providers').update(patch).eq('id', id); } catch { /* اختياري */ } };
  const rawProvider = async (p: Any, date: string, probe?: { sample?: string }): Promise<Raw[]> => {
    const cfg = providerCfg(p); if (!cfg) throw new Error('نوع مصدر غير معروف');
    const out: Raw[] = []; const seen = new Set<string>(); let offset = 0;
    const pages = cfg.page ? 4 : 1;
    for (let page = 0; page < pages; page++) {
      if (!(await take('hl:' + p.id, Math.max(5, Number(p.daily_limit) || 90), 20))) throw new Error('وصلنا للحد اليومي اللي حددته للمصدر');
      const compact = date.replace(/-/g, '');
      const key = String(p.secret);
      let raw = cfg.url.replace(/\{date\}/g, date).replace(/\{date_compact\}/g, compact).replace(/\{key\}/g, encodeURIComponent(key));
      const u = safeUrl(raw);
      if (cfg.page?.limit_param) u.searchParams.set(cfg.page.limit_param, String(cfg.page.limit ?? 100));
      if (cfg.page?.offset_param) u.searchParams.set(cfg.page.offset_param, String(offset));
      const headers: Record<string, string> = { Accept: 'application/json', ...(cfg.headers ?? {}) };
      const a = cfg.auth ?? { in: 'header', name: 'x-api-key' };
      if (a.in === 'query') u.searchParams.set(a.name ?? 'apikey', (a.prefix ?? '') + key); else headers[a.name ?? 'x-api-key'] = (a.prefix ?? '') + key;
      const r = await fetch(u, { headers, redirect: 'manual', signal: AbortSignal.timeout(12000) });
      if (r.status >= 300 && r.status < 400) throw new Error('المصدر بيحوّل لرابط تاني (HTTP ' + r.status + ') — اتأكد من الرابط');
      if (!r.ok) throw new Error(r.status === 401 || r.status === 403 ? 'المفتاح مرفوض (HTTP ' + r.status + ')' : r.status === 429 ? 'تعدّيت حد الطلبات (429)' : r.status === 404 ? 'الرابط غير موجود (404) — راجع الرابط' : 'HTTP ' + r.status);
      const txt = await r.text(); if (txt.length > 6_000_000) throw new Error('الرد كبير جدًا');
      let j: Any; try { j = JSON.parse(txt); } catch { throw new Error('الرد مش JSON — راجع الرابط'); }
      const arr: Any[] = (() => { const v = cfg.list === '$' ? j : getPath(j, cfg.list); return Array.isArray(v) ? v : []; })();
      if (probe && !probe.sample && arr.length) probe.sample = JSON.stringify(arr[0]).slice(0, 900);
      if (!arr.length && page === 0 && j && typeof j === 'object' && Object.keys(j).length && cfg.list !== '$' && getPath(j, cfg.list) === undefined) throw new Error(`مسار القائمة «${cfg.list}» مش موجود في الرد (الحقول الموجودة: ${Object.keys(j).slice(0, 8).join(', ')})`);
      let added = 0;
      for (const g of arr) {
        const items: Any[] = cfg.group ? (Array.isArray(getPath(g, cfg.group)) ? getPath(g, cfg.group) : []) : [g];
        for (const m of items) { const n = normalizeItem(m, g, cfg.map, String(p.id)); if (!n || seen.has(String(n.fx.fixture_id))) continue; seen.add(String(n.fx.fixture_id)); out.push(n); added++; }
      }
      offset += arr.length; const tot = Number(cfg.page?.total ? getPath(j, cfg.page.total) : 0) || 0;
      if (!cfg.page || !arr.length || (tot && offset >= tot) || (!tot && arr.length < (cfg.page.limit ?? 100))) break;
      if (!added) break;
    }
    // نبقي بس مباريات اليوم المطلوب بتوقيت القاهرة (لو التوقيت اتجاهل من المصدر)
    const same = out.filter((x) => !x.fx.kickoff || cairoDay(x.fx.kickoff) === date);
    return same.length ? same : out;
  };
  const rawSportsrc = async (date: string): Promise<Raw[]> => {
    const r = await upstream(`${BASE}?${new URLSearchParams({ type: 'matches', sport: 'football', date })}`, key);
    if (!r.ok) throw new Error('HTTP ' + r.status);
    const j = await r.json(); const out: Raw[] = [];
    for (const L of (Array.isArray(j?.data) ? j.data : [])) {
      const name = String(L?.league?.name ?? 'كرة القدم'); const country = String(L?.league?.country ?? '');
      for (const m of (Array.isArray(L?.matches) ? L.matches : [])) {
        const st = String(m?.status ?? ''); const mins = /(\d{1,3})/.exec(String(m?.status_detail ?? ''));
        out.push({ name, country, logo: L?.league?.logo ?? null, fx: {
          fixture_id: 3000000000 + hash(String(m.id)), sr_id: String(m.id), sport: 'football',
          kickoff: Number.isFinite(Number(m.timestamp)) ? new Date(Number(m.timestamp)).toISOString() : null,
          status: st === 'inprogress' ? 'live' : st === 'finished' ? 'finished' : 'scheduled',
          status_note: st === 'inprogress' || st === 'finished' ? '' : (/postpon/i.test(String(m.status_detail)) ? 'مؤجلة' : ''),
          minute: st === 'inprogress' && mins ? Number(mins[1]) : null,
          home_team: m?.teams?.home?.name ?? '', away_team: m?.teams?.away?.name ?? '', home_id: null, away_id: null,
          home_logo: m?.teams?.home?.badge ?? null, away_logo: m?.teams?.away?.badge ?? null,
          home_score: m?.score?.current?.home ?? null, away_score: m?.score?.current?.away ?? null, source: 'sportsrc' } });
      }
    }
    return out;
  };
  if (action === 'fixtures') {
    const date = /^\d{4}-\d{2}-\d{2}$/.test(String(body.date ?? '')) ? String(body.date) : cairo();
    if (!dateOk(date)) return json({ fixtures: [], leagues: [], error: 'تاريخ خارج النطاق.' });
    const provs = (await loadProviders()).filter((p: Any) => p.enabled && p.secret);
    const srOn = (await getOn()) && Boolean(key);
    if (!provs.length && !srOn) return json({ fixtures: [], leagues: [], enabled: false });
    const filt = await getFilter();
    const ck = `fx2:${date}:${filt.mode}:${hash(JSON.stringify([filt.hide, filt.pin, provs.map((p: Any) => p.id + p.sort_order), srOn]))}`;
    const got = await admin.from('api_cache').select('payload,expires_at').eq('key', ck).maybeSingle();
    if (got.data && new Date(got.data.expires_at).getTime() > Date.now()) return json(got.data.payload);
    const errs: string[] = []; let res: Any = null; let src = '';
    for (const p of provs) {
      try {
        const raw = await rawProvider(p, date);
        await recordProv(p.id, { last_ok_at: new Date().toISOString(), last_count: raw.length, last_error: null });
        if (raw.length) { const f = finalize(raw, filt); if (f.fixtures.length) { res = f; src = p.name; break; } }
      } catch (e) { const m = String((e as Error).message || e); errs.push(`${p.name}: ${m}`); await recordProv(p.id, { last_error: m.slice(0, 200), last_error_at: new Date().toISOString() }); }
    }
    if (!res && srOn) {
      try { const f = finalize(await rawSportsrc(date), filt); if (f.fixtures.length) { res = f; src = 'sportsrc'; } } catch (e) { errs.push('SportSRC: ' + String((e as Error).message || e)); }
    }
    if (!res) return json({ fixtures: [], leagues: [], error: errs.join(' | ') || undefined });
    const out = { fixtures: res.fixtures, leagues: res.leagues, source: src };
    await admin.from('api_cache').upsert({ key: ck, payload: out, expires_at: new Date(Date.now() + (date === cairo() ? 10 : 60) * 60000).toISOString(), updated_at: new Date().toISOString() });
    return json(out);
  }

  /* ---------- إدارة المصادر (أدمن فقط): قايمة / حفظ / حذف / اختبار + إعدادات الفلترة ---------- */
  if (action === 'src_list') {
    const rows = await loadProviders();
    return json({ providers: rows.map((p: Any) => ({ id: p.id, name: p.name, kind: p.kind, config: p.config ?? null, enabled: p.enabled, sort_order: p.sort_order, daily_limit: p.daily_limit, last4: String(p.secret ?? '').slice(-4), last_error: p.last_error, last_error_at: p.last_error_at, last_ok_at: p.last_ok_at, last_count: p.last_count })), filter: await getFilter(), sportsrc: { enabled: await getOn(), hasKey: Boolean(key) } });
  }
  if (action === 'src_save') {
    const name = String(body.name ?? '').trim().slice(0, 60); const kind = String(body.kind ?? '');
    if (!name || !(kind === 'custom' || PRESETS[kind])) return json({ error: 'اكتب اسم المصدر واختار نوعه.' }, 400);
    let config: Cfg | null = null; if (kind === 'custom') { try { config = cleanCfg(body.config); } catch (e) { return json({ error: String((e as Error).message) }, 400); } }
    const secret = String(body.secret ?? '').trim();
    if (secret && (secret.length < 8 || secret.length > 200 || /\s/.test(secret))) return json({ error: 'المفتاح شكله غلط (من غير مسافات، 8–200 حرف).' }, 400);
    const row: Any = { name, kind, config, enabled: body.enabled === true, sort_order: Math.max(0, Math.min(999, Number(body.sort_order) || 10)), daily_limit: Math.max(5, Math.min(100000, Number(body.daily_limit) || 90)) };
    if (secret) row.secret = secret;
    if (body.id) { const r = await admin.from('match_providers').update(row).eq('id', String(body.id)); if (r.error) return json({ error: r.error.message }, 500); return json({ ok: true }); }
    if (!secret) return json({ error: 'الصق مفتاح الـ API.' }, 400);
    const r = await admin.from('match_providers').insert(row); if (r.error) return json({ error: /relation .* does not exist|schema cache/i.test(r.error.message) ? 'شغّل ملف sql/supabase-sources.sql في Supabase الأول.' : r.error.message }, 500);
    return json({ ok: true });
  }
  if (action === 'src_delete') { const r = await admin.from('match_providers').delete().eq('id', String(body.id ?? '')); return r.error ? json({ error: r.error.message }, 500) : json({ ok: true }); }
  if (action === 'src_test') {
    const p = (await loadProviders()).find((x: Any) => x.id === String(body.id ?? '')); if (!p) return json({ error: 'المصدر مش موجود.' }, 404);
    try {
      const date = /^\d{4}-\d{2}-\d{2}$/.test(String(body.date ?? '')) ? String(body.date) : cairo(); const probe: { sample?: string } = {};
      const raw = await rawProvider(p, date, probe); const filt = await getFilter(); const f = finalize(raw, filt);
      await recordProv(p.id, { last_ok_at: new Date().toISOString(), last_count: raw.length, last_error: null });
      const hint = !raw.length ? 'الرد وصل بس مفيش مباريات اتقرت. لو في مباريات النهارده فعلًا، راجع مسارات الحقول (لازم home و away و list صح).' : '';
      return json({ raw: raw.length, kept: f.fixtures.length, dropped: f.dropped, hint, raw_sample: probe.sample ?? '', sample: f.fixtures.slice(0, 10).map((x: Any) => `${x.home_team} × ${x.away_team} — ${x.league_label}`) });
    } catch (e) { const m = String((e as Error).message || e); await recordProv(p.id, { last_error: m.slice(0, 200), last_error_at: new Date().toISOString() }); return json({ error: m }, 502); }
  }
  if (action === 'filter_set') {
    const mode = ['clean', 'major', 'all'].includes(String(body.mode)) ? String(body.mode) : 'major';
    const arr = (x: Any) => (Array.isArray(x) ? x.map((y: Any) => String(y).trim().slice(0, 60)).filter(Boolean).slice(0, 60) : []);
    const { error } = await admin.from('site_settings').upsert({ key: 'fixtures_filter', value: { mode, hide: arr(body.hide), pin: arr(body.pin) }, updated_at: new Date().toISOString() }, { onConflict: 'key' });
    return error ? json({ error: error.message }, 500) : json({ ok: true });
  }

  /* ---------- روابط البث للمباراة (للأعضاء المسجّلين) — مخزّنة مؤقتًا عشان نحافظ على الحد اليومي ---------- */
  if (action === 'streams') {
    if (!(await getOn()) || !key) return json({ sources: [], enabled: false });
    const home = String(body.home ?? '').slice(0, 80); const away = String(body.away ?? '').slice(0, 80);
    const date = /^\d{4}-\d{2}-\d{2}$/.test(String(body.date ?? '')) ? String(body.date) : new Date().toISOString().slice(0, 10);
    const srId = String(body.sr_id ?? '').slice(0, 160);
    if (!(await take('sru:' + who.user.id, 300, 12))) return json({ sources: [], error: 'طلبات كتير. حاول بعد شوية.' });
    if (!srId && (!home || !away)) return json({ sources: [] });
    const norm = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\b(fc|cf|ac|sc|afc|club|de|the|real|united|city)\b/g, ' ').replace(/[^a-z0-9\u0600-\u06ff ]/g, ' ').replace(/\s+/g, ' ').trim();
    const toks = (s: string) => { const t = norm(s).split(' ').filter((x) => x.length >= 4); return t.length ? t : (norm(s) ? [norm(s)] : []); };
    const cacheGet = async (k: string) => { const r = await admin.from('api_cache').select('payload,expires_at').eq('key', k).maybeSingle(); return r.data && new Date(r.data.expires_at).getTime() > Date.now() ? r.data.payload : null; };
    const cacheSet = async (k: string, payload: Any, mins: number) => { try { await admin.from('api_cache').upsert({ key: k, payload, expires_at: new Date(Date.now() + mins * 60000).toISOString(), updated_at: new Date().toISOString() }, { onConflict: 'key' }); } catch (_) { /* */ } };
    const call = async (q: Record<string, string>) => { const r = await upstream(`${BASE}?${new URLSearchParams(q)}`, key); if (!r.ok) throw new Error('HTTP ' + r.status); return await r.json(); };
    if (!srId && !dateOk(date)) return json({ sources: [] });
    const rk = srId ? `sr:x:id:${srId}` : `sr:x:${norm(home)}|${norm(away)}|${date}`;
    const hit = await cacheGet(rk); if (hit) return json(hit);
    try {
      let list: Any = null;
      // نمشي على كل الكائنات في الرد، ونختار أصغر كائن فيه اسم الفريقين (أدق مطابقة)
      const hT = toks(home), aT = toks(away); let best: Any = null; let bestSize = 1e9;
      const strings = (o: Any, d = 0): string[] => { const out: string[] = []; if (d > 2 || !o || typeof o !== 'object') return out; for (const v of Object.values(o)) { if (typeof v === 'string') out.push(norm(v)); else if (v && typeof v === 'object' && !Array.isArray(v)) out.push(...strings(v, d + 1)); } return out; };
      const walk = (o: Any) => {
        if (Array.isArray(o)) { o.forEach(walk); return; } if (!o || typeof o !== 'object') return;
        const st = strings(o); const has = (T: string[]) => T.length > 0 && T.some((t) => st.some((s) => s.includes(t)));
        if (has(hT) && has(aT)) { const size = JSON.stringify(o).length; if (size < bestSize && (o.id != null || o.match_id != null)) { best = o; bestSize = size; } }
        Object.values(o).forEach(walk);
      };
      if (srId) { best = { id: srId, title: srId }; }
      else {
        const shift = (d: string, n: number) => new Date(Date.parse(d + 'T12:00:00Z') + n * 864e5).toISOString().slice(0, 10);
        for (const dt of [date, shift(date, -1), shift(date, 1)]) { // التاريخ نفسه ثم اليوم اللي قبله وبعده (فرق التوقيت)
          list = await cacheGet(`sr:m:${dt}`);
          if (!list) { list = { data: await call({ type: 'matches', sport: 'football', date: dt }) }; await cacheSet(`sr:m:${dt}`, list, 15); }
          walk(list.data); if (best) break;
        }
      }
      let sources: Any[] = [];
      if (best && best.has_stream !== false) {
        const id = String(best.id ?? best.match_id);
        let det = await cacheGet(`sr:d:${id}`);
        if (!det) { det = { data: await call({ type: 'detail', id }) }; await cacheSet(`sr:d:${id}`, det, 4); }
        const seen = new Set<string>(); const IMG = /\.(png|jpe?g|gif|webp|svg|ico|css|json)(\?|$)/i;
        const grab = (o: Any) => {
          if (Array.isArray(o)) { o.forEach(grab); return; } if (!o || typeof o !== 'object') return;
          for (const [k, v] of Object.entries(o)) {
            if (typeof v === 'string' && /^https:\/\//i.test(v) && !IMG.test(v) && /(embed|stream|source|iframe|player|watch|link|url|src|hls|m3u8)/i.test(k) && !seen.has(v)) {
              seen.add(v);
              const title = ['name', 'title', 'label', 'channel', 'server', 'quality', 'language'].map((t) => (typeof o[t] === 'string' ? o[t] : '')).filter(Boolean).join(' · ').slice(0, 60);
              sources.push({ url: v, title });
            } else if (v && typeof v === 'object') grab(v);
          }
        };
        // الشكل الفعلي للرد: data.sources[] = { streamNo, embedUrl, source, hd, language }
        const real = det.data?.data?.sources;
        if (Array.isArray(real) && real.length) {
          for (const s of real) { const u = typeof s?.embedUrl === 'string' ? s.embedUrl : ''; if (/^https:\/\//i.test(u) && !seen.has(u)) { seen.add(u); const lang = String(s.language ?? ''); const known = lang && !/^unknown$/i.test(lang); const ar = /^(ar|arabic|عرب)/i.test(lang);
            sources.push({ url: u, ar, title: `بث ${s.streamNo ?? sources.length + 1}${s.source ? ' · ' + String(s.source).slice(0, 20) : ''}${s.hd ? ' HD' : ''}${known ? ' · ' + (ar ? 'تعليق عربي' : lang.slice(0, 14)) : ''}` }); } }
          sources.sort((a: Any, b: Any) => Number(b.ar) - Number(a.ar));
        } else grab(det.data);
        sources = sources.slice(0, 6);
      }
      const res = { sources, matched: Boolean(best), matched_title: best ? String(best.title ?? best.name ?? best.id ?? '') : '', has_stream: best ? best.has_stream : null };
      await cacheSet(rk, res, sources.length ? 4 : 10);
      return json(res);
    } catch (e) { return json({ sources: [], error: String((e as Error).message || e) }); }
  }
  if (action === 'status') return json({ enabled: await getOn(), hasKey: Boolean(key) });
  if (action === 'set') {
    const on = body.on === true;
    const { error } = await admin.from('site_settings').upsert({ key: 'sportsrc_enabled', value: { on }, updated_at: new Date().toISOString() }, { onConflict: 'key' });
    if (error) return json({ error: error.message }, 500);
    return json({ enabled: on, hasKey: Boolean(key) });
  }
  if (action === 'test_detail') {
    if (!key) return json({ error: 'السر SPORTSRC_KEY غير مضاف.' }, 400);
    try {
      const date = new Date().toISOString().slice(0, 10);
      const call = async (q: Record<string, string>) => { const r = await fetch(`${BASE}?${new URLSearchParams(q)}`, { headers: { 'X-API-KEY': key, Accept: 'application/json' } }); return await r.json(); };
      const list = await call({ type: 'matches', sport: 'football', date });
      const all: Any[] = []; for (const g of list?.data ?? []) for (const m of g?.matches ?? []) all.push(m);
      const pick = all.find((m) => m.has_stream === true) ?? all.find((m) => m.has_highlights === true) ?? all.find((m) => m.status !== 'finished') ?? all[0];
      if (!pick) return json({ error: 'مفيش مباريات النهارده.' });
      const det = await call({ type: 'detail', id: String(pick.id) });
      return json({ status: 200, remaining: null, limit: null, body: `// المباراة المختارة: ${pick.title} | has_stream=${pick.has_stream} | has_highlights=${pick.has_highlights}\n` + JSON.stringify(det).slice(0, 20000), truncated: false });
    } catch (e) { return json({ error: String((e as Error).message || e) }, 502); }
  }
  if (action === 'test') {
    if (!key) return json({ error: 'السر SPORTSRC_KEY غير مضاف في Supabase (Edge Functions → Secrets).' }, 400);
    const type = String(body.type ?? '');
    if (!ALLOWED.has(type)) return json({ error: 'نوع غير مسموح في الاختبار.' }, 400);
    const q = new URLSearchParams({ type });
    for (const k of ['sport', 'status', 'date', 'id']) if (body[k] != null && String(body[k]).trim() !== '') q.set(k, String(body[k]).slice(0, 60));
    try {
      const r = await fetch(`${BASE}?${q}`, { headers: { 'X-API-KEY': key, Accept: 'application/json' } });
      const text = await r.text();
      return json({ status: r.status, remaining: r.headers.get('X-RateLimit-Remaining'), limit: r.headers.get('X-RateLimit-Limit'), body: text.slice(0, 20000), truncated: text.length > 20000 });
    } catch (e) { return json({ error: 'تعذّر الاتصال بـ SportSRC: ' + (e as Error).message }, 502); }
  }
  return json({ error: 'إجراء غير معروف.' }, 400);
});
