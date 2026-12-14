// يلا رياضة — فحص مصدر SportStats API (للأدمن فقط، مؤقت).
// الهدف: يجيب عيّنات حقيقية من ردود المصدر الجديد عشان نبني التبديل على الشكل الحقيقي للبيانات مش على التخمين.
// المفتاح بييجي من Supabase Secrets باسم SPORTSTATS_KEY ومبيتعرضش ولا بيتكتب في الرد. الطلبات كلها GET وعددها حوالي 8.

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { ...cors, 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' } });
const BASE = 'https://api.sportstatsapi.com/api/v1';
// deno-lint-ignore no-explicit-any
type Any = any;

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return json({ error: 'POST only' }, 405);
  const url = Deno.env.get('SUPABASE_URL'); const sk = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? Deno.env.get('ADMIN_SERVICE_KEY');
  const key = Deno.env.get('SPORTSTATS_KEY');
  if (!url || !sk) return json({ error: 'مفتاح الخدمة غير متاح للدالة.' }, 503);
  if (!key) return json({ error: 'السر SPORTSTATS_KEY مش مضاف في Supabase Secrets.' }, 503);
  // deno-lint-ignore no-explicit-any
  const make = (globalThis as any).__yrCreateClient ?? (await import('npm:@supabase/supabase-js@2')).createClient;
  const admin = make(url, sk, { auth: { persistSession: false, autoRefreshToken: false } });
  const token = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '').trim();
  const { data: who } = await admin.auth.getUser(token);
  if (!who?.user) return json({ error: 'سجّل الدخول أولًا.' }, 401);
  const { data: prof } = await admin.from('profiles').select('role').eq('id', who.user.id).maybeSingle();
  if (prof?.role !== 'admin') return json({ error: 'للمسؤولين فقط.' }, 403);

  const call = async (path: string) => {
    const t0 = Date.now();
    try {
      const r = await fetch(`${BASE}${path}`, { headers: { Authorization: `Bearer ${key}`, Accept: 'application/json' }, signal: AbortSignal.timeout(15000) });
      const text = await r.text(); let body: Any = null; try { body = JSON.parse(text); } catch { /* مش JSON */ }
      const hdr: Record<string, string> = {}; r.headers.forEach((v, k) => { if (/rate|limit|remaining|retry|content-type/i.test(k)) hdr[k] = v; });
      return { path, status: r.status, ms: Date.now() - t0, headers: hdr, body: body ?? text.slice(0, 600) };
    } catch (e) { return { path, status: 0, error: String((e as Error).message ?? e) }; }
  };
  // قص العينات: أول 3 عناصر من أي مصفوفة، عشان الرد يبقى صغير وقابل للنسخ
  const trim = (v: Any, depth = 0): Any => Array.isArray(v) ? v.slice(0, depth === 0 ? 3 : 2).map((x) => trim(x, depth + 1)) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, trim(x, depth + 1)])) : typeof v === 'string' && v.length > 220 ? v.slice(0, 220) + '…' : v;

  const today = new Date().toISOString().slice(0, 10);
  const out: Any[] = [];
  const leagues = await call('/soccer/leagues?future=true'); out.push(leagues);
  const list = Array.isArray((leagues.body as Any)?.data) ? (leagues.body as Any).data : [];
  const names = list.map((l: Any) => ({ id: l.id, name: l.name })).filter((l: Any) => l.id != null);
  const matches = await call(`/soccer/matches?date=${today}&limit=5`); out.push(matches);
  const ms: Any[] = Array.isArray((matches.body as Any)?.data) ? (matches.body as Any).data : [];
  const mid = ms[0]?.id; const lid = ms[0]?.league_id ?? list[0]?.id; const tid = ms[0]?.home_team?.id;
  if (mid != null) { out.push(await call(`/soccer/matches/${mid}`)); out.push(await call(`/soccer/matches/${mid}/lineups`)); }
  if (lid != null) { out.push(await call(`/soccer/leagues/${lid}/standings`)); out.push(await call(`/soccer/leagues/${lid}/top-scorers`)); }
  out.push(await call(`/soccer/teams?${lid != null ? `league_id=${lid}&` : ''}limit=3`));
  if (tid != null) out.push(await call(`/soccer/teams/${tid}`));
  return json({
    note: 'انسخ الرد كله وابعته. مفيهوش أي مفتاح.',
    leagues_total: names.length,
    leagues_all: names, // كل الدوريات (id + اسم) عشان نربطها بقائمة الموقع
    samples: out.map((o) => ({ ...o, body: trim(o.body) })),
  });
});
