(() => {
  const base = "https://tarihtebugun.online/";
  const params = new URLSearchParams(location.search);
  const date = params.get("date");
  const datePattern = /^\\d{4}-\\d{2}-\\d{2}$/;
  const parsed = datePattern.test(date || "") ? new Date(date + "T12:00:00") : null;
  const valid = !!parsed && !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === date;

  const canonicalUrl = valid ? base + "?date=" + date : base;
  let canonical = document.querySelector('link[rel="canonical"]');
  if (!canonical) {
    canonical = document.createElement("link");
    canonical.rel = "canonical";
    document.head.append(canonical);
  }
  canonical.href = canonicalUrl;

  let title = "Tarihte Bugün — Zamanın Hafızası";
  let description = "Tarihte Bugün — Zamanın Hafızası, Tarihin Tanıklığı. Türkiye ve dünya tarihinden bugüne düşen notlar.";

  if (valid) {
    const day = parsed.getDate();
    const month = new Intl.DateTimeFormat("tr-TR", { month: "long" }).format(parsed);
    const year = parsed.getFullYear();
    const label = day + " " + month + " " + year;
    title = label + " tarihinde yaşananlar | Tarihte Bugün";
    description = label + " tarihinde Türkiye ve dünya tarihinde yaşanan olaylar, tarihe iz bırakan kişiler ve kaynaklarıyla tarihî kayıtlar.";
  }

  document.title = title;
  const setMeta = (selector, value) => {
    let node = document.querySelector(selector);
    if (!node) {
      node = document.createElement("meta");
      const match = selector.match(/\\[(name|property)="([^"]+)"\\]/);
      if (match) node.setAttribute(match[1], match[2]);
      document.head.append(node);
    }
    node.content = value;
  };
  setMeta('meta[name="description"]', description);
  setMeta('meta[property="og:url"]', canonicalUrl);
  setMeta('meta[property="og:title"]', title);
  setMeta('meta[property="og:description"]', description);
  setMeta('meta[name="twitter:title"]', title);
  setMeta('meta[name="twitter:description"]', description);
})();