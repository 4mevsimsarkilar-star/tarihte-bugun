(() => {
  const base = "https://tarihtebugun.online/";
  const params = new URLSearchParams(location.search);
  const date = params.get("date");
  const datePattern = /^\d{4}-\d{2}-\d{2}$/;
  const parsed = datePattern.test(date || "") ? new Date(date + "T12:00:00") : null;
  const valid = !!parsed && !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === date;
  const istanbulToday = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Istanbul",
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).format(new Date());
  const isTodayCopy = valid && date === istanbulToday;

  // The home page is the canonical edition for today's issue.
  const canonicalUrl = valid && !isTodayCopy ? base + "?date=" + date : base;
  let title = "Tarihte Bugün — Zamanın Hafızası";
  let description = "Türkiye ve dünya tarihinde bugün yaşanan olaylar, tarihe iz bırakan kişiler ve arşiv kaynaklarına dayalı tarihî kayıtlar.";

  if (valid && !isTodayCopy) {
    const day = parsed.getDate();
    const month = new Intl.DateTimeFormat("tr-TR", { month: "long" }).format(parsed);
    const year = parsed.getFullYear();
    const label = day + " " + month + " " + year;
    title = label + " tarihinde yaşananlar | Tarihte Bugün";
    description = label + " tarihinde Türkiye ve dünya tarihinde yaşanan olaylar, tarihe iz bırakan kişiler ve kaynaklarıyla tarihî kayıtlar.";
  }

  document.title = title;
  const setMeta = (attribute, key, value) => {
    const selector = 'meta[' + attribute + '="' + key + '"]';
    let node = document.querySelector(selector);
    if (!node) {
      node = document.createElement("meta");
      node.setAttribute(attribute, key);
      document.head.append(node);
    }
    node.content = value;
  };
  let canonical = document.querySelector('link[rel="canonical"]');
  if (!canonical) {
    canonical = document.createElement("link");
    canonical.rel = "canonical";
    document.head.append(canonical);
  }
  canonical.href = canonicalUrl;

  setMeta("name", "description", description);
  setMeta("property", "og:url", canonicalUrl);
  setMeta("property", "og:title", title);
  setMeta("property", "og:description", description);
  setMeta("name", "twitter:title", title);
  setMeta("name", "twitter:description", description);
})();