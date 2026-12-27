// يلا رياضة — SportsDataManager: مصدرا المباريات (SportAPI.ai و SportSRC) بمحوّل لكل مصدر وشكل بيانات موحّد.
// + مصدران إضافيان للتشكيلات والأحداث فقط: PitchAPI و GOAL API (قسم detailKit بالأسفل) — لا يلمسان المباريات/النتائج/المواعيد.
// المفاتيح أسرار على السيرفر فقط (SPORTAPI_KEY / SPORTSRC_KEY أو جدول api_keys) ولا تصل للمتصفح.
// أنواع البيانات: fixtures (جدول + نتائج مباشرة) / events / lineups / standings / scorers. المصدر المسؤول عن كل نوع يُحدَّد من اللوحة.
const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type', 'Access-Control-Allow-Methods': 'POST, OPTIONS' };
const json = (b: unknown, s = 200, cc = 'no-store') => new Response(JSON.stringify(b), { status: s, headers: { ...cors, 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': cc } });
// deno-lint-ignore no-explicit-any
type Any = any;
type Src = 'sportapi' | 'sportsrc';
const KINDS = ['fixtures', 'events', 'lineups', 'standings', 'scorers'] as const;
type Kind = typeof KINDS[number];
// ما يدعمه كل مصدر حسب توثيقه الرسمي (SportSRC: lineups/incidents/standing تحتاج خطة مدفوعة؛ المجانية: matches/detail/account فقط)
const CAPS: Record<Src, Kind[]> = { sportapi: ['fixtures', 'events', 'lineups', 'standings', 'scorers'], sportsrc: ['fixtures', 'events', 'lineups', 'standings'] };
const PREMIUM: Record<Src, Kind[]> = { sportapi: [], sportsrc: ['events', 'lineups', 'standings'] };
const DEFAULTS: Record<Kind, Src> = { fixtures: 'sportsrc', events: 'sportapi', lineups: 'sportapi', standings: 'sportapi', scorers: 'sportapi' };
const SA = 'https://sportapi.ai/api'; const SR = 'https://api.sportsrc.org/v3/';
const hash = (s: string) => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0) % 900000000; };
const numOrNull = (v: Any) => { if (v == null || v === '') return null; const n = Number(v); return Number.isFinite(n) ? n : null; };
const nameOf = (v: Any) => (v && typeof v === 'object' ? String(v.name ?? v.short_name ?? '') : String(v ?? ''));
const logoOf = (v: Any) => (v && typeof v === 'object' ? (v.logo ?? v.badge ?? v.image ?? null) : null);

// ===== أسماء البطولات بالعربي + ترتيب الأهمية + فلترة (من منطق الموقع)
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
  const i = LEAGUE_RULES.findIndex(([c, n]) => (!c || (country ? c.test(country) : false)) && n.test(name)); // بدون دولة لا نخمّن بطولة محلية (Premier League مثلًا غامضة)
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

// ---------- ذاكرة مؤقتة (لكل نسخة من الدالة): المباشر قصير جدًا، الجداول متوسط، الترتيب أطول. لا نعرض قديمًا على أنه مباشر. ----------
const MEM = new Map<string, { at: number; ttl: number; v: Any }>();
const memGet = (k: string) => { const e = MEM.get(k); return e && Date.now() - e.at < e.ttl ? e.v : null; };
const memGetStale = (k: string, maxAge: number) => { const e = MEM.get(k); return e && Date.now() - e.at < maxAge ? e.v : null; };
const memSet = (k: string, v: Any, ttl: number) => { if (MEM.size > 300) MEM.clear(); MEM.set(k, { at: Date.now(), ttl, v }); };

// ---------- محوّلات شكل الموقع (الأحداث/التشكيلات/الإحصائيات/الترتيب/الهدافين) ----------
const evType = (t: string, d: string) => (/own/i.test(d) ? 'goal' : /goal|penalty/i.test(t) ? 'goal' : /card|yellow|red/i.test(t) ? 'card' : /sub/i.test(t) ? 'subst' : /var/i.test(t) ? 'var' : t.toLowerCase());
const mapEvents = (ev: Any, hid: number, aid: number): Any[] => (Array.isArray(ev) ? ev : []).map((e: Any) => {
  const side = String(e.side ?? '').toLowerCase(); const raw = `${e.type ?? ''} ${e.detail ?? ''}`;
  const detail = /red/i.test(raw) ? 'Red Card' : /yellow/i.test(raw) ? 'Yellow Card' : /own/i.test(raw) ? 'Own Goal' : /pen/i.test(raw) ? 'Penalty' : String(e.detail ?? '');
  return { minute: e.minute ?? null, extra: null, team_id: side === 'home' ? hid : side === 'away' ? aid : null, player: e.player ?? '', assist: e.assist ?? '', type: evType(String(e.type ?? ''), detail), detail };
});
const plr = (it: Any) => { const p = it?.player ?? it; if (!p) return null; const name = nameOf(p.name ?? p.player_name ?? p); return name ? { id: p.id ?? null, name, number: it?.shirt_number ?? it?.number ?? p.shirt_number ?? p.number ?? p.jersey_number ?? null, pos: it?.position ?? p.position ?? p.pos ?? null, grid: it?.grid ?? p.grid ?? null } : null; };
const mapLineups = (raw: Any, hid: number, aid: number): Any[] => {
  if (!raw) return [];
  const sides: Any[] = [];
  if (raw.home || raw.away) { if (raw.home) sides.push({ ...raw.home, __s: 'home' }); if (raw.away) sides.push({ ...raw.away, __s: 'away' }); }
  else if (Array.isArray(raw)) for (const x of raw) sides.push({ ...x, __s: String(x.side ?? x.team_side ?? (x.is_home === true ? 'home' : x.is_home === false ? 'away' : '')).toLowerCase() });
  return sides.filter((x) => x.__s === 'home' || x.__s === 'away').map((x) => ({
    team_id: x.__s === 'home' ? hid : aid, formation: String(x.formation ?? ''), coach: nameOf(x.coach ?? x.manager),
    start: (x.starters ?? x.start_xi ?? x.startXI ?? x.lineup ?? x.starting ?? []).map(plr).filter(Boolean),
    subs: (x.substitutes ?? x.subs ?? x.bench ?? []).map(plr).filter(Boolean),
  }));
};
const STAT_KEYS: [RegExp, string][] = [[/possession/i, 'Ball Possession'], [/expected|xg/i, 'expected_goals'], [/shots?.*on|on.?target/i, 'Shots on Goal'], [/shots?.*off|off.?target/i, 'Shots off Goal'], [/block/i, 'Blocked Shots'], [/total.?shots|^shots$/i, 'Total Shots'], [/corner/i, 'Corner Kicks'], [/offside/i, 'Offsides'], [/foul/i, 'Fouls'], [/yellow/i, 'Yellow Cards'], [/red/i, 'Red Cards'], [/save/i, 'Goalkeeper Saves'], [/accurate.?pass|passes.?accurate/i, 'Passes accurate'], [/pass.*(%|accuracy|pct)/i, 'Passes %'], [/pass/i, 'Total passes']];
const mapStats = (raw: Any, hid: number, aid: number): Record<string, Record<string, unknown>> => {
  const H: Record<string, unknown> = {}; const A: Record<string, unknown> = {};
  const put = (o: Record<string, unknown>, k: string, v: Any) => { const m = STAT_KEYS.find(([r]) => r.test(k)); if (m && v != null && !(m[1] in o)) o[m[1]] = v; };
  if (raw && (raw.home || raw.away) && !Array.isArray(raw)) { for (const [k, v] of Object.entries(raw.home ?? {})) put(H, k, v); for (const [k, v] of Object.entries(raw.away ?? {})) put(A, k, v); }
  else if (Array.isArray(raw)) for (const r of raw) { if (r && (r.home !== undefined || r.away !== undefined)) { const k = String(r.type ?? r.name ?? r.stat ?? ''); put(H, k, r.home); put(A, k, r.away); } }
  return Object.keys(H).length || Object.keys(A).length ? { [String(hid)]: H, [String(aid)]: A } : {};
};
// أسماء SportAPI.ai فيها الجنسية («Italian Serie A») والدولة على الكائن الأب، فنطابق الاسم من آخره + الدولة (من الكائن نفسه أو أبيه)
const LEAGUE_TARGETS: Record<number, [RegExp, RegExp]> = {
  39: [/(^|\s)premier league$/i, /engl|united kingdom|great britain|\buk\b/i],
  140: [/(^|\s)(la ?liga|primera divisi[oó]n)( ea sports| santander)?$/i, /spain|spanish|espa/i],
  135: [/(^|\s)serie a( tim| enilive)?$/i, /ital/i],
  78: [/(^|\s)bundesliga$/i, /german|deutsch/i],
  61: [/(^|\s)ligue 1( uber eats| mcdonald'?s)?$/i, /franc|french/i],
  2: [/(^|\s)champions league$/i, /uefa|europe|world|international/i],
  1: [/(^|\s)world cup$/i, /fifa|world|international/i],
  4: [/(^|\s)(european championship|euro)$/i, /uefa|europe|world|international/i],
  233: [/(^|\s)premier league$/i, /egypt/i],
};
const LEAGUE_EXCLUDE = /women|femin|youth|junior|\bu-?\d{2}\b|reserve|primavera|\bii\b|\b[23]\b|qualif|play-?off|super ?cup|friendl/i;
const findLeagues = (root: Any): Record<number, number> => {
  const out: Record<number, number> = {};
  const cname = (v: Any): string => [typeof v.country === 'string' ? v.country : v.country?.name, v.country_name, v.category?.name, typeof v.zone === 'string' ? v.zone : v.zone?.name].filter((x) => typeof x === 'string').join(' ');
  const walk = (v: Any, ctx: string, cn: string, depth: number) => {
    if (!v || typeof v !== 'object' || depth > 6) return;
    if (Array.isArray(v)) { for (const x of v) walk(x, ctx, cn, depth + 1); return; }
    const own = cname(v); const here = `${own} ${cn}`.trim();
    if (v.id != null && typeof (v.name ?? v.league_name) === 'string') {
      const nm = String(v.name ?? v.league_name).trim();
      if (!LEAGUE_EXCLUDE.test(nm)) for (const [lid, [n, cc]] of Object.entries(LEAGUE_TARGETS)) if (!(Number(lid) in out) && n.test(nm) && cc.test(`${here} ${ctx} ${nm}`)) out[Number(lid)] = v.id;
    }
    // الأب بيورّث دولته لأبنائه (الدولة غالبًا على الأب لا على الدوري نفسه)
    const parentName = typeof v.name === 'string' && !v.id ? v.name : '';
    for (const [k, x] of Object.entries(v)) walk(x, typeof x === 'object' && !/^\d+$/.test(k) ? `${ctx} ${k}` : ctx, `${here} ${parentName}`.trim(), depth + 1);
  };
  walk(root, '', '', 0); return out;
};
const mapStandings = (raw: Any) => {
  const groups: Any[][] = [];
  const row = (r: Any, g: string) => ({ rank: r.rank ?? r.position, team: { id: r.team?.id ?? r.team_id ?? null, name: nameOf(r.team ?? r.team_name), logo: logoOf(r.team) ?? r.team_logo ?? r.logo ?? null }, played: r.played ?? r.games ?? r.matches_played ?? r.mp ?? 0, win: r.won ?? r.win ?? r.wins ?? 0, draw: r.draw ?? r.drawn ?? r.draws ?? 0, lose: r.lost ?? r.lose ?? r.losses ?? 0, gd: r.goal_difference ?? r.gd ?? ((numOrNull(r.goals_for) ?? 0) - (numOrNull(r.goals_against) ?? 0)), points: r.points ?? r.pts ?? 0, form: r.form ?? '', note: r.description ?? r.note ?? r.status ?? '', group: g });
  const walk = (v: Any, g: string, depth: number) => {
    if (!v || typeof v !== 'object' || depth > 6) return;
    if (Array.isArray(v)) { if (v.length && v.every((x: Any) => x && typeof x === 'object' && (x.rank != null || x.position != null) && (x.team != null || x.team_name != null))) groups.push(v.map((x: Any) => row(x, g))); else v.forEach((x: Any) => walk(x, g, depth + 1)); return; }
    for (const [k, x] of Object.entries(v)) walk(x, typeof x === 'object' && !/^\d+$/.test(k) && /group|stage/i.test(k) ? k : (v.group ?? v.name ?? g), depth + 1);
  };
  walk(raw, '', 0);
  const season = raw?.season ?? raw?.league?.season ?? new Date().getFullYear();
  return { league: { season }, groups };
};
const mapScorers = (arr: Any[]): Any[] => (Array.isArray(arr) ? arr : []).filter((x) => x && (x.goals != null || x.total_goals != null)).map((x: Any) => ({ name: nameOf(x.player ?? x.player_name ?? x.name), photo: x.photo ?? x.player?.photo ?? x.player?.image ?? null, team: { name: nameOf(x.team ?? x.team_name), logo: logoOf(x.team) ?? x.team_logo ?? null }, goals: x.goals ?? x.total_goals ?? 0, assists: x.assists ?? 0, apps: x.appearances ?? x.games ?? x.matches ?? 0 }));

// ---------- المحوّلات ----------
interface Adapter {
  name: Src;
  test(): Promise<Any>;
  fixtures(date: string): Promise<Any[]>;
  events(id: string): Promise<Any[]>;
  lineups(id: string): Promise<Any>;
  standings(id: string): Promise<Any>;
  scorers(id: string): Promise<Any[]>;
  fixture(id: string): Promise<Any | null>;
  stats(id: string): Promise<Any>;
  leagues(): Promise<Any>;
}
class HttpErr extends Error { status: number; constructor(status: number, m: string) { super(m); this.status = status; } }

function sportApiAdapter(key: string, take: () => Promise<boolean>): Adapter {
  const get = async (path: string) => {
    if (!(await take())) throw new HttpErr(429, 'تم الوصول للحد اليومي الداخلي لـ SportAPI.ai');
    const r = await fetch(SA + path, { headers: { 'X-Api-Key': key, Accept: 'application/json' } });
    const rem = r.headers.get('x-ratelimit-remaining'); const lim = r.headers.get('x-ratelimit-limit');
    if (r.status === 401 || r.status === 403) throw new HttpErr(r.status, 'المفتاح مرفوض من SportAPI.ai');
    if (r.status === 429) throw new HttpErr(429, 'انتهت حصة SportAPI.ai اليومية');
    if (!r.ok) throw new HttpErr(r.status, 'رد SportAPI.ai برمز ' + r.status);
    const j = await r.json(); (j as Any).__rl = { remaining: rem, limit: lim }; return j;
  };
  const list = (d: Any): Any[] => (Array.isArray(d) ? d : d && typeof d === 'object' ? Object.values(d).flatMap((x) => (Array.isArray(x) ? x : [])) : []);
  const status = (s: string) => { const u = String(s ?? '').toUpperCase(); return ['LIVE', '1H', '2H', 'HT', 'ET', 'P', 'PENS', 'BT'].includes(u) ? 'live' : ['FT', 'AET', 'FINISHED'].includes(u) || u === 'PENS_FT' ? 'finished' : /POSTP/.test(u) ? 'postponed' : /CANC|ABAN/.test(u) ? 'cancelled' : 'scheduled'; };
  const norm = (m: Any) => {
    const st = status(m.status);
    const min = numOrNull(m.minute ?? m.elapsed ?? m.current_minute ?? m.time);
    return {
      fixture_id: 5000000000 + Number(m.id), sa_id: Number(m.id), source: 'sportapi', sport: 'football', country: m.country?.name ?? m.country ?? m.league?.country ?? null,
      kickoff: m.datetime ? new Date(String(m.datetime).includes('T') || /Z|[+-]\d\d:?\d\d$/.test(String(m.datetime)) ? m.datetime : String(m.datetime).replace(' ', 'T') + 'Z').toISOString() : null,
      status: st, status_raw: String(m.status ?? ''), minute: st === 'live' ? min : null,
      league: String(m.league_name ?? m.league?.name ?? ''), league_logo: m.league?.logo ?? m.league_logo ?? null,
      home_team: nameOf(m.home_team), away_team: nameOf(m.away_team), home_logo: logoOf(m.home_team) ?? m.home_logo ?? null, away_logo: logoOf(m.away_team) ?? m.away_logo ?? null,
      home_id: m.home_team?.id ?? m.home_team_id ?? null, away_id: m.away_team?.id ?? m.away_team_id ?? null,
      home_score: st === 'scheduled' ? null : numOrNull(m.home_score), away_score: st === 'scheduled' ? null : numOrNull(m.away_score),
    };
  };
  return {
    name: 'sportapi',
    async test() { const d = new Date().toISOString().slice(0, 10); const j = await get(`/fixtures/date/${d}`); const arr = list(j.data); return { ok: true, count: arr.length, remaining: j.__rl.remaining, limit: j.__rl.limit, sample: arr[0] ?? null }; },
    async fixtures(date) { const j = await get(`/fixtures/date/${date}`); return list(j.data).map(norm); },
    async events(id) { const j = await get(`/fixtures/${encodeURIComponent(id)}/events`); return list(j.data).map((e: Any) => ({ type: String(e.type ?? e.event_type ?? ''), minute: numOrNull(e.minute ?? e.time), side: e.team_side ?? e.side ?? e.team ?? null, player: nameOf(e.player ?? e.player_name), assist: nameOf(e.assist ?? e.assist_name), detail: e.detail ?? e.card ?? null })); },
    async lineups(id) { const j = await get(`/fixtures/${encodeURIComponent(id)}/lineups`); return j.data ?? null; },
    async standings(id) { const j = await get(`/standings/${encodeURIComponent(id)}`); return j.data ?? null; },
    async scorers(id) { const j = await get(`/leagues/${encodeURIComponent(id)}/topscorers`); return list(j.data); },
    async fixture(id) { const j = await get(`/fixtures/${encodeURIComponent(id)}`); const d = Array.isArray(j.data) ? j.data[0] : j.data; return d ? norm(d) : null; },
    async stats(id) { const j = await get(`/fixtures/${encodeURIComponent(id)}/stats`); return j.data ?? null; },
    async leagues() { const j = await get('/leagues'); return j.data ?? null; },
  };
}

function sportSrcAdapter(key: string, take: () => Promise<boolean>): Adapter {
  const get = async (params: Record<string, string>) => {
    if (!(await take())) throw new HttpErr(429, 'تم الوصول للحد اليومي الداخلي لـ SportSRC');
    const r = await fetch(`${SR}?${new URLSearchParams(params)}`, { headers: { 'X-API-KEY': key, Accept: 'application/json' } });
    const rl = { remaining: r.headers.get('x-ratelimit-remaining'), limit: r.headers.get('x-ratelimit-limit'), plan: r.headers.get('x-plan') };
    if (r.status === 403) throw new HttpErr(403, 'هذه البيانات تحتاج خطة SportSRC مدفوعة');
    if (r.status === 401) throw new HttpErr(401, 'المفتاح مرفوض من SportSRC');
    if (r.status === 404) throw new HttpErr(404, 'غير متاح لهذه المباراة في SportSRC');
    if (r.status === 429) throw new HttpErr(429, 'انتهت حصة SportSRC اليومية');
    if (!r.ok) throw new HttpErr(r.status, 'رد SportSRC برمز ' + r.status);
    const j = await r.json(); (j as Any).__rl = rl; return j;
  };
  const norm = (L: Any, m: Any) => {
    const st = String(m?.status ?? ''); const mins = /(\d{1,3})/.exec(String(m?.status_detail ?? ''));
    const sts = st === 'inprogress' || st === 'interrupted' || st === 'suspended' ? 'live' : st === 'finished' ? 'finished' : st === 'postponed' ? 'postponed' : st === 'canceled' ? 'cancelled' : 'scheduled';
    return {
      fixture_id: 3000000000 + hash(String(m.id)), sr_id: String(m.id), source: 'sportsrc', sport: 'football',
      kickoff: Number.isFinite(Number(m.timestamp)) ? new Date(Number(m.timestamp)).toISOString() : null,
      status: sts, status_raw: st, minute: sts === 'live' && mins ? Number(mins[1]) : null,
      league: String(L?.league?.name ?? L?.name ?? ''), league_logo: L?.league?.logo ?? L?.logo ?? null, country: L?.league?.country ?? L?.country ?? null,
      home_team: m?.teams?.home?.name ?? '', away_team: m?.teams?.away?.name ?? '', home_logo: m?.teams?.home?.badge ?? null, away_logo: m?.teams?.away?.badge ?? null,
      home_id: null, away_id: null, has_stream: m?.has_stream === true,
      home_score: sts === 'scheduled' ? null : numOrNull(m?.score?.current?.home), away_score: sts === 'scheduled' ? null : numOrNull(m?.score?.current?.away),
    };
  };
  return {
    name: 'sportsrc',
    async test() { const j = await get({ type: 'account' }); const d = j.data ?? j; return { ok: true, plan: d.plan ?? j.__rl.plan ?? null, remaining: d.remaining ?? j.__rl.remaining, limit: d.limit_daily ?? j.__rl.limit, usage_today: d.usage_today ?? null }; },
    async fixtures(date) { const j = await get({ type: 'matches', sport: 'football', date }); const out: Any[] = []; for (const L of (Array.isArray(j.data) ? j.data : [])) for (const m of (Array.isArray(L?.matches) ? L.matches : [])) out.push(norm(L, m)); return out; },
    async events(id) { const j = await get({ type: 'incidents', id }); return (Array.isArray(j.data) ? j.data : []).map((e: Any) => ({ type: String(e.type ?? ''), minute: numOrNull(e.time), side: e.is_home === true ? 'home' : e.is_home === false ? 'away' : null, player: nameOf(e.detail?.player), assist: nameOf(e.detail?.assist), detail: e.detail?.card_type ?? e.detail?.goal_type ?? null })); },
    async lineups(id) { const j = await get({ type: 'lineups', id }); return { confirmed: j.confirmed ?? null, ...j.data }; },
    async standings(id) { const j = await get({ type: 'standing', id }); return j.data ?? null; },
    async scorers() { throw new HttpErr(501, 'قائمة الهدافين غير متوفرة في SportSRC'); },
    async fixture() { throw new HttpErr(501, 'غير مدعوم'); },
    async stats() { throw new HttpErr(501, 'إحصائيات المباراة غير متوفرة في SportSRC'); },
    async leagues() { throw new HttpErr(501, 'غير مدعوم'); },
  };
}

// ======================= مصادر التشكيلات والأحداث: PitchAPI و GOAL API =======================
// تُستخدم حصريًا للتشكيلات (Lineups) وأحداث المباراة (Events). لا جدول ولا نتائج ولا ترتيب ولا أخبار منهما.
// مفتاح تشغيل واحد لكل مصدر يشغّل/يوقف التشكيلات والأحداث معًا. الأساسي والاحتياطي من اللوحة.
// المفاتيح على السيرفر فقط (جدول detail_provider_secrets أو أسرار PITCHAPI_KEY / GOALAPI_KEY) ولا تُرجَع للمتصفح أبدًا.
type DSrc = 'pitchapi' | 'goalapi';
const DSRCS: DSrc[] = ['pitchapi', 'goalapi'];
const DLABEL: Record<DSrc, string> = { pitchapi: 'PitchAPI', goalapi: 'GOAL API' };
const DSCOPE: Record<DSrc, string> = { pitchapi: 'pa', goalapi: 'ga' };
const PA = 'https://api.pitchapi.dev/v1'; // توثيق PitchAPI الرسمي (OpenAPI): مفتاح في ترويسة X-API-KEY
const GA = 'https://api.goal-api.com/v1'; // GOAL API: مفتاح في Authorization: Bearer (وبعض صفحاتهم تذكر X-API-Key فنرسل الاثنين)
type DProv = { enabled: boolean; daily_limit: number; minute_limit: number; flip_width: boolean };
type DCfg = { pitchapi: DProv; goalapi: DProv; primary: DSrc; fallback: DSrc | 'none' };
const DCFG_DEF: DCfg = {
  pitchapi: { enabled: false, daily_limit: 5000, minute_limit: 100, flip_width: false },
  goalapi: { enabled: false, daily_limit: 500, minute_limit: 20, flip_width: false },
  primary: 'pitchapi', fallback: 'goalapi',
};
const clampInt = (v: Any, min: number, max: number, d: number) => { const n = Math.round(Number(v)); return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : d; };
const normDCfg = (v: Any): DCfg => {
  const o: DCfg = JSON.parse(JSON.stringify(DCFG_DEF));
  for (const p of DSRCS) { const x = v?.[p]; if (!x || typeof x !== 'object') continue; o[p] = { enabled: x.enabled === true, daily_limit: clampInt(x.daily_limit, 10, 100000, o[p].daily_limit), minute_limit: clampInt(x.minute_limit, 1, 2400, o[p].minute_limit), flip_width: x.flip_width === true }; }
  if (v?.primary === 'pitchapi' || v?.primary === 'goalapi') o.primary = v.primary;
  if (v?.fallback === 'pitchapi' || v?.fallback === 'goalapi' || v?.fallback === 'none') o.fallback = v.fallback;
  if (o.fallback === o.primary) o.fallback = 'none';
  return o;
};

// ---------- مطابقة أسماء الفرق (لا نعتمد عليها وحدها: التوقيت والبطولة والنتيجة تشارك في القرار) ----------
const TEAM_ALIAS: [RegExp, string][] = [
  [/\bla ?liga\b/, 'laliga'], [/paris saint.?germain|\bpsg\b/, 'psg'], [/\binter(nazionale)?( milan| milano)?\b/, 'inter'], [/\bbayern (munich|munchen)\b/, 'bayern'],
  [/atl[eé]tico( de)? madrid|atletico madrid/, 'atletico madrid'], [/tottenham hotspur/, 'tottenham'], [/wolverhampton wanderers/, 'wolves'],
  [/\b(man|manchester) (utd|united)\b/, 'manchester united'], [/\bman city\b/, 'manchester city'], [/borussia dortmund/, 'dortmund'],
  [/newcastle united/, 'newcastle'], [/\bac milan\b|\bmilan\b/, 'milan'], [/sporting cp|sporting lisbon/, 'sporting'], [/ittihad alexandria|alexandria/, 'ittihad alexandria'],
];
const TEAM_STOP = new Set(['fc', 'sc', 'cf', 'afc', 'ac', 'as', 'ssc', 'fk', 'sk', 'club', 'de', 'del', 'la', 'el', 'al', 'the', 'calcio', 'cd', 'ud', 'rc', 'ca', 'sporting']);
const deburr = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const teamKey = (s: string): string[] => {
  let t = deburr(String(s ?? '').toLowerCase()).replace(/&/g, ' and ').replace(/[^a-z0-9\u0600-\u06ff]+/g, ' ').trim();
  for (const [re, to] of TEAM_ALIAS) if (re.test(t)) { t = t.replace(re, to); break; }
  return t.split(' ').filter((x) => x && !TEAM_STOP.has(x));
};
// 2 = تطابق تام، 1 = تطابق جزئي (أحد الاسمين جزء من الآخر)، 0 = لا تطابق
const teamEq = (a: string, b: string): number => {
  const A = teamKey(a); const B = teamKey(b); if (!A.length || !B.length) return 0;
  if (A.join(' ') === B.join(' ')) return 2;
  const [s, l] = A.length <= B.length ? [A, B] : [B, A];
  return s.every((t) => l.includes(t)) && s.some((t) => t.length >= 4) && l.length - s.length <= 2 ? 1 : 0;
};
const leagueSim = (a: string, b: string) => { const A = teamKey(a); const B = teamKey(b); return A.length && B.length ? A.filter((t) => B.includes(t)).length : -1; };
type DMatch = { id: string; home: { id: string; name: string }; away: { id: string; name: string }; t: number | null; league: string; hs: number | null; as: number | null };
// يختار مباراة واحدة فقط من قائمة اليوم؛ لو أكتر من مرشّح أو غموض: لا ربط (أفضل من تشكيلة مباراة غلط)
const pickMatch = (list: DMatch[], fx: Any): { m: DMatch; confidence: 'high' | 'medium' } | null => {
  const ko = fx.kickoff ? new Date(fx.kickoff).getTime() : NaN; const cand: { m: DMatch; score: number; exact: boolean }[] = [];
  for (const m of list) {
    const eh = teamEq(fx.home_team, m.home.name); const ea = teamEq(fx.away_team, m.away.name); if (!eh || !ea) continue;
    const dt = Number.isFinite(ko) && m.t != null ? Math.abs(m.t - ko) : null;
    if (dt != null && dt > 3 * 3600e3) continue;
    const exact = eh === 2 && ea === 2; const ls = leagueSim(fx.league ?? '', m.league ?? '');
    if (!exact && (dt == null || dt > 90 * 60e3 || ls === 0)) continue; // التطابق الجزئي يحتاج توقيتًا قريبًا وبطولة متقاربة
    cand.push({ m, exact, score: (exact ? 10 : 0) + (dt == null ? 0 : Math.max(0, 5 - dt / 1800e3)) + (ls > 0 ? 2 : 0) });
  }
  if (!cand.length) return null; cand.sort((a, b) => b.score - a.score);
  if (cand.length > 1 && cand[0].score - cand[1].score < 3) return null;
  const c = cand[0]; const dt = Number.isFinite(ko) && c.m.t != null ? Math.abs(c.m.t - ko) : null;
  return { m: c.m, confidence: c.exact && dt != null && dt <= 30 * 60e3 ? 'high' : 'medium' };
};

// ---------- تخطيط الملعب: نتحقق من أن الإحداثيات فعلًا تطابق خطة اللعب، وإلا نترك العرض بدون ملعب (قائمة) بدل وضع لاعب في مكان غلط ----------
const parseFormation = (f: string): number[] | null => { const p = String(f ?? '').split('-').map((x) => Number(x)); return p.length >= 2 && p.length <= 6 && p.every((x) => Number.isInteger(x) && x > 0) && p.reduce((a, b) => a + b, 0) === 10 ? p : null; };
type LP = { name: string; number: string | null; id: string | null; pos: string | null; photo: string | null; captain: boolean; x?: number | null; y?: number | null; ord?: number | null; cat?: string | null; grid?: string | null };
const gridByCoords = (start: LP[], formation: string, flip: boolean): Map<LP, string> | null => {
  const f = parseFormation(formation); if (!f || start.length !== 11 || !start.every((p) => Number.isFinite(p.x as number) && Number.isFinite(p.y as number))) return null;
  const sizes = [1, ...f]; let best: { score: number; out: Map<LP, string> } | null = null;
  for (const [da, wa] of [['x', 'y'], ['y', 'x']] as const) for (const dir of [1, -1]) {
    const sorted = [...start].sort((a, b) => dir * ((a as Any)[da] - (b as Any)[da])); const groups: LP[][] = []; let i = 0;
    for (const n of sizes) { groups.push(sorted.slice(i, i + n)); i += n; }
    let spread = 0; let gap = Infinity; let ok = true;
    groups.forEach((g, gi) => {
      const v = g.map((p) => (p as Any)[da] as number); spread = Math.max(spread, Math.max(...v) - Math.min(...v));
      if (gi < groups.length - 1) { const nx = groups[gi + 1].map((p) => (p as Any)[da] as number); const gp = dir === 1 ? Math.min(...nx) - Math.max(...v) : Math.min(...v) - Math.max(...nx); if (gp <= 0) ok = false; gap = Math.min(gap, gp); }
    });
    if (!ok || !(gap > 0)) continue; const score = spread / gap; if (score > 0.7) continue;
    const out = new Map<LP, string>();
    groups.forEach((g, gi) => { const row = [...g].sort((a, b) => (flip ? -1 : 1) * ((a as Any)[wa] - (b as Any)[wa])); row.forEach((p, ci) => out.set(p, `${gi + 1}:${ci + 1}`)); });
    if (!best || score < best.score) best = { score, out };
  }
  return best ? best.out : null;
};
const CATROW = (c: string) => (/^g/i.test(c) ? 'G' : /^d/i.test(c) ? 'D' : /^m/i.test(c) ? 'M' : /^(f|a|s)/i.test(c) ? 'F' : '');
const gridByOrdinal = (start: LP[], formation: string): Map<LP, string> | null => {
  const f = parseFormation(formation); if (!f || start.length !== 11 || !start.every((p) => Number.isFinite(p.ord as number) && CATROW(String(p.cat ?? '')))) return null;
  const sorted = [...start].sort((a, b) => (a.ord as number) - (b.ord as number)); const sizes = [1, ...f]; const out = new Map<LP, string>(); let i = 0; const rowsCat: string[][] = [];
  sizes.forEach((n, gi) => { const g = sorted.slice(i, i + n); i += n; rowsCat.push(g.map((p) => CATROW(String(p.cat)))); g.forEach((p, ci) => out.set(p, `${gi + 1}:${ci + 1}`)); });
  const cnt = (c: string) => rowsCat.flat().filter((x) => x === c).length;
  if (rowsCat[0].some((c) => c !== 'G') || cnt('G') !== 1) return null;
  if (cnt('D') !== f[0] || cnt('F') !== f[f.length - 1] || cnt('M') !== f.slice(1, -1).reduce((a, b) => a + b, 0)) return null;
  if (rowsCat[1].some((c) => c !== 'D') || rowsCat[rowsCat.length - 1].some((c) => c !== 'F')) return null;
  return out;
};

// ---------- محوّلات المزوّدين ----------
interface DAdapter {
  name: DSrc;
  test(): Promise<Any>;
  day(date: string): Promise<DMatch[]>;
  events(ext: string): Promise<Any[]>;
  lineups(ext: string): Promise<Any | null>;
}
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const trimRaw = (v: Any, depth = 0): Any => (depth > 4 ? '…' : Array.isArray(v) ? v.slice(0, 3).map((x) => trimRaw(x, depth + 1)) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).slice(0, 30).map(([k, x]) => [k, trimRaw(x, depth + 1)])) : v);
// طلب واحد مع إعادة محاولة واحدة فقط للأخطاء المؤقتة (شبكة/5xx). أخطاء 4xx لا تُعاد.
const dFetch = async (label: string, url: string, headers: Record<string, string>, take: () => Promise<boolean>, cool: { until: number }): Promise<{ j: Any; rl: { remaining: string | null; limit: string | null } }> => {
  if (Date.now() < cool.until) throw new HttpErr(429, `${label}: تمّ إيقاف الطلبات مؤقتًا بعد تجاوز الحد`);
  if (!(await take())) throw new HttpErr(429, `تم الوصول للحد الداخلي لـ ${label}`);
  let last: Any = null;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const r = await fetch(url, { headers: { ...headers, Accept: 'application/json' } });
      const rl = { remaining: r.headers.get('x-ratelimit-remaining'), limit: r.headers.get('x-ratelimit-limit') };
      if (r.status === 401) throw new HttpErr(401, `المفتاح مرفوض من ${label}`);
      if (r.status === 403) throw new HttpErr(403, `${label}: هذه البيانات خارج الخطة الحالية`);
      if (r.status === 404) throw new HttpErr(404, `${label}: غير موجود`);
      if (r.status === 429) { const ra = Number(r.headers.get('retry-after')); cool.until = Date.now() + (Number.isFinite(ra) && ra > 0 ? Math.min(ra, 300) : 60) * 1000; throw new HttpErr(429, `انتهت حصة ${label}`); }
      if (r.status >= 500) { last = new HttpErr(502, `${label} رد برمز ${r.status}`); if (attempt === 0) { await sleep(350); continue; } throw last; }
      if (!r.ok) throw new HttpErr(r.status, `${label} رد برمز ${r.status}`);
      return { j: await r.json(), rl };
    } catch (e) {
      if (e instanceof HttpErr) throw e;
      last = new HttpErr(502, `تعذّر الاتصال بـ ${label}`); if (attempt === 0) { await sleep(350); continue; }
    }
  }
  throw last ?? new HttpErr(502, `تعذّر الاتصال بـ ${label}`);
};
const arr = (v: Any): Any[] => (Array.isArray(v) ? v : v && typeof v === 'object' ? Object.values(v).flatMap((x) => (Array.isArray(x) ? x : [])) : []);
const toMs = (v: Any): number | null => { if (v == null || v === '') return null; const n = Number(v); if (Number.isFinite(n) && n > 1e9) return n < 1e12 ? n * 1000 : n; const t = new Date(String(v).includes('T') || /Z|[+-]\d\d:?\d\d$/.test(String(v)) ? String(v) : String(v).replace(' ', 'T') + 'Z').getTime(); return Number.isFinite(t) ? t : null; };

