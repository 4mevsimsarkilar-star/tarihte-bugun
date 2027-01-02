import { createClient } from "npm:@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...cors, "Content-Type": "application/json" },
  });
}

function istanbulDate() {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Istanbul",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const p = Object.fromEntries(parts.map((x) => [x.type, x.value]));
  return `${p.year}-${p.month}-${p.day}`;
}

function isTurkishHistoryText(text: string) {
  const normalized = text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/ı/g, "i").toLocaleLowerCase("en-US");
  const tokens = new Set(normalized.split(/[^a-z0-9]+/).filter(Boolean));
  const markers = [
    "turkiye","turk","turkey","turkish","osmanli","ottoman","selcuklu","seljuk",
    "ankara","istanbul","izmir","bursa","edirne","konya","samsun","erzurum","sivas",
    "canakkale","sakarya","amasya","trabzon","adana","antalya","diyarbakir","urfa",
    "gaziantep","eskisehir","kayseri","corum","rize","mardin","bitlis","hakkari",
    "tunceli","kars","agri","bingol","balikesir","kutahya","afyon","manisa","aydin",
    "mersin","hatay","malatya","elazig","kirsehir","yozgat","tokat","giresun","artvin",
    "bolu","duzce","zonguldak","kastamonu","nigde","nevsehir","mus","sirnak","batman",
    "siirt","igdir","osmaniye","kilis","aksaray","karaman","bayburt","gumushane",
    "sinop","tekirdag","kirklareli","bilecik","isparta","burdur","mugla","denizli",
    "usak","kocaeli","yalova","tbmm","ataturk","necatigil","yok"
  ];
  if (markers.some(marker => tokens.has(marker))) return true;
  const phrases = [
    "mustafa kemal","ismet inonu","adnan menderes","cumhuriyet halk partisi",
    "turkiye cumhuriyeti","turkiye buyuk millet meclisi","meclis i mebusan",
    "kurtulus savasi","milli mucadele","buyuk taarruz","misak i milli",
    "demokratik toplum partisi","demokrasi partisi","demokrat parti","refah partisi",
    "milliyetci hareket partisi","milliyet nizam partisi","milli nizam partisi",
    "milli selamet partisi","milli guvenlik kurulu","dogu illeri",
    "birinci genel mufettislik","fikir ve sanat eserleri kanunu","hurriyet gazetesi",
    "ahmet oktay","bebek maksim","van golu","van deprem","van cig","van da",
    "fenerbahce","galatasaray","kardak","turk hava yollari","yasar kemal","istiklal caddesi",
    "bursa tofas","ismet pasa","cerkez ethem","kutahya","milli kuvvetler",
    "lakap ve unvanlar kaldirildi","adana gorusmesi","sivas kongresi","erzurum kongresi",
    "anadolu ve rumeli mudafaai hukuk","trabzon muhafaza i hukuk"
  ];
  if (phrases.some(phrase => normalized.includes(phrase))) return true;
  if (normalized.includes("anayasa mahkemesi") &&
      !/(kanada|abd|amerika|birlesik krallik|guney afrika|isvec|fransa|almanya)/.test(normalized)) return true;
  return false;
}

function detectCandidateLanguage(text: string): string | null {
  // Tarih/yıl öneki dili belirlemez; yabancı başlığın Türkçe yıl ifadesiyle maskelenmesini önle.
  const narrative = String(text || "").split(/\n{2,}/)[0].trim()
    .replace(/^\s*\d{1,4}\s+(?:yılında|yilinda|tarihinde)\s*[:\-–—]?\s*/iu, "");
  if (!narrative) return null;
  const normalized = narrative.normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/ı/g,"i").toLocaleLowerCase("en-US");
  const words = normalized.split(/[^a-z0-9]+/).filter(Boolean);
  if (words.length < 4) return null;
  const languageMarkers: Record<string, Set<string>> = {
    en: new Set(("the and of from with during under after before first last was were is are by on in at for to as when who which that its his her their has had have be been being into over against between until while following becomes became born died captured launched opened announced signed king queen president army forces city town united states world american british french german russian soviet japanese chinese italian spanish emperor empress election coronation formed founded established surrender surrendered").split(" ")),
    de: new Set(("der die das den dem des ein eine einer eines und oder von vom zum zur mit nach uber unter durch gegen wird wurde werden ist war sind hat haben bei als auf im am an aus fur seine seiner ihre ihrer ihren einem einen nicht auch noch erstmals papst kaiser konig koenig stadt krieg schlacht geboren gestorben gekront gewahlt eroffnet veroffentlicht beginnt endet zwei ehemalige ehemaliger ehemaligen fuhrer roten ergeben ergibt sich").split(" ")),
    fr: new Set(("le la les un une des du de et ou est sont avec pour dans sur par apres avant pendant qui que ses son sa leur leurs deux anciens ancien ancienne dirigeant dirigeants se rendent rend capitule capitulent devient").split(" ")),
    es: new Set(("el la los las un una unos unas de del y o en con por para durante despues antes fue fueron es son esta estan sus su que quien quienes dos antiguos antiguo antigua lider lideres se rinden rinde entrega entregan").split(" ")),
    it: new Set(("il lo la gli le un una uno di del della e o in con per da dopo prima durante che chi era erano sono due ex antichi antico antica leader si arrendono arrende consegnano").split(" ")),
    pt: new Set(("o a os as um uma uns umas de do da dos das e ou em com por para depois antes durante que quem era foram sao dois antigos antigo antiga lider lideres se rendem rende").split(" ")),
    nl: new Set(("de het een en van voor met naar door tijdens werd worden is was zijn heeft hebben twee voormalige leider leiders geven zich over overgeven").split(" "))
  };
  const turkishWords = new Set(("ve bir bu şu ile olarak için olan ise hem sonra önce yılında tarihinde tarafından oldu edildi yapıldı başladı kabul ilan döneminde açıldı kuruldu imzalandı seçildi doğdu şehrinde ülkesinde sırasında sonucunda üzerine hakkında kadar göre arasında ilk kez son konserini verdi müzikali kitabı adlı filmi albümü şarkısı yayınlandı sahnelendi çıktı piyasaya gösterime girdi romanını eseri oyunu tarihte gerçekleşti başarıldı tamamlandı karşısında yüzünden nedeniyle birlikte iki eski liderleri teslim oldu").normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/ı/g,"i").split(/\s+/));
  const turkishCount = words.filter(word => turkishWords.has(word)).length;
  // Yalnızca Türkçeye özgü uzun ekleri kullan. Almanca "-ten" eki Türkçe "-den/-ten" sanılmamalı.
  const hasTurkishMorphology = /\b[a-z]{4,}(?:larini|lerini|lari|leri|sinda|sinde|sunu|sini|yor|arak|erek|ince|irken)\b/i.test(normalized);
  if (turkishCount > 0 || hasTurkishMorphology) return null;
  if (/[\u0400-\u052f]/.test(narrative)) return "ru";
  if (/[\u0370-\u03ff]/.test(narrative)) return "el";
  if (/[\u0600-\u06ff]/.test(narrative)) return "ar";
  if (/[\u0900-\u097f]/.test(narrative)) return "hi";
  if (/[\u3040-\u30ff]/.test(narrative)) return "ja";
  if (/[\u4e00-\u9fff]/.test(narrative)) return "zh";
  if (/[\u0590-\u05ff]/.test(narrative)) return "unsupported";
  const ranked = Object.entries(languageMarkers).map(([lang, markers]) => ({
    lang, count: words.filter(word => markers.has(word)).length
  })).sort((a,b)=>b.count-a.count);
  return ranked[0] && ranked[0].count >= 2 ? ranked[0].lang : null;
}

function isLikelyNonTurkishHistoricalText(text: string) {
  return detectCandidateLanguage(text) !== null;
}

function sourceHasEventYearEvidence(src: any, eventYear: number, eventTerms: string[] = []) {
  const year = String(eventYear);
  const syntheticLabels = /^(?:ilgili tarihi olay|olay kesif metni|olay yili|olay tarihi|arama konusu|arama ifadesi|eslesen(?: .*)?|matched terms|event year|related event|discovery text|google news rss|bing news rss|kaydedilen baglanti)\s*:/i;
  const informativeNotes = String(src?.notes || "").split(/\r?\n/).filter((line) => {
    const normalized = line.normalize("NFD").replace(/[\u0300-\u036f]/g, "")
      .replace(/ı/g, "i").trim().toLocaleLowerCase("en-US");
    return !syntheticLabels.test(normalized) &&
      !/^(?:eslesen|eşleşen|arama sonucu baglaminda eslesen|arama sonucu bağlamında eşleşen)/i.test(normalized);
  });
  const title = String(src?.title || src?.source_title || "");
  const description = String(src?.description || src?.snippet || "");
  const evidence = [title, description, ...informativeNotes].join(" ");
  const normalize = (value: string) => value.normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "").replace(/ı/g, "i")
    .toLocaleLowerCase("en-US").replace(/[^a-z0-9]+/g, " ").trim();
  const evidenceWords = new Set(normalize(evidence).split(" ").filter(Boolean));
  const titleWords = new Set(normalize(title).split(" ").filter(Boolean));
  const generic = new Set(["arasinda","sirasinda","yilinda","yillik","oldu","olan","icin","bir","sonra","once","bugun","tarih","tarihi","turkiye","turk","buyuk","devlet","baskan","hukumet","haber","yeni","eski","ilk","son","suudi","arabistan","baskenti","oynanmasi","planlanan","ertelendi","super","mac","maç","olarak","tarafindan","tarafından","kisi","kişinin","hayatina","hayatına","mal","yazar","lideri","liderleri","verildi","başladı","basladi"]);
  const terms = [...new Set((eventTerms || []).map(normalize).filter((term) =>
    term.length >= 4 && !generic.has(term)
  ))];
  const matched = terms.filter((term) => evidenceWords.has(term));
  const titleMatched = terms.filter((term) => titleWords.has(term));
  const anchor = terms[2] || "";
  const anchorMatched = Boolean(anchor && evidenceWords.has(anchor));
  const anchorInTitle = Boolean(anchor && titleWords.has(anchor));
  const hasYear = new RegExp("(^|[^0-9])" + year + "($|[^0-9])").test(evidence);
  if (hasYear) return matched.length >= 2 && titleMatched.length >= 1;
  // A recent article without the original year must mention the event's third
  // distinctive term (e.g. Riyad/Kupa, award, aircraft name) as well as its subject.
  return matched.length >= 2 && titleMatched.length >= 2 &&
    anchorMatched && (anchorInTitle || titleMatched.length >= 3);
}

