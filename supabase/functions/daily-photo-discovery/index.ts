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
  const value = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return `${value.year}-${value.month}-${value.day}`;
}

function addDays(date: string, days: number) {
  const [year, month, day] = date.split("-").map(Number);
  const value = new Date(Date.UTC(year, month - 1, day + days));
  return value.toISOString().slice(0, 10);
}

function cleanHtml(value: unknown) {
  return String(value || "")
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;|&#160;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&#39;|&#039;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/\s+/g, " ")
    .trim();
}

function normalize(value: string) {
  return value.normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/ı/g, "i")
    .toLocaleLowerCase("en-US");
}

const museumSource = "https://www.ktb.gov.tr/EN-117581/ankara-art-and-sculpture-museum-directorate.html";
const commonsAgent = "TarihteBugun/1.0 (daily museum artwork selection; contact: 4mevsimsarkilar@gmail.com)";

// The work names and artists come from the Ankara State Painting and Sculpture Museum
// collection catalogue. Commons categories are artwork-specific, not broad image searches.
const works = [
  { artist: "Halil Paşa", title: "Boğaz", category: "Category:Boğaz by Halil Paşa" },
  { artist: "Mehmet Ali Laga", title: "Bursa'da Uludağ", category: "Category:Bursa'da Uludağ by Mehmet Ali Laga" },
  { artist: "Şevket Dağ", title: "Cami İçi", category: "Category:Cami İçi by Şevket Dağ" },
  { artist: "Ali Sami Yetik", title: "Dağda Kağnı", category: "Category:Dağda Kağnı by Ali Sami Yetik" },
  { artist: "Abdülmecid Efendi", title: "Haremde Goethe", category: "Category:Haremde Goethe by Abdülmecid II" },
  { artist: "Hüseyin Avni Lifij", title: "Karagün", category: "Category:Karagün by Hüseyin Avni Lifij" },
  { artist: "Hüseyin Karagümrük", title: "Kariye Camii", category: "Category:Kariye Camii by Hüseyin Karagümrük" },
  { artist: "Ali Sami Yetik", title: "Manzara", category: "Category:Landscape by Ali Sami Yetik" },
  { artist: "Nazmi Ziya Güran", title: "Manzara", category: "Category:Landscape by Nazmi Ziya Güran" },
  { artist: "Şeker Ahmed Paşa", title: "Manzara", category: "Category:Landscape by Şeker Ahmed Pasha" },
  { artist: "Namık İsmail", title: "Mehtapta Cami", category: "Category:Mehtapta Cami by Namık İsmail" },
  { artist: "Namık İsmail", title: "Mehtapta Yalılar", category: "Category:Mehtapta Yalılar by Namık İsmail" },
  { artist: "Müfide Kadri", title: "Mesirede Ud Çalan Kadınlar", category: "Category:Mesirede Ud Çalan Kadınlar by Müfide Kadri" },
  { artist: "Osman Hamdi Bey", title: "Naile Hanım", category: "Category:Naile Hanım by Osman Hamdi Bey (1886)" },
  { artist: "Ali Cemal Benim", title: "Nöbetçi", category: "Category:Nöbetçi by Ali Cemal Benim" },
  { artist: "Süleyman Seyyid", title: "Portakal", category: "Category:Orange by Süleyman Seyyid" },
  { artist: "Hoca Ali Rıza", title: "Paysage", category: "Category:Paysage by Hoca Ali Rıza" },
  { artist: "Osman Hamdi Bey", title: "Silah Taciri", category: "Category:Silah Taciri by Osman Hamdi Bey" },
  { artist: "Şevket Dağ", title: "Sokakta Satıcı", category: "Category:Sokakta Satıcı by Şevket Dağ" },
  { artist: "Şeker Ahmed Paşa", title: "Natürmort", category: "Category:Still-life by Şeker Ahmed Pasha" },
  { artist: "Nazmi Ziya Güran", title: "Tophane Nusretiye Camii", category: "Category:Tophane Nusretiye Cami by Nazmi Ziya Güran" },
  { artist: "Tahsin Siret", title: "Tophane'de Cumhuriyet Vapuru", category: "Category:Tophane'de Cumhuriyet Vapuru by Tahsin Siret" },
  { artist: "Nihat Kürkçüoğlu", title: "Urfa Kalesi'nden", category: "Category:Urfa Kalesi’nden by Nihat Kürkçüoğlu" },
  { artist: "Namık İsmail", title: "Tifüs", category: "Category:Tifüs by Namık İsmail" },
  { artist: "Bedri Kulları", title: "Alman Çeşmesi", category: "Category:Alman Çeşmesi by Bedri Kulları" },
];

const allowedLicense = /^(public domain|pdm|cc0|cc by(?:-sa)?(?:\s|$))/i;
const acceptedMime = new Set(["image/jpeg", "image/png", "image/webp"]);