function pitchAdapter(key: string, take: () => Promise<boolean>, cool: { until: number }): DAdapter {
  const get = (path: string) => dFetch('PitchAPI', PA + path, { 'X-API-KEY': key }, take, cool);
  return {
    name: 'pitchapi',
    async test() { const d = new Date().toISOString().slice(0, 10); const { j, rl } = await get(`/date/${d}?status=all`); const ms = arr(j?.data?.matches ?? j?.data); return { ok: true, count: ms.length, remaining: rl.remaining, limit: rl.limit }; },
    async day(date) {
      const { j } = await get(`/date/${date}?status=all`);
      return arr(j?.data?.matches).map((m: Any) => ({ id: String(m.id), home: { id: String(m.home_team?.id ?? ''), name: nameOf(m.home_team) }, away: { id: String(m.away_team?.id ?? ''), name: nameOf(m.away_team) }, t: toMs(m.time_utc), league: nameOf(m.league), hs: numOrNull(m.score_home), as: numOrNull(m.score_away) })).filter((m: DMatch) => m.id && m.home.name && m.away.name);
    },
    // 404 على مباراة مربوطة = لم تُنشر بياناتها بعد (مثلًا التشكيلة لم تُعلن): فارغ وليس خطأ اتصال
    async events(ext) { try { const { j } = await get(`/matches/${encodeURIComponent(ext)}/events`); return Array.isArray(j?.data?.events) ? j.data.events : []; } catch (e) { if ((e as HttpErr).status === 404) return []; throw e; } },
    async lineups(ext) { try { const { j } = await get(`/matches/${encodeURIComponent(ext)}/lineups`); return j?.data ?? null; } catch (e) { if ((e as HttpErr).status === 404) return null; throw e; } },
  };
}
// GOAL API: المسارات من توثيقهم المنشور؛ شكل الرد غير موثّق بالكامل فالقراءة هنا متحفّظة (أي حقل غير مؤكد = لا نعرضه).
function goalAdapter(key: string, take: () => Promise<boolean>, cool: { until: number }): DAdapter {
  const get = (path: string) => dFetch('GOAL API', GA + path, { Authorization: `Bearer ${key}`, 'X-API-Key': key }, take, cool);
  const soft = async (path: string) => { try { return (await get(path)).j; } catch (e) { if ((e as HttpErr).status === 404) return null; throw e; } };
  const fxOf = (m: Any): DMatch | null => {
    const hn = nameOf(m.homeTeam ?? m.home_team ?? m.home ?? m.homeName); const an = nameOf(m.awayTeam ?? m.away_team ?? m.away ?? m.awayName);
    const id = m.id ?? m.fixtureId ?? m.fixture_id; if (id == null || !hn || !an) return null;
    return { id: String(id), home: { id: String(m.homeTeam?.id ?? m.homeTeamId ?? m.home_team_id ?? ''), name: hn }, away: { id: String(m.awayTeam?.id ?? m.awayTeamId ?? m.away_team_id ?? ''), name: an }, t: toMs(m.kickoff ?? m.date ?? m.startTime ?? m.start_time ?? m.matchDate ?? m.datetime ?? m.timestamp), league: nameOf(m.league ?? m.competition ?? m.leagueName ?? m.league_name), hs: numOrNull(m.homeScore ?? m.home_score ?? m.score?.home), as: numOrNull(m.awayScore ?? m.away_score ?? m.score?.away) };
  };
  return {
    name: 'goalapi',
    async test() { const d = new Date().toISOString().slice(0, 10); const { j, rl } = await get(`/fixtures/date/${d}?limit=1`); return { ok: true, count: arr(j?.data).length, remaining: rl.remaining, limit: rl.limit }; },
    async day(date) {
      const out: DMatch[] = []; let prevFirst = '';
      for (let page = 1; page <= 12; page++) { // لا نعرف اسم معامل الصفحات بيقين؛ نتوقف لو الصفحة رجعت نفس أول عنصر
        const { j } = await get(`/fixtures/date/${date}?limit=100&page=${page}`); const rows = arr(j?.data ?? j); const first = rows[0] ? String(rows[0].id ?? '') : '';
        if (!rows.length || (page > 1 && first === prevFirst)) break; prevFirst = first;
        for (const r of rows) { const m = fxOf(r); if (m) out.push(m); } if (rows.length < 100) break;
      }
      return out;
    },
    async events(ext) {
      const id = encodeURIComponent(ext); const [a, b, c] = await Promise.all([soft(`/fixtures/${id}/events`), soft(`/fixtures/${id}/cards`), soft(`/fixtures/${id}/substitutions`)]);
      const tag = (j: Any, k: string) => arr(j?.data ?? j).map((x: Any) => ({ ...x, __k: k }));
      return [...tag(a, 'events'), ...tag(b, 'cards'), ...tag(c, 'subs')];
    },
    async lineups(ext) { const j = await soft(`/fixtures/${encodeURIComponent(ext)}/lineups`); return j ? (j.data ?? j) : null; },
  };
}