async function fingerprint(value: string) {
  const bytes = new TextEncoder().encode(value);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "POST required" }, 405);

  try {
    const url = Deno.env.get("SUPABASE_URL");
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!url || !serviceKey) throw new Error("Supabase server environment is incomplete.");

    const db = createClient(url, serviceKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    const payload = await req.json().catch(() => ({}));
    const { data: control, error: controlError } = await db
      .from("automation_control").select("cron_secret").eq("singleton", true).single();
    if (controlError || !control?.cron_secret) throw new Error("Automation control is not configured.");

    const suppliedSecret = typeof payload.cron_secret === "string" ? payload.cron_secret : "";
    let authorized = suppliedSecret.length > 0 && suppliedSecret === control.cron_secret;

    if (!authorized) {
      const authHeader = req.headers.get("Authorization") || "";
      const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7) : "";
      const publishable = Deno.env.get("SUPABASE_ANON_KEY") ??
        (() => {
          try { return JSON.parse(Deno.env.get("SUPABASE_PUBLISHABLE_KEYS") || "{}").default; }
          catch { return ""; }
        })();
      if (token && publishable) {
        const userClient = createClient(url, publishable, {
          global: { headers: { Authorization: `Bearer ${token}` } },
          auth: { persistSession: false, autoRefreshToken: false },
        });
        const { data: userData } = await userClient.auth.getUser(token);
        if (userData.user) {
          const { data: roles } = await userClient.from("user_roles")
            .select("role").eq("user_id", userData.user.id).eq("role", "admin");
          authorized = Boolean(roles?.length);
        }
      }
    }
    if (!authorized) return json({ error: "Unauthorized" }, 401);

    const runDate = /^\d{4}-\d{2}-\d{2}$/.test(payload.date || "") ? payload.date : istanbulDate();
    const [year, month, day] = runDate.split("-").map(Number);
    const batchOffset = Math.max(0, Math.floor(Number(payload.offset) || 0));
    const batchLimit = Math.min(20, Math.max(5, Math.floor(Number(payload.limit) || 15)));
    const requestedRunId = Math.max(0, Math.floor(Number(payload.run_id) || 0));
    const { data: issueExisting } = await db.from("issues").select("id,status")
      .eq("issue_date", runDate).maybeSingle();
    let issueId = issueExisting?.id ?? null;
    if (!issueId) {
      const { data: issue, error: issueError } = await db.from("issues")
        .insert({ issue_date: runDate, title: "Tarihte Bugün", status: "draft" })
        .select("id").single();
      if (issueError) throw issueError;
      issueId = issue.id;
    }

    let run: any;
    let previousAdded = 0;
    let previousPeopleFound = 0;
    if (requestedRunId > 0) {
      const { data: existingRun, error: existingRunError } = await db.from("automation_runs")
        .select("id,run_date,status,events_added,people_found,candidate_items")
        .eq("id", requestedRunId).eq("run_date", runDate).single();
      if (existingRunError || !existingRun) throw new Error("Devam eden otomasyon kaydı bulunamadı.");
      run = existingRun;
      previousAdded = Number(existingRun.events_added || 0);
      previousPeopleFound = Number(existingRun.people_found || 0);
    } else {
      const { data: newRun, error: runError } = await db.from("automation_runs")
        .insert({ run_date: runDate, status: "running", events_found: 0, events_added: 0, people_found: 0, message: "Otomatik tarih ve kaynak araştırması başlatıldı." })
        .select("id,run_date,events_added,people_found,candidate_items").single();
      if (runError) throw runError;
      run = newRun;
    }

    let found = 0;
    let added = 0;
    let peopleFound = 0;
    let peopleAdded = 0;
    const publicationEventIds: number[] = [];
    let locQueries = 0;
    let locTodayInHistoryQueries = 0;
    let locTodayInHistoryItems = 0;
    let locTodayInHistoryFailures = 0;
    let locTodayInHistoryLastError = "";
    let historyTodayInHistoryQueries = 0;
    let historyTodayInHistoryItems = 0;
    let historyTodayInHistoryFailures = 0;
    let historyTodayInHistoryLastError = "";
    let historyExtraQueries = 0;
    let historyExtraItems = 0;
    let historyExtraFailures = 0;
    let historyExtraLastError = "";
    let timeAndDateQueries = 0;
    let timeAndDateItems = 0;
    let timeAndDateFailures = 0;
    let timeAndDateLastError = "";
    let locCatalogRecordsRetrieved = 0;
    let locHttpFailures = 0;
    let locEmptyResults = 0;
    let locInvalidUrls = 0;
    let locLastError = "";
    let internetArchiveQueries = 0;
    let internetArchiveRecords = 0;
    let googleBooksQueries = 0;
    let googleBooksRecords = 0;
    let openLibraryQueries = 0;
    let openLibraryRecords = 0;
    let gdeltQueries = 0;
    let gdeltArticles = 0;
    let bingNewsRssQueries = 0;
    let bingNewsRssPoolQueries = 0;
    let bingNewsRssArticles = 0;
    let bingNewsRssFailures = 0;
    let trtPublisherRssQueries = 0;
    let trtPublisherRssArticles = 0;
    let trtPublisherRssFailures = 0;
    let googleNewsRssQueries = 0;
    let googleNewsRssArticles = 0;
    let googleNewsRssFailures = 0;
    let googleNewsRssLastError = "";
    let tdvQueries = 0;
    let tdvArticles = 0;
    const officialIndexStats: Record<string, {
      queries:number; records:number; failures:number;
      bingQueries:number; bingResults:number; bingFailures:number;
      ddgQueries:number; ddgResults:number; ddgFailures:number;
      googleQueries:number; googleResults:number; googleFailures:number;
    }> = {
      ttk: {queries:0,records:0,failures:0,bingQueries:0,bingResults:0,bingFailures:0,ddgQueries:0,ddgResults:0,ddgFailures:0,googleQueries:0,googleResults:0,googleFailures:0},
      devlet_arsivleri: {queries:0,records:0,failures:0,bingQueries:0,bingResults:0,bingFailures:0,ddgQueries:0,ddgResults:0,ddgFailures:0,googleQueries:0,googleResults:0,googleFailures:0},
      tbmm: {queries:0,records:0,failures:0,bingQueries:0,bingResults:0,bingFailures:0,ddgQueries:0,ddgResults:0,ddgFailures:0,googleQueries:0,googleResults:0,googleFailures:0},
      provider_pool: {queries:0,records:0,failures:0,bingQueries:0,bingResults:0,bingFailures:0,ddgQueries:0,ddgResults:0,ddgFailures:0,googleQueries:0,googleResults:0,googleFailures:0},
    };

    const wikipediaReferenceStats = { queries:0, linksFound:0, pagesFetched:0, matched:0, failures:0 };
    const sourceCache = new Map<string, number>();
    const discoveredProviderDomains = new Set<string>();
    const sourcePoolDomainsUsed = new Set<string>();
    let newSourceProviders = 0;

    const { data: sourceProviderRows, error: sourceProviderLoadError } = await db
      .from("source_providers")
      .select("domain,institution,provider_type,discovery_status,discovery_count")
      .in("discovery_status", ["seeded", "observed", "candidate"]);
    if (sourceProviderLoadError) throw sourceProviderLoadError;

    const canonicalHost = (value: string) => String(value || "").toLowerCase().replace(/^www\d*\./, "");
    // Yayın ilkesi: Cumhuriyet alan adı kaynak olarak kullanılmaz.
    const excludedSourceDomains = new Set(["cumhuriyet.com.tr", "sozcu.com.tr", "sol.org.tr", "birgun.net", "evrensel.net", "ilerihaber.org", "sendika.org", "odatv.com"]);
    function isExcludedSourceHost(host: string) {
      const normalized = canonicalHost(host);
      return [...excludedSourceDomains].some((domain) =>
        normalized === domain || normalized.endsWith("." + domain));
    }
    function isExcludedSourceUrl(value: string) {
      try { return isExcludedSourceHost(new URL(value).hostname); } catch { return false; }
    }
    const sourceProviderByDomain = new Map<string, any>();
    for (const row of sourceProviderRows || []) {
      sourceProviderByDomain.set(canonicalHost(row.domain), row);
    }
    const sourcePoolPriority: Record<string, number> = {
      "devletarsivleri.gov.tr": 120,
      "katalog.devletarsivleri.gov.tr": 118,
      "arsiv.ttk.gov.tr": 116,
      "ttk.gov.tr": 115,
      "tbmm.gov.tr": 114,
      "www5.tbmm.gov.tr": 113,
      "dijital-kutuphane.mkutup.gov.tr": 110,
      "ayk.gov.tr": 108,
      "tdk.gov.tr": 92,
      "loc.gov": 108,
      "archives.gov": 106,
      "history.state.gov": 104,
      "treaties.un.org": 103,
      "un.org": 100,
      "trumanlibrary.gov": 99,
      "fdrlibrary.org": 98,
      "ndl.go.jp": 97,
      "europeana.eu": 95,
      "presidency.ucsb.edu": 90,
      "na.gov.pk": 82,
      "nationalarchives.gov.uk": 104,
      "naa.gov.au": 102,
      "archives.govt.nz": 100,
      "congress.gov": 101,
      "govinfo.gov": 99,
      "aa.com.tr": 96,
      "trthaber.com": 94,
      "islamansiklopedisi.org.tr": 94,
      "hurriyet.com.tr": 90,
      "milliyet.com.tr": 88,
      "ntv.com.tr": 86,
      "dawn.com": 80,
      "reuters.com": 86,
      "apnews.com": 86,
      "bbc.com": 84,
      "bbc.co.uk": 84,
      "theguardian.com": 82,
      "france24.com": 80,
      "dw.com": 80,
      "aljazeera.com": 80,
      "nytimes.com": 78,
      "si.edu": 108,
      "aydinlik.com.tr": 82,
      "ulusal.com.tr": 80,
      "kenthaber27.com": 70,
      "sfgate.com": 76,
      "timesunion.com": 76,
      "indiatimes.com": 75,
      "shoredailynews.com": 72,
      "artdaily.com": 72,
      "medievalists.net": 72,
      "britannica.com": 104,
      "worldhistory.org": 98,
      "history.com": 92,
      "historyextra.com": 90,
      "smithsonianmag.com": 96,
      "nationalgeographic.com": 94,
      "archaeology.org": 88,
      "arkeolojikhaber.com": 88,
      "arkeofili.com": 86,
      "turkisharchaeonews.net": 84,
      "dergipark.org.tr": 100,
      "ktb.gov.tr": 106,
      "kulturportali.gov.tr": 100,
      "timeanddate.com": 84
    };
    for (const domain of [
      "theepochtimes.com","abc7news.com","deseret.com","crescent-news.com","morningstaronline.co.uk",
      "news10.com","petoskeynews.com","seattletimes.com","wctv.tv","heraldbulletin.com","tengrinews.kz",
      "amarillo.com","durangoherald.com","dailyjournalonline.com","enidnews.com","freepressjournal.in",
      "houstonchronicle.com","newstribune.com","spacenews.com","yellowhammernews.com","argus-press.com",
      "firstpost.com","twincities.com","wosu.org","wshu.org","abqjournal.com","armytimes.com","capradio.org",
      "chron.com","dailymail.com","duluthnewstribune.com","fox59.com","heraldtribune.com","indianagazette.com",
      "kathpress.at","mauinews.com","n-tv.de","nydailynews.com","press-citizen.com","smh.com.au","tampabay.com",
      "timesargus.com","aero-news.net","artdaily.com","dailycourier.com","dailypress.com","heraldsun.com.au",
      "ijpr.org","indiatimes.com","jsonline.com","mercurynews.com","mysanantonio.com","observer.com","richmond.com",
      "rutlandherald.com","salemnews.com","scitechdaily.com","shoredailynews.com","thegazette.com",
      "themountainpress.com","wnin.org","wpln.org","wtop.com"
    ]) {
      if (!sourcePoolPriority[domain]) sourcePoolPriority[domain] = 70;
    }
    const sourcePoolTypeOverrides: Record<string, string> = {
      "treaties.un.org": "official",
      "un.org": "official",
      "presidency.ucsb.edu": "archive",
      "history.state.gov": "official",
      "archives.gov": "archive",
      "loc.gov": "archive",
      "europeana.eu": "archive",
      "ndl.go.jp": "archive",
      "nationalarchives.gov.uk": "archive",
      "naa.gov.au": "archive",
      "archives.govt.nz": "archive",
      "congress.gov": "official",
      "govinfo.gov": "official",
      "aa.com.tr": "news",
      "trthaber.com": "news",
      "hurriyet.com.tr": "news",
      "milliyet.com.tr": "news",
      "ntv.com.tr": "news",
      "ahaber.com.tr": "news",
      "benguturk.com": "news",
      "bursadabugun.com": "news",
      "bursahakimiyet.com.tr": "news",
      "dunya.com": "news",
      "ekoturk.com": "news",
      "gazeteilksayfa.com": "news",
      "haber.com": "news",
      "haber3.com": "news",
      "haberler.com": "news",
      "kibrisgazetesi.com": "news",
      "memurlar.net": "news",
      "sol.org.tr": "news",
      "star.com.tr": "news",
      "timeturk.com": "news",
      "yeniasir.com.tr": "news",
      "webrazzi.com": "news",
      "teknoblog.com": "news",
      "abcnews.com": "news",
      "arabnews.com": "news",
      "bild.de": "news",
      "derstandard.at": "news",
      "deutschlandfunk.de": "news",
      "hindustantimes.com": "news",
      "newindianexpress.com": "news",
      "thehill.com": "news",
      "wbur.org": "news",
      "wsj.com": "news",
      "ynetnews.com": "news",
      "zdf.de": "news",
      "unesco.org": "official",
      "ensonhaber.com": "news",
      "sondakika.com": "news",
      "mynet.com": "news",
      "cnnturk.com": "news",
      "aksam.com.tr": "news",
      "haber7.com": "news",
      "yeniakit.com.tr": "news",
      "iha.com.tr": "news",
      "milligazete.com.tr": "news",
      "posta.com.tr": "news",
      "gazetevatan.com": "news",
      "brtk.net": "news",
      "space.com": "news",
      "phys.org": "news",
      "rfa.org": "news",
      "srf.ch": "news",
      "wdr.de": "news",
      "ndr.de": "news",
      "mdr.de": "news",
      "diepresse.com": "news",
      "forbes.com": "news",
      "arstechnica.com": "news",
      "report.az": "news",
      "nytimes.com": "news",
      "dawn.com": "news",
      "reuters.com": "news",
      "apnews.com": "news",
      "bbc.com": "news",
      "bbc.co.uk": "news",
      "theguardian.com": "news",
      "france24.com": "news",
      "dw.com": "news",
      "aljazeera.com": "news",
      "si.edu": "archive",
      "aydinlik.com.tr": "news",
      "ulusal.com.tr": "news",
      "kenthaber27.com": "news",
      "sfgate.com": "news",
      "timesunion.com": "news",
      "indiatimes.com": "news",
      "shoredailynews.com": "news",
      "artdaily.com": "news",
      "medievalists.net": "news",
      "britannica.com": "library",
      "worldhistory.org": "library",
      "history.com": "news",
      "historyextra.com": "news",
      "smithsonianmag.com": "news",
      "nationalgeographic.com": "news",
      "archaeology.org": "news",
      "arkeolojikhaber.com": "news",
      "arkeofili.com": "news",
      "turkisharchaeonews.net": "news",
      "dergipark.org.tr": "library",
      "ktb.gov.tr": "official",
      "kulturportali.gov.tr": "official",
      "timeanddate.com": "library"
    };
    function getProviderDomains(isTurkish: boolean) {
      const rows = (sourceProviderRows || []).filter((row: any) => {
        const domain = canonicalHost(row.domain);
        const knownType = row.provider_type && row.provider_type !== "unknown"
          ? row.provider_type
          : classifyProvider(domain, row.institution).type;
        const type = sourcePoolTypeOverrides[domain] || knownType;
        const trustedCandidate = row.discovery_status === "candidate" &&
          ["official", "archive", "news", "library"].includes(type);
        const active = row.discovery_status === "seeded" || row.discovery_status === "observed" || trustedCandidate;
        return active && !isExcludedSourceHost(domain) &&
          (["official", "archive", "news", "library"].includes(type) ||
          (domain === "islamansiklopedisi.org.tr" && type === "reference")) &&
          !/wikipedia|wikimedia|google|openlibrary|facebook|instagram|youtube|reddit/i.test(domain);
      });
      const turkishPriority = new Set([
        "devletarsivleri.gov.tr","katalog.devletarsivleri.gov.tr","arsiv.ttk.gov.tr",
        "ttk.gov.tr","tbmm.gov.tr","www5.tbmm.gov.tr","dijital-kutuphane.mkutup.gov.tr",
        "ayk.gov.tr","tdk.gov.tr","aa.com.tr","trthaber.com","islamansiklopedisi.org.tr",
        "hurriyet.com.tr","milliyet.com.tr","ntv.com.tr",
        "aydinlik.com.tr","ulusal.com.tr","kenthaber27.com",
        "arkeolojikhaber.com","arkeofili.com","turkisharchaeonews.net",
        "dergipark.org.tr","ktb.gov.tr","kulturportali.gov.tr"
      ]);
      const globalPriority = new Set([
        "loc.gov","archives.gov","history.state.gov","treaties.un.org","un.org",
        "trumanlibrary.gov","fdrlibrary.org","ndl.go.jp","europeana.eu",
        "presidency.ucsb.edu","nationalarchives.gov.uk","naa.gov.au","archives.govt.nz",
        "congress.gov","govinfo.gov","reuters.com","apnews.com","bbc.com","bbc.co.uk",
        "theguardian.com","dawn.com","france24.com","dw.com","aljazeera.com","nytimes.com",
        "si.edu","sfgate.com","timesunion.com","indiatimes.com","shoredailynews.com",
        "artdaily.com","medievalists.net","britannica.com","worldhistory.org",
        "history.com","historyextra.com","smithsonianmag.com","nationalgeographic.com",
        "archaeology.org","dergipark.org.tr"
      ]);
      // Keep the Turkish outlets in the first domain groups for Turkey-related events.
      for (const domain of [
        "ahaber.com.tr","benguturk.com","bursadabugun.com","bursahakimiyet.com.tr",
        "dunya.com","ekoturk.com","gazeteilksayfa.com","haber.com","haber3.com",
        "haberler.com","kibrisgazetesi.com","memurlar.net","sol.org.tr","star.com.tr",
        "timeturk.com","yeniasir.com.tr"
      ]) turkishPriority.add(domain);
      return rows.map((row: any) => {
        const domain = canonicalHost(row.domain);
        const inferredType = row.provider_type && row.provider_type !== "unknown"
          ? row.provider_type
          : classifyProvider(domain, row.institution).type;
        const type = sourcePoolTypeOverrides[domain] || inferredType;
        const typeWeight = type === "official" ? 30 : type === "archive" ? 26 : type === "library" ? 23 : 18;
        const scopeWeight = isTurkish
          ? (turkishPriority.has(domain) ? 150 : globalPriority.has(domain) ? 35 : 0)
          : (globalPriority.has(domain) ? 115 : turkishPriority.has(domain) ? 25 : 0);
        const seededWeight = row.discovery_status === "seeded" ? 12 : 0;
        const observedWeight = (domain === "trthaber.com" || domain === "islamansiklopedisi.org.tr")
          ? 0
          : Math.min(8, Math.log10(Number(row.discovery_count || 1) + 1) * 2);
        return { domain: row.domain, score: (sourcePoolPriority[domain] || 0) + typeWeight + scopeWeight + seededWeight + observedWeight };
      }).sort((a: any, b: any) => b.score - a.score)
        .map((row: any) => row.domain);
    }
    function splitProviderDomains(domains: string[], maxQueryChars = 1050) {
      const groups: string[][] = [];
      let group: string[] = [];
      let size = 0;
      for (const rawDomain of domains) {
        const domain = canonicalHost(rawDomain);
        const tokenSize = ("site:" + domain).length + (group.length ? 4 : 0);
        if (group.length && size + tokenSize > maxQueryChars) {
          groups.push(group);
          group = [];
          size = 0;
        }
        group.push(domain);
        size += tokenSize;
      }
      if (group.length) groups.push(group);
      return groups;
    }
    function providerForHost(host: string) {
      const normalized = canonicalHost(host);
      const exact = sourceProviderByDomain.get(normalized);
      if (exact) return exact;
      for (const [domain, row] of sourceProviderByDomain.entries()) {
        if (normalized.endsWith("." + domain)) return row;
      }
      return null;
    }
    function sourceRootDomain(host: string) {
      const parts = canonicalHost(host).split(".").filter(Boolean);
      const suffixes = new Set(["com.tr","gov.tr","org.tr","edu.tr","co.uk","gov.uk","org.uk","ac.uk","com.au","net.au","org.au","edu.au","gov.au","co.nz","govt.nz","co.jp","go.jp","co.kr","or.kr","com.pk","org.pk","gov.pk","com.br","com.mx","com.ar","com.sg","com.my","com.ph","co.in","gov.in","org.in","com.cn","com.hk","com.tw"]);
      const lastTwo = parts.slice(-2).join(".");
      return parts.length >= 3 && suffixes.has(lastTwo) ? parts.slice(-3).join(".") : lastTwo;
    }
    function isDirectPublisherSource(src: any) {
      let parsed: URL;
      let host = "";
      try {
        parsed = new URL(String(src.url || src.source_url || ""));
        host = canonicalHost(parsed.hostname);
      } catch { return false; }
      if (parsed.protocol !== "https:" || isExcludedSourceHost(host) || /wikipedia|wikimedia|facebook|instagram|youtube|tiktok|x\.com|twitter|reddit|pinterest/i.test(host)) return false;
      if (/(^|\.)(msn|yahoo|aol)\.(com|net)$/i.test(host)) return false;
      const path = parsed.pathname.replace(/\/+$/, "").toLowerCase();
      if (!path || /\/(search|arama|catalog|catalogue|advancedsearch|searchresults|results|sru|query)(\/|$)/i.test(path) ||
          parsed.searchParams.has("q") || parsed.searchParams.has("query")) return false;
      const notes = String(src.notes || "").toLocaleLowerCase("tr-TR");
      const institution = String(src.institution || "").toLocaleLowerCase("tr-TR");
      if (notes.includes("[context_only]")) return false;
      if (/arama bağlantısı|katalog araması|genel arama sayfası|search results page|discovery-only|yalnızca keşif/i.test(notes)) return false;
      if (/internet archive|open library|google books|sru katalog|katalog kaydı|catalog record/i.test(institution) ||
          /katalog kaydı|katalog üstverisi|katalog sonucu|advanced search api|search api|sru katalog sonucu/i.test(notes)) return false;
      return true;
    }
    function sourceQuality(src: any) {
      let parsed: URL;
      let host = "";
      try {
        parsed = new URL(String(src.url || ""));
        host = canonicalHost(parsed.hostname);
      } catch { return 0; }
      if (isExcludedSourceHost(host) || /wikipedia|wikimedia/.test(host)) return 0;
      const path = parsed.pathname.replace(/\/+$/, "").toLowerCase();
      const searchPage = !path ||
        /\/(search|arama|catalog|catalogue|advancedsearch|searchresults|results|sru|query)(\/|$)/i.test(path) ||
        parsed.searchParams.has("q") || parsed.searchParams.has("query");
      const notes = String(src.notes || "").toLocaleLowerCase("tr-TR");
      const institution = String(src.institution || "").toLocaleLowerCase("tr-TR");
      const genericDescription = /arama bağlantısı|katalog araması|genel arama sayfası|search results page|discovery-only|yalnızca keşif/i.test(notes);
      const contextOnly = notes.includes("[context_only]");
      const aggregator = /(^|\.)(msn|yahoo|aol)\.(com|net)$/i.test(host);
      if (searchPage || genericDescription || contextOnly || aggregator) return 0;
      if (/wikipedia .*dış kaynak bağlantıları arasından aday olarak seçildi/i.test(notes) &&
          (!/olay yılına ait tarih ifadesi de bulundu/.test(notes) || !/ayırt edici terimler eşleşti/.test(notes))) return 0;
      // Catalog records are useful discovery leads, but not event corroboration.
      const catalogRecord = /internet archive|open library|google books|sru katalog|katalog kaydı|catalog record/i.test(institution) ||
        /katalog kaydı|katalog üstverisi|katalog sonucu|advanced search api|search api|sru katalog sonucu/i.test(notes);
      if (catalogRecord) return 25;
      const provider = providerForHost(host);
      const knownType = provider?.provider_type && provider.provider_type !== "unknown"
        ? provider.provider_type
        : classifyProvider(host, String(src.institution || "")).type;
      const type = sourcePoolTypeOverrides[host] || knownType;
      if (type === "official" || type === "archive" || type === "library") return 65;
      // TRT Haber ve TDV İslâm Ansiklopedisi aynı öncelik puanıyla değerlendirilir.
      if (host === "trthaber.com" || host === "islamansiklopedisi.org.tr") return 62;
      if (type === "news") return 55;
      if (type === "catalog") return 25;
      return 0;
    }
    function classifyProvider(domain: string, institution: string) {
      const text = (domain + " " + institution).toLocaleLowerCase("en-US");
      if (/islamansiklopedisi\.org\.tr|tdv isl[aâ]m ansiklopedisi/.test(text)) return { type: "reference", status: "observed" };
      if (/nature\.com|science\.org|sciencemag\.org|jstor\.org|springer\.com|tandfonline\.com|wiley\.com|cambridge\.org|oxfordacademic\.com|academic\.oup\.com|sagepub\.com|frontiersin\.org|pnas\.org|ncbi\.nlm\.nih\.gov|pubmed\.ncbi\.nlm\.nih\.gov|britannica\.com|worldhistory\.org|dergipark\.org\.tr|timeanddate\.com/.test(text)) return { type: "library", status: "observed" };
      if (/wikipedia|wikimedia/.test(text)) return { type: "reference", status: "observed" };
      if (/europa\.eu|eeas|dvidshub|\.mil(?:\.|$)|\.gov(?:\.|$)|\.gov\.tr$|\.int$|ilo\.org|vsrf\.ru|iacis\.ru|un\.org|treaties\.un\.org|tbmm|tubitak|tusas|devlet arsiv|bakanlik|resmî|resmi/.test(text)) return { type: "official", status: "observed" };
      if (/(^|\.)(msn|yahoo|aol)\.(com|net)$/.test(domain)) return { type: "unknown", status: "candidate" };
      if (/archive|arsiv|library|kutuphane|kütüphane|loc\.gov|europeana|ndl\.go\.jp|archives\.gov|si\.edu|airandspace/.test(text)) return { type: "archive", status: "observed" };
      if (/aa\.com\.tr|reuters|apnews|bbc\.|dawn\.com|guardian|nytimes|hurriyet|milliyet|sabah\.com|trthaber|france24|\.dw\.com|aljazeera|washingtonpost|thehindu|abc\.net\.au|cnn\.com|cbsnews\.com|nbcnews\.com|npr\.org|pbs\.org|usatoday\.com|latimes\.com|politico\.com|axios\.com|bloomberg\.com|ft\.com|economist\.com|afp\.com|euronews\.com|sky\.com|cbc\.ca|rte\.ie|japantimes\.co\.jp|nhk\.or\.jp|yonhapnews\.co\.kr|xinhuanet\.com|voanews\.com|rferl\.org|thetimes\.com|telegraph\.co\.uk|independent\.co\.uk|lemonde\.fr|elpais\.com|spiegel\.de|zeit\.de|faz\.net|tagesschau\.de|welt\.de|br\.de|agerpres\.ro|business-review\.eu|balkaninsight\.com|businessinsider\.(com|de)|domradio\.de|haufe\.de|jezebel\.com|politicspa\.com|romania-insider\.com|theafricareport\.com|abc27\.com|history\.com|historyextra\.com|smithsonianmag\.com|nationalgeographic\.com|archaeology\.org|arkeolojikhaber\.com|arkeofili\.com|turkisharchaeonews\.net|aydinlik\.com\.tr|ulusal\.com\.tr|kenthaber27\.com|sfgate\.com|timesunion\.com|indiatimes\.com|shoredailynews\.com|artdaily\.com|medievalists\.net|badische-zeitung\.de|berliner-zeitung\.de|blick\.ch|chicagotribune\.com|csmonitor\.com|digitaljournal\.com|discovermagazine\.com|earth\.com|goerie\.com|ibtimes\.com|idahostatesman\.com|iflscience\.com|katholisch\.de|kcrw\.com|laist\.com|nationalreview\.com|newsday\.com|newswise\.com|northcountrypublicradio\.org|punchng\.com|qctimes\.com|rbb-online\.de|riverbender\.com|sandiegouniontribune\.com|stripes\.com|sueddeutsche\.de|tagblatt\.ch|theatlantic\.com|theroot\.com|time\.com|timesfreepress\.com|triblive\.com|vietnamplus\.vn|vnanet\.vn|washingtontimes\.com|tt\.com|haberturk\.com|sozcu\.com\.tr|cumhuriyet\.com\.tr|t24\.com\.tr|bianet\.org|diken\.com\.tr|birgun\.net|yenisafak\.com|news-medical\.net|katv\.com|knoxnews\.com/.test(text)) return { type: "news", status: "observed" };
      if (/(news|journal|times|press|daily|herald|tribune|gazette|post|broadcast|radio|television|media|newspaper|chronicle|bulletin|courier|observer|independent|reporter|network)/.test(text)) return { type: "news", status: "observed" };
      if (/openlibrary|google\.com|books\.googleapis|catalog|katalog/.test(text)) return { type: "catalog", status: "observed" };
      return { type: "unknown", status: "candidate" };
    }
    async function registerSourceProvider(sourceUrl: string, institution: string) {
      let parsed: URL;
      try { parsed = new URL(sourceUrl); } catch { return; }
      if (parsed.protocol !== "https:" || !parsed.hostname) return;
      const domain = sourceRootDomain(parsed.hostname);
      if (excludedSourceDomains.has(domain)) return;
      if (!/^(?=.{4,253}$)[a-z0-9](?:[a-z0-9.-]*[a-z0-9])?$/.test(domain) ||
          domain.includes("..") || /(^|\.)(bit\.ly|tinyurl\.com|t\.co|goo\.gl|facebook\.com|instagram\.com|x\.com|twitter\.com)$/.test(domain)) return;
      const classification = classifyProvider(domain, institution);
      const { data: existing, error: lookupError } = await db.from("source_providers")
        .select("id,discovery_count,discovery_status,provider_type").eq("domain", domain).maybeSingle();
      if (lookupError) throw lookupError;
      if (existing) {
        const { error } = await db.from("source_providers").update({
          institution,
          last_seen_at: new Date().toISOString(),
          discovery_count: Number(existing.discovery_count || 0) + 1,
          provider_type: existing.provider_type && existing.provider_type !== "unknown" ? existing.provider_type : classification.type,
          discovery_status: existing.discovery_status === "seeded" ? "seeded" :
            (existing.discovery_status === "observed" && existing.provider_type && existing.provider_type !== "unknown" ? "observed" : classification.status),
        }).eq("id", existing.id);
        if (error) throw error;
      } else {
        const { error } = await db.from("source_providers").insert({
          domain, institution, provider_type: classification.type,
          discovery_status: classification.status,
          discovered_from: "automatic_source_url",
        });
        if (error && error.code !== "23505") throw error;
        if (!error) newSourceProviders++;
      }
      discoveredProviderDomains.add(domain);
    }
    async function getSource(institution: string, title: string, sourceUrl: string, notes: string, archiveIdentifier?: string | null) {
      const cached = sourceCache.get(sourceUrl);
      if (cached) return cached;
      if (isExcludedSourceUrl(sourceUrl)) throw new Error("Excluded publisher domain: " + new URL(sourceUrl).hostname);
      await registerSourceProvider(sourceUrl, institution);
      const sourceRow: Record<string, unknown> = { institution, source_title: title, source_url: sourceUrl, notes, accessed_at: new Date().toISOString() };
      if (archiveIdentifier) sourceRow.archive_identifier = archiveIdentifier;
      const { data: saved, error } = await db.from("sources")
        .upsert(sourceRow, { onConflict: "source_url" })
        .select("id").single();
      if (error) throw error;
      sourceCache.set(sourceUrl, saved.id);
      return saved.id as number;
    }

    function discoveryLinks(text: string, year: number, isTurkish = false) {
      const query = text + " " + year;
      const encoded = encodeURIComponent(query);
      const records: any[] = [
        { institution: "Library of Congress — resmî dijital koleksiyon", title: "Kongre Kütüphanesi katalog araması: " + text.slice(0,100), url: "https://www.loc.gov/search/?q=" + encoded, notes: "Resmî dijital koleksiyonda arama bağlantısıdır. Sonuç eşleşmesi tek başına doğrulama değildir; belge içeriği, tarih ve bağlam incelenmelidir." },
        { institution: "Europeana — Avrupa kültürel miras koleksiyonları", title: "Europeana katalog araması: " + text.slice(0,100), url: "https://www.europeana.eu/en/search?query=" + encoded, notes: "Avrupa müzeleri, kütüphaneleri ve arşivlerinin ortak kataloğunda arama bağlantısıdır. Sonuçların kurum ve eser künyesi ayrıca incelenmelidir." },
      ];
      if (isTurkish) records.push(
        { institution: "T.C. Cumhurbaşkanlığı Devlet Arşivleri Başkanlığı", title: "Devlet Arşivleri katalog araması: " + text.slice(0,100), url: "https://katalog.devletarsivleri.gov.tr/", notes: "Resmî Osmanlı ve Cumhuriyet arşiv kataloğu. Aranacak ifade: " + query + ". Üyelik ve belge görüntüsü için kurum koşulları geçerli olabilir; bağlantı eşleşme bulunduğunu göstermez." },
        { institution: "Türk Tarih Kurumu Arşivi", title: "TTK arşiv katalog araması: " + text.slice(0,100), url: "https://arsiv.ttk.gov.tr/search?field=anahtar_kelime&isOriginal=false&query=" + encodeURIComponent(text), notes: "Belge, fotoğraf, tefrika ve gazete kupürü kataloğunda bu olay başlığıyla doğrudan arama açılır. Bazı eser görüntüleri kısıtlı erişimlidir; katalog eşleşmesi tek başına doğrulama değildir." },
        { institution: "Türkiye Büyük Millet Meclisi — Tutanak Arşivi", title: "TBMM tutanak ve karar araması: " + text.slice(0,100), url: "https://www5.tbmm.gov.tr/develop/owa/td_v2.sorgu_ekrani", notes: "TBMM Tutanak Dergisi resmî sorgu formu. Formda aranacak ifade: " + query + ". Dönem ve tarih aralığı ayrıca seçilmelidir; sonuç bağlantısı tek başına doğrulama değildir." },
        { institution: "Millî Kütüphane — Süreli Yayınlar", title: "Millî Kütüphane gazete ve dergi araması: " + text.slice(0,100), url: "https://dijital-kutuphane.mkutup.gov.tr/tr/periodicals/fulltextsearch/fulltextsearch", notes: "Gazete/dergi koleksiyonlarında tarih aralığı ve metin içi arama için resmî katalog. Aranacak ifade: " + query + ". Telif ve dijital erişim kısıtları geçerli olabilir." }
      );
      records.push({ institution: "Wikimedia — yalnızca keşif verisi (kanıt değildir)", title: "Olayın keşif kaydı: " + text.slice(0,110), url: "https://tr.wikipedia.org/wiki/Special:Search?search=" + encodeURIComponent(text), notes: "Bu olay otomatik takvim keşif akışında bulunmuştur. Wikimedia/Wikipedia birincil doğrulama kaynağı değildir; yalnızca konu keşfinde yardımcıdır." });
      return records;
    }

    async function searchLibraryOfCongress(text: string, year: number) {
      const rawQuery = (text + " " + year).replace(/\s+/g, " ").trim().slice(0, 180);
      const stop = new Set(["this","that","with","from","after","before","when","where","which","were","their","there","into","over","under","year","date","tarih","yilinda","kabul","oldu","olan","icin","bir","the","and","for","was","are","has","have","had","its","his","her","who","what","how","not","saldirisi","olayi","tarihi"]);
      const terms = [...new Set(rawQuery.normalize("NFC").split(/[^A-Za-z0-9ÇĞİÖŞÜçğıöşü]+/)
        .filter((word) => word.length >= 4 && !/^[0-9]+$/.test(word) && !stop.has(word.toLocaleLowerCase("tr-TR"))))]
        .slice(0, 3);
      const decodeXml = (value: string) => value
        .replace(/<[^>]*>/g, " ")
        .replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">")
        .replace(/&quot;/g, '"').replace(/&apos;/g, "'")
        .replace(/&#(\d+);/g, (_m, n) => String.fromCodePoint(Number(n)))
        .replace(/&#x([0-9a-f]+);/gi, (_m, n) => String.fromCodePoint(parseInt(n, 16)))
        .replace(/\s+/g, " ").trim();
      const rawTag = (source: string, tag: string) => {
        const re = new RegExp("<(?:[A-Za-z0-9_-]+:)?" + tag +
          "\\b[^>]*>([\\s\\S]*?)<\\/(?:[A-Za-z0-9_-]+:)?" + tag + "\\s*>", "i");
        return re.exec(source)?.[1] || "";
      };
      const firstTag = (source: string, tag: string) => {
        const raw = rawTag(source, tag);
        return raw ? decodeXml(raw) : "";
      };
      const allTags = (source: string, tag: string) => {
        const re = new RegExp("<(?:[A-Za-z0-9_-]+:)?" + tag +
          "\\b[^>]*>([\\s\\S]*?)<\\/(?:[A-Za-z0-9_-]+:)?" + tag + "\\s*>", "gi");
        return [...source.matchAll(re)].map((m) => decodeXml(m[1])).filter(Boolean);
      };

      const cql = terms.map((term) => 'cql.anywhere = "' + term.replace(/"/g, "") + '"').join(" and ");
      if (!terms.length) return [];
      const endpoint = "https://lx2.loc.gov/sru/lcdb?version=1.1&operation=searchRetrieve&query=" +
        encodeURIComponent(cql) + "&startRecord=1&maximumRecords=10&recordSchema=dc";
      locQueries++;
      try {
        const response = await fetch(endpoint, {
          headers: { accept: "application/xml, text/xml;q=0.9, */*",
            "user-agent": "TarihteBugunArchive/6.0 (historical research)" },
          signal: AbortSignal.timeout(9000),
        });
        if (!response.ok) {
          locHttpFailures++;
          locLastError = "LOC SRU HTTP " + response.status;
          return [];
        }
        const xml = await response.text();
        const recordXmls = [...xml.matchAll(/<(?:[A-Za-z0-9_-]+:)?record\b[^>]*>([\s\S]*?)<\/(?:[A-Za-z0-9_-]+:)?record\s*>/gi)]
          .map((m) => m[1]);
        if (!recordXmls.length) {
          locEmptyResults++;
          return [];
        }
        const normalizeMatch = (value: string) => value.normalize("NFD")
          .replace(/[\u0300-\u036f]/g, "").replace(/ı/g, "i")
          .toLocaleLowerCase("en-US").replace(/[^a-z0-9]+/g, " ").trim();
        const normalizedTerms = terms.map(normalizeMatch);
        for (const recordXml of recordXmls) {
          const recordDataRaw = rawTag(recordXml, "recordData") || recordXml;
          const recordData = recordDataRaw
            .replace(/&lt;/g, "<").replace(/&gt;/g, ">")
            .replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, "&");
          const title = firstTag(recordData, "title");
          const author = firstTag(recordData, "creator");
          const date = firstTag(recordData, "date");
          const subjects = allTags(recordData, "subject").slice(0, 8).join("; ");
          const identifier = firstTag(recordData, "identifier") || firstTag(recordXml, "recordIdentifier");
          if (!title) continue;
          const matchText = normalizeMatch([title, author, date, subjects].join(" "));
          const recordTokens = new Set(matchText.split(" ").filter(Boolean));
          const titleTokens = new Set(normalizeMatch(title).split(" ").filter(Boolean));
          const matchedTerms = normalizedTerms.filter((term) => recordTokens.has(term));
          const matchedTitleTerms = normalizedTerms.filter((term) => titleTokens.has(term));
          // En az bir ayırt edici kelime katalog başlığında bulunmalı.
          // Tek kelimelik aramalarda yalnızca başlıkta tam kelime eşleşmesi kabul edilir.
          const relevantMatch = normalizedTerms.length >= 2
            ? matchedTitleTerms.length >= 1 && matchedTerms.length >= 2
            : matchedTitleTerms.length === 1;
          if (!relevantMatch) continue;
          // Olay yılından belirgin biçimde uzak yayınları olay kaynağı diye iliştirme.
          const recordYear = date.match(/\b(?:1[0-9]{3}|20[0-9]{2})\b/);
          if (recordYear && Math.abs(Number(recordYear[0]) - year) > 2) continue;
          const notes = [
            "Library of Congress resmî SRU/Z39.50 katalog geçidinden alınmış gerçek bibliyografik kayıt adayıdır.",
            "Olay keşif metni: " + rawQuery,
            "Katalogda aranan anahtarlar: " + terms.join("; "),
            "Eşleşen anahtar sayısı: " + matchedTerms.length + "/" + normalizedTerms.length,
            "Katalog başlığı: " + title,
            identifier ? "Kayıt tanımlayıcısı / ISBN: " + identifier : "",
            author ? "Yazar/kişi: " + author : "",
            date ? "Katalog tarihi: " + date : "",
            date && /(?:1[0-9]{3}|20[0-9]{2})/.test(date) && Math.abs(Number((date.match(/(?:1[0-9]{3}|20[0-9]{2})/)||[])[0]) - year) > 2 ? "Bu katalog yayınının tarihi olay yılıyla aynı döneme ait değildir; birincil olay belgesi değil, yalnızca ikincil konu bağlamı sunabilir." : "",
            subjects ? "Konu başlıkları: " + subjects : "",
            "Kaynak bağlantısı, bu katalog sonucunu üreten resmî SRU sorgusudur.",
            "Katalog eşleşmesi tarihî olayla ilişkili olduğunu tek başına kanıtlamaz; belge ve tarih bağlamı incelenmeden doğrulanmış sayılmaz."
          ].filter(Boolean).join("\n");
          locCatalogRecordsRetrieved++;
          return [{
            institution: "Library of Congress — SRU katalog sonucu (otomatik aday)",
            title: title.slice(0, 220),
            url: endpoint,
            notes,
            archiveIdentifier: identifier || null,
          }];
        }
        locEmptyResults++;
        locLastError = "LOC SRU results did not contain an exact multi-keyword match";
      } catch (error) {
        locHttpFailures++;
        locLastError = "LOC SRU: " + String(error?.message || error).slice(0, 160);
      }
      return [];
    }




    function archiveSearchTerms(text: string) {
      const stop = new Set([
        "tarih","tarihi","tarihte","yil","yili","yilinda","oldu","olan","olayi","olay","gun","bugun",
        "icin","bir","the","and","for","from","with","that","this","after","before","turkiye","turk",
        "turkish","buyuk","millet","meclis","meclisi","tbmm","devlet","devleti","bakan","bakanlik",
        "bakanligi","gizli","oturum","oturumunda","basbakan","basbakani","hakkindaki","aciklama",
        "aciklamalari","gorusme","gorusmeleri","konferans","konferansi","ulke","dunya","ilk","yeni",
        "eski","resmi","haber","ve","ile","sirasinda","sonra","once","genel","baskan","hukumet",
        "ulusal","milli","cumhuriyet","parlamento","kuruldu","kurulus","kabul","ilan","edildi",
        "donem","yilinin","yillarinda","arasinda","suudi","arabistan","baskenti",
        "oynanmasi","planlanan","ileri","tarihe","ertelendi","adli","adinda",
        "otomobil","otomotiv","tramvay","caddesi","arac","fabrika",
        "olarak","tarafindan","suren","gerceklesti","yazar","lideri","liderleri",
        "kisi","kisinin","hayatina","verildi","basladi","super","mac","takim"
      ]);
      const tokens = text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/ı/g, "i")
        .toLocaleLowerCase("en-US").split(/[^a-z0-9]+/);
      return [...new Set(tokens.filter(w => w.length >= 4 && !/^\d+$/.test(w) && !stop.has(w)))]
        .slice(0, 8);
    }
    function archiveNormalize(value: string) {
      return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/ı/g, "i")
        .toLocaleLowerCase("en-US").replace(/[^a-z0-9]+/g, " ").trim();
    }

    async function searchOfficialInstitutionIndex(
      key: "ttk" | "devlet_arsivleri" | "tbmm" | "provider_pool",
      domains: string[],
      institution: string,
      text: string,
      eventYear: number,
      enginesOverride: Array<"bing" | "duckduckgo"> = ["bing", "duckduckgo"],
    ) {
      const stats = officialIndexStats[key];
      const normalize = (value: string) => archiveNormalize(value);
      const terms = archiveSearchTerms(text).slice(0, 5);
      if (terms.length < 2) return [];
      // Search the open web. The source pool guides reputation scoring, not query scope.
      const scopedDomains = (domains || []).map(canonicalHost).filter(Boolean).slice(0, 18);
      const siteScope = scopedDomains.length
        ? " (" + scopedDomains.map((domain) => "site:" + domain).join(" OR ") + ")"
        : "";
      const query = terms.slice(0, 4).map((term, index) =>
        index < 2 ? '"' + term + '"' : term
      ).join(" ") + " " + eventYear + siteScope;
      stats.queries++;

      const decode = (value: string) => value.replace(/<[^>]*>/g," ")
        .replace(/&amp;/g,"&").replace(/&quot;/g,'"').replace(/&#39;|&apos;/g,"'")
        .replace(/&lt;/g,"<").replace(/&gt;/g,">")
        .replace(/&#(\d+);/g,(_m,n)=>String.fromCodePoint(Number(n)))
        .replace(/&#x([0-9a-f]+);/gi,(_m,n)=>String.fromCodePoint(parseInt(n,16)))
        .replace(/\s+/g," ").trim();

      const parseResults = (html: string, engine: "bing" | "duckduckgo" | "google") => {
        const candidates: Array<{href:string; rawTitle:string; context:string}> = [];
        if (engine === "bing") {
          const blocks = html.match(/<li\b[^>]*class=["'][^"']*\bb_algo\b[^"']*["'][^>]*>[\s\S]*?<\/li>/gi) || [];
          for (const block of blocks) {
            const h2 = /<h2\b[^>]*>([\s\S]*?)<\/h2>/i.exec(block)?.[1] || "";
            const href = /<h2\b[^>]*>[\s\S]*?<a\b[^>]*href=["']([^"']+)["']/i.exec(block)?.[1] || "";
            if (href && h2) candidates.push({href,rawTitle:h2,context:block});
          }
        } else {
          const anchors = html.match(/<a\b[^>]*>[\s\S]*?<\/a>/gi) || [];
          for (const anchor of anchors) {
            const isDuckResult = engine === "duckduckgo" && /class=["'][^"']*result__a[^"']*["']/i.test(anchor);
            const isGoogleResult = engine === "google" && /<h3\b/i.test(anchor);
            if (!isDuckResult && !isGoogleResult) continue;
            const href = /href=["']([^"']+)["']/i.exec(anchor)?.[1] || "";
            const rawTitle = engine === "google"
              ? /<h3\b[^>]*>([\s\S]*?)<\/h3>/i.exec(anchor)?.[1] || ""
              : anchor.replace(/^<a\b[^>]*>/i,"").replace(/<\/a>$/i,"");
            if (href && rawTitle) candidates.push({href,rawTitle,context:anchor});
          }
        }

        // Search providers change their HTML markup frequently. Read ordinary result
        // anchors as a fallback in addition to engine-specific selectors.
        const genericAnchors = html.match(/<a\b[^>]*>[\s\S]*?<\/a>/gi) || [];
        for (const anchor of genericAnchors) {
          const href = /href=["']([^"']+)["']/i.exec(anchor)?.[1] || "";
          const heading = /<h[1-3]\b[^>]*>([\s\S]*?)<\/h[1-3]>/i.exec(anchor)?.[1] || "";
          const visible = heading || anchor.replace(/^<a\b[^>]*>/i, "").replace(/<\/a>$/i, "");
          const plain = decode(visible).replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
          if (href && plain.length >= 12) candidates.push({ href, rawTitle: visible, context: anchor });
        }

        const seen = new Set<string>();
        const results: any[] = [];
        for (const candidate of candidates) {
          let target = decode(candidate.href);
          try {
            if (engine === "google" && target.startsWith("/url?")) {
              const wrapped = new URL("https://www.google.com" + target);
              target = wrapped.searchParams.get("q") || wrapped.searchParams.get("url") || "";
            } else if (engine === "duckduckgo") {
              const wrapped = target.startsWith("//") ? new URL("https:" + target) :
                target.startsWith("/l/?") ? new URL("https://html.duckduckgo.com" + target) :
                target.startsWith("http") ? new URL(target) : null;
              if (wrapped && wrapped.hostname.endsWith("duckduckgo.com") && wrapped.pathname.startsWith("/l/")) {
                target = wrapped.searchParams.get("uddg") || wrapped.searchParams.get("u") || "";
              }
            } else if (engine === "bing" && target.startsWith("/ck/a?")) {
              const wrapped = new URL("https://www.bing.com" + target);
              const encoded = wrapped.searchParams.get("u") || "";
              if (encoded.startsWith("a1")) {
                try { target = atob(encoded.slice(2)); } catch { target = ""; }
              }
            }
            const parsed = new URL(target);
            if (parsed.protocol !== "https:" || !parsed.hostname) continue;
            const host = canonicalHost(parsed.hostname);
            if (/google\.|bing\.com|duckduckgo\.com|facebook\.com|instagram\.com|youtube\.com|youtu\.be|tiktok\.com|x\.com|twitter\.com|pinterest\.|reddit\.com|wikipedia\.org|wikimedia\.org|t\.co|bit\.ly/i.test(host)) continue;
            parsed.hash = "";
            if (parsed.pathname === "/" || /\/(arama|search|login|giris|uyelik)(\/|$)/i.test(parsed.pathname)) continue;
            target = parsed.toString();
          } catch { continue; }
          if (seen.has(target)) continue;

          const title = decode(candidate.rawTitle).slice(0,240);
          const contextText = decode(candidate.context).slice(0,1800);
          const normalizedText = normalize(title + " " + contextText);
          const titleMatches = terms.filter(term => normalizedText.split(" ").includes(term));
          if (titleMatches.length < 2 && !(titleMatches.length === 1 && titleMatches[0].length >= 9)) continue;
          seen.add(target);
          const host = canonicalHost(new URL(target).hostname);
          const matchedProvider = providerForHost(host);
          const poolMatch = domains.some((domain) => {
            const normalizedDomain = canonicalHost(domain);
            return host === normalizedDomain || host.endsWith("." + normalizedDomain);
          });
          if (poolMatch) sourcePoolDomainsUsed.add(host);
          results.push({
            institution: matchedProvider?.institution || sourceRootDomain(host),
            title,
            url: target,
            notes: [
              poolMatch
                ? "Kaynak havuzunda kayıtlı yayıncının doğrudan sayfası."
                : "Kaynak havuzu dışında açık web aramasıyla keşfedilen doğrudan yayıncı sayfası.",
              "Yayıncı/kurum türü alan adı ve kurum adına göre sınıflandırılır; bu sınıflandırma tek başına haber içeriğini doğrulamaz.",
              "Arama konusu: " + text + " (" + eventYear + ").",
              "Arama sonucu bağlamında eşleşen terimler: " + titleMatches.join(", ") + ".",
              "Arama sonucu özeti: " + contextText,
              "Genel arama/katalog ana sayfası değil, doğrudan sonuç sayfası bağlantısıdır."
            ].join("\n")
          });
        }
        return results;
      };

      // Google HTML search was consistently returning HTTP failures in Edge Runtime;
      // Google News RSS remains the separate discovery channel.
      const engines: Array<"bing" | "duckduckgo"> = enginesOverride;
      const engineResults = await Promise.all(engines.map(async (engine) => {
        const queryKey = engine === "bing" ? "bingQueries" : engine === "duckduckgo" ? "ddgQueries" : "googleQueries";
        const resultKey = engine === "bing" ? "bingResults" : engine === "duckduckgo" ? "ddgResults" : "googleResults";
        const failureKey = engine === "bing" ? "bingFailures" : engine === "duckduckgo" ? "ddgFailures" : "googleFailures";
        const base = engine === "bing" ? "https://www.bing.com/search?count=20&q=" :
          engine === "duckduckgo" ? "https://html.duckduckgo.com/html/?q=" :
          "https://www.google.com/search?gbv=1&num=20&q=";
        stats[queryKey]++;
        try {
          const response = await fetch(base + encodeURIComponent(query), {
            headers: {accept:"text/html,application/xhtml+xml", "user-agent":"Mozilla/5.0 (compatible; TarihteBugunResearch/3.0)"},
            signal: AbortSignal.timeout(5000),
          });
          if (!response.ok) {
            stats.failures++;
            stats[failureKey]++;
            return [];
          }
          const results = parseResults(await response.text(), engine);
          stats.records += results.length;
          stats[resultKey] += results.length;
          return results;
        } catch (_) {
          stats.failures++;
          stats[failureKey]++;
          return [];
        }
      }));
      const uniqueResults = new Map<string, any>();
      for (const batch of engineResults) {
        for (const source of batch) {
          if (!uniqueResults.has(source.url)) uniqueResults.set(source.url, source);
        }
      }
      return [...uniqueResults.values()];
    }

    async function searchBingNewsRss(text: string, eventYear: number, scopeDomains: string[] = []) {
      const terms = archiveSearchTerms(text).slice(0, 4);
      if (terms.length < 2) return [];
      const siteClause = scopeDomains.length
        ? " (" + scopeDomains.map((domain) => "site:" + canonicalHost(domain)).join(" OR ") + ")"
        : "";
      const query = terms.slice(0, 4).join(" ") + " " + eventYear + siteClause;
      if (scopeDomains.length) bingNewsRssPoolQueries++;
      const locale = isTurkishHistoryText(text) ? "tr-TR" : "en-US";
      const endpoint = "https://www.bing.com/news/search?q=" + encodeURIComponent(query) +
        "&format=RSS&setmkt=" + encodeURIComponent(locale);
      bingNewsRssQueries++;

      const decodeXml = (value: string) => String(value || "")
        .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/gi, "$1")
        .replace(/&amp;/g, "&")
        .replace(/&quot;/g, '"')
        .replace(/&#39;|&apos;/g, "'")
        .replace(/&lt;/g, "<")
        .replace(/&gt;/g, ">")
        .replace(/&#(\d+);/g, (_m, n) => String.fromCodePoint(Number(n)))
        .replace(/&#x([0-9a-f]+);/gi, (_m, n) => String.fromCodePoint(parseInt(n, 16)))
        .replace(/<[^>]*>/g, " ")
        .replace(/\s+/g, " ")
        .trim();

      const xmlPatterns: Record<string, RegExp> = {
        title: /<title\b[^>]*>([\s\S]*?)<\/title>/i,
        description: /<description\b[^>]*>([\s\S]*?)<\/description>/i,
        link: /<link\b[^>]*>([\s\S]*?)<\/link>/i,
        pubDate: /<pubDate\b[^>]*>([\s\S]*?)<\/pubDate>/i,
      };

      try {
        const response = await fetch(endpoint, {
          headers: {
            accept: "application/rss+xml, application/xml, text/xml;q=0.9, */*;q=0.8",
            "user-agent": "Mozilla/5.0 (compatible; TarihteBugunNewsResearch/1.0)",
          },
          signal: AbortSignal.timeout(5500),
        });
        if (!response.ok) {
          bingNewsRssFailures++;
          return [];
        }

        const xml = (await response.text()).slice(0, 1200000);
        const itemBlocks = xml.match(/<item\b[^>]*>[\s\S]*?<\/item>/gi) || [];
        const eventTerms = terms.map(archiveNormalize);
        const genericTerms = new Set([
          "the","and","for","from","with","that","this","after","before","when","where","were","their",
          "president","government","state","world","first","new","old","city","country","party","movement",
          "official","news","today","plant","coal","area","near","people","year","study","report","history",
          "tarih","tarihi","yilinda","oldu","olan","icin","bir","bugun","dunya","baskan","hukumet","devlet",
          "ilk","yeni","eski","sehir","ulke","parti","hareket","resmi","haber","santral","komur","bolge",
          "calisma","rapor","insan","kisiler","yili","yil","ve","ile","icin",
          "turkiye","turk","turkish","buyuk","millet","meclis","meclisi","tbmm","devlet",
          "basbakan","basbakani","gizli","oturum","oturumunda","hakkindaki","aciklama",
          "aciklamalari","gorusme","gorusmeleri","konferans","konferansi","ulke","baskan",
          "hukumet","ulusal","milli","cumhuriyet","parlamento","resmi","sirasinda"
        ]);
        const distinctiveEventTerms = eventTerms.filter((term) => term.length >= 4 && !genericTerms.has(term));
        const results: any[] = [];
        const seen = new Set<string>();

        for (const block of itemBlocks) {
          const readField = (name: string) => {
            const match = xmlPatterns[name]?.exec(block);
            return match ? decodeXml(match[1]) : "";
          };
          const title = readField("title");
          const description = readField("description");
          const rawLink = readField("link");
          const pubDate = readField("pubDate");
          const sourceMatch = /<(?:[A-Za-z0-9_-]+:)?source\b[^>]*>([\s\S]*?)<\/(?:[A-Za-z0-9_-]+:)?source\s*>/i.exec(block);
          const publisherName = sourceMatch ? decodeXml(sourceMatch[1]) : "";
          if (!title || !rawLink) continue;

          let target = rawLink.trim();
          try {
            const wrapped = new URL(target);
            if ((wrapped.hostname === "www.bing.com" || wrapped.hostname === "bing.com") &&
                /\/news\/apiclick\.aspx$/i.test(wrapped.pathname)) {
              target = wrapped.searchParams.get("url") || wrapped.searchParams.get("u") || target;
            }
            const parsed = new URL(target);
            if (parsed.protocol !== "https:" || !parsed.hostname) continue;
            const host = canonicalHost(parsed.hostname);
            if (/^(?:www\.)?bing\.com$|^news\.google\.com$|^google\./i.test(host) ||
                /wikipedia\.org|wikimedia\.org|facebook\.com|instagram\.com|youtube\.com|tiktok\.com|x\.com|twitter\.com|reddit\.com|pinterest\./i.test(host) ||
                /\/(topic|topics|tag|tags|category|categories)(\/|$)/i.test(parsed.pathname)) continue;
            if (scopeDomains.length && !scopeDomains.some((domain) => {
              const allowed = canonicalHost(domain);
              return host === allowed || host.endsWith("." + allowed);
            })) continue;
            parsed.hash = "";
            target = parsed.toString();
          } catch (_) {
            continue;
          }

          if (seen.has(target)) continue;
          const content = archiveNormalize(title + " " + description);
          const titleContent = archiveNormalize(title);
          const matched = distinctiveEventTerms.filter((term) => content.includes(term));
          const titleMatched = distinctiveEventTerms.filter((term) => titleContent.includes(term));
          const yearPattern = new RegExp("(^|\\D)" + eventYear + "($|\\D)");
          const eventYearMentioned = yearPattern.test(content);
          const publishedYear = pubDate ? new Date(pubDate).getFullYear() : NaN;
          const publishedNearEventYear = Number.isFinite(publishedYear) && Math.abs(publishedYear - eventYear) <= 1;
          const eventAnchor = terms[2] ? archiveNormalize(terms[2]) : "";
          const anchorMatched = Boolean(eventAnchor && content.split(" ").includes(eventAnchor));
          const anchorInTitle = Boolean(eventAnchor && titleContent.split(" ").includes(eventAnchor));
          const enoughDistinctiveTerms = matched.length >= 2 && titleMatched.length >= 1;
          const dateOrStrongTitleEvidence = eventYearMentioned ||
            (titleMatched.length >= 2 && anchorMatched &&
              (anchorInTitle || titleMatched.length >= 3));
          if (!enoughDistinctiveTerms || !dateOrStrongTitleEvidence) continue;

          const host = canonicalHost(new URL(target).hostname);
          const known = providerForHost(host);
          if (scopeDomains.length) sourcePoolDomainsUsed.add(host);
          const institution = known?.institution || publisherName || sourceRootDomain(host);
          const isAggregator = /(^|\\.)(msn|yahoo|aol)\\.(com|net)$/i.test(host);
          seen.add(target);
          results.push({
            institution,
            title: title.slice(0, 240),
            url: target,
            notes: [
              "Bing News RSS akışında bulunan doğrudan yayıncı bağlantısıdır.",
              publisherName ? "Bing RSS yayıncı adı: " + publisherName + "." : "",
              "İlgili tarihî olay: " + text + " (" + eventYear + ").",
              "Eşleşen ayırt edici terimler: " + matched.join(", ") + ".",
              pubDate ? "Yayın tarihi: " + pubDate + "." : "",
              isAggregator ? "[CONTEXT_ONLY] Haber toplayıcı/aktarıcı alan adı; bağımsız doğrulama kaynağı sayılmaz." : "",
              description ? "Yayıncı özeti: " + description : "",
              "Yayıncı türü ayrıca değerlendirilir; başlık eşleşmesi tek başına içeriğin kesin doğrulandığı anlamına gelmez."
            ].filter(Boolean).join("\n")
          });
        }

        bingNewsRssArticles += results.length;
        return results;
      } catch (_) {
        bingNewsRssFailures++;
        return [];
      }
    }



    // Google News RSS is discovery-only; persist resolved publisher article URLs.
    async function searchGoogleNewsRss(text: string, eventYear: number) {
      const stop = new Set(["tarih","tarihi","yilinda","oldu","olan","icin","bir","bugun","dunya","haber","son","yeni","ilk","turkiye","turk"]);
      const terms = [...new Set(archiveSearchTerms(text).map(archiveNormalize).filter(term=>term.length>=4&&!stop.has(term)))].slice(0,5);
      if (terms.length<2 || googleNewsRssQueries>=30 || googleNewsRssFailures>0) return [];
      const query = terms.slice(0,4).join(" ");
      const endpoint = "https://news.google.com/rss/search?q="+encodeURIComponent(query+" "+eventYear)+"&hl=tr&gl=TR&ceid=TR:tr";
      googleNewsRssQueries++;
      try {
        const response=await fetch(endpoint,{headers:{accept:"application/rss+xml, application/xml, text/xml;q=0.9","user-agent":"Mozilla/5.0 (compatible; TarihteBugunNewsResearch/1.0)"},signal:AbortSignal.timeout(13000)});
        if(!response.ok){googleNewsRssFailures++;googleNewsRssLastError="HTTP "+response.status;return [];}
        const xml=(await response.text()).slice(0,650000);
        const decode=(v:string)=>String(v||"").replace(/<!\[CDATA\[([\s\S]*?)\]\]>/gi,"$1").replace(/&amp;/g,"&").replace(/&quot;/g,'"').replace(/&#39;|&apos;/g,"'").replace(/&lt;/g,"<").replace(/&gt;/g,">").replace(/<[^>]*>/g," ").replace(/\s+/g," ").trim();
        const blocks=xml.match(/<item\b[^>]*>[\s\S]*?<\/item>/gi)||[];
        const results:any[]=[]; const seen=new Set<string>();
        for(const block of blocks.slice(0,12)){
          const field=(name:string)=>{const m=new RegExp("<"+name+"\\b[^>]*>([\\s\\S]*?)</"+name+">","i").exec(block);return m?decode(m[1]):"";};
          const title=field("title"),rawLink=field("link"),description=field("description");
          const sm=/<source\b[^>]*>([\s\S]*?)<\/source>/i.exec(block),publisher=sm?decode(sm[1]):"";
          if(!title||!rawLink||detectCandidateLanguage(title))continue;
          const content=archiveNormalize(title+" "+description), titleNorm=archiveNormalize(title);
          const matched=terms.filter(t=>content.includes(t)), titleMatched=terms.filter(t=>titleNorm.includes(t));
          const eventAnchor = terms[2] || "";
          const anchorMatched = Boolean(eventAnchor && content.split(" ").includes(eventAnchor));
          const anchorInTitle = Boolean(eventAnchor && titleNorm.split(" ").includes(eventAnchor));
          if(matched.length<2 || titleMatched.length<2 || !anchorMatched ||
            (!anchorInTitle && titleMatched.length<3))continue;
          let direct="";
          try{
            const parsed=new URL(rawLink.trim());
            if(parsed.hostname!=="news.google.com")direct=parsed.toString();
            else{
              const r=await fetch(parsed.toString(),{headers:{accept:"text/html,application/xhtml+xml","user-agent":"Mozilla/5.0 (compatible; TarihteBugunNewsResearch/1.0)"},redirect:"follow",signal:AbortSignal.timeout(7000)});
              const finalUrl=new URL(r.url);
              if(r.ok&&finalUrl.protocol==="https:"&&finalUrl.hostname!=="news.google.com")direct=finalUrl.toString();
            }
          }catch(_){continue;}
          if(!direct)continue;
          try{const u=new URL(direct),host=canonicalHost(u.hostname);if(/google\.|news\.google\.com|facebook\.com|instagram\.com|youtube\.com|tiktok\.com|x\.com|twitter\.com|reddit\.com/i.test(host))continue;u.hash="";direct=u.toString();}catch(_){continue;}
          if(seen.has(direct))continue;seen.add(direct);
          results.push({institution:publisher||sourceRootDomain(new URL(direct).hostname),title:title.slice(0,240),url:direct,notes:["Google News RSS yalnızca keşif amacıyla kullanıldı.","Kaydedilen bağlantı Google News değil, yayıncının doğrudan haber sayfasıdır.","İlgili tarihî olay: "+text+" ("+eventYear+").","Eşleşen terimler: "+matched.join(", ")+".",description?"Yayıncı özeti: "+description:"","Başlık eşleşmesi tek başına tarihî doğrulama sayılmaz; kaynak kalite kontrolünden geçirilir."].filter(Boolean).join("\n")});
        }
        googleNewsRssArticles+=results.length;return results;
      }catch(error){googleNewsRssFailures++;googleNewsRssLastError=String(error?.message||error).slice(0,240);return [];}
    }

    // TRT Haber'in "Sitene Ekle" sayfasında yayımlanan akışlar yalnızca keşif içindir.
    // RSS verisi her çalışma için bir kez alınır; kaynak olarak doğrudan makale URL'si tutulur.
    let trtPublisherFeedCache: Promise<Array<{title:string;description:string;url:string}>> | null = null;
    async function getTrtPublisherFeedItems() {
      if (!trtPublisherFeedCache) {
        trtPublisherFeedCache = (async () => {
          const feeds = [
            "https://www.trthaber.com/manset_articles.rss",
            "https://www.trthaber.com/sondakika_articles.rss",
            "https://www.trthaber.com/gundem_articles.rss",
            "https://www.trthaber.com/turkiye_articles.rss",
            "https://www.trthaber.com/dunya_articles.rss",
            "https://www.trthaber.com/ekonomi_articles.rss",
            "https://www.trthaber.com/spor_articles.rss",
            "https://www.trthaber.com/yasam_articles.rss",
            "https://www.trthaber.com/saglik_articles.rss",
            "https://www.trthaber.com/kultur_sanat_articles.rss",
            "https://www.trthaber.com/bilim_teknoloji_articles.rss",
            "https://www.trthaber.com/guncel_articles.rss",
            "https://www.trthaber.com/egitim_articles.rss",
            "https://www.trthaber.com/ozel_haber_articles.rss",
            "https://www.trthaber.com/dosya_haber_articles.rss"
          ];
          const decode = (v: string) => String(v || "").replace(/<!\[CDATA\[([\s\S]*?)\]\]>/gi,"$1")
            .replace(/&amp;/g,"&").replace(/&quot;/g,'"').replace(/&#39;|&apos;/g,"'")
            .replace(/&lt;/g,"<").replace(/&gt;/g,">").replace(/<[^>]*>/g," ").replace(/\s+/g," ").trim();
          const all: Array<{title:string;description:string;url:string}> = [];
          await Promise.all(feeds.map(async (feed) => {
            trtPublisherRssQueries++;
            try {
              const response = await fetch(feed,{headers:{accept:"application/rss+xml, application/xml, text/xml;q=0.9","user-agent":"TarihteBugunResearch/1.0"},signal:AbortSignal.timeout(4500)});
              if (!response.ok) { trtPublisherRssFailures++; return; }
              const xml = (await response.text()).slice(0,500000);
              const blocks = xml.match(/<item\b[^>]*>[\s\S]*?<\/item>/gi) || [];
              for (const block of blocks) {
                const field = (name:string) => { const m = new RegExp("<"+name+"\\b[^>]*>([\\s\\S]*?)</"+name+">","i").exec(block); return m ? decode(m[1]) : ""; };
                const title = field("title"), description = field("description"), raw = field("link") || field("guid");
                if (!title || !raw) continue;
                let u: URL;
                try { u = new URL(raw.trim()); } catch { continue; }
                if (u.protocol !== "https:" || !/(^|\.)trthaber\.com$/i.test(u.hostname) || /\/(tag|kategori|category|arama|search)(\/|$)/i.test(u.pathname)) continue;
                u.hash = "";
                all.push({title,description,url:u.toString()});
              }
            } catch (_) { trtPublisherRssFailures++; }
          }));
          return [...new Map(all.map(x=>[x.url,x])).values()];
        })();
      }
      return await trtPublisherFeedCache;
    }

    async function searchTrtPublisherRss(text: string, eventYear: number) {
      const stop = new Set(["tarih","tarihi","yilinda","oldu","olan","icin","bir","bugun","dunya","haber","son","yeni","ilk","the","and","for","from","with","that","this","year","news","turkiye","turk"]);
      const terms = [...new Set(archiveSearchTerms(text).map(archiveNormalize)
        .filter((term) => term.length >= 4 && !stop.has(term)))].slice(0, 8);
      if (terms.length < 2) return [];
      const feedItems = await getTrtPublisherFeedItems();
      const results: any[] = [];
      for (const item of feedItems) {
        const content = archiveNormalize(item.title+" "+item.description);
        const titleText = archiveNormalize(item.title);
        const matched = terms.filter(t=>content.includes(t));
        const titleMatched = terms.filter(t=>titleText.includes(t));
        const yearMentioned = new RegExp("(^|\\\\D)"+eventYear+"($|\\\\D)").test(content);
        // TRT Haber önce taranır. Tarihî anma haberlerinde olay yılı her zaman
        // yazılmadığından, yıl yokluğu tek başına eşleşmeyi elemez.
        const eventAnchor = terms[2] || "";
        const anchorMatched = Boolean(eventAnchor && content.split(" ").includes(eventAnchor));
        const anchorInTitle = Boolean(eventAnchor && titleText.split(" ").includes(eventAnchor));
        const relevant = anchorMatched && (
          (yearMentioned && matched.length >= 2 && titleMatched.length >= 1) ||
          (matched.length >= 2 && titleMatched.length >= 2 && (anchorInTitle || titleMatched.length >= 3))
        );
        // Tarihî anma haberlerinde olay yılı bazen başlık/özette bulunmaz;
        // iki ayırt edici terimle güçlü başlık eşleşmesi de aday kabul edilir.
        if (!relevant) continue;
        results.push({institution:"TRT Haber",title:item.title.slice(0,240),url:item.url,notes:[
          "TRT Haber'in kendi RSS akışı yalnızca yeni makaleleri keşfetmek için kullanıldı.",
          "Kaynak bağlantısı RSS adresi değil, TRT Haber'deki doğrudan makale sayfasıdır.",
          "İlgili tarihî olay: "+text+" ("+eventYear+").",
          "Eşleşen ayırt edici terimler: "+matched.join(", ")+".",
          "Yayıncı özeti: "+item.description,
          "Başlık eşleşmesi tek başına tarihî olayın doğrulandığı anlamına gelmez."
        ].join("\n")});
      }
      trtPublisherRssArticles += results.length;
      return results;
    }

    async function searchWikipediaReferenceSources(candidate: any, candidateText: string, eventYear: number) {
      if (candidate?._skipWikipediaRefs) return [];
      const pageTitle = Array.isArray(candidate?.pages)
        ? String(candidate.pages[0]?.title || "").replaceAll("_", " ").trim()
        : "";
      if (!pageTitle) return [];
      const lang = ["tr","en","de"].includes(String(candidate?._wikiLang)) ? String(candidate._wikiLang) : "en";
      wikipediaReferenceStats.queries++;
      try {
        const api = "https://" + lang + ".wikipedia.org/w/api.php?action=query&prop=extlinks&titles=" +
          encodeURIComponent(pageTitle) + "&ellimit=max&redirects=1&format=json&formatversion=2";
        const response = await fetch(api, {
          headers: { accept:"application/json", "user-agent":"TarihteBugunResearch/1.0 (reference discovery)" },
          signal: AbortSignal.timeout(3500),
        });
        if (!response.ok) { wikipediaReferenceStats.failures++; return []; }
        const data = await response.json();
        const page = data?.query?.pages?.[0];
        const links = Array.isArray(page?.extlinks) ? page.extlinks : [];
        wikipediaReferenceStats.linksFound += links.length;
        if (!links.length) return [];

        const genericTerms = new Set([
          "united","states","space","force","forces","american","america","air","military","armed",
          "world","history","historical","department","government","president","national","international",
          "first","new","official","army","navy","war","battle","attack","city","country","state",
          "public","service","society","program","academy","school","university","college","company",
          "year","day","century","anniversary","founded","opened","became","began","started",
          "created","launch","launched","established","people","organization","institution","article",
          "news","report","press","page","book","accessed","retrieved","archived","archive"
        ]);
        const distinctiveTerms = archiveSearchTerms(pageTitle + " " + candidateText)
          .map(archiveNormalize)
          .filter(term => term.length >= 6 && !genericTerms.has(term))
          .slice(0,5);
        const normalizedEventTitle = archiveNormalize(pageTitle);
        const candidates = new Map<string,{url:string;host:string;institution:string;type:string}>();
        for (const link of links) {
          const raw = String(link?.url || link?.["*"] || "").trim();
          if (!raw.startsWith("https://")) continue;
          try {
            const parsed = new URL(raw);
            const host = canonicalHost(parsed.hostname);
            if (/wikipedia|wikimedia|youtube|facebook|instagram|twitter|x\.com|tiktok|pinterest|google\./i.test(host)) continue;
            if (!parsed.pathname || parsed.pathname === "/" ||
                /\/(search|arama|login|signin|register|tag|category)(\/|$)/i.test(parsed.pathname) ||
                parsed.searchParams.has("q") || parsed.searchParams.has("query")) continue;
            const provider = providerForHost(host);
            const classification = classifyProvider(host, provider?.institution || host);
            const knownType = provider?.provider_type && provider.provider_type !== "unknown"
              ? provider.provider_type : classification.type;
            const type = sourcePoolTypeOverrides[host] || knownType;
            if (!["official","archive","library","news","reference"].includes(type)) continue;
            const root = sourceRootDomain(host);
            if (!root || candidates.has(root)) continue;
            candidates.set(root,{url:parsed.toString(),host,institution:provider?.institution || host,type});
          } catch { continue; }
        }
        const rank = (type:string) => type === "official" ? 5 : type === "archive" ? 4 :
          type === "library" ? 3 : type === "news" ? 2 : 1;
        const selected = [...candidates.values()]
          .sort((a,b)=>rank(b.type)-rank(a.type)).slice(0,3);
        if (!selected.length) return [];

        const verified = await Promise.all(selected.map(async source => {
          try {
            const pageResponse = await fetch(source.url,{
              headers:{accept:"text/html,application/xhtml+xml","user-agent":"Mozilla/5.0 (compatible; TarihteBugunResearch/1.0)"},
              signal:AbortSignal.timeout(3500),
            });
            if (!pageResponse.ok) return null;
            const contentType=String(pageResponse.headers.get("content-type")||"");
            if (!/text\/html|application\/xhtml/i.test(contentType)) return null;
            wikipediaReferenceStats.pagesFetched++;
            const html=(await pageResponse.text()).slice(0,450000);
            const titleHtml=/<title\b[^>]*>([\s\S]*?)<\/title>/i.exec(html)?.[1]||"";
            const description=/<meta\b[^>]*(?:name|property)=["'](?:description|og:description)["'][^>]*content=["']([^"']*)["'][^>]*>/i.exec(html)?.[1]||
              /<meta\b[^>]*content=["']([^"']*)["'][^>]*(?:name|property)=["'](?:description|og:description)["']/i.exec(html)?.[1]||"";
            const textContent=html.replace(/<script\b[\s\S]*?<\/script>/gi," ")
              .replace(/<style\b[\s\S]*?<\/style>/gi," ")
              .replace(/<[^>]+>/g," ")
              .replace(/&nbsp;/g," ").replace(/&amp;/g,"&").replace(/&quot;/g,'"')
              .replace(/&#39;|&apos;/g,"'").replace(/&lt;/g,"<").replace(/&gt;/g,">")
              .replace(/\s+/g," ").slice(0,45000);
            const pageTitleText=titleHtml.replace(/<[^>]*>/g," ").trim();
            const normalized=archiveNormalize(pageTitleText+" "+description+" "+textContent);
            const matched=distinctiveTerms.filter(term=>normalized.includes(term));
            const exactPageTitleMatch=normalizedEventTitle.length>=8 &&
              normalizedEventTitle.split(" ").length>=2 && normalized.includes(normalizedEventTitle);
            const hasYear=textContent.includes(String(eventYear))||description.includes(String(eventYear))||
              pageTitleText.includes(String(eventYear));
            const titleHasDistinctiveTerm=matched.some(term=>archiveNormalize(pageTitleText).includes(term));
            const relevant=exactPageTitleMatch||matched.length>=2||
              (matched.length===1&&matched[0].length>=10&&titleHasDistinctiveTerm);
            if(!hasYear||!relevant)return null;
            wikipediaReferenceStats.matched++;
            return {
              institution:source.institution,
              title:(pageTitleText||description||pageTitle+" kaynak bağlantısı").slice(0,220),
              url:pageResponse.url||source.url,
              notes:[
                "Bu doğrudan bağlantı, "+lang.toUpperCase()+" Wikipedia makalesinin dış kaynak bağlantıları arasından aday olarak seçildi.",
                "Hedef sayfanın başlık/açıklama/metin alanında olayla ilgili ayırt edici terimler eşleşti: "+matched.join(", ")+".",
                "Hedef sayfada olay yılına ait tarih ifadesi de bulundu: "+eventYear+".",
                "Kaynak bağlantısı otomatik içerik ve yıl eşleşmesiyle aday olarak eklendi; editör kontrolü önerilir."
              ].join("\n")
            };
          } catch(_){return null;}
        }));
        return verified.filter(Boolean);
      } catch(_){
        wikipediaReferenceStats.failures++;
        return [];
      }
    }

    async function searchTdvEncyclopedia(text: string, eventYear: number, alternateTitle = "") {
      if (tdvQueries >= 20) return [];
      tdvQueries++;
      const rawTexts = [...new Set([alternateTitle, text].map(v => String(v || "").replace(/\s+/g, " ").trim()).filter(Boolean))];
      const allSearchText = rawTexts.join(" ").slice(0, 1800);
      const terms = [...new Set(rawTexts.flatMap(v => archiveSearchTerms(v)).map(archiveNormalize).filter(t => t.length >= 4))].slice(0, 8);
      const yearPattern = new RegExp("(^|\\D)" + eventYear + "($|\\D)");
      const slugify = (v: string) => v.replace(/[’']/g, "").toLocaleLowerCase("tr-TR")
        .normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/ı/g, "i")
        .replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 90).replace(/-+$/g, "");
      const baseTerm = (v: string) => v.replace(/(?:nin|nın|nun|nün|in|ın|un|ün)$/i, "");
      const slugs = new Set<string>();
      const addSlug = (v: string) => { const s=slugify(v); if(s.length>=3) slugs.add(s); };
      for (const phrase of rawTexts) {
        const clean=phrase.replace(/^\s*\d{1,4}\s*(?:yılında|yilinda|tarihinde)?\s*[:\-–—]?\s*/iu,"")
          .replace(/\b\d{1,4}\b/g," ").replace(/\b(?:yılında|yilinda|tarihinde|tarihli|yıl|yili|olayında|olayinda)\b/giu," ")
          .replace(/\s+/g," ").trim();
        addSlug(clean);
      }
      const baseTerms=terms.map(baseTerm).filter(t=>t.length>=4);
      if(baseTerms.length) addSlug(baseTerms.slice(0,3).join(" "));
      for(const term of baseTerms.filter(t=>t.length>=5).slice(0,2)) addSlug(term);

      const decode = (v:string) => String(v||"").replace(/<[^>]*>/g," ")
        .replace(/&nbsp;|&#160;/gi," ").replace(/&amp;/gi,"&").replace(/&quot;/gi,'"')
        .replace(/&#39;|&apos;/gi,"'").replace(/&lt;/gi,"<").replace(/&gt;/gi,">")
        .replace(/&#(\d+);/g,(_m,n)=>String.fromCodePoint(Number(n)))
        .replace(/&#x([0-9a-f]+);/gi,(_m,n)=>String.fromCodePoint(parseInt(n,16)))
        .replace(/\s+/g," ").trim();

      const verifyPage = async (candidateUrl:string, note="") => {
        try {
          const response=await fetch(candidateUrl,{
            headers:{accept:"text/html,application/xhtml+xml","user-agent":"Mozilla/5.0 (compatible; TarihteBugunResearch/3.0; TDV article lookup)"},
            signal:AbortSignal.timeout(5000)
          });
          if(!response.ok) return null;
          const finalUrl=response.url||candidateUrl;
          const parsed=new URL(finalUrl);
          if(parsed.protocol!=="https:"||canonicalHost(parsed.hostname)!=="islamansiklopedisi.org.tr"||parsed.pathname==="/") return null;
          const html=(await response.text()).slice(0,1500000);
          const h1=/<h1\b[^>]*>([\s\S]*?)<\/h1>/i.exec(html)?.[1]||"";
          const og=/<meta\b[^>]*property=["']og:title["'][^>]*content=["']([^"']+)["']/i.exec(html)?.[1]||"";
          const titleTag=/<title\b[^>]*>([\s\S]*?)<\/title>/i.exec(html)?.[1]||"";
          const title=decode(h1||og||titleTag);
          const pageText=decode(html.replace(/<(script|style|noscript|svg)[^>]*>[\s\S]*?<\/\1>/gi," ").replace(/<[^>]+>/g," "));
          if(!title||!/müellif\s*:|yayımcı\s*:|yayımlayıcı\s*:|baskı tarihi\s*:/i.test(pageText)) return null;
          if(!/tdv\s+islam\s+ansiklopedisi/i.test(archiveNormalize(pageText))||!yearPattern.test(pageText)) return null;
          const titleTokens=new Set(archiveNormalize(title).split(" ").filter(Boolean));
          const titleMatches=terms.filter(t=>titleTokens.has(t));
          const bodyMatches=terms.filter(t=>archiveNormalize(pageText).split(" ").includes(t));
          if(titleMatches.length<1&&bodyMatches.length<2) return null;
          const canonical=/<link\b[^>]*rel=["']canonical["'][^>]*href=["']([^"']+)["']/i.exec(html)?.[1]||"";
          let sourceUrl=finalUrl;
          try { if(canonical){const u=new URL(canonical,finalUrl);if(u.protocol==="https:"&&canonicalHost(u.hostname)==="islamansiklopedisi.org.tr")sourceUrl=u.toString();} } catch {}
          return {
            institution:"TDV İslâm Ansiklopedisi — akademik başvuru kaynağı",
            title:title.slice(0,240),
            url:sourceUrl,
            notes:[note,"TDV'nin kendi alan adındaki doğrudan ansiklopedi maddesi açıldı.","Madde başlığı: "+title+".","Madde metninde ilgili tarih/yıl doğrulandı: "+eventYear+".","Eşleşen konu terimleri: "+[...new Set([...titleMatches,...bodyMatches])].join(", ")+".","Bu bağlantı haber değil; tarihî bağlam ve biyografik bilgi için başvuru kaynağıdır."].filter(Boolean).join("\n")
          };
        } catch { return null; }
      };

      const directResults:any[]=[];
      for(const slug of [...slugs].slice(0,4)){
        const verified=await verifyPage("https://islamansiklopedisi.org.tr/"+encodeURIComponent(slug),"TDV madde başlığı doğrudan URL ile kontrol edildi.");
        if(verified&&!directResults.some(v=>v.url===verified.url)) directResults.push(verified);
        if(directResults.length>=2) break;
      }
      if(directResults.length>=1&&terms.length<2){tdvArticles+=directResults.length;return directResults.slice(0,2);}

      let indexed:any[]=[];
      if(terms.length>=2){
        indexed=await searchOfficialInstitutionIndex(
          "provider_pool",["islamansiklopedisi.org.tr"],
          "TDV İslâm Ansiklopedisi — akademik başvuru kaynağı",
          allSearchText,eventYear,["bing","duckduckgo"]
        );
      }
      const results=[...directResults];
      for(const item of indexed.slice(0,5)){
        let u:URL;
        try{u=new URL(String(item.url||""));if(u.protocol!=="https:"||canonicalHost(u.hostname)!=="islamansiklopedisi.org.tr")continue;}catch{continue;}
        const verified=await verifyPage(u.toString(),String(item.notes||""));
        if(verified&&!results.some(v=>v.url===verified.url))results.push(verified);
        if(results.length>=2)break;
      }
      tdvArticles+=results.length;
      return results.slice(0,2);
    }

    async function searchGdeltNews(text: string, eventYear: number) {
      const terms = archiveSearchTerms(text).slice(0, 3);
      if (terms.length < 2) return [];
      const query = terms.slice(0, 2).map(term => '"' + term.replace(/["\\]/g, "") + '"').join(" ");
      const endpoint = "https://api.gdeltproject.org/api/v2/doc/doc?query=" +
        encodeURIComponent(query) + "&mode=ArtList&format=json&maxrecords=20&sort=HybridRel&timespan=1y";
      gdeltQueries++;
      try {
        const response = await fetch(endpoint, {
          headers: { accept: "application/json", "user-agent": "TarihteBugunArchive/7.0 (source discovery)" },
          signal: AbortSignal.timeout(4500),
        });
        if (!response.ok) return [];
        const data = await response.json();
        const articles = Array.isArray(data.articles) ? data.articles : [];
        const normalize = (value: string) => archiveNormalize(value);
        const candidates = articles.map((article: any) => {
          const title = String(article.title || "").replace(/<[^>]*>/g, " ").trim();
          const url = String(article.url || "").trim();
          const domain = String(article.domain || "").toLowerCase();
          const matched = terms.filter(term => normalize(title).includes(normalize(term)));
          return { article, title, url, domain, matched };
        }).filter((x: any) => {
          try {
            const parsed = new URL(x.url);
            return parsed.protocol === "https:" && Boolean(parsed.hostname) &&
              x.matched.length >= 2 &&
              !/wikipedia|wikimedia|facebook|instagram|tiktok|youtube|x\\.com|twitter|pinterest|reddit|t\\.co|bit\\.ly/i.test(parsed.hostname);
          } catch { return false; }
        }).slice(0, 3);
        gdeltArticles += candidates.length;
        return candidates.map((item: any) => ({
          institution: item.domain || new URL(item.url).hostname,
          title: item.title.slice(0, 240) || "Haber arşivi sonucu",
          url: item.url,
          notes: [
            "GDELT DOC 2.0 açık haber indeksinde bulunan haber bağlantısıdır.",
            "İlgili tarihî olay: " + text + " (" + eventYear + ").",
            "GDELT yayıncının haber içeriğini doğrulamaz; bu bağlantı okuyucunun kaynağı doğrudan incelemesi için eklenmiştir.",
            item.article.seendate ? "GDELT indeks tarihi: " + String(item.article.seendate) : "",
            item.article.language ? "Dil: " + String(item.article.language) : "",
            "Yayıncı alan adı otomatik kaynak sağlayıcı havuzuna kaydedilir; yeni sağlayıcılar aday olarak işaretlenir."
          ].filter(Boolean).join("\\n")
        }));
      } catch (_) { return []; }
    }

    async function searchInternetArchive(text: string, eventYear: number) {
      const terms = archiveSearchTerms(text);
      if (terms.length < 2 || internetArchiveQueries >= 4) return [];
      const q = terms.slice(0, 3).map(term => '"' + term.replace(/["\\]/g, "") + '"').join(" AND ");
      const endpoint = "https://archive.org/advancedsearch.php?q=" + encodeURIComponent(q) +
        "&fl[]=identifier&fl[]=title&fl[]=creator&fl[]=date&fl[]=year&fl[]=description&fl[]=subject&rows=8&page=1&output=json";
      internetArchiveQueries++;
      try {
        const response = await fetch(endpoint, { headers: { accept: "application/json" }, signal: AbortSignal.timeout(9000) });
        if (!response.ok) return [];
        const data = await response.json();
        const docs = Array.isArray(data.response?.docs) ? data.response.docs : [];
        const matches = docs.map((doc: any) => {
          const title = String(doc.title || "").replace(/<[^>]*>/g, " ").trim();
          const creator = Array.isArray(doc.creator) ? doc.creator.join("; ") : String(doc.creator || "");
          const date = String(doc.date || doc.year || "");
          const description = Array.isArray(doc.description) ? doc.description.join(" ") : String(doc.description || "");
          const subjects = Array.isArray(doc.subject) ? doc.subject.join("; ") : String(doc.subject || "");
          const tokens = new Set(archiveNormalize([title, creator, description, subjects].join(" ")).split(" "));
          const titleTokens = new Set(archiveNormalize(title).split(" "));
          const matched = terms.filter(term => tokens.has(archiveNormalize(term)));
          const titleMatched = terms.filter(term => titleTokens.has(archiveNormalize(term)));
          return { doc, title, creator, date, subjects, matched, titleMatched };
        }).filter(x => x.title && x.doc.identifier && x.titleMatched.length >= Math.min(3, terms.length) && x.matched.length >= Math.min(3, terms.length));
        const chosen = matches[0];
        if (!chosen) return [];
        const identifier = String(chosen.doc.identifier);
        internetArchiveRecords++;
        return [{
          institution: "Internet Archive — gerçek katalog kaydı (ikincil kaynak adayı)",
          title: chosen.title.slice(0, 220),
          url: "https://archive.org/details/" + encodeURIComponent(identifier),
          archiveIdentifier: identifier,
          notes: [
            "Internet Archive Advanced Search API üzerinden gerçek öğe kimliği ve katalog üstverisi alındı.",
            "Olay keşif metni: " + text,
            "Olay yılı: " + eventYear,
            "Katalog yayın tarihi: " + (chosen.date || "belirtilmemiş"),
            chosen.creator ? "Yazar/üretici: " + chosen.creator : "",
            chosen.subjects ? "Konu başlıkları: " + chosen.subjects : "",
            "Eşleşen terimler: " + chosen.matched.join("; "),
            "Bu katalog kaydı olayın birincil kanıtı değildir; eser içeriği, yayın tarihi ve olayla ilişkisi ayrıca incelenmelidir."
          ].filter(Boolean).join("\n")
        }];
      } catch (_) { return []; }
    }

    async function searchOpenLibrary(text: string, eventYear: number) {
      const terms = archiveSearchTerms(text);
      if (terms.length < 2 || openLibraryQueries >= 4) return [];
      const query = terms.slice(0, 3).map(term => '"' + term.replace(/["\\]/g, "") + '"').join(" ");
      const endpoint = "https://openlibrary.org/search.json?q=" + encodeURIComponent(query) +
        "&fields=key,title,author_name,first_publish_year,subject,edition_count,ia&limit=8";
      openLibraryQueries++;
      try {
        const response = await fetch(endpoint, {
          headers: { accept: "application/json", "user-agent": "TarihteBugunArchive/1.0 (historical research)" },
          signal: AbortSignal.timeout(7000),
        });
        if (!response.ok) return [];
        const data = await response.json();
        const docs = Array.isArray(data.docs) ? data.docs : [];
        const matches = docs.map((doc: any) => {
          const title = String(doc.title || "").trim();
          const authors = Array.isArray(doc.author_name) ? doc.author_name.slice(0, 4).join("; ") : "";
          const subjects = Array.isArray(doc.subject) ? doc.subject.slice(0, 12).join("; ") : "";
          const titleTokens = new Set(archiveNormalize(title).split(" "));
          const allTokens = new Set(archiveNormalize([title, authors, subjects].join(" ")).split(" "));
          const titleMatched = terms.filter(term => titleTokens.has(archiveNormalize(term)));
          const matched = terms.filter(term => allTokens.has(archiveNormalize(term)));
          return { doc, title, authors, subjects, titleMatched, matched };
        }).filter(x => x.title && x.doc.key && x.titleMatched.length >= Math.min(3, terms.length) && x.matched.length >= Math.min(3, terms.length));
        const chosen = matches[0];
        if (!chosen) return [];
        const key = String(chosen.doc.key);
        const link = key.startsWith("/works/") ? "https://openlibrary.org" + key : "https://openlibrary.org/search?q=" + encodeURIComponent(query);
        openLibraryRecords++;
        return [{
          institution: "Open Library — katalog kaydı (ikincil kaynak adayı)",
          title: chosen.title.slice(0, 220),
          url: link,
          archiveIdentifier: key,
          notes: [
            "Open Library Search API üzerinden katalog kaydı ve eser kimliği alındı.",
            "Olay keşif metni: " + text,
            "Olay yılı: " + eventYear,
            "İlk yayın yılı: " + String(chosen.doc.first_publish_year || "belirtilmemiş"),
            chosen.authors ? "Yazar: " + chosen.authors : "",
            chosen.subjects ? "Konu başlıkları: " + chosen.subjects : "",
            "Eşleşen başlık terimleri: " + chosen.titleMatched.join("; "),
            Array.isArray(chosen.doc.ia) && chosen.doc.ia.length ? "Internet Archive kopya kimlikleri: " + chosen.doc.ia.slice(0, 3).join("; ") : "",
            "Katalog kaydı tarihî olayın doğrulandığı anlamına gelmez; eserin içeriği ve olayla ilişkisi ayrıca incelenmelidir."
          ].filter(Boolean).join("\n")
        }];
      } catch (_) { return []; }
    }

    async function searchGoogleBooks(text: string, eventYear: number) {
      const terms = archiveSearchTerms(text);
      if (terms.length < 2 || googleBooksQueries >= 4) return [];
      const query = terms.slice(0, 3).map(term => '"' + term.replace(/["\\]/g, "") + '"').join(" ");
      const endpoint = "https://www.googleapis.com/books/v1/volumes?q=" + encodeURIComponent(query) +
        "&maxResults=8&orderBy=relevance&printType=books";
      googleBooksQueries++;
      try {
        const response = await fetch(endpoint, { headers: { accept: "application/json" }, signal: AbortSignal.timeout(9000) });
        if (!response.ok) return [];
        const data = await response.json();
        const items = Array.isArray(data.items) ? data.items : [];
        const matches = items.map((item: any) => {
          const info = item.volumeInfo || {};
          const title = String(info.title || "").trim();
          const authors = Array.isArray(info.authors) ? info.authors.join("; ") : "";
          const description = String(info.description || "");
          const subjects = Array.isArray(info.categories) ? info.categories.join("; ") : "";
          const tokens = new Set(archiveNormalize([title, authors, description, subjects].join(" ")).split(" "));
          const titleTokens = new Set(archiveNormalize(title).split(" "));
          const matched = terms.filter(term => tokens.has(archiveNormalize(term)));
          const titleMatched = terms.filter(term => titleTokens.has(archiveNormalize(term)));
          return { item, info, title, authors, subjects, matched, titleMatched };
        }).filter(x => x.title && x.titleMatched.length >= Math.min(3, terms.length) && x.matched.length >= Math.min(3, terms.length));
        const chosen = matches[0];
        if (!chosen) return [];
        const id = String(chosen.item.id || "");
        const link = String(chosen.info.infoLink || (id ? "https://books.google.com/books?id=" + encodeURIComponent(id) : ""));
        if (!link.startsWith("https://")) return [];
        googleBooksRecords++;
        return [{
          institution: "Google Books — katalog kaydı (ikincil kaynak adayı)",
          title: chosen.title.slice(0, 220),
          url: link,
          archiveIdentifier: id || null,
          notes: [
            "Google Books public volumes API üzerinden kitap künyesi alındı.",
            "Olay keşif metni: " + text,
            "Olay yılı: " + eventYear,
            "Yayın tarihi: " + String(chosen.info.publishedDate || "belirtilmemiş"),
            chosen.authors ? "Yazar: " + chosen.authors : "",
            chosen.subjects ? "Konu: " + chosen.subjects : "",
            "Eşleşen terimler: " + chosen.matched.join("; "),
            "Katalog künyesi olayın doğrulandığı anlamına gelmez; kitap içeriği ve olayla ilişkisi ayrıca incelenmelidir. Tam metin erişimi değişebilir."
          ].filter(Boolean).join("\n")
        }];
      } catch (_) { return []; }
    }

    async function searchLocTodayInHistory() {
      const monthNames = ["january","february","march","april","may","june","july","august","september","october","november","december"];
      const monthName = monthNames[month - 1];
      if (!monthName || !day) return [];
      const pageUrl = "https://www.loc.gov/item/today-in-history/" + monthName + "-" + day + "/";
      const endpoint = pageUrl + "?fo=json";
      locTodayInHistoryQueries++;
      try {
        // The JSON representation is preferred, but some LOC pages expose the
        // editorial content only in their regular HTML response.
        let payload: any = null;
        try {
          const response = await fetch(endpoint, {
            headers: { accept: "application/json", "user-agent": "TarihteBugunArchive/1.0 (historical research)" },
            signal: AbortSignal.timeout(10000),
          });
          if (response.ok) payload = await response.json();
          else locTodayInHistoryLastError = "LOC JSON HTTP " + response.status;
        } catch (error) {
          locTodayInHistoryLastError = "LOC JSON: " + String(error).slice(0, 180);
        }
        const htmlParts: string[] = [];
        const collect = (value: any, depth = 0) => {
          if (depth > 8 || htmlParts.length > 100) return;
          if (typeof value === "string") {
            if (/<(?:h[1-6]|p|article|section|div)\b/i.test(value) && value.length > 100) htmlParts.push(value);
            return;
          }
          if (Array.isArray(value)) {
            for (const child of value.slice(0, 120)) collect(child, depth + 1);
            return;
          }
          if (value && typeof value === "object") {
            for (const child of Object.values(value).slice(0, 250)) collect(child, depth + 1);
          }
        };
        if (payload) collect(payload);
        let html = [...new Set(htmlParts)].sort((a,b)=>b.length-a.length)[0] || "";
        if (!html) {
          const htmlResponse = await fetch(pageUrl, {
            headers: { accept: "text/html,application/xhtml+xml", "user-agent": "Mozilla/5.0 (compatible; TarihteBugunArchive/1.0)" },
            signal: AbortSignal.timeout(12000),
          });
          if (!htmlResponse.ok) throw new Error("LOC HTML HTTP " + htmlResponse.status);
          html = (await htmlResponse.text()).slice(0, 1500000);
        }
        if (!html) throw new Error("LOC Today in History boş HTML döndürdü.");
        const decode = (value: string) => String(value || "")
          .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/gi, "$1")
          .replace(/<script\b[\s\S]*?<\/script>/gi, " ")
          .replace(/<style\b[\s\S]*?<\/style>/gi, " ")
          .replace(/<[^>]*>/g, " ")
          .replace(/&nbsp;|&#160;/g, " ")
          .replace(/&amp;/g, "&").replace(/&quot;/g, '"')
          .replace(/&#39;|&apos;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">")
          .replace(/&#(\d+);/g, (_m, n) => String.fromCharCode(Number(n)))
          .replace(/&#x([0-9a-f]+);/gi, (_m, n) => String.fromCharCode(parseInt(n, 16)))
          .replace(/\s+/g, " ").trim();
        const headings = [...html.matchAll(/<h([2-4])\b[^>]*>([\s\S]*?)<\/h\1\s*>/gi)];
        const results: any[] = [];
        const dateRegex = new RegExp("\\b(?:" + monthName + "|" + monthName.slice(0,3) + "\\\\.)\\s+" + day + "(?:st|nd|rd|th)?\\b", "i");
        const reverseDateRegex = new RegExp("\\b" + day + "(?:st|nd|rd|th)?\\s+" + monthName + "\\b", "i");
        for (let index = 0; index < headings.length && results.length < 12; index++) {
          const heading = decode(headings[index][2]);
          if (!heading || /today in history|related|more|share|search|contents/i.test(heading)) continue;
          const from = (headings[index].index || 0) + headings[index][0].length;
          const to = index + 1 < headings.length ? (headings[index + 1].index || html.length) : Math.min(html.length, from + 9000);
          const section = html.slice(from, to);
          const plain = decode(section).slice(0, 1800);
          const dateMatch = plain.match(dateRegex) || plain.match(reverseDateRegex);
          if (!dateMatch) continue;
          // Historical year may appear later in the editorial paragraph, not directly after the date.
          const dateIndex = plain.toLocaleLowerCase("en-US").indexOf(monthName);
          const dateTail = plain.slice(Math.max(0, dateIndex), Math.max(0, dateIndex) + 420);
          const yearMatch = dateTail.match(/\b([1-9][0-9]{2,3})\b/);
          if (!yearMatch) continue;
          const eventYear = Number(yearMatch[1]);
          const detail = plain.slice(0, 1050);
          results.push({
            year: eventYear,
            text: heading + ". " + detail,
            pages: [{ title: heading }],
            _wikiLang: "loc",
            _skipWikipediaRefs: true,
            _discoverySources: [{
              institution: "Library of Congress — Today in History",
              title: "Today in History — " + monthName[0].toUpperCase() + monthName.slice(1) + " " + day + ": " + heading,
              url: pageUrl,
              notes: "Library of Congress'un tarih başlığına özel editoryal Today in History sayfası. Olay başlığı ve olayın geçtiği tarih/yıl aynı sayfanın metninden alındı; bağlantı doğrudan kurumun ilgili tarih sayfasıdır."
            }]
          });
        }
        locTodayInHistoryItems += results.length;
        return results;
      } catch (error) {
        locTodayInHistoryFailures++;
        locTodayInHistoryLastError = String(error).slice(0, 240);
        return [];
      }
    }

    async function searchHistoryComOnThisDay() {
      const monthNames = ["January","February","March","April","May","June","July","August","September","October","November","December"];
      const monthSlug = monthNames[month - 1];
      if (!monthSlug || !day) return [];
      const archiveUrl = "https://www.history.com/this-day-in-history/" + monthSlug + "-" + day;
      historyTodayInHistoryQueries++;
      try {
        const response = await fetch(archiveUrl, {
          headers: { accept: "text/html,application/xhtml+xml", "user-agent": "Mozilla/5.0 (compatible; TarihteBugunHistoryResearch/1.0)" },
          signal: AbortSignal.timeout(12000),
        });
        if (!response.ok) throw new Error("HISTORY.com HTTP " + response.status);
        const html = (await response.text()).slice(0, 1800000);
        const decode = (value: string) => String(value || "")
          .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/gi, "$1")
          .replace(/<script\b[\s\S]*?<\/script>/gi, " ")
          .replace(/<style\b[\s\S]*?<\/style>/gi, " ")
          .replace(/<[^>]*>/g, " ")
          .replace(/&nbsp;|&#160;/g, " ")
          .replace(/&amp;/g, "&").replace(/&quot;/g, '"')
          .replace(/&#39;|&apos;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">")
          .replace(/&rsquo;|&lsquo;|&#8217;|&#8216;/g, "'")
          .replace(/&ldquo;|&rdquo;|&#8220;|&#8221;/g, '"')
          .replace(/&mdash;|&ndash;|&#8212;|&#8211;/g, "—")
          .replace(/&#(\d+);/g, (_m, n) => String.fromCharCode(Number(n)))
          .replace(/&#x([0-9a-f]+);/gi, (_m, n) => String.fromCharCode(parseInt(n, 16)))
          .replace(/\s+/g, " ").trim();
        const anchors = [...html.matchAll(/<a\b[^>]*href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a\s*>/gi)];
        const prefix = "/this-day-in-history/" + monthSlug.toLowerCase() + "-" + day + "/";
        const results: any[] = [];
        const seen = new Set<string>();
        for (const match of anchors) {
          let parsed: URL;
          try { parsed = new URL(decode(match[1]), archiveUrl); } catch { continue; }
          if (parsed.protocol !== "https:" || canonicalHost(parsed.hostname) !== "history.com") continue;
          const path = parsed.pathname.toLowerCase();
          if (!path.startsWith(prefix) || path.replace(/\/+$/, "") === prefix.replace(/\/+$/, "")) continue;
          parsed.hash = "";
          parsed.search = "";
          const articleUrl = parsed.toString();
          if (seen.has(articleUrl)) continue;
          const visible = decode(match[2]);
          const yearMatch = visible.match(/^((?:1[0-9]{3}|20[0-9]{2}))\s+(.+)$/);
          if (!yearMatch) continue;
          const eventYear = Number(yearMatch[1]);
          if (eventYear > year || eventYear < 100) continue;
          const slug = path.split("/").filter(Boolean).pop() || "";
          const title = slug.replace(/[-_]+/g, " ").replace(/\b[a-z]/g, (letter) => letter.toUpperCase()).trim();
          if (!title || title.length < 5) continue;
          const excerpt = yearMatch[2].replace(/\s*\d+:\d+\s*(?:m|min|minute)s?\s*read.*$/i, "")
            .replace(/\s*\[?\.\.\.\]?\s*$/, "").trim();
          results.push({
            year: eventYear,
            text: (title + ". " + excerpt).slice(0, 1600),
            pages: [{ title }],
            _wikiLang: "history",
            _skipWikipediaRefs: true,
            _discoverySources: [{
              institution: "HISTORY.com — This Day in History",
              title: title + " | " + monthSlug + " " + day + " | HISTORY.com",
              url: articleUrl,
              notes: "HISTORY.com'un ilgili güne ait tarih arşivindeki doğrudan olay yazısı. Olay yılı ve başlığı günlük arşiv kartından alındı; bağlantı yayıncının olay makalesine gider."
            }]
          });
          seen.add(articleUrl);
          if (results.length >= 15) break;
        }
        historyTodayInHistoryItems += results.length;
        return results;
      } catch (error) {
        historyTodayInHistoryFailures++;
        historyTodayInHistoryLastError = String(error).slice(0, 240);
        return [];
      }
    }

    let eventsFeed: any = { events: [] };
    let birthsFeed: any = { births: [] };
    let deathsFeed: any = { deaths: [] };
    let allItems: any[] = [];
    try {
      if (batchOffset > 0 && Array.isArray(run.candidate_items)) {
        // Every batch in a run uses the exact same saved candidate snapshot.
        allItems = run.candidate_items;
      } else {
              async function searchHistoryExtraOnThisDay() {
      const monthNames = ["january","february","march","april","may","june","july","august","september","october","november","december"];
      const monthName = monthNames[month - 1];
      if (!monthName || !day) return [];
      const displayMonth = monthName[0].toUpperCase() + monthName.slice(1);
      const pageUrl = "https://www.historyextra.com/on-this-day/" + day + "-" + monthName + "-on-this-day-in-history/";
      historyExtraQueries++;
      try {
        const response = await fetch(pageUrl, {
          headers: { accept: "text/html,application/xhtml+xml", "user-agent": "Mozilla/5.0 (compatible; TarihteBugunHistoryResearch/1.0)" },
          signal: AbortSignal.timeout(12000),
        });
        if (!response.ok) throw new Error("HistoryExtra HTTP " + response.status);
        const html = (await response.text()).slice(0, 2200000);
        const decode = (value: string) => String(value || "")
          .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/gi, "$1")
          .replace(/<script\b[\s\S]*?<\/script>/gi, " ")
          .replace(/<style\b[\s\S]*?<\/style>/gi, " ")
          .replace(/<[^>]*>/g, " ")
          .replace(/&nbsp;|&#160;/g, " ")
          .replace(/&amp;/g, "&").replace(/&quot;/g, '"')
          .replace(/&#39;|&apos;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">")
          .replace(/&rsquo;|&lsquo;|&#8217;|&#8216;/g, "'")
          .replace(/&ldquo;|&rdquo;|&#8220;|&#8221;/g, '"')
          .replace(/&mdash;|&ndash;|&#8212;|&#8211;/g, "—")
          .replace(/&#(\d+);/g, (_m, n) => String.fromCharCode(Number(n)))
          .replace(/&#x([0-9a-f]+);/gi, (_m, n) => String.fromCharCode(parseInt(n, 16)))
          .replace(/\s+/g, " ").trim();
        const headings = [...html.matchAll(/<h3\b[^>]*>([\s\S]*?)<\/h3\s*>/gi)];
        const results: any[] = [];
        const seen = new Set<string>();
        for (let index = 0; index < headings.length && results.length < 25; index++) {
          const heading = decode(headings[index][1]);
          const yearMatch = heading.match(/\b([1-9][0-9]{2,3})\b/);
          if (!yearMatch) continue;
          const eventYear = Number(yearMatch[1]);
          if (eventYear > year || eventYear < 100) continue;
          const from = (headings[index].index || 0) + headings[index][0].length;
          const to = index + 1 < headings.length
            ? (headings[index + 1].index || html.length)
            : Math.min(html.length, from + 12000);
          const sectionText = decode(html.slice(from, to)).slice(0, 2400);
          if (!sectionText || /^(?:advertisement|read more|browse more|save|share)\b/i.test(sectionText)) continue;
          // Births are handled by the historical-people pipeline, not event discovery.
          if (/\b(?:was born|birth at|birth of|born at|born in|born on)\b/i.test(sectionText.slice(0, 700))) continue;
          let title = heading
            .replace(new RegExp("^\\s*" + day + "\\s+" + monthName + "\\s+" + eventYear + "\\s*[:—–-]?\\s*", "i"), "")
            .replace(/\s+/g, " ").trim();
          if (!title || title.length < 4) {
            title = (sectionText.match(/^(.{20,220}?[.!?])(?:\s|$)/) || [])[1] || sectionText.slice(0, 160);
          }
          title = title.replace(/\s+/g, " ").trim();
          const key = eventYear + "|" + title.toLocaleLowerCase("en-US");
          if (seen.has(key)) continue;
          seen.add(key);
          const eventText = sectionText.toLocaleLowerCase("en-US").startsWith(title.toLocaleLowerCase("en-US"))
            ? sectionText
            : title + ". " + sectionText;
          results.push({
            year: eventYear,
            text: eventText.slice(0, 1800),
            pages: [{ title }],
            _wikiLang: "historyextra",
            _skipWikipediaRefs: true,
            _discoverySources: [{
              institution: "BBC HistoryExtra — On This Day",
              title: day + " " + displayMonth + ": On this day in history | HistoryExtra",
              url: pageUrl,
              notes: "BBC HistoryExtra'nın ilgili takvim gününe özel tarih makalesi. Kaynak sayfa içeriği: " + eventYear + " — " + title + ". " + sectionText
            }]
          });
        }
        historyExtraItems += results.length;
        return results;
      } catch (error) {
        historyExtraFailures++;
        historyExtraLastError = String(error).slice(0, 240);
        return [];
      }
    }

async function searchTimeAndDateOnThisDay() {
      const monthNames = ["january","february","march","april","may","june","july","august","september","october","november","december"];
      const monthName = monthNames[month - 1];
      if (!monthName || !day) return [];
      const pageUrl = "https://www.timeanddate.com/on-this-day/" + monthName + "/" + day;
      timeAndDateQueries++;
      try {
        const response = await fetch(pageUrl, {
          headers: { accept: "text/html,application/xhtml+xml", "user-agent": "Mozilla/5.0 (compatible; TarihteBugunHistoryResearch/1.0)" },
          signal: AbortSignal.timeout(12000),
        });
        if (!response.ok) throw new Error("timeanddate.com HTTP " + response.status);
        const html = (await response.text()).slice(0, 1800000);
        const decode = (value: string) => String(value || "")
          .replace(/<script\b[\s\S]*?<\/script>/gi, " ")
          .replace(/<style\b[\s\S]*?<\/style>/gi, " ")
          .replace(/<\/(?:p|div|h[1-6]|li|section|br)\s*>/gi, "\n")
          .replace(/<[^>]*>/g, " ")
          .replace(/&nbsp;|&#160;/g, " ")
          .replace(/&amp;/g, "&").replace(/&quot;/g, '"')
          .replace(/&#39;|&apos;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">")
          .replace(/&rsquo;|&lsquo;|&#8217;|&#8216;/g, "'")
          .replace(/&ldquo;|&rdquo;|&#8220;|&#8221;/g, '"')
          .replace(/&mdash;|&ndash;|&#8212;|&#8211;/g, "—")
          .replace(/&#(\d+);/g, (_m, n) => String.fromCharCode(Number(n)))
          .replace(/&#x([0-9a-f]+);/gi, (_m, n) => String.fromCharCode(parseInt(n, 16)))
          .replace(/[ \t]+/g, " ").replace(/\n{2,}/g, "\n").trim();
        const sectionMatch = html.match(/What Happened on[\s\S]*?(?=Births on|Deaths on|Holidays on)/i);
        if (!sectionMatch) throw new Error("timeanddate.com olay bölümü bulunamadı.");
        const lines = decode(sectionMatch[0]).split(/\n+/).map(line => line.trim()).filter(Boolean);
        const results: any[] = [];
        for (let i = 0; i < lines.length && results.length < 10; i++) {
          const match = lines[i].match(/^((?:[1-9][0-9]{2,3}))\s*[–—-]\s*(.+)$/);
          if (!match) continue;
          const eventYear = Number(match[1]);
          if (eventYear > year || eventYear < 100) continue;
          const title = match[2].trim();
          let description = "";
          for (let j = i + 1; j < Math.min(lines.length, i + 4); j++) {
            if (/^(?:[1-9][0-9]{2,3})\s*[–—-]\s*/.test(lines[j])) break;
            if (lines[j].length > 45) { description = lines[j]; break; }
          }
          results.push({
            year: eventYear,
            text: (title + (description ? ". " + description : "")).slice(0, 1400),
            pages: [{ title }],
            _wikiLang: "timeanddate",
            _skipWikipediaRefs: true,
            _discoverySources: [{
              institution: "Time and Date — On This Day",
              title: "On This Day in History — " + day + " " + monthName[0].toUpperCase() + monthName.slice(1),
              url: pageUrl,
              notes: "Time and Date'ın ilgili takvim gününe ait tarih arşivi. Kaynak sayfa içeriği: " + eventYear + " — " + title + ". " + description
            }]
          });
        }
        timeAndDateItems += results.length;
        return results;
      } catch (error) {
        timeAndDateFailures++;
        timeAndDateLastError = String(error).slice(0, 240);
        return [];
      }
    }

const base = "https://api.wikimedia.org/feed/v1/wikipedia";
      const headers = { "accept": "application/json", "user-agent": "TarihteBugunArchive/1.0 (historical research)" };
      const [eventsResponse, birthsResponse, deathsResponse] = await Promise.all([
        fetch(base + "/tr/onthisday/events/" + month + "/" + day, { headers, signal: AbortSignal.timeout(18000) }),
        fetch(base + "/tr/onthisday/births/" + month + "/" + day, { headers, signal: AbortSignal.timeout(18000) }),
        fetch(base + "/tr/onthisday/deaths/" + month + "/" + day, { headers, signal: AbortSignal.timeout(18000) }),
      ]);
      if (!eventsResponse.ok) throw new Error("Wikimedia TR events feed HTTP " + eventsResponse.status);
      if (!birthsResponse.ok) throw new Error("Wikimedia TR births feed HTTP " + birthsResponse.status);
      if (!deathsResponse.ok) throw new Error("Wikimedia TR deaths feed HTTP " + deathsResponse.status);
      const [eventsFeedData, birthsFeedData, deathsFeedData] = await Promise.all([
        eventsResponse.json(), birthsResponse.json(), deathsResponse.json(),
      ]);
      eventsFeed = eventsFeedData;
      birthsFeed = birthsFeedData;
      deathsFeed = deathsFeedData;
      // Türkçe gazete yalnızca Türkçe tarih anlatısını aday kabul eder.
      // İngilizce/Almanca akışları Türkçe metin gibi içeriğe karıştırılmaz.
      allItems = (Array.isArray(eventsFeed.events) ? eventsFeed.events : [])
        .map((event: any) => ({ ...event, _wikiLang: "tr" }));
      const uniqueEvents = new Map<string, any>();
      for (const event of allItems) {
        const year = Number(event?.year);
        const title = String(event?.pages?.[0]?.title || event?.text || "").toLocaleLowerCase("en-US")
          .replace(/[^a-z0-9\u00C0-\u024F\u1E00-\u1EFF]+/g," ").trim();
        const wikidataId = Array.isArray(event?.pages)
          ? String(event.pages.find((page: any) => page?.wikibase_item)?.wikibase_item || "").trim()
          : "";
        const key = Number.isFinite(year)
          ? year + "|" + (wikidataId ? "qid:" + wikidataId : title)
          : (wikidataId ? "qid:" + wikidataId : title);
        if (!uniqueEvents.has(key)) uniqueEvents.set(key,event);
      }
      allItems = [...uniqueEvents.values()];
      const candidateTitle = (item: any) => String(item?.pages?.[0]?.title || String(item?.text || "").split(/[.!?]/)[0] || "")
        .normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/ı/g,"i")
        .toLocaleLowerCase("en-US").replace(/[^a-z0-9]+/g," ").trim();
      const candidateTokens = (item: any) => {
        const stop = new Set(["the","and","for","from","with","that","this","after","before","into","over","under","during","when","where","their","they","were","was","are","has","have","had","its","his","her","who","what","how","not","year","day","today","history","event","tarih","tarihi","yilinda","oldu","olan","icin","bir","ve","ile","turkiye","turk","first","new","old","city","country","people","world","state"]);
        const combined = (candidateTitle(item) + " " + String(item?.text || "").slice(0, 700))
          .normalize("NFD").replace(/[\\u0300-\\u036f]/g,"").replace(/ı/g,"i").toLocaleLowerCase("en-US");
        return new Set(combined.split(/[^a-z0-9]+/).filter(token => token.length >= 5 && !stop.has(token)));
      };
      const findNearDuplicate = (item: any) => {
        const tokens = candidateTokens(item);
        if (tokens.size < 2) return null;
        return allItems.find((existing: any) => {
          if (Number(existing?.year) !== Number(item?.year)) return false;
          const other = candidateTokens(existing);
          let overlap = 0;
          for (const token of tokens) if (other.has(token)) overlap++;
          return overlap >= 2;
        }) || null;
      };
      const mergeExternalCandidates = (externalItems: any[]) => {
        for (const item of externalItems) {
          const duplicate = findNearDuplicate(item);
          if (duplicate) {
            const merged = [
              ...(Array.isArray(duplicate._discoverySources) ? duplicate._discoverySources : []),
              ...(Array.isArray(item._discoverySources) ? item._discoverySources : [])
            ];
            duplicate._discoverySources = [...new Map(merged.filter((source: any) => source?.url)
              .map((source: any) => [String(source.url), source])).values()];
          } else allItems.push(item);
        }
      };
      const locTodayItems = await searchLocTodayInHistory();
      mergeExternalCandidates(locTodayItems);
      const historyTodayItems = await searchHistoryComOnThisDay();
      mergeExternalCandidates(historyTodayItems);
      const historyExtraTodayItems = await searchHistoryExtraOnThisDay();
      mergeExternalCandidates(historyExtraTodayItems);
      const timeAndDateTodayItems = await searchTimeAndDateOnThisDay();
      mergeExternalCandidates(timeAndDateTodayItems);
      }
      // Türkçe dışındaki tarih anlatıları MyMemory üzerinden Türkçeye çevrilir.
      // Çeviri başarısızsa yabancı dilde ham metin yayıma/inceleme kuyruğuna bırakılmaz.
      let nonTurkishCandidatesSkipped = 0;
      let translationCharactersUsed = 0;
      let translatedCandidates = 0;
      let translationFailures = 0;
      // MyMemory ücretsiz anonim kullanım sınırı 5.000 karakter/gün olduğundan bir taramada 4.800 karakteri aşma.
      const maxTranslationCharacters = 4800;
      const translateHistoricalText = async (value: string, language: string) => {
        if (!language || language === "unsupported") return "";
        let remaining = String(value || "").replace(/\s+/g, " ").trim();
        const chunks: string[] = [];
        while (remaining && chunks.length < 3) {
          let chunk = remaining;
          while (chunk && new TextEncoder().encode(chunk).length > 470) chunk = chunk.slice(0, -1);
          const lastSpace = chunk.lastIndexOf(" ");
          if (lastSpace > 250) chunk = chunk.slice(0, lastSpace);
          if (!chunk) break;
          chunks.push(chunk);
          remaining = remaining.slice(chunk.length).trim();
        }
        const charactersToUse = chunks.reduce((sum, chunk) => sum + chunk.length, 0);
        if (!chunks.length || translationCharactersUsed + charactersToUse > maxTranslationCharacters) return "";
        translationCharactersUsed += charactersToUse;
        try {
          const translatedChunks: string[] = [];
          for (const chunk of chunks) {
            const endpoint = "https://api.mymemory.translated.net/get?q=" +
              encodeURIComponent(chunk) + "&langpair=" + encodeURIComponent(language + "|tr") + "&mt=1";
            const response = await fetch(endpoint, {
              headers: { accept: "application/json", "user-agent": "TarihteBugunArchive/1.0 (Turkish historical translation)" },
              signal: AbortSignal.timeout(9000),
            });
            if (!response.ok) return "";
            const payload = await response.json();
            if (Number(payload?.responseStatus) !== 200) return "";
            const translatedChunk = String(payload?.responseData?.translatedText || "")
              .replace(/&amp;/g, "&").replace(/&quot;/g, '"')
              .replace(/&#39;|&apos;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">")
              .replace(/\s+/g, " ").trim();
            if (translatedChunk.length < 5 || translatedChunk.toLocaleLowerCase("tr-TR") === chunk.toLocaleLowerCase("tr-TR")) return "";
            translatedChunks.push(translatedChunk);
          }
          const translated = translatedChunks.join(" ") + (remaining ? "…" : "");
          if (detectCandidateLanguage(translated)) return "";
          return translated;
        } catch (_) {
          return "";
        }
      };

      const preparedItems: any[] = new Array(allItems.length);
      let translationCursor = 0;
      const translationWorkers = Array.from({ length: 4 }, async () => {
        while (translationCursor < allItems.length) {
          const itemIndex = translationCursor++;
          const item = allItems[itemIndex];
          const candidateText = String(item?.text || "").trim();
          const pageTitle = Array.isArray(item?.pages)
            ? item.pages.map((page: any) => String(page?.title || "").replaceAll("_", " ")).join(" ")
            : "";
          const language = detectCandidateLanguage(candidateText) || detectCandidateLanguage(pageTitle + " " + candidateText);
          if (!language) {
            if (isLikelyNonTurkishHistoricalText(candidateText) || isLikelyNonTurkishHistoricalText(pageTitle + " " + candidateText)) {
              nonTurkishCandidatesSkipped++;
              continue;
            }
            preparedItems[itemIndex] = item;
            continue;
          }
          const originalText = candidateText;
          const translatedText = await translateHistoricalText(originalText, language);
          if (!translatedText) {
            translationFailures++;
            nonTurkishCandidatesSkipped++;
            continue;
          }
          const previousAlternates = Array.isArray(item._alternateTexts) ? item._alternateTexts : [];
          item._alternateTexts = [...new Set([...previousAlternates, originalText, pageTitle].filter(Boolean))];
          item._originalText = originalText;
          item._sourceLanguage = language;
          item.text = translatedText;
          translatedCandidates++;
          preparedItems[itemIndex] = item;
        }
      });
      await Promise.all(translationWorkers);
      allItems = preparedItems.filter(Boolean);
      const { error: candidateSnapshotError } = await db.from("automation_runs")
        .update({ candidate_items: allItems }).eq("id", run.id);
      if (candidateSnapshotError) throw candidateSnapshotError;
      found = allItems.length;
      const items = allItems.slice(batchOffset, batchOffset + batchLimit);
      const births = batchOffset === 0 && Array.isArray(birthsFeed.births) ? birthsFeed.births.slice(0, 25) : [];
      const deaths = batchOffset === 0 && Array.isArray(deathsFeed.deaths) ? deathsFeed.deaths.slice(0, 25) : [];
      peopleFound = births.length + deaths.length;

      // Kaynak havuzu artık pasif bir kayıt listesi değil, olay başına çalışan araştırma önceliğidir.
      const providerSearchResults: any[][] = Array.from({ length: items.length }, () => []);
      const providerSearchCandidates = items.map((item: any, index: number) => {
        const candidateText = String(item?.text || "").trim();
        const candidateYear = Number(item?.year);
        const pageTitle = Array.isArray(item?.pages)
          ? item.pages.map((page: any) => String(page?.title || "").replaceAll("_", " ").trim()).filter(Boolean).join(" ")
          : "";
        const searchText = [pageTitle, candidateText, ...(Array.isArray(item?._alternateTexts) ? item._alternateTexts : [])]
          .filter(Boolean).join(" ").slice(0, 1800);
        return { index, candidateText, candidateYear, searchText, turkish: isTurkishHistoryText(searchText), termCount: archiveSearchTerms(searchText).length };
      }).filter((candidate) => candidate.candidateText && Number.isFinite(candidate.candidateYear) && candidate.termCount >= 2)
        .sort((a, b) => Number(b.turkish) - Number(a.turkish) || b.termCount - a.termCount || a.index - b.index);
      // Bound per-run research so a discovery batch stays within the Edge Function runtime.
      const providerSearchIndexes = providerSearchCandidates.slice(0, 10).map((candidate) => candidate.index);
      let providerCandidatesSearched = 0;
      let providerSearchCursor = 0;
      let institutionalSearchBudget = 0;
      const providerSearchWorkers = Array.from({ length: 4 }, async () => {
        while (providerSearchCursor < providerSearchIndexes.length) {
          const itemIndex = providerSearchIndexes[providerSearchCursor++];
          const candidate = items[itemIndex];
          const candidateText = String(candidate?.text || "").trim();
          const candidateYear = Number(candidate?.year);
          if (!candidateText || !Number.isFinite(candidateYear)) continue;
          providerCandidatesSearched++;
          const candidatePageTitle = Array.isArray(candidate.pages)
            ? candidate.pages.map((page: any) => String(page?.title || "").replaceAll("_", " ").trim()).filter(Boolean).join(" ")
            : "";
          const alternateTexts = Array.isArray(candidate._alternateTexts) ? candidate._alternateTexts.join(" ") : "";
          const searchText = [candidatePageTitle, candidateText, alternateTexts].filter(Boolean).join(" ").slice(0, 1800);
          const domains = getProviderDomains(isTurkishHistoryText(candidateText));
          const domainGroups = splitProviderDomains(domains);
          // TRT Haber ve TDV İslâm Ansiklopedisi eşit öncelikli kaynaklardır.
          // TRT makaleleri RSS ile keşfedilir; TDV maddeleri doğrudan madde URL'leriyle eklenir.
          const trtPublisherSources = await searchTrtPublisherRss(searchText, candidateYear);
          let institutionalSources: any[] = [];
          const isTurkishCandidate = isTurkishHistoryText(searchText) ||
            /fenerbahce|galatasaray|kardak|turk hava yollari|yasar kemal|istiklal caddesi|bursa tofas|ismet pasa|cerkez ethem|kutahya|milli kuvvetler/.test(archiveNormalize(searchText));
          // Run direct, domain-scoped searches against Turkey's three institutional
          // collections for up to two Turkish-history candidates per discovery run.
          if (isTurkishCandidate && institutionalSearchBudget < 2) {
            institutionalSearchBudget++;
            const institutionalBatches = await Promise.all([
              searchBingNewsRss(searchText, candidateYear, ["arsiv.ttk.gov.tr", "ttk.gov.tr"]),
              searchBingNewsRss(searchText, candidateYear, ["katalog.devletarsivleri.gov.tr", "devletarsivleri.gov.tr"]),
              searchBingNewsRss(searchText, candidateYear, ["www5.tbmm.gov.tr", "tbmm.gov.tr"]),
            ]);
            officialIndexStats.ttk.queries++;
            officialIndexStats.ttk.records += institutionalBatches[0].length;
            officialIndexStats.devlet_arsivleri.queries++;
            officialIndexStats.devlet_arsivleri.records += institutionalBatches[1].length;
            officialIndexStats.tbmm.queries++;
            officialIndexStats.tbmm.records += institutionalBatches[2].length;
            institutionalSources = institutionalBatches.flat();
          }
          const researchResults = await Promise.all([
            searchGdeltNews(searchText, candidateYear),
            searchGoogleNewsRss(searchText, candidateYear),
            searchBingNewsRss(searchText, candidateYear),
            ...domainGroups.map((group) => searchBingNewsRss(searchText, candidateYear, group)),
            searchOfficialInstitutionIndex("provider_pool", domains, "Açık web yayıncı araması", searchText, candidateYear),
            searchWikipediaReferenceSources(candidate, searchText, candidateYear),
          ]);
          const gdeltSources = researchResults[0];
          const googleNewsSources = researchResults[1];
          const broadNewsSources = researchResults[2];
          const poolNewsBatches = researchResults.slice(3, 3 + domainGroups.length);
          const independentWebSources = researchResults[3 + domainGroups.length];
          const referenceSources = researchResults[4 + domainGroups.length];
          const combinedSources = [
            ...institutionalSources,
            ...trtPublisherSources,
            ...gdeltSources,
            ...googleNewsSources,
            ...broadNewsSources,
            ...poolNewsBatches.flat(),
            ...independentWebSources,
            ...referenceSources,
          ];
          const uniqueByUrl = new Map<string, any>();
          for (const source of combinedSources) {
            if (typeof source.url === "string" && !uniqueByUrl.has(source.url)) uniqueByUrl.set(source.url, source);
          }
          providerSearchResults[itemIndex] = [...uniqueByUrl.values()];
        }
      });
      await Promise.all(providerSearchWorkers);

      let eventsAwaitingSources = 0;
      for (const [itemIndex, item] of items.entries()) {
        const text = String(item.text || "").trim();
        const eventYear = Number(item.year);
        if (!text || !Number.isFinite(eventYear)) continue;
        if (isLikelyNonTurkishHistoricalText(text)) {
          nonTurkishCandidatesSkipped++;
          continue;
        }

        const identityText = String(item._originalText || text);
        const key = await fingerprint(runDate + "|events|" + eventYear + "|" + identityText);
        const { data: removed, error: removalLookupError } = await db.from("content_removals")
          .select("id").eq("discovery_key", key).maybeSingle();
        if (removalLookupError) throw removalLookupError;
        if (removed) continue;

        const { data: existing } = await db.from("historical_events")
          .select("id,is_published,verification_status,headline,body,quality_score,source_count,independent_source_count")
          .eq("discovery_key", key).maybeSingle();

        const scopeText = text.toLocaleLowerCase("tr-TR");
        const countryScope = isTurkishHistoryText(text) ? "turkiye" : "world";
        // Yalnızca API'den gerçek katalog/haber kaydı dönen kaynakları ilişkilendir.
        // Genel katalog arama sayfaları kanıt gibi eklenmez.
        const sourceRecords: any[] = [];
        if (Array.isArray(item._discoverySources)) sourceRecords.push(...item._discoverySources);
        const pageTitle = Array.isArray(item.pages) ? String(item.pages[0]?.title || "").replaceAll("_", " ").trim() : "";
        const tdvRelevant = isTurkishHistoryText(text) || /islam|islâm|muslim|müslüman|osmanli|ottoman|selcuk|selçuk|halife|halifelik|vakif|vakıf|medrese|cami|tekke|tarikat|sultan|padişah|padi\u015fah/i.test(text);
        if (tdvRelevant && tdvQueries < 20) sourceRecords.push(...await searchTdvEncyclopedia(text, eventYear, pageTitle));
        sourceRecords.push(...(providerSearchResults[itemIndex] || []));
        if (batchOffset === 0 && locQueries < 1) sourceRecords.push(...await searchLibraryOfCongress(pageTitle || text, eventYear));
        if (batchOffset === 0 && added < 2) {
          const extendedResults = await Promise.all([
            searchInternetArchive(text, eventYear),
            searchGoogleBooks(text, eventYear),
            searchOpenLibrary(text, eventYear),
          ]);
          sourceRecords.push(...extendedResults.flat());
        }
        const uniqueSourceMap = new Map<string, any>();
        for (const src of sourceRecords) {
          if (typeof src.url === "string" && src.url.startsWith("https://")) uniqueSourceMap.set(src.url, src);
        }
        const uniqueSourceRecords = [...uniqueSourceMap.values()].filter((src) =>
          !isExcludedSourceUrl(String(src.url || "")));
        const eventEvidenceTerms = archiveSearchTerms(text).map(archiveNormalize);
        const sourceEvidenceRecords = uniqueSourceRecords.filter((src) =>
          !isExcludedSourceUrl(String(src.url || "")) &&
          sourceHasEventYearEvidence(src, eventYear, eventEvidenceTerms));
        const sourceIds: number[] = [];
        for (const src of sourceEvidenceRecords) {
          sourceIds.push(await getSource(src.institution, src.title, src.url, src.notes, src.archiveIdentifier || null));
        }

        const qualityByDomain = new Map<string, number>();
        for (const src of sourceEvidenceRecords) {
          const score = sourceQuality(src);
          if (score < 45) continue;
          try {
            const root = sourceRootDomain(new URL(src.url).hostname);
            qualityByDomain.set(root, Math.max(qualityByDomain.get(root) || 0, score));
          } catch (_) { /* Invalid URLs were excluded above. */ }
        }
        const independentSourceCount = qualityByDomain.size;
        const bestSourceQuality = Math.max(0, ...qualityByDomain.values());
        const computedQualityScore = bestSourceQuality
          ? Math.min(100, bestSourceQuality + Math.min(3, Math.max(0, independentSourceCount - 1)) * 14 +
              (independentSourceCount >= 3 ? 6 : 0))
          : 0;
        const qualityScore = computedQualityScore;
        const sourceCount = sourceEvidenceRecords.length;
        const independentCount = independentSourceCount;
        const alreadyVerified = existing?.verification_status === "verified";
        const publishable = alreadyVerified || sourceEvidenceRecords.some((src) =>
          sourceQuality(src) >= 45 && isDirectPublisherSource(src));

        let eventId = existing?.id ?? null;
        if (!eventId) {
          const { data: event, error: eventError } = await db.from("historical_events")
            .insert({
              event_date: runDate,
              country_scope: countryScope,
              headline: text.length > 180 ? text.slice(0, 177) + "…" : text,
              body: eventYear + " yılında: " + text,
              category: "Tarihî olay",
              verification_status: "pending",
              issue_id: issueId,
              is_published: false,
              is_suppressed: false,
              discovery_key: key,
              source_count: sourceCount,
              independent_source_count: independentCount,
              quality_score: qualityScore,
            }).select("id").single();
          if (eventError) throw eventError;
          eventId = event.id;
          added++;
        } else {
          const evidenceUpdate: Record<string, unknown> = {
            country_scope: countryScope,
            source_count: sourceCount,
            independent_source_count: independentCount,
            quality_score: qualityScore,
          };
          const oldBody = String(existing?.body || "");
          const generatedBody = /Bu kayıt otomatik tarih keşfinde aday olarak bulundu|Bu tarih[iî] kay[iı]t otomatik keşif ve kaynak araştırmasında bulundu/i.test(oldBody);
          if (generatedBody) {
            evidenceUpdate.headline = text.length > 180 ? text.slice(0, 177) + "…" : text;
            evidenceUpdate.body = eventYear + " yılında: " + text;
          }
          const { error: evidenceError } = await db.from("historical_events")
            .update(evidenceUpdate).eq("id", eventId);
          if (evidenceError) throw evidenceError;
        }

        for (const sourceId of sourceIds) {
          const { error: linkError } = await db.from("event_sources")
            .upsert({ event_id: eventId, source_id: sourceId }, { onConflict: "event_id,source_id", ignoreDuplicates: true });
          if (linkError) throw linkError;
        }

        const { data: linkedRows, error: linkedRowsError } = await db.from("event_sources")
          .select("source_id").eq("event_id", eventId);
        if (linkedRowsError) throw linkedRowsError;
        let linkedSourceIds = [...new Set((linkedRows || []).map((row: any) => Number(row.source_id)))];
        let linkedEvidenceSources: any[] = [];
        if (linkedSourceIds.length) {
          const { data: linkedSources, error: linkedSourcesError } = await db.from("sources")
            .select("id,institution,source_title,source_url,notes").in("id", linkedSourceIds);
          if (linkedSourcesError) throw linkedSourcesError;
          const allLinkedSources = linkedSources || [];
          const eventEvidenceTerms = archiveSearchTerms(text).map(archiveNormalize);
          const excludedLinkedSourceIds = allLinkedSources.filter((src: any) =>
            isExcludedSourceUrl(String(src.source_url || ""))).map((src: any) => Number(src.id));
          if (excludedLinkedSourceIds.length) {
            const { error: excludedUnlinkError } = await db.from("event_sources")
              .delete().eq("event_id", eventId).in("source_id", excludedLinkedSourceIds);
            if (excludedUnlinkError) throw excludedUnlinkError;
          }
          const allowedLinkedSources = allLinkedSources.filter((src: any) =>
            !isExcludedSourceUrl(String(src.source_url || "")));
          linkedEvidenceSources = alreadyVerified ? allowedLinkedSources : allowedLinkedSources.filter((src: any) =>
            sourceHasEventYearEvidence({ title: src.source_title, notes: src.notes }, eventYear, eventEvidenceTerms));
          const unsupportedSourceIds = allowedLinkedSources.filter((src: any) =>
            !alreadyVerified && !sourceHasEventYearEvidence({ title: src.source_title, notes: src.notes }, eventYear, eventEvidenceTerms))
            .map((src: any) => Number(src.id));
          if (unsupportedSourceIds.length) {
            const { error: unlinkError } = await db.from("event_sources")
              .delete().eq("event_id", eventId).in("source_id", unsupportedSourceIds);
            if (unlinkError) throw unlinkError;
          }
          linkedSourceIds = linkedEvidenceSources.map((src: any) => Number(src.id));
        }
        const allQualityByDomain = new Map<string, number>();
        for (const src of linkedEvidenceSources) {
          const score = sourceQuality({ url: src.source_url, institution: src.institution, notes: src.notes, title: src.source_title });
          if (score < 45) continue;
          try {
            const root = sourceRootDomain(new URL(src.source_url).hostname);
            allQualityByDomain.set(root, Math.max(allQualityByDomain.get(root) || 0, score));
          } catch (_) { /* Invalid URLs are ignored. */ }
        }
        const allIndependentCount = allQualityByDomain.size;
        const allBestSourceQuality = Math.max(0, ...allQualityByDomain.values());
        const allComputedQuality = allBestSourceQuality
          ? Math.min(100, allBestSourceQuality + Math.min(3, Math.max(0, allIndependentCount - 1)) * 14 +
              (allIndependentCount >= 3 ? 6 : 0))
          : 0;
        const finalQualityScore = allComputedQuality;
        const hasDirectLinkedSource = linkedEvidenceSources.some((src: any) =>
          sourceQuality({ url: src.source_url, institution: src.institution, notes: src.notes, title: src.source_title }) >= 45 &&
          isDirectPublisherSource({ url: src.source_url, institution: src.institution, notes: src.notes, title: src.source_title }));
        const finalPublishable = alreadyVerified || hasDirectLinkedSource;
        const { error: evidenceUpdateError } = await db.from("historical_events").update({
          source_count: linkedSourceIds.length,
          independent_source_count: allIndependentCount,
          quality_score: finalQualityScore,
          is_published: finalPublishable,
          verification_status: finalPublishable ? "verified" : "pending",
        }).eq("id", eventId);
        if (evidenceUpdateError) throw evidenceUpdateError;

        if (eventId && finalPublishable) publicationEventIds.push(Number(eventId));
        if (!finalPublishable) eventsAwaitingSources++;
      }

      // Kaynak bağlantıları kurulan otomatik keşif haberlerini doğrulama kuyruğunda bekletme.
      // Kaynaklar haber kartının altında gösterilir; doğrulama etiketi ayrı bir metadata olarak korunur.
      if (publicationEventIds.length) {
        const { error: publishEventsError } = await db.from("historical_events")
          .update({ is_published: true })
          .in("id", [...new Set(publicationEventIds)])
          .eq("is_suppressed", false);
        if (publishEventsError) throw publishEventsError;
        const { error: publishIssueError } = await db.from("issues")
          .update({ status: "published", published_at: new Date().toISOString() })
          .eq("id", issueId);
        if (publishIssueError) throw publishIssueError;
      }

      async function savePeople(records: any[], recordType: "born" | "died") {
        for (const item of records) {
          const year = Number(item.year);
          const page = Array.isArray(item.pages) ? item.pages[0] : null;
          const personName = String(page?.title || "").replaceAll("_", " ").trim();
          const detail = String(item.text || "").trim();
          if (!personName || !detail || !Number.isFinite(year)) continue;

          const { data: existingPerson, error: personLookupError } = await db.from("historical_people")
            .select("id,source_id,verification_status").eq("event_date", runDate).eq("person_name", personName)
            .eq("record_type", recordType).maybeSingle();
          if (personLookupError) throw personLookupError;

          const description = year + (recordType === "born" ? " yılında doğdu. " : " yılında vefat etti. ") + detail;
          const isTurkishPerson = /(türkiye|türk|osmanlı|atatürk|ankara|istanbul)/i.test(personName + " " + detail);
          const links = discoveryLinks(personName + " " + detail, year, isTurkishPerson);
          const tdvPersonRecords = await searchTdvEncyclopedia(personName, year);
          const primarySource = tdvPersonRecords[0]
            || (isTurkishPerson ? links.find(x => x.institution === "Türk Tarih Kurumu Arşivi") : null)
            || links.find(x => x.institution === "Library of Congress — resmî dijital koleksiyon")
            || links[0];
          const sourceId = await getSource(
            primarySource.institution,
            (recordType === "born" ? "Doğum" : "Vefat") + " kaydı için katalog araması: " + personName,
            primarySource.url,
            primarySource.notes,
          );
          if (existingPerson) {
            if (existingPerson.verification_status !== "verified" && existingPerson.source_id !== sourceId) {
              const { error: updatePersonError } = await db.from("historical_people")
                .update({ source_id: sourceId }).eq("id", existingPerson.id);
              if (updatePersonError) throw updatePersonError;
            }
            continue;
          }
          const { error: insertPersonError } = await db.from("historical_people").insert({
            event_date: runDate,
            person_name: personName,
            record_type: recordType,
            description,
            source_id: sourceId,
          });
          if (insertPersonError) throw insertPersonError;
          peopleAdded++;
        }
      }

      if (batchOffset === 0) {
        await savePeople(births, "born");
        await savePeople(deaths, "died");
      }

      // Her sayı için olayla eşleşen, lisansı kontrol edilmiş tek arşiv görseli bul.
      let archiveAdded = 0;
      let archiveSearched = 0;
      let archiveRelevant = 0;
      let archiveLicensed = 0;
      const { data: archiveExisting, error: archiveLookupError } = await db.from("archive_items")
        .select("id").eq("issue_id", issueId).limit(1);
      if (archiveLookupError) throw archiveLookupError;

      if (batchOffset === 0 && !archiveExisting?.length) {
        const normalize = (value: string) => value.normalize("NFD")
          .replace(/[\u0300-\u036f]/g, "")
          .toLocaleLowerCase("en-US")
          .replace(/[^a-z0-9]+/g, " ").trim();
        const stopWords = new Set(["this","that","with","from","after","before","when","where","which","were","their","there","into","over","under","year","date","tarih","yilinda","kabul","oldu","olan","icin","bir","the","and","for","was","are","has","have","had","its","his","her","who","what","how","not"]);
        const cleanHtml = (value: unknown) => String(value || "")
          .replace(/<[^>]*>/g, " ").replace(/&nbsp;/g, " ")
          .replace(/&#160;/g, " ").replace(/&amp;/g, "&")
          .replace(/\s+/g, " ").trim();

        for (const eventItem of items.slice(0, 3)) {
          const eventText = String(eventItem.text || "").trim();
          const eventYear = Number(eventItem.year);
          if (!eventText || !Number.isFinite(eventYear)) continue;

          const trTitle = (Array.isArray(eventItem.pages) ? eventItem.pages : [])
            .map((page: any) => String(page.title || "").replaceAll("_", " ").trim())
            .find(Boolean) || "";
          if (!trTitle) continue;

          // Önce Türkçe Wikipedia sayfasının İngilizce karşılığını bul.
          let searchTitle = trTitle;
          try {
            const langUrl = "https://tr.wikipedia.org/w/api.php?action=query&prop=langlinks&titles=" +
              encodeURIComponent(trTitle) + "&lllang=en&format=json&origin=*";
            const langResponse = await fetch(langUrl, {
              headers: { "accept": "application/json", "user-agent": "TarihteBugunArchive/1.0 (historical research)" },
              signal: AbortSignal.timeout(7000),
            });
            if (langResponse.ok) {
              const langData = await langResponse.json();
              const page = Object.values(langData.query?.pages || {})[0] as any;
              const englishTitle = String(page?.langlinks?.[0]?.title || page?.langlinks?.[0]?.["*"] || "").trim();
              if (englishTitle) searchTitle = englishTitle;
            }
          } catch (_) {
            // İngilizce eşleşme bulunamazsa Türkçe başlıkla aramaya devam et.
          }

          const titleTokens = normalize(searchTitle).split(" ")
            .filter((word: string) => word.length >= 4 && !stopWords.has(word));
          if (!titleTokens.length) continue;
          archiveSearched++;

          const commonsUrl = "https://commons.wikimedia.org/w/api.php?action=query&generator=search" +
            "&gsrnamespace=6&gsrlimit=18&gsrsearch=" + encodeURIComponent(searchTitle) +
            "&prop=imageinfo&iiprop=url%7Cextmetadata%7Cmime&iiurlwidth=1400&format=json&origin=*";
          let commonsData: any;
          try {
            const commonsResponse = await fetch(commonsUrl, {
              headers: { "accept": "application/json", "user-agent": "TarihteBugunArchive/1.0 (historical research)" },
              signal: AbortSignal.timeout(14000),
            });
            if (!commonsResponse.ok) continue;
            commonsData = await commonsResponse.json();
          } catch (_) {
            continue;
          }

          const pages = Object.values(commonsData.query?.pages || {}) as any[];
          // En iyi eşleşmeyi seç; yalnızca arama sonucunda çıkmış olması yeterli değil.
          const candidates = pages.map((page) => {
            const info = Array.isArray(page.imageinfo) ? page.imageinfo[0] : null;
            const meta = info?.extmetadata || {};
            const licenseName = cleanHtml(meta.LicenseShortName?.value || meta.UsageTerms?.value || "");
            const licenseUrl = cleanHtml(meta.LicenseUrl?.value || "");
            const licenseOk = /public domain|CC0|CC BY(?:-SA)?(?:\s|$)/i.test(licenseName);
            const mime = String(info?.mime || "").toLowerCase();
            const rasterImage = ["image/jpeg","image/png","image/tiff","image/webp","image/gif"].includes(mime);
            const candidateText = normalize(String(page.title || "") + " " + cleanHtml(meta.ImageDescription?.value || ""));
            const matched = titleTokens.filter((word: string) => candidateText.includes(word));
            const score = matched.length;
            const relevanceOk = titleTokens.length === 1
              ? score === 1
              : score >= 2 || (score === 1 && matched[0].length >= 9);
            return { page, info, meta, licenseName, licenseUrl, licenseOk, rasterImage, score, relevanceOk };
          }).filter((x) => x.info && x.licenseOk && x.rasterImage && x.relevanceOk)
            .sort((a, b) => b.score - a.score);

          archiveLicensed += candidates.filter((x) => x.licenseOk && x.rasterImage).length;
          archiveRelevant += candidates.length;
          const chosen = candidates[0];
          if (!chosen) continue;
          const mediaUrl = String(chosen.info.thumburl || chosen.info.url || "");
          const originUrl = String(chosen.info.descriptionurl || "");
          if (!mediaUrl.startsWith("https://") || !originUrl.startsWith("https://")) continue;

          const title = cleanHtml(chosen.page.title).replace(/^File:/, "").slice(0, 240);
          const artist = cleanHtml(chosen.meta.Artist?.value || chosen.meta.Credit?.value ||
            chosen.meta.Attribution?.value || "Belirtilmemiş");
          const license = chosen.licenseName + (chosen.licenseUrl ? " • " + chosen.licenseUrl : "");
          const { error: archiveInsertError } = await db.from("archive_items").insert({
            issue_id: issueId,
            event_id: null,
            title,
            media_url: mediaUrl,
            origin_url: originUrl,
            license: license.slice(0, 500),
            attribution: artist + " • Wikimedia Commons",
          });
          if (archiveInsertError) throw archiveInsertError;
          archiveAdded = 1;
          break;
        }
      }

      const batchMetrics = {
        events_added: added,
        published_events: publicationEventIds.length,
        events_awaiting_sources: eventsAwaitingSources,
        people_found: batchOffset === 0 ? peopleFound : 0,
        people_added: peopleAdded,
        archive_items_added: archiveAdded,
        non_turkish_candidates_skipped: nonTurkishCandidatesSkipped,
        non_turkish_candidates_translated: translatedCandidates,
        translation_characters_used: translationCharactersUsed,
        translation_failures: translationFailures,
        provider_candidates_eligible: providerSearchIndexes.length,
        provider_candidates_searched: providerCandidatesSearched,
        provider_pool_queries: officialIndexStats.provider_pool.queries,
        provider_pool_results: officialIndexStats.provider_pool.records,
        provider_pool_failures: officialIndexStats.provider_pool.failures,
        bing_html_results: officialIndexStats.provider_pool.bingResults,
        bing_html_failures: officialIndexStats.provider_pool.bingFailures,
        ddg_results: officialIndexStats.provider_pool.ddgResults,
        ddg_failures: officialIndexStats.provider_pool.ddgFailures,
        bing_news_rss_queries: bingNewsRssQueries,
        bing_news_rss_pool_queries: bingNewsRssPoolQueries,
        bing_news_rss_articles: bingNewsRssArticles,
        bing_news_rss_failures: bingNewsRssFailures,
        google_news_rss_queries: googleNewsRssQueries,
        google_news_rss_articles: googleNewsRssArticles,
        google_news_rss_failures: googleNewsRssFailures,
        google_news_rss_last_error: googleNewsRssLastError,
        trt_rss_queries: trtPublisherRssQueries,
        trt_rss_articles: trtPublisherRssArticles,
        trt_rss_failures: trtPublisherRssFailures,
        tdv_queries: tdvQueries,
        tdv_articles: tdvArticles,
        gdelt_queries: gdeltQueries,
        gdelt_articles: gdeltArticles,
        ttk_queries: officialIndexStats.ttk.queries,
        ttk_records: officialIndexStats.ttk.records,
        ttk_failures: officialIndexStats.ttk.failures,
        devlet_arsivleri_queries: officialIndexStats.devlet_arsivleri.queries,
        devlet_arsivleri_records: officialIndexStats.devlet_arsivleri.records,
        devlet_arsivleri_failures: officialIndexStats.devlet_arsivleri.failures,
        tbmm_queries: officialIndexStats.tbmm.queries,
        tbmm_records: officialIndexStats.tbmm.records,
        tbmm_failures: officialIndexStats.tbmm.failures,
        official_index_stats: officialIndexStats,
        wikipedia_reference_stats: wikipediaReferenceStats,
        provider_pool_domains_used: [...sourcePoolDomainsUsed],
        source_provider_domains_seen: [...discoveredProviderDomains],
        new_source_providers: newSourceProviders,
        loc_today_in_history_queries: locTodayInHistoryQueries,
        loc_today_in_history_items: locTodayInHistoryItems,
        loc_today_in_history_failures: locTodayInHistoryFailures,
        history_today_in_history_queries: historyTodayInHistoryQueries,
        history_today_in_history_items: historyTodayInHistoryItems,
        history_today_in_history_failures: historyTodayInHistoryFailures,
        historyextra_on_this_day_queries: historyExtraQueries,
        historyextra_on_this_day_items: historyExtraItems,
        historyextra_on_this_day_failures: historyExtraFailures,
        timeanddate_on_this_day_queries: timeAndDateQueries,
        timeanddate_on_this_day_items: timeAndDateItems,
        timeanddate_on_this_day_failures: timeAndDateFailures,
        library_of_congress_queries: locQueries,
        library_of_congress_records: locCatalogRecordsRetrieved,
        library_of_congress_failures: locHttpFailures,
        internet_archive_queries: internetArchiveQueries,
        internet_archive_records: internetArchiveRecords,
        google_books_queries: googleBooksQueries,
        google_books_records: googleBooksRecords,
        open_library_queries: openLibraryQueries,
        open_library_records: openLibraryRecords,
      };
      const { error: batchMetricsError } = await db.from("automation_run_batches").upsert({
        run_id: run.id,
        batch_offset: batchOffset,
        batch_events: items.length,
        metrics: batchMetrics,
        completed_at: new Date().toISOString(),
      }, { onConflict: "run_id,batch_offset" });
      if (batchMetricsError) throw batchMetricsError;

      const nextOffset = batchOffset + items.length;
      const totalAdded = previousAdded + added;
      const totalPeopleFound = batchOffset === 0 ? peopleFound : previousPeopleFound;
      if (nextOffset < found) {
        const { error: progressError } = await db.from("automation_runs").update({
          status: "running",
          events_found: found,
          events_added: totalAdded,
          people_found: totalPeopleFound,
          message: "Kaynak araştırması sürüyor: " + Math.min(nextOffset, found) + "/" + found + " olay işlendi. Bu parça kaynak sorguları — Bing News: " + bingNewsRssQueries + " (" + bingNewsRssPoolQueries + " havuz), Google News: " + googleNewsRssQueries + "/" + googleNewsRssFailures + " hata, TRT Haber: " + trtPublisherRssQueries + "/" + trtPublisherRssArticles + " eşleşme, TTK: " + officialIndexStats.ttk.queries + ", Devlet Arşivleri: " + officialIndexStats.devlet_arsivleri.queries + ", TBMM: " + officialIndexStats.tbmm.queries + ", kaynak havuzu: " + providerCandidatesSearched + "/" + providerSearchIndexes.length + ". Sonraki bölüm kuyruğa alınıyor."
        }).eq("id", run.id);
        if (progressError) throw progressError;
        const { data: queuedRequest, error: queueError } = await db.rpc("queue_tarihte_bugun_discovery_batch", {
          p_date: runDate,
          p_offset: nextOffset,
          p_limit: batchLimit,
          p_run_id: run.id
        });
        if (queueError) throw queueError;
        return json({
          ok: true,
          status: "batch_queued",
          date: runDate,
          run_id: run.id,
          batch_offset: batchOffset,
          next_offset: nextOffset,
          total_events: found,
          batch_events: items.length,
          events_added_this_batch: added,
          total_events_added: totalAdded,
          next_request_id: queuedRequest
        });
      }

      const { data: storedBatchRows, error: storedBatchRowsError } = await db.from("automation_run_batches")
        .select("metrics").eq("run_id", run.id);
      if (storedBatchRowsError) throw storedBatchRowsError;
      const aggregatedMetrics: Record<string, any> = {};
      const mergeBatchMetrics = (target: Record<string, any>, source: Record<string, any>) => {
        for (const [key, value] of Object.entries(source || {})) {
          if (typeof value === "number" && Number.isFinite(value)) {
            target[key] = Number(target[key] || 0) + value;
          } else if (Array.isArray(value)) {
            const prior = Array.isArray(target[key]) ? target[key] : [];
            target[key] = [...new Set([...prior, ...value.filter((item) => typeof item === "string")])];
          } else if (value && typeof value === "object") {
            target[key] = target[key] || {};
            mergeBatchMetrics(target[key], value as Record<string, any>);
          } else if (typeof value === "string" && value) {
            target[key] = value;
          }
        }
      };
      for (const batchRow of storedBatchRows || []) {
        mergeBatchMetrics(aggregatedMetrics, (batchRow.metrics || {}) as Record<string, any>);
      }
      const metric = (key: string) => Number(aggregatedMetrics[key] || 0);
      const aggregatedOfficialStats = aggregatedMetrics.official_index_stats || officialIndexStats;
      const aggregatedWikipediaStats = aggregatedMetrics.wikipedia_reference_stats || wikipediaReferenceStats;

      await db.from("automation_runs").update({
        status: "completed",
        events_found: found,
        events_added: totalAdded,
        people_found: totalPeopleFound,
        message: "Otomatik keşif: " + totalAdded + " yeni olay adayı, " + metric("published_events") + " yayımlanabilir kayıt, " + metric("events_awaiting_sources") + " kaynak bekleyen aday ve " + metric("people_added") + " kişi kaydı. TR/EN/DE tarih akışları ve LOC Today in History üzerinden " + found + " olay adayı toplandı. Aktif kaynak havuzunda " + sourceProviderRows.length + " sağlayıcı var; kaynak araştırmasına toplam " + metric("provider_candidates_searched") + "/" + metric("provider_candidates_eligible") + " aday girdi. Açık web yayıncı araması " + metric("provider_pool_queries") + " sorgu / " + metric("provider_pool_results") + " sonuç / " + metric("provider_pool_failures") + " hata. Bing News RSS " + metric("bing_news_rss_queries") + " sorgu (" + metric("bing_news_rss_pool_queries") + " havuz taraması) / " + metric("bing_news_rss_articles") + " makale / " + metric("bing_news_rss_failures") + " hata. Google News RSS " + metric("google_news_rss_queries") + " sorgu / " + metric("google_news_rss_articles") + " doğrudan yayıncı bağlantısı / " + metric("google_news_rss_failures") + " hata" + (aggregatedMetrics.google_news_rss_last_error ? " (" + aggregatedMetrics.google_news_rss_last_error + ")" : "") + ". TRT Haber RSS " + metric("trt_rss_queries") + " akış / " + metric("trt_rss_articles") + " eşleşme / " + metric("trt_rss_failures") + " hata. TTK " + metric("ttk_queries") + " sorgu, Devlet Arşivleri " + metric("devlet_arsivleri_queries") + ", TBMM " + metric("tbmm_queries") + " sorgu. TDV " + metric("tdv_queries") + " sorgu / " + metric("tdv_articles") + " madde. GDELT " + metric("gdelt_queries") + " sorgu / " + metric("gdelt_articles") + " haber. History.com " + metric("history_today_in_history_items") + ", History Extra " + metric("historyextra_on_this_day_items") + ", TimeandDate " + metric("timeanddate_on_this_day_items") + " kayıt. Kaynak havuzuna " + (aggregatedMetrics.source_provider_domains_seen || []).length + " farklı alan adı eklendi/güncellendi; " + metric("new_source_providers") + " yeni sağlayıcı kaydedildi. Aynı yayıncının kopya sayfaları tek bağımsız kaynak sayılır. Kurum arama istatistikleri: " + JSON.stringify(aggregatedOfficialStats) + ".",
        finished_at: new Date().toISOString(),
      }).eq("id", run.id);

      // Backfill kuyruğunu yalnızca iş başarılı tamamlandıktan sonra kapat.
      await db.from("historical_backfill_queue").update({
        status: "completed",
        finished_at: new Date().toISOString(),
        last_message: "Tarih keşfi ve kaynak taraması başarıyla tamamlandı."
      }).eq("run_date", runDate).eq("status", "sent");

      return json({
        ok: true,
        date: runDate,
        events_found: found,
        events_added: totalAdded,
        people_found: totalPeopleFound,
        people_added: metric("people_added"),
        archive_items_added: metric("archive_items_added"),
        issue_id: issueId,
        publication: "source_quality_ranked",
        published_events: metric("published_events"),
        events_awaiting_sources: metric("events_awaiting_sources"),
        non_turkish_candidates_skipped: metric("non_turkish_candidates_skipped"),
        non_turkish_candidates_translated: metric("non_turkish_candidates_translated"),
        translation_characters_used: metric("translation_characters_used"),
        translation_failures: metric("translation_failures"),
        source_pool_provider_count: (sourceProviderRows || []).length,
        provider_candidates_eligible: metric("provider_candidates_eligible"),
        provider_candidates_searched: metric("provider_candidates_searched"),
        provider_pool_queries: metric("provider_pool_queries"),
        provider_pool_results: metric("provider_pool_results"),
        provider_pool_domains_used: aggregatedMetrics.provider_pool_domains_used || [],
        wikipedia_reference_stats: aggregatedWikipediaStats,
        source_provider_domains_seen: (aggregatedMetrics.source_provider_domains_seen || []).length,
        source_providers_added: metric("new_source_providers"),
        gdelt_news_queries: metric("gdelt_queries"),
        gdelt_news_articles_added: metric("gdelt_articles"),
        bing_news_rss_queries: metric("bing_news_rss_queries"),
        bing_news_rss_pool_queries: metric("bing_news_rss_pool_queries"),
        bing_news_rss_articles_added: metric("bing_news_rss_articles"),
        bing_news_rss_failures: metric("bing_news_rss_failures"),
        google_news_rss_queries: metric("google_news_rss_queries"),
        google_news_rss_articles_added: metric("google_news_rss_articles"),
        google_news_rss_failures: metric("google_news_rss_failures"),
        google_news_rss_last_error: aggregatedMetrics.google_news_rss_last_error || "",
        trt_publisher_rss_queries: metric("trt_rss_queries"),
        trt_publisher_rss_articles_added: metric("trt_rss_articles"),
        trt_publisher_rss_failures: metric("trt_rss_failures"),
        tdv_encyclopedia_queries: metric("tdv_queries"),
        tdv_encyclopedia_articles_added: metric("tdv_articles"),
        archive_catalogs: ["Devlet Arşivleri (alan adıyla sınırlandırılmış doğrudan sayfa taraması)", "Türk Tarih Kurumu Arşivi (alan adıyla sınırlandırılmış doğrudan sayfa taraması)", "TBMM (alan adıyla sınırlandırılmış doğrudan sayfa taraması)", "Library of Congress", "Europeana"],
        official_institution_index: aggregatedOfficialStats,
        loc_today_in_history_queries: metric("loc_today_in_history_queries"),
        loc_today_in_history_items: metric("loc_today_in_history_items"),
        loc_today_in_history_failures: metric("loc_today_in_history_failures"),
        loc_today_in_history_last_error: locTodayInHistoryLastError,
        history_today_in_history_queries: metric("history_today_in_history_queries"),
        history_today_in_history_items: metric("history_today_in_history_items"),
        history_today_in_history_failures: metric("history_today_in_history_failures"),
        history_today_in_history_last_error: historyTodayInHistoryLastError,
        historyextra_on_this_day_queries: metric("historyextra_on_this_day_queries"),
        historyextra_on_this_day_items: metric("historyextra_on_this_day_items"),
        historyextra_on_this_day_failures: historyExtraFailures,
        historyextra_on_this_day_last_error: historyExtraLastError,
        timeanddate_on_this_day_queries: metric("timeanddate_on_this_day_queries"),
        timeanddate_on_this_day_items: metric("timeanddate_on_this_day_items"),
        timeanddate_on_this_day_failures: timeAndDateFailures,
        timeanddate_on_this_day_last_error: timeAndDateLastError,
        library_of_congress_queries: metric("library_of_congress_queries"),
        library_of_congress_catalog_records_retrieved: metric("library_of_congress_records"),
        library_of_congress_empty_results: locEmptyResults,
        library_of_congress_http_failures: locHttpFailures,
        library_of_congress_invalid_urls: locInvalidUrls,
        library_of_congress_last_error: locLastError,
        internet_archive_queries: metric("internet_archive_queries"),
        internet_archive_catalog_records: metric("internet_archive_records"),
        google_books_queries: metric("google_books_queries"),
        google_books_catalog_records: metric("google_books_records"),
        open_library_queries: metric("open_library_queries"),
        open_library_catalog_records: metric("open_library_records"),
      });
    } catch (error) {
      await db.from("automation_runs").update({
        status: "failed",
        events_found: found,
        events_added: previousAdded + added,
        people_found: batchOffset === 0 ? peopleFound : previousPeopleFound,
        message: String(error?.message || error),
        finished_at: new Date().toISOString(),
      }).eq("id", run.id);
      // Geçici kaynak/API hatalarında gün kaybolmasın; kuyruğa geri bırak.
      await db.from("historical_backfill_queue").update({
        status: "pending",
        finished_at: new Date().toISOString(),
        last_message: String(error?.message || error).slice(0, 900)
      }).eq("run_date", runDate).eq("status", "sent");
      throw error;
    }
  } catch (error) {
    return json({ error: String(error?.message || error) }, 500);
  }
});