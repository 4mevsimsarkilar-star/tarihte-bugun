# Tarihte Bugün

**Zamanın Hafızası, Tarihin Tanıklığı**

Bu depo, Tarihte Bugün dijital tarih gazetesinin ilk arayüz taslağını içerir.

## Dosyalar
- `index.html` — ana sayfa
- `styles.css` — gazete görünümü ve mobil uyum
- `script.js` — tarih başlığı ve çalışan arşiv takvimi

## GitHub Pages ile yayınlama
1. Bu dosyaları GitHub deposunun ana dizinine yükleyin.
2. Depoda **Settings → Pages** bölümünü açın.
3. **Deploy from a branch** seçin.
4. Branch olarak `main`, klasör olarak `/ (root)` seçip kaydedin.
5. GitHub Pages adresi oluştuğunda site yayınlanır.

## Önemli
Bu ilk sürüm bir ön yüz prototipidir. Tarihî olaylar, görseller ve güncel manşet için doğrulanmış kaynaklardan beslenen içerik altyapısı henüz bağlı değildir. Takvim arayüzü çalışır; seçilen tarihler için gerçek arşiv kayıtları henüz yoktur. Okur formu, üyelik, ödeme, yönetici paneli ve otomatik yayın bu sürümde etkin değildir.


## Mobil PWA — ortak veri altyapısı
Mobil dal, ana sitenin mevcut `script.js` dosyasını ve Supabase bağlantısını kullanır. Ayrı veritabanı oluşturulmaz. Tarihî olaylar, kişiler, günlük içerik, arşiv ve onaylı okur gönderileri mevcut tablolardan okunur. Wikimedia Commons görselleri ve Padişahlar Atlası CSV kaynağı için mevcut bağlantılar korunur. Kaynak ve doğrulama etiketleri korunmalıdır.

Yukarıdaki ilk prototip notu tarihsel açıklamadır; güncel kodda veri bağlantıları bulunmaktadır. Canlı veri erişimi, yayın yetkileri (RLS), tarih seçimi, güncelleme senkronizasyonu ve mobil cihaz davranışı yayın öncesinde test edilmelidir. Çevrimdışı uygulama kabuğu, çevrimdışı tarihî veri erişimi anlamına gelmez.


## Initial release: language and cost policy

- Turkish and English only; Turkish remains the authoritative source edition.
- Prefer reusable translations prepared once per unique published text, rather than per reader. Preserve source links and original records.
- Keep translation storage separate from the existing newspaper database.
- Use free tiers where eligible; no paid upgrades without owner approval. Verify provider quotas and commercial-use eligibility before release.
- Before public release, implement durable shared caching, a global translation budget and graceful Turkish fallback when translation is unavailable. Current per-instance safeguards are not a global budget.
- Never send credentials or private form input to the translation provider.
- Keep all development on mobile-pwa until explicit merge approval.
