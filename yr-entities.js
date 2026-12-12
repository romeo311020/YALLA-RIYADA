/* سجل النجوم والأندية والمنتخبات: قايمة قابلة للتعديل من الأدمن (site_settings.entities)، مع مطابقة الأسماء عربي/إنجليزي،
   تصنيف الأخبار، متابعة (محليًا + حسابك لو مسجّل)، وصور من ويكيبيديا (بتتأكد إنها كروية). */
function YR_ENT_CORE() {
  const GROUPS = { eg: 'الأندية المصرية', eu: 'الأندية الأوروبية والعالمية', arn: 'المنتخبات العربية والأفريقية', wn: 'المنتخبات العالمية', egp: 'نجوم الكرة المصرية والعربية', wp: 'نجوم العالم' };
  const TYPES = { club: 'نادي', national: 'منتخب', player: 'لاعب' };
  // [slug, type, group, عربي, English, [مرادفات عربي/إنجليزي], عنوان ويكيبيديا (اختياري), [عبارات تُستبعد]]
  const D = [
    ['al-ahly', 'club', 'eg', 'الأهلي', 'Al Ahly', ['الأهلي', 'النادي الأهلي', 'الاهلي', 'الأهلى', 'Al Ahly', 'Al-Ahly', 'Ahly'], 'Al Ahly SC', ['السعودي', 'الليبي', 'جدة', 'طرابلس', 'بنغازي', 'دبي', 'الإماراتي', 'القطري', 'الأردني', 'البحريني', 'Saudi', 'Tripoli', 'Benghazi', 'Jeddah']],
    ['zamalek', 'club', 'eg', 'الزمالك', 'Zamalek', ['الزمالك', 'نادي الزمالك', 'الأبيض', 'Zamalek'], 'Zamalek SC'],
    ['pyramids', 'club', 'eg', 'بيراميدز', 'Pyramids', ['بيراميدز', 'Pyramids FC', 'Pyramids'], 'Pyramids FC'],
    ['ismaily', 'club', 'eg', 'الإسماعيلي', 'Ismaily', ['الإسماعيلي', 'الاسماعيلي', 'الدراويش', 'Ismaily'], 'Ismaily SC'],
    ['al-masry', 'club', 'eg', 'المصري البورسعيدي', 'Al Masry', ['المصري البورسعيدي', 'النادي المصري', 'الكيان البورسعيدي', 'Al Masry', 'Al-Masry'], 'Al Masry SC'],
    ['ittihad-alex', 'club', 'eg', 'الاتحاد السكندري', 'Ittihad Alexandria', ['الاتحاد السكندري', 'اتحاد الإسكندرية', 'Ittihad Alexandria', 'Al Ittihad Alexandria'], 'Al Ittihad Alexandria Club'],
    ['real-madrid', 'club', 'eu', 'ريال مدريد', 'Real Madrid', ['ريال مدريد', 'الريال', 'الملكي المدريدي', 'Real Madrid'], 'Real Madrid CF'],
    ['barcelona', 'club', 'eu', 'برشلونة', 'Barcelona', ['برشلونة', 'برشلونه', 'البرسا', 'البارسا', 'Barcelona', 'Barca'], 'FC Barcelona'],
    ['liverpool', 'club', 'eu', 'ليفربول', 'Liverpool', ['ليفربول', 'Liverpool'], 'Liverpool F.C.'],
    ['man-city', 'club', 'eu', 'مانشستر سيتي', 'Manchester City', ['مانشستر سيتي', 'السيتي', 'Manchester City', 'Man City'], 'Manchester City F.C.'],
    ['man-united', 'club', 'eu', 'مانشستر يونايتد', 'Manchester United', ['مانشستر يونايتد', 'اليونايتد', 'الشياطين الحمر', 'Manchester United', 'Man United', 'Man Utd'], 'Manchester United F.C.'],
    ['arsenal', 'club', 'eu', 'أرسنال', 'Arsenal', ['أرسنال', 'آرسنال', 'ارسنال', 'المدفعجية', 'Arsenal'], 'Arsenal F.C.'],
    ['chelsea', 'club', 'eu', 'تشيلسي', 'Chelsea', ['تشيلسي', 'تشلسي', 'Chelsea'], 'Chelsea F.C.'],
    ['bayern', 'club', 'eu', 'بايرن ميونخ', 'Bayern Munich', ['بايرن ميونخ', 'بايرن ميونيخ', 'بايرن', 'Bayern Munich', 'Bayern'], 'FC Bayern Munich'],
    ['psg', 'club', 'eu', 'باريس سان جيرمان', 'Paris Saint-Germain', ['باريس سان جيرمان', 'سان جيرمان', 'PSG', 'Paris Saint-Germain', 'Paris Saint Germain'], 'Paris Saint-Germain F.C.'],
    ['inter', 'club', 'eu', 'إنتر ميلان', 'Inter Milan', ['إنتر ميلان', 'انتر ميلان', 'الإنتر', 'Inter Milan', 'Internazionale'], 'Inter Milan'],
    ['juventus', 'club', 'eu', 'يوفنتوس', 'Juventus', ['يوفنتوس', 'يوفي', 'السيدة العجوز', 'Juventus', 'Juve'], 'Juventus FC'],
    ['ac-milan', 'club', 'eu', 'ميلان', 'AC Milan', ['ميلان', 'روسونيري', 'AC Milan'], 'AC Milan'],
    ['atletico', 'club', 'eu', 'أتلتيكو مدريد', 'Atletico Madrid', ['أتلتيكو مدريد', 'اتلتيكو مدريد', 'أتلتيكو', 'Atletico Madrid', 'Atlético Madrid'], 'Atlético Madrid'],
    ['egypt', 'national', 'arn', 'منتخب مصر', 'Egypt', ['منتخب مصر', 'المنتخب المصري', 'المنتخب الوطني المصري', 'الفراعنة', 'Egypt national team', 'Pharaohs'], 'Egypt national football team'],
    ['morocco', 'national', 'arn', 'منتخب المغرب', 'Morocco', ['منتخب المغرب', 'المنتخب المغربي', 'أسود الأطلس', 'Morocco national team', 'Atlas Lions'], 'Morocco national football team'],
    ['algeria', 'national', 'arn', 'منتخب الجزائر', 'Algeria', ['منتخب الجزائر', 'المنتخب الجزائري', 'محاربو الصحراء', 'Algeria national team', 'Desert Foxes'], 'Algeria national football team'],
    ['tunisia', 'national', 'arn', 'منتخب تونس', 'Tunisia', ['منتخب تونس', 'المنتخب التونسي', 'نسور قرطاج', 'Tunisia national team', 'Eagles of Carthage'], 'Tunisia national football team'],
    ['saudi', 'national', 'arn', 'منتخب السعودية', 'Saudi Arabia', ['منتخب السعودية', 'المنتخب السعودي', 'الأخضر السعودي', 'Saudi Arabia national team', 'Saudi national team'], 'Saudi Arabia national football team'],
    ['qatar', 'national', 'arn', 'منتخب قطر', 'Qatar', ['منتخب قطر', 'المنتخب القطري', 'العنابي', 'Qatar national team'], 'Qatar national football team'],
    ['senegal', 'national', 'arn', 'منتخب السنغال', 'Senegal', ['منتخب السنغال', 'المنتخب السنغالي', 'أسود التيرانجا', 'Senegal national team'], 'Senegal national football team'],
    ['ivory-coast', 'national', 'arn', 'منتخب كوت ديفوار', 'Ivory Coast', ['منتخب كوت ديفوار', 'المنتخب الإيفواري', 'الأفيال الإيفوارية', 'Ivory Coast national team', "Cote d'Ivoire national team", 'Côte d’Ivoire national team'], 'Ivory Coast national football team'],
    ['nigeria', 'national', 'arn', 'منتخب نيجيريا', 'Nigeria', ['منتخب نيجيريا', 'المنتخب النيجيري', 'النسور الخضراء', 'Nigeria national team', 'Super Eagles'], 'Nigeria national football team'],
    ['argentina', 'national', 'wn', 'منتخب الأرجنتين', 'Argentina', ['منتخب الأرجنتين', 'المنتخب الأرجنتيني', 'التانجو', 'الأرجنتين', 'Argentina national team'], 'Argentina national football team'],
    ['brazil', 'national', 'wn', 'منتخب البرازيل', 'Brazil', ['منتخب البرازيل', 'المنتخب البرازيلي', 'السيليساو', 'البرازيل', 'Brazil national team'], 'Brazil national football team'],
    ['france', 'national', 'wn', 'منتخب فرنسا', 'France', ['منتخب فرنسا', 'المنتخب الفرنسي', 'الديوك', 'France national team', 'Les Bleus'], 'France national football team'],
    ['spain', 'national', 'wn', 'منتخب إسبانيا', 'Spain', ['منتخب إسبانيا', 'منتخب اسبانيا', 'المنتخب الإسباني', 'لا روخا', 'Spain national team'], 'Spain national football team'],
    ['germany', 'national', 'wn', 'منتخب ألمانيا', 'Germany', ['منتخب ألمانيا', 'المنتخب الألماني', 'المانشافت', 'Germany national team'], 'Germany national football team'],
    ['england', 'national', 'wn', 'منتخب إنجلترا', 'England', ['منتخب إنجلترا', 'منتخب انجلترا', 'المنتخب الإنجليزي', 'الأسود الثلاثة', 'England national team', 'Three Lions'], 'England national football team'],
    ['portugal', 'national', 'wn', 'منتخب البرتغال', 'Portugal', ['منتخب البرتغال', 'المنتخب البرتغالي', 'Portugal national team'], 'Portugal national football team'],
    ['netherlands', 'national', 'wn', 'منتخب هولندا', 'Netherlands', ['منتخب هولندا', 'المنتخب الهولندي', 'الطواحين', 'Netherlands national team', 'Dutch national team'], 'Netherlands national football team'],
    ['italy', 'national', 'wn', 'منتخب إيطاليا', 'Italy', ['منتخب إيطاليا', 'منتخب ايطاليا', 'المنتخب الإيطالي', 'الأتزوري', 'الآزوري', 'Italy national team', 'Azzurri'], 'Italy national football team'],
    ['uruguay', 'national', 'wn', 'منتخب أوروجواي', 'Uruguay', ['منتخب أوروجواي', 'منتخب أوروغواي', 'المنتخب الأوروجوياني', 'السماوي', 'Uruguay national team'], 'Uruguay national football team'],
    ['salah', 'player', 'egp', 'محمد صلاح', 'Mohamed Salah', ['محمد صلاح', 'مو صلاح', 'الفرعون المصري', 'Mohamed Salah', 'Mo Salah'], 'Mohamed Salah'],
    ['marmoush', 'player', 'egp', 'عمر مرموش', 'Omar Marmoush', ['عمر مرموش', 'مرموش', 'Omar Marmoush', 'Marmoush'], 'Omar Marmoush'],
    ['trezeguet', 'player', 'egp', 'تريزيجيه', 'Trezeguet', ['محمود حسن تريزيجيه', 'تريزيجيه', 'تريزيجية', 'تريزيجي', 'Trezeguet', 'Trézéguet'], 'Mahmoud Trézéguet'],
    ['emam-ashour', 'player', 'egp', 'إمام عاشور', 'Emam Ashour', ['إمام عاشور', 'امام عاشور', 'Emam Ashour', 'Imam Ashour'], 'Emam Ashour'],
    ['zizo', 'player', 'egp', 'أحمد سيد زيزو', 'Ahmed Sayed Zizo', ['أحمد سيد زيزو', 'زيزو', 'Zizo', 'Ahmed Sayed Zizo'], 'Zizo (footballer)'],
    ['mostafa-mohamed', 'player', 'egp', 'مصطفى محمد', 'Mostafa Mohamed', ['مصطفى محمد', 'Mostafa Mohamed'], 'Mostafa Mohamed'],
    ['shenawy', 'player', 'egp', 'محمد الشناوي', 'Mohamed El Shenawy', ['محمد الشناوي', 'الشناوي', 'Mohamed El Shenawy', 'El Shenawy'], 'Mohamed El Shenawy'],
    ['hakimi', 'player', 'egp', 'أشرف حكيمي', 'Achraf Hakimi', ['أشرف حكيمي', 'حكيمي', 'Achraf Hakimi', 'Hakimi'], 'Achraf Hakimi'],
    ['mahrez', 'player', 'egp', 'رياض محرز', 'Riyad Mahrez', ['رياض محرز', 'محرز', 'Riyad Mahrez', 'Mahrez'], 'Riyad Mahrez'],
    ['dawsari', 'player', 'egp', 'سالم الدوسري', 'Salem Al-Dawsari', ['سالم الدوسري', 'الدوسري', 'Salem Al-Dawsari', 'Salem Al Dawsari'], 'Salem Al-Dawsari'],
    ['messi', 'player', 'wp', 'ليونيل ميسي', 'Lionel Messi', ['ليونيل ميسي', 'ميسي', 'Lionel Messi', 'Messi'], 'Lionel Messi'],
    ['ronaldo', 'player', 'wp', 'كريستيانو رونالدو', 'Cristiano Ronaldo', ['كريستيانو رونالدو', 'رونالدو', 'الدون', 'Cristiano Ronaldo', 'Ronaldo', 'CR7'], 'Cristiano Ronaldo'],
    ['mbappe', 'player', 'wp', 'كيليان مبابي', 'Kylian Mbappé', ['كيليان مبابي', 'مبابي', 'Kylian Mbappe', 'Kylian Mbappé', 'Mbappe', 'Mbappé'], 'Kylian Mbappé'],
    ['haaland', 'player', 'wp', 'إيرلينج هالاند', 'Erling Haaland', ['إيرلينج هالاند', 'إيرلينغ هالاند', 'ايرلينج هالاند', 'هالاند', 'Erling Haaland', 'Haaland'], 'Erling Haaland'],
    ['vinicius', 'player', 'wp', 'فينيسيوس جونيور', 'Vinícius Júnior', ['فينيسيوس جونيور', 'فينيسيوس', 'Vinicius Junior', 'Vinícius Júnior', 'Vinicius Jr', 'Vini Jr'], 'Vinícius Júnior'],
    ['bellingham', 'player', 'wp', 'جود بيلينجهام', 'Jude Bellingham', ['جود بيلينجهام', 'بيلينجهام', 'بيلينغهام', 'بيلنغهام', 'Jude Bellingham', 'Bellingham'], 'Jude Bellingham'],
    ['yamal', 'player', 'wp', 'لامين يامال', 'Lamine Yamal', ['لامين يامال', 'يامال', 'Lamine Yamal', 'Yamal'], 'Lamine Yamal'],
    ['pedri', 'player', 'wp', 'بيدري', 'Pedri', ['بيدري', 'Pedri'], 'Pedri'],
    ['dembele', 'player', 'wp', 'عثمان ديمبيلي', 'Ousmane Dembélé', ['عثمان ديمبيلي', 'ديمبيلي', 'ديمبلي', 'Ousmane Dembele', 'Ousmane Dembélé', 'Dembele', 'Dembélé'], 'Ousmane Dembélé'],
    ['kane', 'player', 'wp', 'هاري كين', 'Harry Kane', ['هاري كين', 'Harry Kane'], 'Harry Kane'],
    ['valverde', 'player', 'wp', 'فيديريكو فالفيردي', 'Federico Valverde', ['فيديريكو فالفيردي', 'فالفيردي', 'Federico Valverde', 'Valverde'], 'Federico Valverde'],
    ['modric', 'player', 'wp', 'لوكا مودريتش', 'Luka Modrić', ['لوكا مودريتش', 'مودريتش', 'Luka Modric', 'Luka Modrić', 'Modric', 'Modrić'], 'Luka Modrić'],
  ];
  const DEFAULTS = D.map(([slug, type, group, ar, en, alias, wiki, not], i) => ({ slug, type, group, ar, en, alias, wiki: wiki || '', not: not || [], active: true, order: i }));
  const AR_RANGE = /[ؐ-ًؚ-ٰٟۖ-ۭـ]/g;
  const norm = (s) => String(s ?? '').normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(AR_RANGE, '')
    .replace(/[أإآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/[ؤ]/g, 'و').replace(/[ئ]/g, 'ي').replace(/[’'`´]/g, '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
  const escRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  // فهرس بحث: كل مرادف → كيان. الأطول أولًا عشان «إنتر ميلان» تتاخد قبل «ميلان».
  const buildIndex = (list) => {
    const rows = [];
    for (const e of list) {
      if (e.active === false) continue;
      const names = new Set([e.ar, e.en, ...(e.alias || [])].map(norm).filter((x) => x.length >= 3));
      const nots = (e.not || []).map(norm).filter(Boolean);
      for (const n of names) {
        const arabic = /[؀-ۿ]/.test(n);
        const core = arabic ? n.replace(/^ال/, '') : n;
        const re = arabic ? new RegExp(`(?:^|\\s)[وفبلك]?(?:ال)?${escRe(core)}(?=\\s|$)`) : new RegExp(`(?:^|\\s)${escRe(core)}(?=\\s|$)`);
        rows.push({ slug: e.slug, n, re, len: n.length, nots });
      }
    }
    rows.sort((a, b) => b.len - a.len);
    return rows;
  };
  const matchText = (text, index) => {
    let t = ' ' + norm(text) + ' '; const out = []; const seen = new Set();
    for (const r of index) {
      const m = r.re.exec(t); if (!m) continue;
      const after = t.slice(m.index + m[0].length, m.index + m[0].length + 40);
      if (r.nots.length && r.nots.some((x) => after.trim().startsWith(x))) continue;
      if (!seen.has(r.slug)) { seen.add(r.slug); out.push(r.slug); }
      t = t.slice(0, m.index) + ' '.repeat(m[0].length) + t.slice(m.index + m[0].length); // نمنع إعادة المطابقة على نفس الكلمات
    }
    return out;
  };
  const CATS = { breaking: 'عاجل', transfers: 'انتقالات', injuries: 'إصابات', statements: 'تصريحات', results: 'نتائج', other: 'أخبار' };
  const KW = {
    injuries: /(اصابه|اصابت|مصاب|اصيب|يغيب|غياب|جراحه|عمليه جراحيه|تمزق|شد عضلي|الرباط الصليبي|يبتعد عن|injur|ruled out|surgery|hamstring|sidelined|fitness doubt)/,
    transfers: /(انتقال|صفقه|ينضم|يرحل|رحيل|تعاقد|التعاقد|يضم|ضم |اعاره|عرض رسمي|ينتقل|يجدد|تجديد عقد|الميركاتو|سوق الانتقالات|transfer|signs|signing|loan|bid for|contract|joins|here we go|medical)/,
    statements: /(تصريحات|يصرح|صرح|قال |يقول|يعلق|رد علي|مؤتمر صحفي|يكشف|بيان|حوار|said|says|statement|press conference|reveals|speaks|interview)/,
    results: /(فوز|يفوز|فاز|تعادل|خسار|يهزم|هزم|يتغلب|نتيجه|ملخص|اهداف|يسقط|يتاهل|تاهل|يكتسح|ينتصر| beat |defeat|draw|full time|highlights|score|win |wins)/,
    breaking: /(عاجل|رسميا|رسميا:|الان|بيان رسمي|breaking|official:|urgent)/,
  };
  const classify = (text) => {
    const t = ' ' + norm(text) + ' ';
    const breaking = KW.breaking.test(t);
    for (const k of ['injuries', 'transfers', 'statements', 'results']) if (KW[k].test(t)) return { cat: k, breaking };
    return { cat: breaking ? 'breaking' : 'other', breaking };
  };
  return { GROUPS, TYPES, DEFAULTS, norm, buildIndex, matchText, classify, CATS };
}

(() => {
  'use strict';
  if (window.YR_ENT) return;
  const C = YR_ENT_CORE(); const db = window.yrSupabase;
  let teamMap = null; let list = C.DEFAULTS.slice(); let index = C.buildIndex(list); const subs = new Set();
  const FKEY = 'yr_ent_follows'; let follows = new Set(); let uid = null;
  try { JSON.parse(localStorage.getItem(FKEY) || '[]').forEach((s) => follows.add(String(s))); } catch { /* اختياري */ }
  const saveLocal = () => { try { localStorage.setItem(FKEY, JSON.stringify([...follows])); } catch { /* اختياري */ } };
  const emit = () => subs.forEach((f) => { try { f(); } catch { /* */ } });
  const setList = (arr) => { list = arr; index = C.buildIndex(list); teamMap = null; };
  const clean = (a) => (Array.isArray(a) ? a : []).filter((e) => e && /^[a-z0-9-]{2,40}$/.test(String(e.slug)) && ['club', 'national', 'player'].includes(e.type) && e.ar && e.en)
    .map((e, i) => ({ slug: e.slug, type: e.type, group: C.GROUPS[e.group] ? e.group : (e.type === 'player' ? 'wp' : e.type === 'national' ? 'wn' : 'eu'), ar: String(e.ar), en: String(e.en), alias: Array.isArray(e.alias) ? e.alias.map(String) : [], wiki: String(e.wiki || ''), not: Array.isArray(e.not) ? e.not.map(String) : [], active: e.active !== false, order: Number.isFinite(e.order) ? e.order : i }));
  const ready = (async () => {
    if (!db) return;
    try {
      const r = await db.from('site_settings').select('value').eq('key', 'entities').maybeSingle();
      const v = clean(r?.data?.value); if (v.length) setList(v.sort((a, b) => a.order - b.order));
    } catch { /* نستخدم القايمة الافتراضية */ }
    emit();
  })();
  /* ---------- مطابقة اسم الفريق (للمباريات): تطابق تام بعد إزالة fc/sc/al…، فـ «Egypt U23» و«Barcelona Femeni» مش بيدخلوا ---------- */
  const STOP = new Set(['fc', 'sc', 'cf', 'afc', 'ac', 'club', 'the', 'de', 'al', 'el']);
  const tkey = (n) => C.norm(n).split(' ').filter((t) => t && !STOP.has(t)).join(' ');
  const EXTRA = { inter: ['inter', 'internazionale'], bayern: ['bayern munchen', 'bayern munich'], psg: ['paris saint germain', 'psg', 'paris sg'], atletico: ['atletico madrid', 'atletico de madrid'], 'ivory-coast': ['ivory coast', 'cote divoire'], 'ittihad-alex': ['ittihad alexandria', 'ittihad alex'], 'al-masry': ['masry', 'masry port said'] };
  const GUARD = { barcelona: /ecuador|liga pro|guayas/i, liverpool: /uruguay|apertura|clausura|intermedia/i };
  const teamIdx = () => {
    if (teamMap) return teamMap; teamMap = new Map();
    for (const e of list) { if (e.active === false || e.type === 'player') continue; [e.en, e.ar, ...(e.alias || []), ...(EXTRA[e.slug] || [])].map(tkey).filter((k) => k.length >= 3).forEach((k) => { if (!teamMap.has(k)) teamMap.set(k, e.slug); }); }
    return teamMap;
  };
  const matchTeam = (name, league) => { const slug = teamIdx().get(tkey(name)); if (!slug) return ''; if (GUARD[slug] && GUARD[slug].test(String(league || ''))) return ''; return slug; };
  const get = (slug) => list.find((e) => e.slug === slug);
  const active = () => list.filter((e) => e.active !== false);
  const search = (q) => {
    const n = C.norm(q); if (!n) return active();
    const toks = n.split(' ');
    return active().filter((e) => { const hay = C.norm([e.ar, e.en, ...e.alias].join(' ')); return toks.every((t) => hay.includes(t)); });
  };
  const toggleFollow = async (slug) => {
    const on = !follows.has(slug); on ? follows.add(slug) : follows.delete(slug); saveLocal(); emit();
    if (db) { try { await ready; if (uid) { on ? await db.from('entity_follows').upsert({ user_id: uid, slug }, { onConflict: 'user_id,slug' }) : await db.from('entity_follows').delete().eq('user_id', uid).eq('slug', slug); } } catch { /* محليًا اتحفظت */ } }
    return on;
  };
  /* ---------- الصور: ويكيبيديا (REST summary ثم بحث) مع تأكيد إنها كروية، وكاش 14 يوم ---------- */
  const PK = 'yr-ent-img1:'; const TTL = 14 * 864e5; const mem = new Map();
  const rd = (k) => { if (mem.has(k)) return mem.get(k); try { const o = JSON.parse(localStorage.getItem(PK + k)); if (o && Date.now() - o.t < TTL) { mem.set(k, o.u); return o.u; } } catch { /* */ } return undefined; };
  const wr = (k, u) => { mem.set(k, u); try { localStorage.setItem(PK + k, JSON.stringify({ t: Date.now(), u })); } catch { /* */ } };
  const FB = /footbal|soccer/i;
  const summary = async (title, type) => {
    const r = await fetch('https://en.wikipedia.org/api/rest_v1/page/summary/' + encodeURIComponent(String(title).replace(/ /g, '_')), { headers: { Accept: 'application/json' } });
    if (!r.ok) return ''; const j = await r.json();
    const txt = (j.description || '') + ' ' + String(j.extract || '').slice(0, 260);
    if (!FB.test(txt) || j.type === 'disambiguation') return '';
    const u = j.thumbnail?.source || ''; return /^https:\/\//.test(u) ? u : '';
  };
  const photo = async (slug) => {
    const e = get(slug); if (!e) return '';
    const c = rd(slug); if (c !== undefined) return c;
    let u = '';
    try {
      if (e.wiki) u = await summary(e.wiki, e.type);
      if (!u) { const q = e.en + (e.type === 'player' ? ' footballer' : e.type === 'national' ? ' national football team' : ' football club'); const r = await fetch('https://en.wikipedia.org/w/api.php?' + new URLSearchParams({ action: 'query', list: 'search', srsearch: q, srlimit: '3', format: 'json', origin: '*' })); if (r.ok) { const j = await r.json(); for (const h of (j?.query?.search || [])) { u = await summary(h.title, e.type); if (u) break; } } }
    } catch { return ''; }
    wr(slug, u || ''); return u || '';
  };
  const initials = (e) => { const w = (e.ar || e.en).replace(/^(منتخب|نادي)\s+/, '').split(/\s+/); return (w[0]?.[0] || '') + (w[1]?.[0] || ''); };
  window.YR_ENT = { ready, GROUPS: C.GROUPS, TYPES: C.TYPES, CATS: C.CATS, norm: C.norm, defaults: () => C.DEFAULTS.map((e) => ({ ...e })), all: () => list, active, get, search, setList, clean,
    match: (t) => C.matchText(t, index), matchTeam, classify: C.classify, photo, initials,
    follows: { has: (s) => follows.has(s), all: () => [...follows], toggle: toggleFollow }, onChange: (f) => { subs.add(f); return () => subs.delete(f); } };
})();