async function imageIsReachable(url: string): Promise<boolean> {
  if (!url.startsWith("https://")) return false;
  const headers = { "User-Agent": commonsAgent, "Accept": "image/avif,image/webp,image/apng,image/*,*/*;q=0.8" };
  try {
    const head = await fetch(url, {
      method: "HEAD",
      headers,
      redirect: "follow",
      signal: AbortSignal.timeout(9000),
    });
    const type = (head.headers.get("content-type") || "").toLowerCase();
    if (head.ok && type.startsWith("image/")) return true;
    // HEAD may be refused by a CDN; always try a lightweight GET before rejecting.
  } catch (_) {
    // Some file hosts reject HEAD; retry with a one-byte ranged request.
  }
  try {
    const response = await fetch(url, {
      method: "GET",
      headers: { ...headers, "Range": "bytes=0-0" },
      redirect: "follow",
      signal: AbortSignal.timeout(9000),
    });
    const type = (response.headers.get("content-type") || "").toLowerCase();
    const ok = response.ok && type.startsWith("image/");
    try { await response.body?.cancel(); } catch (_) {}
    return ok;
  } catch (_) {
    return false;
  }
}

async function getCategoryFiles(category: string) {
  const api = "https://commons.wikimedia.org/w/api.php";
  const membersUrl = api + "?action=query&list=categorymembers" +
    "&cmtitle=" + encodeURIComponent(category) +
    "&cmtype=file&cmnamespace=6&cmlimit=30&format=json&origin=*";
  const headers = {
    "Accept": "application/json",
    "User-Agent": commonsAgent,
  };
  const membersResponse = await fetch(membersUrl, {
    headers,
    signal: AbortSignal.timeout(12000),
  });
  if (!membersResponse.ok) throw new Error("Commons category HTTP " + membersResponse.status);
  const membersData = await membersResponse.json();
  const titles = (membersData.query?.categorymembers || [])
    .map((item: any) => String(item.title || ""))
    .filter((title: string) => title.startsWith("File:"));
  if (!titles.length) return [];

  const infoUrl = api + "?action=query&titles=" + encodeURIComponent(titles.join("|")) +
    "&prop=imageinfo&iiprop=url%7Csize%7Cextmetadata%7Cmime&iiurlwidth=1400&format=json&origin=*";
  const infoResponse = await fetch(infoUrl, {
    headers,
    signal: AbortSignal.timeout(12000),
  });
  if (!infoResponse.ok) throw new Error("Commons file metadata HTTP " + infoResponse.status);
  const infoData = await infoResponse.json();
  return Object.values(infoData.query?.pages || {}) as any[];
}