// ---------- تحويل ردود المزوّدين لشكل الموقع ----------
const nm = (v: Any) => String(v ?? '').trim();
const periodLabel = (t: string) => (/half.?time|\bht\b/.test(t) ? 'half_time' : /full.?time|\bft\b|match.?end/.test(t) ? 'full_time' : /second.?half|2nd.?half/.test(t) ? 'second_half' : /first.?half|kick.?off|match.?start/.test(t) ? 'kick_off' : /extra/.test(t) ? 'extra_time' : /penalt.*shoot|shoot.?out/.test(t) ? 'shootout' : '');
type SEv = { minute: number | null; extra: number | null; team_id: number | null; player: string; assist: string; type: string; detail: string; _side: 'home' | 'away' | null };
const finishEvents = (raw: SEv[], hid: number, aid: number): Any[] => {
  const seen = new Set<string>(); const out: { e: SEv; i: number }[] = [];
  raw.forEach((e, i) => { const k = [e.type, e.minute, e.extra, e._side, e.player.toLowerCase(), e.assist.toLowerCase(), e.detail].join('|'); if (seen.has(k)) return; seen.add(k); out.push({ e, i }); });
  out.sort((a, b) => ((a.e.minute ?? -1) - (b.e.minute ?? -1)) || ((a.e.extra ?? 0) - (b.e.extra ?? 0)) || a.i - b.i);
  return out.map(({ e }) => ({ minute: e.minute, extra: e.extra, team_id: e._side === 'home' ? hid : e._side === 'away' ? aid : null, player: e.player, assist: e.assist, type: e.type, detail: e.detail }));
};
const mapPitchEvents = (rows: Any[], mp: { home_ext: string; away_ext: string }, hid: number, aid: number) => {
  const raw: SEv[] = []; const unmapped: Record<string, number> = {};
  for (const e of rows) {
    const t = String(e.event_type ?? '').toLowerCase().replace(/[\s-]+/g, '_'); let type = ''; let detail = '';
    if (t === 'goal') { type = 'goal'; detail = e.is_own_goal ? 'Own Goal' : e.is_penalty ? 'Penalty' : ''; }
    else if (t === 'own_goal') { type = 'goal'; detail = 'Own Goal'; }
    else if (t === 'penalty') { type = 'penalty'; detail = 'Penalty'; }
    else if (t === 'yellow_card' || t === 'yellowcard') { type = 'card'; detail = 'Yellow Card'; }
    else if (t === 'red_card' || t === 'redcard') { type = 'card'; detail = 'Red Card'; }
    else if (t === 'second_yellow' || t === 'secondyellow') { type = 'card'; detail = 'Second Yellow'; }
    else if (t === 'substitution') { type = 'subst'; }
    else if (/disallow|cancel|var/.test(t)) { type = 'var'; detail = /disallow|cancel/.test(t) ? 'Goal Disallowed' : 'VAR'; }
    else if (periodLabel(t)) { type = 'period'; detail = periodLabel(t); }
    else { unmapped[t || '?'] = (unmapped[t || '?'] ?? 0) + 1; continue; }
    const tid = nm(e.team_id); const side = tid && tid === mp.home_ext ? 'home' : tid && tid === mp.away_ext ? 'away' : null;
    if (type !== 'period' && !side) { unmapped[`${t}(no-team)`] = (unmapped[`${t}(no-team)`] ?? 0) + 1; continue; }
    raw.push({ minute: numOrNull(e.minute), extra: numOrNull(e.minute_added) || null, team_id: null, player: nm(nameOf(e.player)), assist: type === 'subst' ? nm(nameOf(e.sub_in_player)) : '', type, detail, _side: side });
  }
  return { events: finishEvents(raw, hid, aid), unmapped };
};
const mapGoalEvents = (rows: Any[], hid: number, aid: number) => {
  const raw: SEv[] = []; const unmapped: Record<string, number> = {};
  for (const e of rows) {
    const t = String(e.type ?? e.eventType ?? e.event_type ?? e.detail ?? '').toLowerCase(); const k = e.__k; let type = ''; let detail = '';
    if (/own.?goal/.test(t)) { type = 'goal'; detail = 'Own Goal'; }
    else if (/penalty/.test(t) && /miss|save/.test(t)) { type = 'penalty'; detail = 'Penalty'; }
    else if (/penalty/.test(t) && !/card/.test(t)) { type = 'goal'; detail = 'Penalty'; }
    else if (/second.?yellow|yellow.?red/.test(t)) { type = 'card'; detail = 'Second Yellow'; }
    else if (/red/.test(t)) { type = 'card'; detail = 'Red Card'; }
    else if (/yellow/.test(t)) { type = 'card'; detail = 'Yellow Card'; }
    else if (/sub/.test(t) || k === 'subs') { type = 'subst'; }
    else if (/goal/.test(t) || (k === 'events' && /goalscorer|scorer/.test(Object.keys(e).join(' ').toLowerCase()))) { type = 'goal'; }
    else if (/disallow|var/.test(t)) { type = 'var'; detail = /disallow/.test(t) ? 'Goal Disallowed' : 'VAR'; }
    else if (periodLabel(t)) { type = 'period'; detail = periodLabel(t); }
    else { unmapped[t || '?'] = (unmapped[t || '?'] ?? 0) + 1; continue; }
    const sRaw = String(e.side ?? e.team_side ?? e.teamSide ?? e.homeAway ?? e.home_away ?? (e.isHome === true || e.is_home === true ? 'home' : e.isHome === false || e.is_home === false ? 'away' : '')).toLowerCase();
    const side = sRaw === 'home' || sRaw === 'h' || sRaw === '1' ? 'home' : sRaw === 'away' || sRaw === 'a' || sRaw === '2' ? 'away' : null;
    if (type !== 'period' && !side) { unmapped[`${t}(no-side)`] = (unmapped[`${t}(no-side)`] ?? 0) + 1; continue; }
    raw.push({ minute: numOrNull(e.minute ?? e.time ?? e.elapsed), extra: numOrNull(e.extra ?? e.minuteExtra ?? e.added_time ?? e.minute_added) || null, team_id: null, player: nm(nameOf(e.player ?? e.playerName ?? e.player_name ?? e.goalscorer ?? e.scorer ?? e.playerOut)), assist: nm(nameOf(e.assist ?? e.assistName ?? e.assist_name ?? e.playerIn ?? e.player_in)), type, detail, _side: side });
  }
  return { events: finishEvents(raw, hid, aid), unmapped };
};
const finishSide = (start: LP[], subs: LP[], formation: string, grid: Map<LP, string> | null, coach: string, coachPhoto: string | null, confirmed: boolean, teamId: number) => ({
  team_id: teamId, formation, coach, coach_photo: coachPhoto, confirmed, status: confirmed ? 'official' : 'predicted',
  start: start.map((p) => ({ id: null, name: p.name, number: p.number, pos: p.pos, grid: grid?.get(p) ?? null, captain: p.captain, photo: p.photo })),
  subs: subs.map((p) => ({ id: null, name: p.name, number: p.number, pos: p.pos, grid: null, captain: false, photo: p.photo })),
});
const safeImg = (u: Any) => (typeof u === 'string' && /^https:\/\//i.test(u) ? u : null);
const mapPitchLineups = (raw: Any, hid: number, aid: number, flip: boolean): Any[] => {
  if (!raw) return [];
  const side = (s: Any, teamId: number) => {
    const rows = (a: Any): LP[] => (Array.isArray(a) ? a : []).map((p: Any) => ({ name: nm(p.name), number: p.shirt_number != null && p.shirt_number !== '' ? String(p.shirt_number) : null, id: null, pos: null, photo: safeImg(p.image_url ?? p.photo), captain: p.is_captain === true, x: numOrNull(p.pitch_x), y: numOrNull(p.pitch_y) })).filter((p) => p.name);
    const start = rows(s?.starters); const subs = rows(s?.subs); if (!start.length) return null;
    const formation = nm(s?.formation); const grid = gridByCoords(start, formation, flip);
    return finishSide(start, subs, formation, grid, nm(nameOf(s?.coach)), safeImg(s?.coach?.image_url), s?.confirmed === true, teamId);
  };
  return [side(raw.home, hid), side(raw.away, aid)].filter(Boolean) as Any[];
};
const mapGoalLineups = (raw: Any, hid: number, aid: number): Any[] => {
  if (!raw || typeof raw !== 'object') return [];
  // نقسم اللاعبين لفريقين فقط لو الرد يفصلهم صراحة؛ غير كده لا نخمّن
  const startAll = raw.startingLineups ?? raw.starting_lineups ?? raw.lineups ?? raw;
  const pick = (k: 'home' | 'away') => raw[k] ?? startAll?.[k] ?? null;
  const parts: Record<'home' | 'away', Any> = { home: pick('home'), away: pick('away') };
  const sideRows = (k: 'home' | 'away'): { starters: Any[]; subs: Any[]; formation: string; coach: string; confirmed: boolean | null } | null => {
    const s = parts[k]; let starters: Any[] = []; let subs: Any[] = []; let coach = ''; let formation = nm(raw[`${k}Formation`] ?? raw[`${k}_formation`]); let confirmed: boolean | null = null;
    if (Array.isArray(s)) starters = s;
    else if (s && typeof s === 'object') { starters = arr(s.startingLineups ?? s.starting ?? s.starters ?? s.lineup ?? []); subs = arr(s.substitutes ?? s.subs ?? s.bench ?? []); coach = nm(nameOf(s.coach ?? s.manager)); formation = nm(s.formation) || formation; if (typeof s.confirmed === 'boolean') confirmed = s.confirmed; }
    else if (Array.isArray(startAll)) { const rows = startAll.filter((r: Any) => { const v = String(r.side ?? r.team_side ?? r.teamSide ?? r.homeAway ?? (r.isHome === true ? 'home' : r.isHome === false ? 'away' : '')).toLowerCase(); return v === k; }); starters = rows; }
    if (!starters.length) return null;
    const sub2 = arr(raw.substitutes ?? raw.subs ?? []).filter((r: Any) => String(r.side ?? r.teamSide ?? '').toLowerCase() === k); if (!subs.length) subs = sub2;
    return { starters, subs, formation, coach, confirmed };
  };
  const toLP = (p: Any): LP => ({ name: nm(p.lineupPlayer ?? p.name ?? p.playerName ?? nameOf(p.player)), number: p.lineupNumber != null ? String(p.lineupNumber) : p.number != null ? String(p.number) : null, id: null, pos: CATROW(String(p.playerPosition ?? p.position ?? '')) || null, photo: safeImg(p.playerImage ?? p.photo ?? p.image), captain: p.captain === true || p.isCaptain === true, ord: numOrNull(p.lineupPosition), cat: String(p.playerPosition ?? p.position ?? '') });
  const out: Any[] = [];
  for (const k of ['home', 'away'] as const) {
    const s = sideRows(k); if (!s) continue; const start = s.starters.map(toLP).filter((p) => p.name); const subs = s.subs.map(toLP).filter((p) => p.name); if (!start.length) continue;
    out.push({ ...finishSide(start, subs, s.formation, gridByOrdinal(start, s.formation), s.coach, null, s.confirmed === true, k === 'home' ? hid : aid), __conf: s.confirmed });
  }
  return out;
};

// ---------- المُدير: الإعدادات + الفحص + الربط + الجلب + الكاش ----------
function detailKit(ctx: { admin: Any; cairo: (o?: number) => string; budget: (scope: string, d: number, m: number) => () => Promise<boolean>; cached: (k: string, ttl: number | ((v: Any) => number), fn: () => Promise<Any>) => Promise<Any>; fixtures: (src: 'sportapi' | 'sportsrc', date: string) => Promise<Any[]> }) {
  const { admin, cairo, budget, cached, fixtures } = ctx;
  const cool: Record<DSrc, { until: number }> = { pitchapi: { until: 0 }, goalapi: { until: 0 } };
  const inflight = new Map<string, Promise<Any>>();
  const once = <T>(k: string, fn: () => Promise<T>): Promise<T> => { const e = inflight.get(k); if (e) return e as Promise<T>; const p = fn().finally(() => inflight.delete(k)); inflight.set(k, p); return p; };
  const getCfg = async (): Promise<DCfg> => { try { const r = await admin.from('site_settings').select('value').eq('key', 'detail_sources').maybeSingle(); return normDCfg(r.data?.value); } catch { return normDCfg(null); } };
  const keyFor = async (p: DSrc): Promise<{ key: string; source: 'db' | 'env' | 'none' }> => {
    try { const r = await admin.from('detail_provider_secrets').select('secret').eq('provider', p).maybeSingle(); if (r.data?.secret) return { key: String(r.data.secret), source: 'db' }; } catch { /* */ }
    const e = Deno.env.get(p === 'pitchapi' ? 'PITCHAPI_KEY' : 'GOALAPI_KEY') ?? ''; return e ? { key: e, source: 'env' } : { key: '', source: 'none' };
  };
  const adapterFor = async (p: DSrc, cfg: DCfg): Promise<DAdapter | null> => {
    const k = await keyFor(p); if (!k.key) return null; const b = budget(DSCOPE[p], cfg[p].daily_limit, cfg[p].minute_limit);
    return p === 'pitchapi' ? pitchAdapter(k.key, b, cool[p]) : goalAdapter(k.key, b, cool[p]);
  };
  const note = async (p: DSrc, ok: boolean, msg = '', code: number | null = null) => {
    const k = `dn:${p}:${ok ? 1 : 0}`; if (memGet(k)) return; memSet(k, 1, 30e3);
    try { await admin.from('detail_source_status').upsert(ok ? { provider: p, last_ok_at: new Date().toISOString(), updated_at: new Date().toISOString() } : { provider: p, last_error: String(msg).slice(0, 300), last_error_at: new Date().toISOString(), last_http: code, updated_at: new Date().toISOString() }, { onConflict: 'provider' }); } catch { /* */ }
  };
  const dayList = (a: DAdapter, date: string): Promise<DMatch[]> => once(`dl:${a.name}:${date}`, () => cached(`dday:${a.name}:${date}`, date >= cairo() ? 20 * 60e3 : 6 * 3600e3, () => a.day(date)));
  const dkDates = (fx: Any): string[] => { const t = fx.kickoff ? new Date(fx.kickoff).getTime() : NaN; if (!Number.isFinite(t)) return []; const d = (o: number) => new Date(t + o).toISOString().slice(0, 10); return [...new Set([d(0), d(-3 * 3600e3), d(3 * 3600e3)])]; };
  // الربط: الجدول المحفوظ أولًا، ثم البحث في قائمة اليوم عند المزوّد (طلب واحد لليوم كله) ثم الحفظ
  const mapFor = async (a: DAdapter, fx: Any): Promise<{ ext: string; home_ext: string; away_ext: string; confidence: string; hs: number | null; as: number | null } | null> => {
    const fid = Number(fx.fixture_id);
    try { const r = await admin.from('match_source_map').select('ext_id,home_ext,away_ext,confidence').eq('fixture_id', fid).eq('provider', a.name).maybeSingle(); if (r.data?.ext_id) return { ext: String(r.data.ext_id), home_ext: String(r.data.home_ext ?? ''), away_ext: String(r.data.away_ext ?? ''), confidence: String(r.data.confidence ?? ''), hs: null, as: null }; } catch { /* */ }
    const nk = `nomap:${a.name}:${fid}`; if (memGet(nk)) return null;
    let found: ReturnType<typeof pickMatch> = null;
    for (const d of dkDates(fx)) { const list = await dayList(a, d); found = pickMatch(list, fx); if (found) break; }
    if (!found) { memSet(nk, 1, 10 * 60e3); return null; }
    const m = found.m;
    try { await admin.from('match_source_map').upsert({ fixture_id: fid, provider: a.name, ext_id: m.id, home_ext: m.home.id, away_ext: m.away.id, confidence: found.confidence, matched_at: new Date().toISOString() }, { onConflict: 'fixture_id,provider' }); } catch { /* */ }
    return { ext: m.id, home_ext: m.home.id, away_ext: m.away.id, confidence: found.confidence, hs: m.hs, as: m.as };
  };
  const lineupTtl = (fx: Any, v: Any) => {
    if (Array.isArray(v) && v.length && v.every((l: Any) => l.confirmed)) return fx.status === 'finished' ? 24 * 3600e3 : 6 * 3600e3;
    if (fx.status === 'finished') return 24 * 3600e3; if (fx.status === 'live') return 10 * 60e3;
    const mins = fx.kickoff ? (new Date(fx.kickoff).getTime() - Date.now()) / 60e3 : 999;
    return mins > 360 ? 90 * 60e3 : mins > 75 ? 15 * 60e3 : 5 * 60e3;
  };
  const eventsTtl = (fx: Any) => (fx.status === 'live' ? 60e3 : fx.status === 'finished' ? (fx.kickoff && Date.now() - new Date(fx.kickoff).getTime() > 150 * 60e3 ? 24 * 3600e3 : 3 * 60e3) : 5 * 60e3);
  const finalised = (fx: Any) => fx.status === 'finished' && fx.kickoff && Date.now() - new Date(fx.kickoff).getTime() > 150 * 60e3;
  const storeGet = async (fid: number, kind: string, p: DSrc): Promise<Any | null> => { try { const r = await admin.from('match_detail_store').select('payload').eq('fixture_id', fid).eq('kind', kind).eq('provider', p).eq('finalized', true).maybeSingle(); return r.data?.payload ?? null; } catch { return null; } };
  const storePut = async (fid: number, kind: string, p: DSrc, payload: Any) => { try { await admin.from('match_detail_store').upsert({ fixture_id: fid, kind, provider: p, payload, finalized: true, updated_at: new Date().toISOString() }, { onConflict: 'fixture_id,kind' }); } catch { /* */ } };

  type Res = { mapped: boolean; reason?: string; events: Any[] | null; lineups: Any[] | null; ext?: string; confidence?: string; unmapped?: Record<string, number> };
  // يجلب تشكيلات وأحداث مباراة واحدة من مزوّد واحد. «لم تُعلن/لا أحداث بعد» ليست خطأ؛ الخطأ فقط (اتصال/مفتاح/حد/خطة).
  const via = async (p: DSrc, fx: Any, hid: number, aid: number, cfg: DCfg): Promise<Res> => {
    const fid = Number(fx.fixture_id);
    const sE = finalised(fx) ? await storeGet(fid, 'events', p) : null; const sL = finalised(fx) ? await storeGet(fid, 'lineups', p) : null;
    if (sE && sL) return { mapped: true, events: sE, lineups: sL };
    const a = await adapterFor(p, cfg); if (!a) return { mapped: false, reason: 'no_key', events: null, lineups: null };
    const mp = await mapFor(a, fx); if (!mp) return { mapped: false, reason: 'not_found', events: null, lineups: null };
    // تأكيد إضافي بالنتيجة النهائية لو الاتنين عندهم نتيجة
    if (fx.status === 'finished' && mp.hs != null && mp.as != null && fx.home_score != null && fx.away_score != null && (mp.hs !== Number(fx.home_score) || mp.as !== Number(fx.away_score))) {
      try { await admin.from('match_source_map').delete().eq('fixture_id', fid).eq('provider', p); } catch { /* */ }
      return { mapped: false, reason: 'score_mismatch', events: null, lineups: null };
    }
    let unmapped: Record<string, number> | undefined;
    const evP = sE ? Promise.resolve(sE) : fx.status === 'scheduled' ? Promise.resolve([]) : once(`dev:${p}:${fid}`, () => cached(`dev:${p}:${fid}`, eventsTtl(fx), async () => {
      const rows = await a.events(mp.ext); const r = p === 'pitchapi' ? mapPitchEvents(rows, mp, hid, aid) : mapGoalEvents(rows, hid, aid); unmapped = r.unmapped; return r.events;
    }));
    const luP = sL ? Promise.resolve(sL) : once(`dlu:${p}:${fid}`, () => cached(`dlu:${p}:${fid}`, (v: Any) => lineupTtl(fx, v), async () => {
      const raw = await a.lineups(mp.ext); if (!raw) return [];
      if (p === 'pitchapi') {
        const names = [nameOf(raw.home_team), nameOf(raw.away_team)]; // تحقق ثانٍ: اللاعبون يخصّون نفس المباراة
        if (names[0] && names[1] && (!teamEq(fx.home_team, names[0]) || !teamEq(fx.away_team, names[1]))) throw new HttpErr(409, 'تشكيلة لا تخص هذه المباراة');
        return mapPitchLineups(raw, hid, aid, cfg.pitchapi.flip_width);
      }
      const ls = mapGoalLineups(raw, hid, aid);
      // GOAL لا يوثّق علامة التأكيد: قبل المباراة لا نعتبر التشكيلة رسمية إلا لو أعطى المصدر تأكيدًا صريحًا
      return ls.map((l: Any) => { const conf = fx.status !== 'scheduled' || l.__conf === true; const { __conf, ...rest } = l; void __conf; return { ...rest, confirmed: conf, status: conf ? 'official' : 'predicted' }; });
    }));
    const [events, lineups] = await Promise.all([evP, luP]);
    if (finalised(fx)) { if (!sE && Array.isArray(events) && events.length) await storePut(fid, 'events', p, events); if (!sL && Array.isArray(lineups) && lineups.length) await storePut(fid, 'lineups', p, lineups); }
    return { mapped: true, events, lineups, ext: mp.ext, confidence: mp.confidence, unmapped };
  };

  // الاستدعاء العام من صفحة المباراة: الأساسي ثم الاحتياطي عند الخطأ الحقيقي أو عدم وجود المباراة عنده
  const resolve = async (fx: Any, hid: number, aid: number) => {
    const cfg = await getCfg(); const order = [cfg.primary, cfg.fallback].filter((x, i, ar): x is DSrc => (x === 'pitchapi' || x === 'goalapi') && ar.indexOf(x) === i && cfg[x as DSrc].enabled);
    const trail: Any[] = [];
    for (const p of order) {
      try {
        const r = await via(p, fx, hid, aid, cfg); trail.push({ source: p, mapped: r.mapped, reason: r.reason ?? null });
        if (r.mapped) { await note(p, true); return { source: p as DSrc, events: r.events ?? [], lineups: r.lineups ?? [], trail }; }
      } catch (e) { const he = e as HttpErr; trail.push({ source: p, error: String(he.message), status: he.status ?? null }); if (he.status !== 404) await note(p, false, String(he.message), he.status ?? null); }
    }
    return { source: null as DSrc | null, events: null as Any[] | null, lineups: null as Any[] | null, trail };
  };

  /* ---------------- إجراءات المسؤول ---------------- */
  const statusAll = async () => {
    const cfg = await getCfg(); const out: Any = {};
    for (const p of DSRCS) {
      const k = await keyFor(p); let st: Any = null; let used: number | null = null; let l4 = '';
      try { const r = await admin.from('detail_source_status').select('*').eq('provider', p).maybeSingle(); st = r.data ?? null; } catch { /* */ }
      try { const r = await admin.from('api_budget').select('used').eq('bucket', `d:${DSCOPE[p]}:${cairo()}`).maybeSingle(); used = r.data?.used ?? 0; } catch { /* */ }
      l4 = k.key ? k.key.slice(-4) : '';
      out[p] = { label: DLABEL[p], hasKey: Boolean(k.key), keySource: k.source, last4: l4, enabled: cfg[p].enabled, daily_limit: cfg[p].daily_limit, minute_limit: cfg[p].minute_limit, flip_width: cfg[p].flip_width, used_today: used, last_ok_at: st?.last_ok_at ?? null, last_error: st?.last_error ?? null, last_error_at: st?.last_error_at ?? null, last_http: st?.last_http ?? null, last_test: st?.last_test ?? null };
    }
    return { config: { primary: cfg.primary, fallback: cfg.fallback }, sources: out };
  };
  const adminAction = async (action: string, body: Any): Promise<Response> => {
    if (action === 'detail_get') return json(await statusAll());
    if (action === 'detail_set') {
      const cur = await getCfg(); const inp = body?.config ?? {}; const next = normDCfg({ ...cur, ...inp, pitchapi: { ...cur.pitchapi, ...(inp.pitchapi ?? {}) }, goalapi: { ...cur.goalapi, ...(inp.goalapi ?? {}) } });
      if (inp.primary && inp.fallback && inp.primary === inp.fallback && inp.fallback !== 'none') return json({ error: 'المصدر الأساسي والاحتياطي لازم يكونوا مختلفين.' }, 400);
      for (const p of DSRCS) if (next[p].enabled && !(await keyFor(p)).key) return json({ error: `أضف مفتاح ${DLABEL[p]} الأول قبل التفعيل.` }, 400);
      const { error } = await admin.from('site_settings').upsert({ key: 'detail_sources', value: next, updated_at: new Date().toISOString() }, { onConflict: 'key' });
      if (error) return json({ error: error.message }, 500); MEM.clear(); return json(await statusAll());
    }
    if (action === 'detail_key_set') {
      const p = String(body?.provider) as DSrc; if (!DSRCS.includes(p)) return json({ error: 'مصدر غير معتمد.' }, 400);
      const key = String(body?.key ?? '').trim(); if (key.length < 8 || key.length > 300 || /\s/.test(key)) return json({ error: 'المفتاح غير صالح.' }, 400);
      const { error } = await admin.from('detail_provider_secrets').upsert({ provider: p, secret: key, updated_at: new Date().toISOString() }, { onConflict: 'provider' });
      if (error) return json({ error: 'تعذّر حفظ المفتاح. شغّل ملف supabase-detail-sources.sql أولًا.' }, 500); MEM.clear(); return json({ ok: true, last4: key.slice(-4) });
    }
    if (action === 'detail_key_clear') {
      const p = String(body?.provider) as DSrc; if (!DSRCS.includes(p)) return json({ error: 'مصدر غير معتمد.' }, 400);
      await admin.from('detail_provider_secrets').delete().eq('provider', p);
      const cfg = await getCfg(); if (cfg[p].enabled && !(await keyFor(p)).key) { cfg[p].enabled = false; await admin.from('site_settings').upsert({ key: 'detail_sources', value: cfg, updated_at: new Date().toISOString() }, { onConflict: 'key' }); }
      MEM.clear(); return json({ ok: true });
    }
    if (action === 'detail_test') {
      const p = String(body?.provider) as DSrc; if (!DSRCS.includes(p)) return json({ error: 'مصدر غير معتمد.' }, 400);
      const cfg = await getCfg(); const a = await adapterFor(p, cfg); if (!a) return json({ source: p, ok: false, error: 'المفتاح غير مضاف.' });
      cool[p].until = 0; const t0 = Date.now();
      try { const r = await a.test(); const res = { source: p, ...r, ms: Date.now() - t0 }; try { await admin.from('detail_source_status').upsert({ provider: p, last_ok_at: new Date().toISOString(), last_test: { ok: true, at: new Date().toISOString(), count: r.count, remaining: r.remaining ?? null, limit: r.limit ?? null }, updated_at: new Date().toISOString() }, { onConflict: 'provider' }); } catch { /* */ } return json(res); }
      catch (e) { const he = e as HttpErr; try { await admin.from('detail_source_status').upsert({ provider: p, last_error: String(he.message).slice(0, 300), last_error_at: new Date().toISOString(), last_http: he.status ?? null, last_test: { ok: false, at: new Date().toISOString(), error: String(he.message) }, updated_at: new Date().toISOString() }, { onConflict: 'provider' }); } catch { /* */ } return json({ source: p, ok: false, status: he.status ?? null, error: String(he.message) }); }
    }
    if (action === 'detail_probe') { // فحص مباراة محددة من SportAPI/SportSRC: الربط + عدد الأحداث + حالة التشكيلة + عيّنة خام (بدون مفاتيح)
      const fid = Number(body?.fid); if (!Number.isFinite(fid)) return json({ error: 'رقم المباراة غير صالح.' }, 400); const cfg = await getCfg(); const out: Any = { fixture_id: fid };
      const src: 'sportapi' | 'sportsrc' = fid >= 5000000000 ? 'sportapi' : 'sportsrc'; const days = [String(body?.date ?? ''), cairo(), cairo(-1), cairo(1), cairo(-2), cairo(-3)].filter((d, i, ar) => /^\d{4}-\d{2}-\d{2}$/.test(d) && ar.indexOf(d) === i);
      let fx: Any = null; for (const d of days) { try { const l = await fixtures(src, d); fx = l.find((x: Any) => x.fixture_id === fid) ?? null; if (fx) break; } catch { /* */ } }
      if (!fx) return json({ ...out, error: 'المباراة غير موجودة في قوائم آخر أيام.' }, 404);
      out.fixture = { home: fx.home_team, away: fx.away_team, kickoff: fx.kickoff, status: fx.status, league: fx.league };
      for (const p of DSRCS) {
        const a = await adapterFor(p, cfg); if (!a) { out[p] = { error: 'المفتاح غير مضاف.' }; continue; }
        try {
          const mp = await mapFor(a, fx); if (!mp) { out[p] = { mapped: false }; continue; }
          const rowsE = fx.status === 'scheduled' ? [] : await a.events(mp.ext).catch((e: Any) => { if ((e as HttpErr).status === 404) return []; throw e; }); const rawL = await a.lineups(mp.ext).catch((e: Any) => { if ((e as HttpErr).status === 404) return null; throw e; });
          const hid = fx.home_id ?? -1; const aid = fx.away_id ?? -2; const ev = p === 'pitchapi' ? mapPitchEvents(rowsE, mp, hid, aid) : mapGoalEvents(rowsE, hid, aid); const ln = p === 'pitchapi' ? mapPitchLineups(rawL, hid, aid, cfg.pitchapi.flip_width) : mapGoalLineups(rawL, hid, aid);
          out[p] = { mapped: true, ext: mp.ext, confidence: mp.confidence, events: ev.events.length, unmapped_event_types: ev.unmapped, lineups: ln.map((l: Any) => ({ team_id: l.team_id, formation: l.formation, status: l.status, starters: l.start.length, subs: l.subs.length, pitch: l.start.every((x: Any) => x.grid) })), sample: { event: trimRaw(rowsE[0] ?? null), lineup: trimRaw(rawL) } };
        } catch (e) { out[p] = { error: String((e as HttpErr).message), status: (e as HttpErr).status ?? null }; }
      }
      return json(out);
    }
    if (action === 'detail_coverage') { // تقرير تغطية حقيقي من المزوّد نفسه للفرق والبطولات المستهدفة
      const p = String(body?.provider) as DSrc; if (!DSRCS.includes(p)) return json({ error: 'مصدر غير معتمد.' }, 400);
      const cfg = await getCfg(); const a = await adapterFor(p, cfg); if (!a) return json({ error: 'المفتاح غير مضاف.' }, 400);
      const teams: string[] = (Array.isArray(body?.teams) ? body.teams : []).map((x: Any) => String(x).slice(0, 60)).filter(Boolean).slice(0, 80);
      const comps: string[] = (Array.isArray(body?.competitions) ? body.competitions : []).map((x: Any) => String(x).slice(0, 80)).filter(Boolean).slice(0, 30);
      const n = Math.min(5, Math.max(1, Number(body?.days) || 3)); const dates = Array.from({ length: n }, (_, i) => cairo(-i - (body?.skip_today ? 1 : 0)));
      const rep: Any = { provider: p, label: DLABEL[p], generated_at: new Date().toISOString(), days: dates, total_matches: 0, leagues: {}, teams: {}, competitions: {}, samples: [], errors: [], notes: [] };
      const all: DMatch[] = [];
      for (const d of dates) { try { const l = await a.day(d); all.push(...l.map((m) => ({ ...m, _d: d } as Any))); } catch (e) { rep.errors.push({ step: `day ${d}`, status: (e as HttpErr).status ?? null, error: String((e as HttpErr).message) }); if ([401, 403, 429].includes((e as HttpErr).status)) break; } }
      rep.total_matches = all.length; for (const m of all) rep.leagues[m.league || '—'] = (rep.leagues[m.league || '—'] ?? 0) + 1;
      for (const t of teams) { const hits = all.filter((m) => teamEq(t, m.home.name) || teamEq(t, m.away.name)); const ex = hits.filter((m) => teamEq(t, m.home.name) === 2 || teamEq(t, m.away.name) === 2); const part = hits.filter((m) => !ex.includes(m)); rep.teams[t] = { matches: ex.length, partial: part.length, example: ex[0] ? `${ex[0].home.name} - ${ex[0].away.name}` : null, partial_example: part[0] ? `${part[0].home.name} - ${part[0].away.name}` : null }; }
      const NAT = new Set(['english', 'spanish', 'italian', 'german', 'french', 'egyptian', 'saudi', 'portuguese', 'dutch', 'turkish', 'uefa', 'fifa']);
      const core = (x: string) => teamKey(x.replace(/\bafcon\b/i, 'africa cup of nations')).filter((t) => !NAT.has(t)).sort().join(' ');
      for (const c of comps) { const ck = core(c); const stripped = teamKey(c).some((t) => NAT.has(t) && !['uefa', 'fifa'].includes(t)); const hits = Object.keys(rep.leagues).filter((l) => ck && core(l) === ck); rep.competitions[c] = hits.length ? { found: true, names: hits.slice(0, 4), ...(stripped ? { country_unverified: true } : {}) } : { found: false }; }
      const tgt = all.filter((m) => teams.some((t) => teamEq(t, m.home.name) || teamEq(t, m.away.name))); const fin = tgt.filter((m) => m.hs != null && m.as != null).slice(0, 4); const upc = tgt.filter((m) => m.hs == null).slice(0, 2);
      for (const m of [...fin, ...upc]) {
        const s: Any = { match: `${m.home.name} - ${m.away.name}`, league: m.league, finished: m.hs != null };
        try { const raw = await a.lineups(m.id).catch((e: Any) => { if ((e as HttpErr).status === 404) return null; throw e; }); const ln = p === 'pitchapi' ? mapPitchLineups(raw, 1, 2, false) : mapGoalLineups(raw, 1, 2); s.lineups = ln.length ? { sides: ln.length, formation: ln.map((l: Any) => l.formation), status: ln.map((l: Any) => l.status), pitch: ln.every((l: Any) => l.start.every((x: Any) => x.grid)) } : 'غير متاحة'; } catch (e) { s.lineups = `خطأ: ${(e as HttpErr).message}`; }
        if (m.hs != null) { try { const rows = await a.events(m.id); const ev = p === 'pitchapi' ? mapPitchEvents(rows, { home_ext: m.home.id, away_ext: m.away.id }, 1, 2) : mapGoalEvents(rows, 1, 2); s.events = { count: ev.events.length, types: [...new Set(ev.events.map((e: Any) => e.type))], unmapped: ev.unmapped }; } catch (e) { s.events = `خطأ: ${(e as HttpErr).message}`; } }
        rep.samples.push(s);
      }
      rep.notes.push('التقرير يعكس الأيام المفحوصة فقط. غياب فريق لا يعني أنه غير مدعوم دائمًا؛ قد لا يلعب في هذه الأيام. الخطة المجانية قد تقيّد المواسم.');
      return json(rep);
    }
    return json({ error: 'إجراء غير معروف.' }, 400);
  };
  return { getCfg, resolve, adminAction, statusAll };
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return json({ error: 'طريقة الطلب غير مدعومة.' }, 405);
  const url = Deno.env.get('SUPABASE_URL'); const sk = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? Deno.env.get('ADMIN_SERVICE_KEY');
  if (!url || !sk) return json({ error: 'مفتاح الخدمة غير متاح للدالة.' }, 503);
  const make = (globalThis as Any).__yrCreateClient ?? (await import('npm:@supabase/supabase-js@2')).createClient;
  const admin = make(url, sk, { auth: { persistSession: false, autoRefreshToken: false } });
  let body: Any; try { body = await req.json(); } catch { return json({ error: 'صيغة الطلب غير صالحة.' }, 400); }
  const action = String(body?.action ?? '');
  const LEGACY = action !== 'probe_fixture' && !action.startsWith('detail_') && (body?.sport !== undefined || body?.fixtureId !== undefined || body?.leagueId !== undefined || ['fixture', 'team', 'player', 'settle', 'predicted', 'catalog'].includes(action));
  const PUBLIC = LEGACY || (KINDS as readonly string[]).includes(action);
  if (!PUBLIC) { // الحالة والاختبار والإعدادات: للمسؤولين فقط
    const token = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '').trim();
    if (!token) return json({ error: 'سجّل الدخول أولًا.' }, 401);
    const u = await admin.auth.getUser(token); if (u.error || !u.data?.user) return json({ error: 'الجلسة غير صالحة.' }, 401);
    const { data: prof } = await admin.from('profiles').select('role').eq('id', u.data.user.id).maybeSingle();
    if (prof?.role !== 'admin') return json({ error: 'هذه العملية للمسؤولين فقط.' }, 403);
  }
  const cairo = (off = 0) => new Date(Date.now() + off * 864e5 + 2 * 3600e3).toISOString().slice(0, 10);
  const budget = (scope: string, dayLim: number, minLim: number) => async () => {
    try { const r = await admin.rpc('take_api_budget', { p_sport: scope, p_day: cairo(), p_minute: new Date().toISOString().slice(0, 16), p_day_limit: dayLim, p_min_limit: minLim }); return r.error ? true : r.data === 'ok'; } catch { return true; }
  };
  // المفاتيح: جدول api_keys (لو فيه slot) ثم الأسرار
  const keyFor = async (s: Src): Promise<string> => {
    let k = Deno.env.get(s === 'sportapi' ? 'SPORTAPI_KEY' : 'SPORTSRC_KEY') ?? '';
    try { const r = await admin.from('api_keys').select('secret').eq('slot', s).eq('enabled', true).maybeSingle(); if (r.data?.secret) k = String(r.data.secret); } catch { /* */ }
    return k;
  };
  const adapterFor = async (s: Src): Promise<Adapter | null> => {
    const k = await keyFor(s); if (!k) return null;
    return s === 'sportapi' ? sportApiAdapter(k, budget('sa', 230, 20)) : sportSrcAdapter(k, budget('sr', 800, 25));
  };
  const getCfg = async (): Promise<Record<Kind, Src>> => {
    const r = await admin.from('site_settings').select('value').eq('key', 'data_sources').maybeSingle(); const v = r.data?.value ?? {};
    const out = { ...DEFAULTS }; for (const k of KINDS) if (v[k] === 'sportapi' || v[k] === 'sportsrc') out[k] = v[k]; return out;
  };


  // كاش مشترك بين نسخ الدالة (جدول api_cache) لتوفير حصة SportAPI.ai المجانية (1000/يوم و7000/شهر)
  const cached = async (key: string, ttl: number | ((v: Any) => number), fn: () => Promise<Any>): Promise<Any> => {
    const m = memGet(key); if (m !== null) return m;
    try { const r = await admin.from('api_cache').select('payload,expires_at').eq('key', 'sd:' + key).maybeSingle(); if (r.data && new Date(r.data.expires_at).getTime() > Date.now()) { memSet(key, r.data.payload, 60e3); return r.data.payload; } } catch { /* */ }
    const v = await fn(); const t = typeof ttl === 'function' ? ttl(v) : ttl; memSet(key, v, Math.min(t, 10 * 60e3));
    try { await admin.from('api_cache').upsert({ key: 'sd:' + key, payload: v, expires_at: new Date(Date.now() + t).toISOString(), updated_at: new Date().toISOString() }, { onConflict: 'key' }); } catch { /* */ }
    return v;
  };
  const fxTtl = (date: string) => (v: Any) => (date === cairo() ? (Array.isArray(v) && v.some((x: Any) => x.status === 'live') ? 3 * 60e3 : 15 * 60e3) : 60 * 60e3);
  const detTtl = (st: string, finished = 6 * 3600e3) => (st === 'live' ? 3 * 60e3 : st === 'finished' ? finished : 20 * 60e3);
  const DK = detailKit({ admin, cairo, budget, cached, fixtures: async (src, d) => { const a = await adapterFor(src); if (!a) throw new HttpErr(503, 'مفتاح المصدر غير مضاف.'); return await cached(`f:${src}:${d}`, fxTtl(d), () => a.fixtures(d)); } });

  /* ======== واجهة الموقع العامة (نفس أشكال الردود القديمة حتى لا تتغير صفحات الموقع) ======== */
  if (LEGACY) {
    const fixturesCached = async (src: Src, date: string): Promise<Any[]> => {
      const a = await adapterFor(src); if (!a) throw new HttpErr(503, 'مفتاح المصدر غير مضاف.');
      return await cached(`f:${src}:${date}`, fxTtl(date), () => a.fixtures(date));
    };
    const getFilter = async () => {
      const r = await admin.from('site_settings').select('value').eq('key', 'fixtures_filter').maybeSingle(); const v = r.data?.value ?? {};
      const arr = (x: Any) => (Array.isArray(x) ? x.map((y: Any) => String(y).trim().slice(0, 60)).filter(Boolean).slice(0, 60) : []);
      return { mode: ['clean', 'major', 'all'].includes(v.mode) ? v.mode : 'major', hide: arr(v.hide), pin: arr(v.pin) };
    };
    const lj = (b: Any, st = 200) => json(b, st, st === 200 ? 'public, max-age=15' : 'no-store');
    try {
      if (action === 'fixtures') {
        if (body.sport && body.sport !== 'football') return lj({ fixtures: [], leagues: [] });
        const date = String(body.date ?? cairo()); if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || date < cairo(-3) || date > cairo(8)) return lj({ fixtures: [], leagues: [], error: 'تاريخ خارج النطاق.' });
        const cfg = await getCfg(); const list = await fixturesCached(cfg.fixtures, date);
        const f = finalize(list.map((fx: Any) => ({ name: fx.league || 'كرة القدم', country: fx.country || '', logo: fx.league_logo ?? null, fx: { ...fx, status_note: '' } })), await getFilter());
        return lj({ fixtures: f.fixtures, leagues: f.leagues, source: cfg.fixtures });
      }
      if (action === 'fixture') {
        const fid = Number(body.fixtureId); const cfg = await getCfg(); let fx: Any = null; let src: Src | null = null; let rawId = '';
        // الدالة الأحادية /fixtures/{id} غير موجودة في SportAPI.ai (ترجع 404)، فنبحث عن المباراة في قوائم الأيام (مخزّنة مؤقتًا)
        const days = [String(body.date ?? ''), cairo(), cairo(-1), cairo(1), cairo(-2), cairo(-3)].filter((d, i, ar) => /^\d{4}-\d{2}-\d{2}$/.test(d) && d >= cairo(-3) && d <= cairo(8) && ar.indexOf(d) === i);
        if (fid >= 5000000000) { src = 'sportapi'; rawId = String(fid - 5000000000); }
        else if (fid >= 3000000000) src = 'sportsrc';
        if (src) { for (const d of days) { try { const l = await fixturesCached(src, d); fx = l.find((x: Any) => x.fixture_id === fid) ?? null; if (fx) break; } catch { /* */ } } }
        if (src === 'sportsrc') rawId = fx?.sr_id ?? '';
        if (!fx || !src) return lj({ fixture: null });
        const A = src ? await adapterFor(src) : null; const part = async (f: () => Promise<Any>) => { try { return await f(); } catch { return null; } };
        const tt = detTtl(fx.status); const ck = (n: string) => `${n}:${src}:${rawId}`;
        const hid = fx.home_id ?? -1; const aid = fx.away_id ?? -2; fx = { ...fx, home_id: hid, away_id: aid };
        // PitchAPI / GOAL API (لو مفعّلين): التشكيلات والأحداث منهما أولًا. غير كده أو لو ما فيهمش بيانات نكمل بمصدر المباراة الحالي كما كان.
        let dres: Any = { source: null, events: null, lineups: null };
        try { dres = await DK.resolve(fx, hid, aid); } catch { /* نكمل بالمصدر الحالي */ }
        const haveEv = Array.isArray(dres.events) && dres.events.length > 0; const haveLu = Array.isArray(dres.lineups) && dres.lineups.length > 0;
        const [ev, lu, st] = await Promise.all([haveEv ? Promise.resolve(null) : part(() => cached(ck('ev'), tt, () => A!.events(rawId))), haveLu ? Promise.resolve(null) : part(() => cached(ck('lu'), fx.status === 'finished' ? tt : 20 * 60e3, () => A!.lineups(rawId))), src === 'sportapi' ? part(() => cached(ck('st'), tt, () => A!.stats(rawId))) : Promise.resolve(null)]);
        const events = haveEv ? dres.events : mapEvents(ev, hid, aid);
        const legacyConf = lu && typeof lu.confirmed === 'boolean' ? lu.confirmed : null;
        const lineups = haveLu ? dres.lineups : mapLineups(lu, hid, aid).map((l: Any) => ({ ...l, confirmed: legacyConf !== false, status: legacyConf === false ? 'predicted' : 'official' }));
        const lineup_status = !lineups.length ? 'none' : lineups.every((l: Any) => l.status === 'official') ? 'official' : 'predicted';
        const detail_source = { events: events.length ? (haveEv ? dres.source : src) : null, lineups: lineups.length ? (haveLu ? dres.source : src) : null };
        return lj({ fixture: fx, events, lineups, lineup_status, detail_source, stats: mapStats(st, hid, aid), info: { venue: fx.venue ?? '', city: '', referee: '', round: '' } });
      }
      if (action === 'standings' || action === 'scorers') {
        const lid = Number(body.leagueId); const T = LEAGUE_TARGETS[lid]; if (!T) return lj({ error: 'هذه البطولة غير مدعومة حاليًا.' }, 404);
        const a = await adapterFor('sportapi'); if (!a) throw new HttpErr(503, 'مفتاح SportAPI.ai غير مضاف.');
        const map = await cached('lgmap', 24 * 3600e3, async () => findLeagues(await a.leagues()));
        const sid = map[lid]; if (!sid) throw new HttpErr(404, 'لم يتم العثور على البطولة في SportAPI.ai.');
        const out = await cached(`${action}:${sid}`, 3 * 3600e3, async () => (action === 'standings' ? mapStandings(await a.standings(String(sid))) : { players: mapScorers(await a.scorers(String(sid))) }));
        if (action === 'standings' && !out.groups.length) throw new HttpErr(404, 'لا يوجد ترتيب متاح لهذه البطولة الآن.');
        if (action === 'scorers' && !out.players.length) throw new HttpErr(404, 'لا يوجد هدافون متاحون لهذه البطولة الآن.');
        return lj(out);
      }
      if (action === 'settle') {
        const a = await adapterFor('sportapi'); if (!a) return lj({ settled: 0, note: 'SportAPI.ai غير مربوط' });
        const r = await admin.from('predictions').select('fixture_id,kickoff').eq('settled', false).gte('fixture_id', 5000000000).lt('kickoff', new Date(Date.now() - 110 * 60000).toISOString()).limit(200);
        const rows: Any[] = r.data ?? []; const byId = new Map<number, string>(); for (const x of rows) byId.set(Number(x.fixture_id), String(x.kickoff)); let n = 0;
        for (const [id, ko] of [...byId].slice(0, 25)) {
          try {
            const d = new Date(new Date(ko).getTime() + 2 * 3600e3).toISOString().slice(0, 10);
            const f = (await fixturesCached('sportapi', d)).find((x: Any) => x.fixture_id === id);
            if (f && f.status === 'finished' && f.home_score != null && f.away_score != null) { const q = await admin.rpc('settle_fixture', { p_fixture: id, p_home: f.home_score, p_away: f.away_score, p_kickoff: f.kickoff ?? ko }); if (!q.error) n += Number(q.data) || 0; }
          } catch { /* المرة الجاية */ }
        }
        return lj({ settled: n });
      }
      return lj({ error: 'هذه الصفحة غير متاحة حاليًا من المصادر المعتمدة (SportAPI.ai و SportSRC).' }, 501);
    } catch (e) { const he = e as HttpErr; return json({ error: String(he.message ?? e) }, he.status && he.status < 500 ? he.status : 502); }
  }

  try {
    if (action === 'config_get') { const cfg = await getCfg(); return json({ config: cfg, caps: CAPS, premium: PREMIUM, keys: { sportapi: Boolean(await keyFor('sportapi')), sportsrc: Boolean(await keyFor('sportsrc')) } }); }
    if (action === 'config_set') {
      const cur = await getCfg(); const next = { ...cur };
      for (const k of KINDS) { const v = body?.config?.[k]; if (v === undefined) continue; if (v !== 'sportapi' && v !== 'sportsrc') return json({ error: 'مصدر غير معتمد.' }, 400); if (!CAPS[v as Src].includes(k)) return json({ error: `المصدر ${v === 'sportapi' ? 'SportAPI.ai' : 'SportSRC'} لا يوفّر هذا النوع من البيانات.` }, 400); next[k] = v; }
      const { error } = await admin.from('site_settings').upsert({ key: 'data_sources', value: next, updated_at: new Date().toISOString() }, { onConflict: 'key' });
      if (error) return json({ error: error.message }, 500); MEM.clear(); return json({ config: next });
    }
    if (action === 'status' || action === 'test') {
      const s = String(body?.source) as Src; if (s !== 'sportapi' && s !== 'sportsrc') return json({ error: 'مصدر غير معتمد.' }, 400);
      const has = Boolean(await keyFor(s)); if (action === 'status') return json({ source: s, hasKey: has });
      const a = await adapterFor(s); if (!a) return json({ source: s, ok: false, error: 'المفتاح غير مضاف.' });
      try { const r = body.force === true ? await a.test() : await cached(`test:${s}`, 10 * 60e3, () => a.test()); return json({ source: s, ...r }); } catch (e) { const he = e as HttpErr; return json({ source: s, ok: false, status: he.status ?? null, error: String(he.message) }); }
    }


    if (action === 'probe_fixture') { // للأدمن: الرد الخام لمباراة محددة (تفاصيل/أحداث/تشكيلات/إحصائيات) لتشخيص ما يظهر في صفحة المباراة
      const sak = await keyFor('sportapi'); if (!sak) return json({ error: 'مفتاح SportAPI.ai غير مضاف.' }, 400);
      let id = Number(body.fixtureId); if (!Number.isFinite(id) || id <= 0) return json({ error: 'رقم المباراة غير صالح.' }, 400); if (id >= 5000000000) id -= 5000000000;
      const out: Any = { sportapi_id: id };
      const g = async (name: string, path: string) => { try { const r = await fetch(SA + path, { headers: { 'X-Api-Key': sak, Accept: 'application/json' } }); const t = await r.text(); out[name] = { status: r.status, body: t.length > 9000 ? t.slice(0, 9000) + '…[مقتطع]' : t }; } catch (e) { out[name] = { error: String((e as Error).message) }; } };
      // عنصر المباراة كما يظهر في قائمة الأيام (الشكل الخام) لمعرفة أسماء الحقول ومعرّف المباراة الصحيح
      for (const d of [String(body.date ?? ''), cairo(), cairo(-1), cairo(1)].filter((x, i, ar) => /^\d{4}-\d{2}-\d{2}$/.test(x) && ar.indexOf(x) === i)) {
        try { const r = await fetch(`${SA}/fixtures/date/${d}`, { headers: { 'X-Api-Key': sak, Accept: 'application/json' } }); const j: Any = await r.json(); const arr: Any[] = Array.isArray(j?.data) ? j.data : j?.data && typeof j.data === 'object' ? Object.values(j.data).flatMap((x: Any) => (Array.isArray(x) ? x : [])) : [];
          const hit = arr.find((m) => Number(m.id) === id || String(m.id) === String(id));
          out.list_checked = (out.list_checked ?? []).concat([{ date: d, status: r.status, count: arr.length }]);
          if (!out.list_first) out.list_first = arr[0] ?? null;
          if (hit) { out.list_item = hit; break; }
        } catch (e) { out.list_checked = (out.list_checked ?? []).concat([{ date: d, error: String((e as Error).message) }]); }
      }
      await Promise.all([g('fixture', `/fixtures/${id}`), g('events', `/fixtures/${id}/events`), g('lineups', `/fixtures/${id}/lineups`), g('stats', `/fixtures/${id}/stats`)]);
      return json(out);
    }
    if (action === 'samples') { // للأدمن: عيّنات خام من استجابات المصدرين لبناء المحوّلات على شكل البيانات الحقيقي (بدون المفاتيح)
      const out: Any = { at: new Date().toISOString(), sportapi: {}, sportsrc: {} };
      const cut = (v: Any, n = 5000) => { const t = JSON.stringify(v); return t && t.length > n ? t.slice(0, n) + '…[مقتطع]' : v; };
      const trim = (v: Any): Any => (Array.isArray(v) ? v.slice(0, 2).map(trim) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).slice(0, 40).map(([k, x]) => [k, trim(x)])) : v);
      const sak = await keyFor('sportapi');
      if (sak) {
        const g = async (name: string, path: string) => { try { const r = await fetch(SA + path, { headers: { 'X-Api-Key': sak, Accept: 'application/json' } }); const t = await r.text(); let j: Any = t; try { j = JSON.parse(t); } catch { /* */ } out.sportapi[name] = { status: r.status, body: cut(trim(j)) }; return r.ok ? j : null; } catch (e) { out.sportapi[name] = { error: String((e as Error).message) }; return null; } };
        const fx = await g('fixtures_today', `/fixtures/date/${cairo()}`);
        const all: Any[] = Array.isArray(fx?.data) ? fx.data : fx?.data && typeof fx.data === 'object' ? Object.values(fx.data).flatMap((x: Any) => (Array.isArray(x) ? x : [])) : [];
        const pick = all.find((m) => /^(FT|AET|PENS)$/i.test(String(m.status))) ?? all.find((m) => /LIVE|HT/i.test(String(m.status))) ?? all[0];
        if (pick) {
          out.sportapi.picked_fixture_keys = Object.keys(pick);
          const id = pick.id; await g('fixture', `/fixtures/${id}`); await g('events', `/fixtures/${id}/events`); await g('lineups', `/fixtures/${id}/lineups`); await g('stats', `/fixtures/${id}/stats`);
        }
        const lg = await g('leagues', '/leagues');
        const firstId = (() => { const v = lg?.data; const flat: Any[] = Array.isArray(v) ? v : v && typeof v === 'object' ? Object.values(v).flatMap((x: Any) => (Array.isArray(x) ? x : x && typeof x === 'object' ? Object.values(x).flat() : [])) : []; const f = flat.find((x: Any) => x && typeof x === 'object' && (x.id != null)); return f?.id ?? pick?.league_id ?? pick?.league?.id ?? null; })();
        if (firstId != null) { out.sportapi.league_id_used = firstId; await g('standings', `/standings/${firstId}`); await g('topscorers', `/leagues/${firstId}/topscorers`); }
        const tid = pick?.home_team_id ?? pick?.home_team?.id ?? pick?.home_id; if (tid != null) { await g('team', `/teams/${tid}`); await g('squad', `/teams/${tid}/squad`); }
      } else out.sportapi = { error: 'المفتاح غير مضاف' };
      const srk = await keyFor('sportsrc');
      if (srk) {
        const g = async (name: string, params: Record<string, string>) => { try { const r = await fetch(`${SR}?${new URLSearchParams(params)}`, { headers: { 'X-API-KEY': srk, Accept: 'application/json' } }); const t = await r.text(); let j: Any = t; try { j = JSON.parse(t); } catch { /* */ } out.sportsrc[name] = { status: r.status, body: cut(trim(j)) }; return r.ok ? j : null; } catch (e) { out.sportsrc[name] = { error: String((e as Error).message) }; return null; } };
        const m = await g('matches_today', { type: 'matches', sport: 'football', date: cairo() });
        const first = (Array.isArray(m?.data) ? m.data : []).flatMap((L: Any) => L.matches ?? [])[0];
        if (first) { await g('detail', { type: 'detail', id: String(first.id) }); await g('lineups_premium_check', { type: 'lineups', id: String(first.id) }); await g('incidents_premium_check', { type: 'incidents', id: String(first.id) }); await g('standing_premium_check', { type: 'standing', id: String(first.id) }); }
        await g('account', { type: 'account' });
      } else out.sportsrc = { error: 'المفتاح غير مضاف' };
      return json(out);
    }
    if (action.startsWith('detail_')) return await DK.adminAction(action, body);
    if (!(KINDS as readonly string[]).includes(action)) return json({ error: 'إجراء غير معروف.' }, 400);
    const kind = action as Kind; const cfg = await getCfg();
    const src: Src = body?.source === 'sportapi' || body?.source === 'sportsrc' ? body.source : cfg[kind];
    if (!CAPS[src].includes(kind)) return json({ error: 'هذا المصدر لا يوفّر هذا النوع.', kind, source: src }, 501);
    const a = await adapterFor(src); if (!a) return json({ error: 'مفتاح المصدر غير مضاف.', source: src, kind }, 503);
    const id = String(body?.id ?? body?.league_id ?? ''); const date = String(body?.date ?? cairo());
    let key = ''; let ttl = 0; let call: () => Promise<Any>;
    if (kind === 'fixtures') {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || date < cairo(-3) || date > cairo(8)) return json({ error: 'تاريخ خارج النطاق المسموح.' }, 400);
      key = `f:${src}:${date}`; ttl = date === cairo() ? 10 * 60e3 : 60 * 60e3; call = () => a.fixtures(date);
    } else {
      if (!id) return json({ error: 'المعرّف مطلوب.' }, 400);
      key = `${kind}:${src}:${id}`; ttl = kind === 'standings' || kind === 'scorers' ? 3 * 3600e3 : 10 * 60e3;
      call = () => (a as Any)[kind](id);
    }
    const hit = memGet(key);
    if (hit) return json({ source: src, kind, cached: true, data: hit }, 200, 'public, max-age=15');
    try {
      const data = await call(); memSet(key, data, ttl);
      return json({ source: src, kind, cached: false, fetched_at: new Date().toISOString(), data }, 200, 'public, max-age=15');
    } catch (e) {
      const he = e as HttpErr;
      // الجداول المباشرة لا تُعرض قديمة. الترتيب والهدافون فقط يجوز تقديمهم قديمًا (حتى ساعة) مع علامة صريحة.
      const old = kind === 'standings' || kind === 'scorers' ? memGetStale(key, 3600e3) : null;
      if (old) return json({ source: src, kind, stale: true, error: String(he.message), data: old });
      return json({ error: String(he.message ?? 'خطأ غير معروف'), status: he.status ?? null, source: src, kind }, he.status && he.status < 500 ? he.status : 502);
    }
  } catch (e) { return json({ error: String((e as Error).message ?? e) }, 500); }
});
