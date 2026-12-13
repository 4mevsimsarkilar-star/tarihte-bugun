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
    "lakap ve unvanlar kaldirildi","adana gorusmesi","sivas kongresi","erzurum kongresi",
    "anadolu ve rumeli mudafaai hukuk","trabzon muhafaza i hukuk"
  ];
  if (phrases.some(phrase => normalized.includes(phrase))) return true;
  if (normalized.includes("anayasa mahkemesi") &&
      !/(kanada|abd|amerika|birlesik krallik|guney afrika|isvec|fransa|almanya)/.test(normalized)) return true;
  return false;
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

    const { data: run, error: runError } = await db.from("automation_runs")
      .insert({ run_date: runDate, status: "running", message: "Otomatik takvim keşif kayıtları taranıyor; resmî arşiv katalogları için kaynak adayları hazırlanıyor." })
      .select("id").single();
    if (runError) throw runError;

    let found = 0;
    let added = 0;
    let peopleFound = 0;
    let peopleAdded = 0;
    let locQueries = 0;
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

    const sourceCache = new Map<string, number>();
    async function getSource(institution: string, title: string, sourceUrl: string, notes: string, archiveIdentifier?: string | null) {
      const cached = sourceCache.get(sourceUrl);
      if (cached) return cached;
      const sourceRow: Record<string, unknown> = { institution, source_title: title, source_url: sourceUrl, notes, accessed_at: new Date().toISOString() };
      if (archiveIdentifier) sourceRow.archive_identifier = archiveIdentifier;
      const { data: saved, error } = await db.from("sources")
        .upsert(sourceRow, { onConflict: "source_url" })
        .select("id").single();
      if (error) throw error;
      sourceCache.set(sourceUrl, saved.id);
      return saved.id as number;
    }

    let sourceImagesAdded = 0;
    let eventImageSearches = 0;
    async function saveLicensedSourceImage(eventId: number, issueId: number, sourceId: number, eventText: string) {
      try {
        const { data: source } = await db.from("sources")
          .select("institution,source_title,source_url,notes").eq("id", sourceId).maybeSingle();
        const pageUrl = String(source?.source_url || "");
        if (!pageUrl.startsWith("https://")) return false;
        const pageResponse = await fetch(pageUrl, {
          headers: { "accept": "text/html,application/xhtml+xml", "user-agent": "TarihteBugunArchive/1.0 (historical image attribution)" },
          signal: AbortSignal.timeout(5000),
        });
        if (!pageResponse.ok) return false;
        const html = (await pageResponse.text()).slice(0, 1500000);
        const meta = (key: string) => {
          const tags = html.match(/<meta\b[^>]*>/gi) || [];
          for (const tag of tags) {
            const attr = (name: string) => {
              const match = tag.match(new RegExp(name + "\\s*=\\s*['\"]([^'\"]+)['\"]", "i"));
              return match?.[1] || "";
            };
            const metaName = (attr("property") || attr("name")).toLowerCase();
            if (metaName === key.toLowerCase()) {
              return attr("content").replace(/&amp;/g, "&").replace(/&#x2F;/g, "/");
            }
          }
          return "";
        };
        const imageUrl = meta("og:image") || meta("twitter:image") || meta("twitter:image:src");
        if (!imageUrl || !imageUrl.startsWith("https://")) return false;
        const licenseText = [meta("license"),meta("dc.rights"),meta("copyright"),meta("rights")].filter(Boolean).join(" ");
        if (!/(creative commons|cc0|public domain|public-domain|\bCC BY(?:-SA)?\b)/i.test(licenseText)) return false;
        const titleText = [meta("og:title"),meta("twitter:title"),meta("og:description"),meta("description"),meta("og:image:alt")].join(" ");
        const normalizeImageText = (value: string) => value.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLocaleLowerCase("en-US").replace(/[^a-z0-9]+/g," ").trim();
        const tokens = normalizeImageText(eventText).split(" ").filter(x=>x.length>=5).slice(0,8);
        const normalizedMeta = normalizeImageText(titleText);
        const matches = tokens.filter(token=>normalizedMeta.includes(token));
        if (tokens.length && matches.length < Math.min(2,tokens.length)) return false;
        const imageCheck = await fetch(imageUrl, { method:"HEAD", signal:AbortSignal.timeout(4000) }).catch(()=>null);
        const contentType = imageCheck?.headers.get("content-type") || "";
        if (!imageCheck?.ok || !contentType.toLowerCase().startsWith("image/")) return false;
        const { data: existing } = await db.from("archive_items").select("id").eq("event_id",eventId).limit(1);
        if (existing?.length) return false;
        const licenseUrl = meta("license");
        const attribution = meta("author") || meta("article:author") || String(source?.institution || "Kaynak kurumu");
        const { error } = await db.from("archive_items").insert({
          issue_id: issueId,
          event_id: eventId,
          title: meta("og:title") || source?.source_title || "Kaynak görseli",
          media_url: imageUrl,
          origin_url: pageUrl,
          license: (licenseText + (licenseUrl ? " • " + licenseUrl : "")).slice(0,500),
          attribution: attribution.slice(0,300),
        });
        if (error) return false;
        sourceImagesAdded++;
        return true;
      } catch (_) {
        return false;
      }
    }

    let eventCommonsImagesAdded = 0;
    async function saveCommonsEventImage(eventId: number, issueId: number, eventItem: any) {
      try {
        const eventText = String(eventItem.text || "").trim();
        const eventYear = Number(eventItem.year);
        const pageTitle = (Array.isArray(eventItem.pages) ? eventItem.pages : [])
          .map((page: any) => String(page.title || "").replaceAll("_", " ").trim()).find(Boolean) || "";
        if (!eventText || !pageTitle || !Number.isFinite(eventYear)) return false;
        const normalize = (value: string) => value.normalize("NFD").replace(/[\u0300-\u036f]/g,"")
          .toLocaleLowerCase("en-US").replace(/[^a-z0-9]+/g," ").trim();
        const stop = new Set(["this","that","with","from","after","before","when","where","which","were","their","there","into","over","under","year","date","tarih","yilinda","kabul","oldu","olan","icin","bir","the","and","for","was","are","has","have","had","its","his","her","who","what","how","not"]);
        const tokens = normalize(pageTitle + " " + eventText).split(" ")
          .filter((word:string)=>word.length>=4 && !stop.has(word)).slice(0,8);
        if (!tokens.length) return false;
        const api = "https://commons.wikimedia.org/w/api.php?action=query&generator=search&gsrnamespace=6&gsrlimit=18&gsrsearch=" +
          encodeURIComponent(pageTitle) + "&prop=imageinfo&iiprop=url%7Cextmetadata%7Cmime&iiurlwidth=1400&format=json&origin=*";
        const response = await fetch(api, {
          headers: { "accept":"application/json", "user-agent":"TarihteBugunArchive/1.0 (historical image attribution)" },
          signal: AbortSignal.timeout(10000),
        });
        if (!response.ok) return false;
        const data = await response.json();
        const pages = Object.values(data.query?.pages || {}) as any[];
        const clean = (value: unknown) => String(value || "").replace(/<[^>]*>/g," ")
          .replace(/&amp;/g,"&").replace(/\s+/g," ").trim();
        const candidates = pages.map(page=>{
          const info = Array.isArray(page.imageinfo) ? page.imageinfo[0] : null;
          const meta = info?.extmetadata || {};
          const licenseName = clean(meta.LicenseShortName?.value || meta.UsageTerms?.value || "");
          const licenseUrl = clean(meta.LicenseUrl?.value || "");
          const licenseOk = /public domain|CC0|CC BY(?:-SA)?(?:\s|$)/i.test(licenseName);
          const mime = String(info?.mime || "").toLowerCase();
          const raster = ["image/jpeg","image/png","image/tiff","image/webp","image/gif"].includes(mime);
          const searchable = normalize(String(page.title || "") + " " + clean(meta.ImageDescription?.value || ""));
          const matched = tokens.filter(token=>searchable.includes(token));
          const relevant = tokens.length===1 ? matched.length===1 : matched.length>=2 || (matched.length===1 && matched[0].length>=9);
          return {page,info,meta,licenseName,licenseUrl,licenseOk,raster,matched,relevant};
        }).filter(x=>x.info && x.licenseOk && x.raster && x.relevant).sort((a,b)=>b.matched.length-a.matched.length);
        const chosen = candidates[0];
        if (!chosen) return false;
        const mediaUrl = String(chosen.info.thumburl || chosen.info.url || "");
        const originUrl = String(chosen.info.descriptionurl || "");
        if (!mediaUrl.startsWith("https://") || !originUrl.startsWith("https://")) return false;
        const {data:existing} = await db.from("archive_items").select("id").eq("event_id",eventId).limit(1);
        if (existing?.length) return false;
        const attribution = clean(chosen.meta.Artist?.value || chosen.meta.Credit?.value || chosen.meta.Attribution?.value || "Belirtilmemiş");
        const {error} = await db.from("archive_items").insert({
          issue_id: issueId, event_id: eventId,
          title: clean(chosen.page.title).replace(/^File:/,"").slice(0,240),
          media_url: mediaUrl, origin_url: originUrl,
          license: (chosen.licenseName + (chosen.licenseUrl ? " • " + chosen.licenseUrl : "")).slice(0,500),
          attribution: attribution + " • Wikimedia Commons",
        });
        if (error) return false;
        eventCommonsImagesAdded++;
        return true;
      } catch (_) { return false; }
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
        locLastError = "LOC SRU: " + (error instanceof Error ? error.message : String(error)).slice(0, 160);
      }
      return [];
    }




    function archiveSearchTerms(text: string) {
      const stop = new Set(["tarih","yilinda","oldu","olan","icin","bir","the","and","for","from","with","that","this","after","before","turkiye","turkish"]);
      return [...new Set(text.normalize("NFC").split(/[^A-Za-z0-9ÇĞİÖŞÜçğıöşü]+/)
        .filter(w => w.length >= 4 && !/^\d+$/.test(w) && !stop.has(w.toLocaleLowerCase("tr-TR"))))]
        .slice(0, 4);
    }
    function archiveNormalize(value: string) {
      return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/ı/g, "i")
        .toLocaleLowerCase("en-US").replace(/[^a-z0-9]+/g, " ").trim();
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
        }).filter((x: any) => x.title && x.doc.identifier && x.titleMatched.length >= Math.min(3, terms.length) && x.matched.length >= Math.min(3, terms.length));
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
        }).filter((x: any) => x.title && x.doc.key && x.titleMatched.length >= Math.min(3, terms.length) && x.matched.length >= Math.min(3, terms.length));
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
        }).filter((x: any) => x.title && x.titleMatched.length >= Math.min(3, terms.length) && x.matched.length >= Math.min(3, terms.length));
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

    try {
      const base = "https://api.wikimedia.org/feed/v1/wikipedia/tr/onthisday";
      const headers = { "accept": "application/json", "user-agent": "TarihteBugunArchive/1.0 (historical research)" };
      const [eventsResponse, birthsResponse, deathsResponse] = await Promise.all([
        fetch(base + "/events/" + month + "/" + day, { headers, signal: AbortSignal.timeout(25000) }),
        fetch(base + "/births/" + month + "/" + day, { headers, signal: AbortSignal.timeout(25000) }),
        fetch(base + "/deaths/" + month + "/" + day, { headers, signal: AbortSignal.timeout(25000) }),
      ]);
      if (!eventsResponse.ok) throw new Error("Wikimedia events feed HTTP " + eventsResponse.status);
      if (!birthsResponse.ok) throw new Error("Wikimedia births feed HTTP " + birthsResponse.status);
      if (!deathsResponse.ok) throw new Error("Wikimedia deaths feed HTTP " + deathsResponse.status);

      const [eventsFeed, birthsFeed, deathsFeed] = await Promise.all([
        eventsResponse.json(), birthsResponse.json(), deathsResponse.json(),
      ]);
      const items = Array.isArray(eventsFeed.events) ? eventsFeed.events.slice(0, 30) : [];
      const births = Array.isArray(birthsFeed.births) ? birthsFeed.births.slice(0, 25) : [];
      const deaths = Array.isArray(deathsFeed.deaths) ? deathsFeed.deaths.slice(0, 25) : [];
      found = items.length;
      peopleFound = births.length + deaths.length;

      for (const item of items) {
        const text = String(item.text || "").trim();
        const eventYear = Number(item.year);
        if (!text || !Number.isFinite(eventYear)) continue;

        const key = await fingerprint(runDate + "|events|" + eventYear + "|" + text);
        const { data: existing } = await db.from("historical_events")
          .select("id").eq("discovery_key", key).maybeSingle();

        const scopeText = text.toLocaleLowerCase("tr-TR");
        const countryScope = isTurkishHistoryText(text) ? "turkiye" : "world";
        const sourceRecords = discoveryLinks(text, eventYear, countryScope === "turkiye");
        const pageTitle = Array.isArray(item.pages) ? String(item.pages[0]?.title || "").replaceAll("_", " ").trim() : "";
        if (locQueries < 2) sourceRecords.push(...await searchLibraryOfCongress(pageTitle || text, eventYear));
        if (added < 4) {
          const extendedResults = await Promise.all([
            searchInternetArchive(text, eventYear),
            searchGoogleBooks(text, eventYear),
            searchOpenLibrary(text, eventYear),
          ]);
          sourceRecords.push(...extendedResults.flat());
        }
        const sourceIds: number[] = [];
        for (const src of sourceRecords) {
          sourceIds.push(await getSource(src.institution, src.title, src.url, src.notes, src.archiveIdentifier || null));
        }

        let eventId = existing?.id ?? null;
        if (!eventId) {
          const { data: event, error: eventError } = await db.from("historical_events")
            .insert({
              event_date: runDate,
              country_scope: countryScope,
              headline: text.length > 180 ? text.slice(0, 177) + "…" : text,
              body: eventYear + " yılında: " + text + "\n\nBu olay otomatik takvim akışında keşfedilmiştir. Wikimedia kaydı tek başına kanıt değildir. İlişkili resmî arşiv ve kütüphane kataloglarında kaynak araştırması yapılmadan doğrulanmış kabul edilmez.",
              category: "Tarihî olay",
              verification_status: "pending",
              issue_id: issueId,
              is_published: false,
              is_suppressed: false,
              discovery_key: key,
            }).select("id").single();
          if (eventError) throw eventError;
          eventId = event.id;
          added++;
        }

        for (const sourceId of sourceIds) {
          const { error: linkError } = await db.from("event_sources")
            .upsert({ event_id: eventId, source_id: sourceId }, { onConflict: "event_id,source_id", ignoreDuplicates: true });
          if (linkError) throw linkError;
        }
        if (eventId && eventImageSearches < 8) {
          eventImageSearches++;
          let sourceImageFound = false;
          if (sourceIds.length) {
            const imageChecks = await Promise.all(sourceIds.slice(0,4).map(sourceId =>
              saveLicensedSourceImage(Number(eventId), Number(issueId), sourceId, text)
            ));
            sourceImageFound = imageChecks.some(Boolean);
          }
          if (!sourceImageFound) await saveCommonsEventImage(Number(eventId), Number(issueId), item);
        }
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
          const primarySource = (isTurkishPerson ? links.find(x => x.institution === "Türk Tarih Kurumu Arşivi") : null)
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

      await savePeople(births, "born");
      await savePeople(deaths, "died");

      // Her sayı için olayla eşleşen, lisansı kontrol edilmiş tek arşiv görseli bul.
      let archiveAdded = 0;
      let archiveSearched = 0;
      let archiveRelevant = 0;
      let archiveLicensed = 0;
      const { data: archiveExisting, error: archiveLookupError } = await db.from("archive_items")
        .select("id").eq("issue_id", issueId).limit(1);
      if (archiveLookupError) throw archiveLookupError;

      if (!archiveExisting?.length) {
        const normalize = (value: string) => value.normalize("NFD")
          .replace(/[\u0300-\u036f]/g, "")
          .toLocaleLowerCase("en-US")
          .replace(/[^a-z0-9]+/g, " ").trim();
        const stopWords = new Set(["this","that","with","from","after","before","when","where","which","were","their","there","into","over","under","year","date","tarih","yilinda","kabul","oldu","olan","icin","bir","the","and","for","was","are","has","have","had","its","his","her","who","what","how","not"]);
        const cleanHtml = (value: unknown) => String(value || "")
          .replace(/<[^>]*>/g, " ").replace(/&nbsp;/g, " ")
          .replace(/&#160;/g, " ").replace(/&amp;/g, "&")
          .replace(/\s+/g, " ").trim();

        for (const eventItem of items.slice(0, 18)) {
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

      await db.from("automation_runs").update({
        status: "completed",
        events_found: found,
        events_added: added,
        people_found: peopleFound,
        message: "Otomatik takvim keşfinden " + added + " yeni olay ve " + peopleAdded + " kişi kaydı. Resmî arşiv/kütüphane katalog bağlantıları iliştirildi; " + locQueries + " Library of Congress SRU katalog sorgusu çalıştırıldı; " + locCatalogRecordsRetrieved + " gerçek katalog kaydı ve katalog üstverisi alındı. Internet Archive: " + internetArchiveQueries + " sorgu / " + internetArchiveRecords + " katalog kaydı; Google Books: " + googleBooksQueries + " sorgu / " + googleBooksRecords + " kitap künyesi; Open Library: " + openLibraryQueries + " sorgu / " + openLibraryRecords + " katalog kaydı. LOC boş sonuç: " + locEmptyResults + ", HTTP/erişim hatası: " + locHttpFailures + ", geçersiz URL: " + locInvalidUrls + (locLastError ? ", son hata: " + locLastError : "") + ". Kaynak sayfasından lisanslı olay görseli: " + sourceImagesAdded + ". Wikimedia Commons lisanslı olay görseli: " + eventCommonsImagesAdded + ". Sayı arşiv görseli: " + archiveAdded + ". Katalog eşleşmeleri belge incelemesi olmadan doğrulama sayılmaz; otomatik yayın yapılmadı.",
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
        events_added: added,
        people_found: peopleFound,
        people_added: peopleAdded,
        archive_items_added: archiveAdded,
        licensed_source_images_added: sourceImagesAdded,
        event_commons_images_added: eventCommonsImagesAdded,
        issue_id: issueId,
        publication: "verification_required",
        archive_catalogs: ["Devlet Arşivleri", "Türk Tarih Kurumu", "TBMM", "Millî Kütüphane", "Library of Congress", "Europeana"],
        library_of_congress_queries: locQueries,
        library_of_congress_catalog_records_retrieved: locCatalogRecordsRetrieved,
        library_of_congress_empty_results: locEmptyResults,
        library_of_congress_http_failures: locHttpFailures,
        library_of_congress_invalid_urls: locInvalidUrls,
        library_of_congress_last_error: locLastError,
        internet_archive_queries: internetArchiveQueries,
        internet_archive_catalog_records: internetArchiveRecords,
        google_books_queries: googleBooksQueries,
        google_books_catalog_records: googleBooksRecords,
        open_library_queries: openLibraryQueries,
        open_library_catalog_records: openLibraryRecords,
      });
    } catch (error) {
      await db.from("automation_runs").update({
        status: "failed",
        events_found: found,
        events_added: added,
        people_found: peopleFound,
        message: (error instanceof Error ? error.message : String(error)),
        finished_at: new Date().toISOString(),
      }).eq("id", run.id);
      // Geçici kaynak/API hatalarında gün kaybolmasın; kuyruğa geri bırak.
      await db.from("historical_backfill_queue").update({
        status: "pending",
        finished_at: new Date().toISOString(),
        last_message: (error instanceof Error ? error.message : String(error)).slice(0, 900)
      }).eq("run_date", runDate).eq("status", "sent");
      throw error;
    }
  } catch (error) {
    return json({ error: (error instanceof Error ? error.message : String(error)) }, 500);
  }
});