async function choosePhoto(date: string, usedUrls: Set<string>) {
  const [year, month, day] = date.split("-").map(Number);
  const dayNumber = Math.floor(Date.UTC(year, month - 1, day) / 86400000);
  const start = ((dayNumber % works.length) + works.length) % works.length;
  const batchSize = 5;
  const diagnostics = { categoriesChecked: 0, categoriesWithFiles: 0, pages: 0, noImageInfo: 0, badMime: 0, smallImages: 0, badLicense: 0, invalidUrls: 0, duplicates: 0, unreachable: 0, apiErrors: [] as string[] };

  for (let offset = 0; offset < works.length; offset += batchSize) {
    const batch = Array.from({ length: Math.min(batchSize, works.length - offset) }, (_, index) =>
      ({ work: works[(start + offset + index) % works.length], step: offset + index }));

    const results = await Promise.all(batch.map(async (entry) => {
      try {
        return { ...entry, pages: await getCategoryFiles(entry.work.category), error: "" };
      } catch (error) {
        return { ...entry, pages: [], error: error instanceof Error ? error.message : String(error) };
      }
    }));

    for (const result of results.sort((a, b) => a.step - b.step)) {
      diagnostics.categoriesChecked++;
      diagnostics.pages += result.pages.length;
      if (result.pages.length) diagnostics.categoriesWithFiles++;
      if (result.error) diagnostics.apiErrors.push(result.work.category + ": " + result.error);
      for (const page of result.pages) {
        const info = Array.isArray(page.imageinfo) ? page.imageinfo[0] : null;
        if (!info) { diagnostics.noImageInfo++; continue; }
        const mime = String(info.mime || "").toLowerCase();
        if (!acceptedMime.has(mime)) { diagnostics.badMime++; continue; }
        if (Number(info.width || 0) < 450 || Number(info.height || 0) < 300) { diagnostics.smallImages++; continue; }

        const meta = info.extmetadata || {};
        const license = cleanHtml(meta.LicenseShortName?.value || meta.UsageTerms?.value || "");
        if (!allowedLicense.test(license)) { diagnostics.badLicense++; continue; }

        const mediaUrl = String(info.thumburl || info.url || "");
        const sourceUrl = String(info.descriptionurl || "");
        if (!mediaUrl.startsWith("https://") || !sourceUrl.startsWith("https://")) { diagnostics.invalidUrls++; continue; }
        if (usedUrls.has(mediaUrl) || usedUrls.has(sourceUrl)) { diagnostics.duplicates++; continue; }

        if (!await imageIsReachable(mediaUrl)) { diagnostics.unreachable++; continue; }

        const photographer = cleanHtml(meta.Credit?.value || meta.Artist?.value || "");
        const credit = result.work.artist + " • " + license +
          (photographer && normalize(photographer) !== normalize(result.work.artist)
            ? " • Görsel katkısı: " + photographer.slice(0, 180)
            : "");

        return {
          title: result.work.artist + " — " + result.work.title,
          artist: result.work.artist,
          workTitle: result.work.title,
          body: result.work.title + ", " + result.work.artist +
            " tarafından yapılmış ve Ankara Devlet Resim ve Heykel Müzesi koleksiyonunda yer alan bir eserdir.",
          extra_text: credit.slice(0, 4000),
          source_url: sourceUrl,
          media_url: mediaUrl,
          license,
          category: result.work.category,
          museum_source_url: museumSource,
          file_title: String(page.title || "").replace(/^File:/, ""),
        };
      }
    }
  }
  throw new Error("Yeni görsel bulunamadı; eski kayıt korundu. Tanılama: " + JSON.stringify(diagnostics));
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
      .from("automation_control")
      .select("cron_secret")
      .eq("singleton", true)
      .single();
    if (controlError || !control?.cron_secret) throw new Error("Automation control is not configured.");

    if (typeof payload.cron_secret !== "string" || payload.cron_secret !== control.cron_secret) {
      return json({ error: "Unauthorized" }, 401);
    }

    const today = istanbulDate();
    const requestedDate = /^\d{4}-\d{2}-\d{2}$/.test(payload.date || "") ? payload.date : today;
    if (requestedDate !== today && requestedDate !== addDays(today, 1)) {
      return json({ error: "Only today's or tomorrow's Istanbul date is allowed." }, 400);
    }

    const { data: existing, error: existingError } = await db.from("daily_content")
      .select("id,content_date,title,body,extra_text,source_url,media_url,status,is_suppressed,sort_order")
      .eq("content_date", requestedDate)
      .eq("section_key", "photo")
      .maybeSingle();
    if (existingError) throw existingError;

    if (existing && (existing.status !== "published" || existing.is_suppressed)) {
      return json({
        ok: true,
        skipped: true,
        reason: "An administrator has intentionally hidden or archived today's photo record.",
        date: requestedDate,
      });
    }

    if (existing?.media_url && await imageIsReachable(existing.media_url)) {
      return json({
        ok: true,
        alreadyReady: true,
        date: requestedDate,
        title: existing.title,
        media_url: existing.media_url,
        source_url: existing.source_url,
      });
    }

    const previous = await db.from("daily_content")
      .select("media_url,source_url")
      .eq("section_key", "photo")
      .eq("status", "published")
      .eq("is_suppressed", false)
      .lt("content_date", requestedDate)
      .order("content_date", { ascending: false })
      .limit(500);
    if (previous.error) throw previous.error;

    const usedUrls = new Set<string>();
    for (const row of previous.data || []) {
      if (row.media_url) usedUrls.add(String(row.media_url));
      if (row.source_url) usedUrls.add(String(row.source_url));
    }

    const selected = await choosePhoto(requestedDate, usedUrls);
    const row = {
      content_date: requestedDate,
      section_key: "photo",
      title: selected.title,
      body: selected.body,
      extra_text: selected.extra_text,
      source_url: selected.source_url,
      media_url: selected.media_url,
      sort_order: Number(existing?.sort_order ?? 12),
      status: "published",
      is_suppressed: false,
      updated_at: new Date().toISOString(),
    };

    const saved = existing
      ? await db.from("daily_content").update(row).eq("id", existing.id).select("id,content_date,title,source_url,media_url,status").single()
      : await db.from("daily_content").insert(row).select("id,content_date,title,source_url,media_url,status").single();

    if (saved.error) throw saved.error;
    return json({
      ok: true,
      created: !existing,
      updated: Boolean(existing),
      date: requestedDate,
      photo: saved.data,
      artist: selected.artist,
      work: selected.workTitle,
      license: selected.license,
      category: selected.category,
      museum_source: selected.museum_source_url,
      file_title: selected.file_title,
      previousPhotosChecked: previous.data?.length || 0,
    });
  } catch (error) {
    console.error("daily photo discovery failed:", error);
    return json({ ok: false, error: error instanceof Error ? error.message : String(error) }, 500);
  }
});
