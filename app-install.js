(() => {
  const isStandalone = window.matchMedia("(display-mode: standalone)").matches || window.navigator.standalone === true;
  if (isStandalone || localStorage.getItem("tb-install-dismissed") === "yes") return;

  let deferredPrompt = null;
  const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent) && !window.MSStream;

  const showBanner = () => {
    if (document.getElementById("tb-install-banner")) return;
    const banner = document.createElement("aside");
    banner.id = "tb-install-banner";
    banner.className = "tb-install-banner";
    banner.setAttribute("aria-label", "Uygulamayı ana ekrana ekle");
    banner.innerHTML = `
      <div class="tb-install-copy">
        <span class="tb-install-kicker">DİJİTAL GAZETENİZ</span>
        <strong>Her gün bir sayfa tarih.</strong>
        <span class="tb-install-hint">${isIOS ? "Paylaş düğmesine dokunup “Ana Ekrana Ekle”yi seçin." : "Tarihte Bugün’ü ana ekranınıza ekleyin."}</span>
      </div>
      <div class="tb-install-actions">
        <button type="button" class="tb-install-action" id="tb-install-action">${isIOS ? "Nasıl?" : "Yükle"}</button>
        <button type="button" class="tb-install-close" id="tb-install-close" aria-label="Kapat">×</button>
      </div>`;
    document.body.appendChild(banner);

    document.getElementById("tb-install-close").addEventListener("click", () => {
      localStorage.setItem("tb-install-dismissed", "yes");
      banner.remove();
    });
    document.getElementById("tb-install-action").addEventListener("click", async () => {
      if (isIOS) {
        banner.querySelector(".tb-install-hint").textContent = "Safari alt menüsündeki Paylaş simgesi → Daha Fazla → Ana Ekrana Ekle.";
      } else if (deferredPrompt) {
        deferredPrompt.prompt();
        await deferredPrompt.userChoice;
        deferredPrompt = null;
        banner.remove();
      } else {
        banner.querySelector(".tb-install-hint").textContent = "Tarayıcı menüsünü açıp “Uygulamayı yükle” veya “Ana ekrana ekle” seçeneğini kullanın.";
      }
    });
  };

  window.addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault();
    deferredPrompt = event;
    showBanner();
  });
  window.addEventListener("appinstalled", () => {
    document.getElementById("tb-install-banner")?.remove();
  });
  if (isIOS) window.addEventListener("load", () => setTimeout(showBanner, 1400), { once: true });
})();