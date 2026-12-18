// يلا رياضة — SportsDataManager: مصدران فقط (SportAPI.ai و SportSRC) بمحوّل لكل مصدر وشكل بيانات موحّد.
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
const LEAGUE_TARGETS: Record<number, [RegExp, RegExp]> = { 39: [/^premier league$/i, /england/i], 140: [/la ?liga|primera divisi/i, /spain/i], 135: [/^serie a$/i, /italy/i], 78: [/^bundesliga$/i, /german/i], 61: [/^ligue 1$/i, /france/i], 2: [/champions league/i, /uefa|europe|world/i], 1: [/^world cup$|fifa world cup/i, /world|fifa/i], 4: [/^euro|european championship/i, /europe|uefa|world/i], 233: [/premier league/i, /egypt/i] };
const findLeagues = (root: Any): Record<number, number> => {
  const out: Record<number, number> = {};
  const walk = (v: Any, ctx: string, depth: number) => {
    if (!v || typeof v !== 'object' || depth > 6) return;
    if (Array.isArray(v)) { for (const x of v) walk(x, ctx, depth + 1); return; }
    if (v.id != null && typeof (v.name ?? v.league_name) === 'string') {
      const nm = String(v.name ?? v.league_name); const c = `${ctx} ${typeof v.country === 'string' ? v.country : v.country?.name ?? ''} ${v.country_name ?? ''}`;
      for (const [lid, [n, cc]] of Object.entries(LEAGUE_TARGETS)) if (!(Number(lid) in out) && n.test(nm) && cc.test(c)) out[Number(lid)] = v.id;
    }
    for (const [k, x] of Object.entries(v)) walk(x, typeof x === 'object' && !/^\d+$/.test(k) ? `${ctx} ${k}` : ctx, depth + 1);
  };
  walk(root, '', 0); return out;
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

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return json({ error: 'طريقة الطلب غير مدعومة.' }, 405);
  const url = Deno.env.get('SUPABASE_URL'); const sk = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? Deno.env.get('ADMIN_SERVICE_KEY');
  if (!url || !sk) return json({ error: 'مفتاح الخدمة غير متاح للدالة.' }, 503);
  const make = (globalThis as Any).__yrCreateClient ?? (await import('npm:@supabase/supabase-js@2')).createClient;
  const admin = make(url, sk, { auth: { persistSession: false, autoRefreshToken: false } });
  let body: Any; try { body = await req.json(); } catch { return json({ error: 'صيغة الطلب غير صالحة.' }, 400); }
  const action = String(body?.action ?? '');
  const LEGACY = action !== 'probe_fixture' && (body?.sport !== undefined || body?.fixtureId !== undefined || body?.leagueId !== undefined || ['fixture', 'team', 'player', 'settle', 'predicted', 'catalog'].includes(action));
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
        const [ev, lu, st] = await Promise.all([part(() => cached(ck('ev'), tt, () => A!.events(rawId))), part(() => cached(ck('lu'), fx.status === 'finished' ? tt : 20 * 60e3, () => A!.lineups(rawId))), src === 'sportapi' ? part(() => cached(ck('st'), tt, () => A!.stats(rawId))) : Promise.resolve(null)]);
        const hid = fx.home_id ?? -1; const aid = fx.away_id ?? -2; fx = { ...fx, home_id: hid, away_id: aid };
        return lj({ fixture: fx, events: mapEvents(ev, hid, aid), lineups: mapLineups(lu, hid, aid), stats: mapStats(st, hid, aid), info: { venue: fx.venue ?? '', city: '', referee: '', round: '' } });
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
