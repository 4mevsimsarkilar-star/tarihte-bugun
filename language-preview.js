(() => {
  "use strict";
  const translations = new Map(Object.entries({
    "Kaynaklar":"Sources","Paylaş":"Share","BU TARİHİ PAYLAŞ":"SHARE THIS DATE","Otomatik akışa dön":"Resume automatic scrolling","KAYNAĞI DOĞRULANDI":"SOURCE VERIFIED","OTOMATİK KAYIT • DOĞRULAMA BEKLİYOR":"AUTOMATED RECORD • AWAITING VERIFICATION","Anadolu’nun ve Türkiye’nin tarihinden aynı güne düşen kayıtlar.":"Records from the history of Anatolia and Türkiye on this day.","Dünya tarihinin farklı coğrafyalarından aynı günün tanıklıkları.":"Accounts from around the world on this day in history.","HAFIZANIN SAYFALARI":"PAGES OF MEMORY","İLK SAYI • DİJİTAL ARŞİV":"FIRST EDITION • DIGITAL ARCHIVE",
    "TARİHİN HER GÜNÜNDE BİR İZ VARDIR":"EVERY DAY IN HISTORY LEAVES A TRACE",
    "Zamanın Hafızası, Tarihin Tanıklığı":"Memory of Time, Witness to History",
    "Türkiye’den ve dünyadan tarih":"History from Türkiye and around the world",
    "DİJİTAL TARİH GAZETESİ":"DIGITAL HISTORY NEWSPAPER",
    "Ana Sayfa":"Home","Türkiye’de Bugün":"Today in Türkiye","Dünyada Bugün":"Today in the World",
    "Tarihe İz Bırakanlar":"People Who Made History","Mürekkebin İzinde":"In the Footsteps of Ink",
    "Üye Girişi":"Sign in","Namaz Vakitleri":"Prayer Times","✦ TARİH SEÇ ✦":"✦ SELECT DATE ✦",
    "BUGÜNÜN TARİH SAYFASI":"TODAY'S HISTORY PAGE","Güzel Türkçemiz":"Our Beautiful Turkish Language",
    "DİLİMİZİN ZENGİNLİĞİ":"THE RICHNESS OF OUR LANGUAGE","Günün Sözü":"Quote of the Day",
    "Günün Şiiri":"Poem of the Day","Şiir":"Poetry","Yemek Tarifi":"Recipe","Günün Fıkrası":"Joke of the Day",
    "Günün Bilmecesi":"Riddle of the Day","Cevabı göster":"Show answer","Tarihten İlginç Bilgiler":"Interesting Historical Facts",
    "Günün Atasözü":"Proverb of the Day","Bugün Keşfedelim":"Discover Today","Günün Müzik Eseri":"Music of the Day",
    "Günün Fotoğrafı":"Photo of the Day","Bugün Doğan Çocuklara İsimler":"Names for Children Born Today",
    "♡ Kız İsimleri":"♡ Girls' Names","♢ Erkek İsimleri":"♢ Boys' Names","Yaklaşan Özel Günler":"Upcoming Special Days",
    "Yayın ilkeleri":"Editorial Principles","Okur köşesi":"Readers' Corner","LİSTEYİ AÇ":"OPEN LIST",
    "BUGÜN DOĞANLAR":"BORN ON THIS DAY","VEFAT EDENLER":"DIED ON THIS DAY",
    "Yükleniyor…":"Loading…","Tarihî kayıtlar yükleniyor…":"Loading historical records…"
  }));
  const reverse = new Map(Array.from(translations, ([tr,en]) => [en,tr]));
  const scope = ".topline,.masthead,.main-nav,.edition-line,.daily-culture,.people-section,.reader-intro,.principles,footer,.special-days-dialog,#data-status,.section-head,.section-deck,.event-sources-toggle,.news-resume,.share-trigger";
  let saved; try { saved = localStorage.getItem("tb-language"); } catch {}
  let lang = saved === "tr" || saved === "en" ? saved : (/^tr(?:-|$)/i.test(navigator.language || "") ? "tr" : "en");
  const select = document.createElement("select");
  select.setAttribute("aria-label","Language / Dil");
  select.style.cssText="font:inherit;color:inherit;background:#eee3c9;border:1px solid #9b8764;padding:4px;max-width:100%";
  for (const [value,label] of [["tr","Türkçe"],["en","English"]]) { const option=document.createElement("option");option.value=value;option.textContent=label;select.append(option); }
  const note=document.createElement("p");note.style.cssText="font-size:12px;text-align:center;margin:6px;color:inherit";note.textContent="English interface preview — historical content remains in Turkish.";
  document.querySelector(".main-nav").append(select);
  document.querySelector(".main-nav").after(note);
  function apply() {
    const map=lang==="en"?translations:reverse;
    document.documentElement.lang="tr";
    select.value=lang;note.hidden=lang!=="en";
    for(const root of document.querySelectorAll(scope)){
      const walker=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);
      let node;while((node=walker.nextNode())){
        if(node.parentElement.closest("select,script,style,[id^=daily-]"))continue;
        const value=node.nodeValue.trim();if(map.has(value))node.nodeValue=node.nodeValue.replace(value,map.get(value));
      }
    }
  }
  select.addEventListener("change",()=>{lang=select.value;try{localStorage.setItem("tb-language",lang);}catch{}apply();});
  const observer=new MutationObserver(()=>{observer.disconnect();apply();observer.observe(document.body,{childList:true,subtree:true,characterData:true});});
  apply();observer.observe(document.body,{childList:true,subtree:true,characterData:true});
})();