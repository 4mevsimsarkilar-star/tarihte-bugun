(() => {
  const base = "https://4mevsimsarkilar-star.github.io/tarihte-bugun/";
  const date = new URLSearchParams(location.search).get("date");
  const valid = /^\\d{4}-\\d{2}-\\d{2}$/.test(date || "");
  let canonical = document.querySelector('link[rel="canonical"]');
  if (!canonical) { canonical = document.createElement("link"); canonical.rel = "canonical"; document.head.append(canonical); }
  canonical.href = valid ? base + "?date=" + date : base;
  if (!valid) { document.title = "Tarihte Bugün — Zamanın Hafızası"; return; }
  const [y,m,d] = date.split("-").map(Number);
  const month = new Intl.DateTimeFormat("tr-TR", {month:"long"}).format(new Date(y,m-1,d));
  const label = d + " " + month + " " + y;
  document.title = label + " tarihinde yaşananlar | Tarihte Bugün";
  const description = document.querySelector('meta[name="description"]');
  if (description) description.content = label + " tarihinde Türkiye ve dünya tarihinde yaşanan olaylar, tarihe iz bırakan kişiler ve kaynaklarıyla tarihî kayıtlar.";
})();