const now = new Date();
const monthNames = ["Ocak","Şubat","Mart","Nisan","Mayıs","Haziran","Temmuz","Ağustos","Eylül","Ekim","Kasım","Aralık"];
const weekdays = ["Pazar","Pazartesi","Salı","Çarşamba","Perşembe","Cuma","Cumartesi"];
const fmt = new Intl.DateTimeFormat("tr-TR",{day:"numeric",month:"long",year:"numeric"});
document.getElementById("year").textContent = now.getFullYear();

const istanbulToday = new Intl.DateTimeFormat("en-CA",{timeZone:"Europe/Istanbul",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date());
const dateCounter = document.getElementById("date-counter");
const calendarPanel = document.getElementById("history-calendar");
const calendarDays = document.getElementById("calendar-days");
const calendarMonth = document.getElementById("calendar-month");
const calendarTypeButton = document.getElementById("calendar-type-button");
const calendarTypeMenu = document.getElementById("calendar-type-menu");
const requestedDate = new URLSearchParams(window.location.search).get("date");
let selectedHistoryDate = /^\d{4}-\d{2}-\d{2}$/.test(requestedDate||"") ? requestedDate : istanbulToday;
const requestedCalendarType = new URLSearchParams(window.location.search).get("calendar");
let selectedCalendarType = ["miladi","hicri","rumi"].includes(requestedCalendarType) ? requestedCalendarType : "miladi";
let calendarCursor = new Date(selectedHistoryDate+"T12:00:00");
const calendarTypeLabels = {miladi:"Miladi",hicri:"Hicri",rumi:"Rumi"};
const hijriFormatter = (() => {
 try { return new Intl.DateTimeFormat("tr-TR-u-ca-islamic-umalqura",{day:"numeric",month:"long",year:"numeric"}); }
 catch { return new Intl.DateTimeFormat("tr-TR-u-ca-islamic",{day:"numeric",month:"long",year:"numeric"}); }
})();
const rumiMonthNames = ["Mart","Nisan","Mayıs","Haziran","Temmuz","Ağustos","Eylül","Teşrin-i Evvel","Teşrin-i Sani","Kanun-ı Evvel","Kanun-ı Sani","Şubat"];
function isoLocalDate(date){return date.getFullYear()+"-"+String(date.getMonth()+1).padStart(2,"0")+"-"+String(date.getDate()).padStart(2,"0");}
function addCalendarDays(date,days){const result=new Date(date.getFullYear(),date.getMonth(),date.getDate(),12);result.setDate(result.getDate()+days);return result;}
function hijriDateParts(date){
 const parts={};hijriFormatter.formatToParts(date).forEach(part=>{if(part.type!=="literal"&&part.type!=="era")parts[part.type]=part.value;});
 return {day:Number(parts.day),month:parts.month,year:Number(parts.year),key:String(parts.year)+"|"+parts.month};
}
function gregorianToJulianParts(date){
 const month=date.getMonth()+1,day=date.getDate();
 const a=Math.floor((14-month)/12),y=date.getFullYear()+4800-a,m=month+12*a-3;
 const jdn=day+Math.floor((153*m+2)/5)+365*y+Math.floor(y/4)-Math.floor(y/100)+Math.floor(y/400)-32045;
 const b=jdn+32082,c=Math.floor((4*b+3)/1461),d=b-Math.floor(1461*c/4),e=Math.floor((5*d+2)/153);
 return {day:d-Math.floor((153*e+2)/5)+1,month:e+3-12*Math.floor(e/10),year:c-4800+Math.floor(e/10)};
}
function rumiDateParts(date){
 const selectedDate=new Date(date.getFullYear(),date.getMonth(),date.getDate(),12);
 const reformDate=new Date(1917,2,1,12);
 const beforeReform=selectedDate<reformDate;
 const base=beforeReform
  ? gregorianToJulianParts(date)
  : {day:date.getDate(),month:date.getMonth()+1,year:date.getFullYear()};
 const monthIndex=(base.month+9)%12;
 const year=beforeReform
  ? base.year-(base.month>=3?584:585)
  : base.year-584;
 return {day:base.day,month:rumiMonthNames[monthIndex],monthIndex,year,key:String(year)+"|"+monthIndex};
}
function calendarDateParts(date,type=selectedCalendarType){
 if(type==="hicri")return hijriDateParts(date);
 if(type==="rumi")return rumiDateParts(date);
 return {day:date.getDate(),month:monthNames[date.getMonth()],monthIndex:date.getMonth(),year:date.getFullYear(),key:String(date.getFullYear())+"|"+date.getMonth()};
}
function formatCalendarDate(date,type=selectedCalendarType){
 const parts=calendarDateParts(date,type);
 return parts.day+" "+parts.month+" "+parts.year;
}
function renderDateDisplay(value){
 const date=new Date(value+"T12:00:00");
 if(Number.isNaN(date.getTime()))return;
 const display=formatCalendarDate(date,selectedCalendarType);
 const weekday=weekdays[date.getDay()];
 const todayLabel=document.getElementById("today-label");
 const dateLong=document.getElementById("date-long");
 const editionDate=document.getElementById("edition-date");
 if(todayLabel)todayLabel.textContent=display.toLocaleUpperCase("tr-TR")+" • "+weekday.toLocaleUpperCase("tr-TR");
 if(dateLong)dateLong.textContent=display;
 if(editionDate)editionDate.textContent=display.toLocaleUpperCase("tr-TR");
 const witnessDate=document.getElementById("witness-date");
 if(witnessDate){
  const witnessGregorianDate=witnessDate.dataset.gregorianDate||value;
  const witnessDateObject=new Date(witnessGregorianDate+"T12:00:00");
  witnessDate.textContent="GAZETE YAYIN TARİHİ • "+formatCalendarDate(witnessDateObject,selectedCalendarType);
 }
 if(dateCounter){
  dateCounter.textContent="✦ "+display.toLocaleUpperCase("tr-TR")+" ▾";
  dateCounter.setAttribute("aria-label",calendarTypeLabels[selectedCalendarType]+": "+display+". Takvimden tarih seç.");
 }
}
function syncCalendarTypeControl(){
 if(calendarTypeButton)calendarTypeButton.textContent=calendarTypeLabels[selectedCalendarType].toLocaleUpperCase("tr-TR")+" ▾";
 calendarTypeMenu?.querySelectorAll("[data-calendar-type]").forEach(button=>{
  const active=button.dataset.calendarType===selectedCalendarType;
  button.classList.toggle("active",active);
  button.setAttribute("aria-pressed",String(active));
 });
}
function setCalendarType(type){
 if(!["miladi","hicri","rumi"].includes(type))return;
 selectedCalendarType=type;
 const url=new URL(window.location.href);
 if(type==="miladi")url.searchParams.delete("calendar");
 else url.searchParams.set("calendar",type);
 history.replaceState(null,"",url.pathname+url.search+url.hash);
 syncCalendarTypeControl();
 renderDateDisplay(selectedHistoryDate);
 if(calendarPanel&&!calendarPanel.hidden)renderHistoryCalendar();
}
function updateDateCounter(value){
 if(!value)return; selectedHistoryDate=value;
 const shareUrl=new URL(window.location.href);shareUrl.searchParams.set("date",value);
 if(selectedCalendarType==="miladi")shareUrl.searchParams.delete("calendar");
 else shareUrl.searchParams.set("calendar",selectedCalendarType);
 history.replaceState(null,"",shareUrl.pathname+shareUrl.search+shareUrl.hash);
 renderEditionShare();
 renderDateDisplay(value);
}
function pageShareUrl(anchor=""){const u=new URL(window.location.href);u.searchParams.set("date",selectedHistoryDate);if(selectedCalendarType==="miladi")u.searchParams.delete("calendar");else u.searchParams.set("calendar",selectedCalendarType);u.hash=anchor;return u.toString();}
function cleanShareText(value=""){
 const text=String(value||"");
 const markers=["Bu olay otomatik takvim akışında keşfedilmiştir.","Bu kayıt otomatik tarih akışından keşfedilmiştir."];
 const positions=markers.map(marker=>text.toLocaleLowerCase("tr-TR").indexOf(marker.toLocaleLowerCase("tr-TR"))).filter(index=>index>=0);
 return (positions.length?text.slice(0,Math.min(...positions)):text).trim();
}
async function copyShareText(value){
 try{if(navigator.clipboard?.writeText){await navigator.clipboard.writeText(value);return true;}}catch{}
 const input=document.createElement("textarea");input.value=value;input.setAttribute("readonly","");input.style.position="fixed";input.style.opacity="0";document.body.append(input);input.select();
 let copied=false;try{copied=document.execCommand("copy");}catch{}input.remove();return copied;
}
function makeShareTools(title,description="",anchor=""){
 const wrap=document.createElement("div");wrap.className="share-actions share-dropdown";
 const trigger=document.createElement("button");trigger.type="button";trigger.className="share-link share-trigger";trigger.textContent="↗ Paylaş";trigger.setAttribute("aria-expanded","false");
 const menu=document.createElement("div");menu.className="share-menu";menu.hidden=true;
 const cleanDescription=cleanShareText(description);
 const url=pageShareUrl(anchor),textContent=[title,cleanDescription].filter(Boolean).join(" — ");
 const options=[
  ["WhatsApp","https://wa.me/?text="+encodeURIComponent(textContent+" "+url),"whatsapp"],
  ["Facebook","https://www.facebook.com/sharer/sharer.php?u="+encodeURIComponent(url),"facebook"],
  ["X","https://x.com/intent/post?text="+encodeURIComponent(textContent)+"&url="+encodeURIComponent(url),"x"],
  ["Telegram","https://t.me/share/url?url="+encodeURIComponent(url)+"&text="+encodeURIComponent(textContent),"telegram"],
  ["E-posta","mailto:?subject="+encodeURIComponent(title)+"&body="+encodeURIComponent(textContent+"\n"+url),"email"]
 ];
 options.forEach(([label,href,kind])=>{
  const link=document.createElement("a");link.href=href;link.className="share-menu-item share-"+kind;link.textContent=label;
  if(kind!=="email"){link.target="_blank";link.rel="noopener noreferrer";}
  if(kind==="facebook"){
   link.href="https://www.facebook.com/";
   link.addEventListener("click",async()=>{
    const articleBody=cleanDescription;
    const shareText=[title,articleBody,url].filter(Boolean).join("\n\n");
    const copied=await copyShareText(shareText);
    link.textContent=copied?"Facebook ✓ Haber kopyalandı":"Facebook · Kopyalama izni gerekli";
    link.title=copied?"Facebook'ta paylaşım alanına yapıştırın; profilinizi veya yönetmeye yetkili olduğunuz sayfayı seçin.":"Metin kopyalanamadı. Tarayıcı izinlerini kontrol edip yeniden deneyin.";
    setTimeout(()=>{link.textContent=label;link.removeAttribute("title");},4000);
   });
  }
  menu.append(link);
 });
 const native=document.createElement("button");native.type="button";native.className="share-menu-item";native.textContent="Diğer uygulamalar (NSosyal dahil)";
 native.addEventListener("click",async()=>{try{if(navigator.share){await navigator.share({title,text:cleanDescription||title,url});}else{await navigator.clipboard.writeText(url);native.textContent="Bağlantı kopyalandı";}}catch(e){if(e?.name!=="AbortError"){} }});
 menu.append(native);
 const copy=document.createElement("button");copy.type="button";copy.className="share-menu-item";copy.textContent="Bağlantıyı kopyala";
 copy.addEventListener("click",async()=>{try{await navigator.clipboard.writeText(url);copy.textContent="Kopyalandı ✓";}catch{const input=document.createElement("textarea");input.value=url;document.body.append(input);input.select();try{document.execCommand("copy");copy.textContent="Kopyalandı ✓";}catch{copy.textContent="Kopyalanamadı";}input.remove();}setTimeout(()=>copy.textContent="Bağlantıyı kopyala",1600);});
 menu.append(copy);trigger.addEventListener("click",()=>{const opening=menu.hidden;document.querySelectorAll(".share-menu").forEach(m=>{m.hidden=true;const t=m.parentElement?.querySelector(".share-trigger");if(t)t.setAttribute("aria-expanded","false");});menu.hidden=!opening;trigger.setAttribute("aria-expanded",String(opening));});
 wrap.append(trigger,menu);return wrap;
}
function makeQuickShare(title,description="",anchor=""){return makeShareTools(title,description,anchor);}
function renderEditionShare(){const host=document.getElementById("nav-edition-share");if(host){const share=makeShareTools("Tarihte Bugün • "+selectedHistoryDate,"Her günün ardında anlatılmayı bekleyen bir hikâye var. Bugünün tarih sayfasını keşfet; Türkiye’nin ve dünyanın geçmişinden izleri sevdiklerinle paylaş!");host.replaceChildren(share);const trigger=host.querySelector(".share-trigger");if(trigger){trigger.textContent="BU TARİHİ PAYLAŞ";trigger.setAttribute("aria-label","Bu tarihi paylaş");}}}
function calendarMonthStart(date,type=selectedCalendarType){
 const key=calendarDateParts(date,type).key;
 let start=new Date(date.getFullYear(),date.getMonth(),date.getDate(),12);
 for(let i=0;i<35;i++){
  const previous=addCalendarDays(start,-1);
  if(calendarDateParts(previous,type).key!==key)break;
  start=previous;
 }
 return start;
}
function renderHistoryCalendar(){
 const start=calendarMonthStart(calendarCursor,selectedCalendarType);
 const firstParts=calendarDateParts(start,selectedCalendarType);
 calendarMonth.textContent=firstParts.month+" "+firstParts.year;
 calendarDays.replaceChildren();
 const offset=(start.getDay()+6)%7;
 for(let i=0;i<offset;i++){const blank=document.createElement("span");blank.className="empty";calendarDays.append(blank);}
 const monthKey=firstParts.key;
 for(let i=0;i<32;i++){
  const date=addCalendarDays(start,i);
  const parts=calendarDateParts(date,selectedCalendarType);
  if(parts.key!==monthKey)break;
  const value=isoLocalDate(date),button=document.createElement("button");
  button.type="button";button.textContent=String(parts.day);button.dataset.date=value;
  if(value===selectedHistoryDate)button.classList.add("selected");
  if(value===istanbulToday)button.classList.add("today");
  calendarDays.append(button);
 }
}
dateCounter?.addEventListener("click",()=>{
 const opening=calendarPanel.hidden;calendarPanel.hidden=!opening;
 dateCounter.setAttribute("aria-expanded",String(opening));if(opening)renderHistoryCalendar();
});
function moveCalendarMonth(direction){
 const first=calendarMonthStart(calendarCursor,selectedCalendarType);
 calendarCursor=direction>0?addCalendarDays(first,32):addCalendarDays(first,-1);
 renderHistoryCalendar();
}
document.getElementById("calendar-prev")?.addEventListener("click",()=>moveCalendarMonth(-1));
document.getElementById("calendar-next")?.addEventListener("click",()=>moveCalendarMonth(1));
calendarTypeButton?.addEventListener("click",()=>{
 const opening=calendarTypeMenu.hidden;
 calendarTypeMenu.hidden=!opening;
 calendarTypeButton.setAttribute("aria-expanded",String(opening));
});
calendarTypeMenu?.addEventListener("click",event=>{
 const option=event.target.closest("[data-calendar-type]");
 if(!option)return;
 setCalendarType(option.dataset.calendarType);
 calendarTypeMenu.hidden=true;
 calendarTypeButton.setAttribute("aria-expanded","false");
});
syncCalendarTypeControl();
calendarDays?.addEventListener("click",event=>{
 const button=event.target.closest("button[data-date]");if(!button)return;
 const value=button.dataset.date;calendarPanel.hidden=true;dateCounter.setAttribute("aria-expanded","false");
 calendarCursor=new Date(value+"T12:00:00");
 updateDateCounter(value);loadPublishedDate(value);
});
document.addEventListener("click",event=>{
 if(calendarPanel&&!calendarPanel.hidden&&!event.target.closest(".nav-date-control")){calendarPanel.hidden=true;dateCounter.setAttribute("aria-expanded","false");}
 if(calendarTypeMenu&&!calendarTypeMenu.hidden&&!event.target.closest(".nav-calendar-type-control")){calendarTypeMenu.hidden=true;calendarTypeButton.setAttribute("aria-expanded","false");}
});
updateDateCounter(selectedHistoryDate);



/* Günün kültür köşesi: içerikler Türkiye tarihine göre her gün değişir */
const dailyQuotes=[
 "İnsan, geçmişinden öğrendikleriyle yarınını güzelleştirir.",
 "Bir güzel söz, bazen uzun bir yolculuğa ışık olur.",
 "Bilgi paylaşıldıkça çoğalır, iyilik yapıldıkça yayılır.",
 "Zamanı değerli kılan, içine kattığımız anlamdır.",
 "Küçük bir iyilik, bir insanın gününü değiştirebilir.",
 "Güzel bir dil, gönüller arasında köprü kurar.",
 "Her yeni gün, öğrenmek için yeni bir fırsattır.",
 "İnsan en çok merak ettiği yerde büyür.",
 "Geçmişini tanıyan, geleceğine daha sağlam yürür.",
 "Birlikte hatırlamak, ortak hafızayı canlı tutar.",
 "Sabır, umudun sessiz yol arkadaşıdır.",
 "Sözün güzeli, gönülde incelik bırakandır.",
 "Bir kitap açılır, insanın dünyası genişler.",
 "İyilik, sahibinden önce başkasının kalbine ulaşır.",
 "Köklerini bilen, rüzgârda yönünü kaybetmez.",
 "Her kelime, dilimizin geçmişinden bugüne taşınan bir emanettir.",
 "Anlamak için dinlemek, anlatmak için düşünmek gerekir.",
 "Güzel hatıralar, zamanın silemediği izlerdir.",
 "Merak, öğrenmenin ilk kapısıdır.",
 "Bir toplumun hafızası, hikâyelerini yaşattıkça güçlenir."
];
const dailyWordEntries=[
 ["letafet","Güzellik, hoşluk; naziklik."],["zarafet","Güzellik ve incelik."],["vefa","Sevgide bağlılık ve sözünde durma."],["ülfet","Alışma, yakınlık ve dostluk kurma."],["müşfik","Şefkatli, sevecen."],["şefkat","Acıyarak ve koruyarak sevme duygusu."],["merhamet","Bir canlının acısını duyma ve ona karşı anlayışlı olma."],["muhabbet","Sevgi ve dostça sohbet."],["sadakat","İçten bağlılık ve doğruluk."],["kanaat","Eldekini yeterli görme; kanı."],["itidal","Aşırılıktan uzak, ölçülü olma."],["sükûnet","Dinginlik, sessizlik ve durgunluk."],["esenlik","Sağlık, afiyet ve huzur."],["güzide","Seçkin, seçilmiş."],["feraset","Anlayış ve seziş gücü."],["basiret","Gerçeği önceden görebilme ve doğru değerlendirme yeteneği."],["hikmet","Bilgelik; derin ve yararlı bilgi."],["irfan","Bilme, anlama ve kültür."],["nadide","Az bulunur, değerli."],["müstesna","Benzerlerinden ayrı, üstün nitelikli."],["şükran","İyilik bilme ve gönül borcu duyma."],["minnet","Yapılan iyiliğe karşı duyulan gönül borcu."],["lütuf","İyilik, bağış ve kerem."],["ihsan","İyilik etme, bağışta bulunma."],["ünsiyet","Yakınlık, alışkanlık ve dostluk."]
];
const dailyGirls=[
 ["Umay","Türk mitolojisinde çocukları koruduğuna inanılan tanrıça"],["Duru","Bulanık olmayan, temiz; saf"],["Ayla","Ayın ve güneşin etrafındaki ışık halkası"],["Nehir","Büyük akarsu"],["Ece","Kraliçe, güzel kadın"],["İlke","Temel düşünce, prensip"],["Bahar","İlkbahar mevsimi"],["Deniz","Yeryüzünün büyük bölümünü kaplayan tuzlu su kütlesi"]
];
const dailyBoys=[
 ["Alp","Yiğit, kahraman"],["Aras","Doğu Anadolu'da doğup Hazar Denizi'ne dökülen akarsu"],["Doruk","Dağ, tepe gibi yüksek yerlerin en üst noktası"],["Eren","Ermiş, iyi yetişmiş kimse"],["Barış","Savaşın sona ermesi, uzlaşma"],["Umut","Olması beklenilen veya olacağı düşünülen şey"],["Deniz","Yeryüzünün büyük bölümünü kaplayan tuzlu su kütlesi"],["Toprak","Yerkabuğunun yüzeyini kaplayan, bitkilerin yetiştiği madde"]
];
/* Tarihli günlük köşeler: geçmiş bir sayı seçildiğinde aynı günün içeriği yeniden gösterilir. */
const dailyExtras={
poem:[
["Sabahın İlk Işığı","Bir pencere açılır, gün usulca doğar;\nBir fincan umut, gönle sessizce konar.\nDün uzaklaşır, yarın yolunu arar;\nİnsan, her sabah kendini yeniden yazar."],
["Eski Bir Sokak","Taş sokakta yankılanır eski bir ses,\nBir kapı aralığında saklı bin nefes.\nZaman geçer, hatıralar kalır;\nBir şehir, insanın içinde yaşar."],
["Memleket","Bir dağın gölgesi düşer ovaya,\nBir türkü karışır akşam havaya.\nNerede olsam yolum sana çıkar;\nMemleket, insanın kalbinde yaşar."],
["Vefa","Bir selam saklanır yılların içinde,\nBir dost eli kalır en zor gününde.\nUnutulmayan iyilikler gibi,\nVefa da ışık olur insanın gönlünde."]
],
recipe:[
["Mercimek Çorbası","Malzemeler: 1 bardak kırmızı mercimek, 1 soğan, 1 havuç, 1 kaşık yağ, 5 bardak su. Yapılışı: Soğan ve havucu yağda çevirin. Mercimek ve suyu ekleyip yumuşayana dek pişirin; blenderdan geçirip baharatlandırın."],
["Karadeniz Mıhlaması","Malzemeler: 2 kaşık tereyağı, 2 kaşık mısır unu, 1 bardak su, kolot peyniri. Yapılışı: Tereyağında mısır ununu kavurun. Suyu azar azar ekleyin. Kıvam alınca peyniri katıp eritin."],
["Zeytinyağlı Yaprak Sarma","Malzemeler: Asma yaprağı, pirinç, soğan, zeytinyağı, nane ve baharat. Yapılışı: Soğanı kavurup pirinç ve baharatları ekleyin. Yapraklara sarın; az su ve zeytinyağıyla kısık ateşte pişirin."],
["Fırında Sebzeli Tavuk","Malzemeler: Tavuk, patates, havuç, soğan, biber, zeytinyağı ve kekik. Yapılışı: Doğranmış sebzeleri tavukla harmanlayın. 190 derece fırında tavuk tamamen pişene kadar yaklaşık 40–50 dakika pişirin."]
],
joke:[
"Öğretmen sormuş: “En hızlı şey nedir?” Öğrenci: “Tatil zili öğretmenim; çalar çalmaz herkes kapıda!”",
"Adam saatçiye gitmiş: “Saatim geri kalıyor.” Saatçi: “Ne kadar?” Adam: “Ben işe geç kalana kadar gayet iyi çalışıyor!”",
"Temel arkadaşına sormuş: “Kitap okumayı sever misin?” Arkadaşı: “Çok severim, özellikle son sayfasını; sonunu öğrenince rahatlıyorum.”",
"Çocuk babasına sormuş: “Baba, büyüyünce neden herkes işe gidiyor?” Babası: “Çünkü kimse pazartesiyi evde karşılamak istemiyor!”"
],
riddle:[
["Ben giderim, o gider; arkamdan tin tin eder. Nedir?","Baston."],
["Kat kat açılır, ne çiçektir ne yaprak. Nedir?","Lahana."],
["Dışı var, içi yok; tekme yer, suçu yok. Nedir?","Top."],
["Gece görünür, gündüz kaybolur; gökte parlar. Nedir?","Yıldız."]
],
fact:[
["İlk Türkçe gazete","Osmanlı Devleti'nin resmî gazetesi Takvîm-i Vekâyi, 1831'de yayımlanmaya başladı."],
["Türkiye'de ilk demiryolu","İzmir-Aydın demiryolu hattının yapım imtiyazı 1856'da verildi; hat 1866'da işletmeye açıldı."],
["Modern Olimpiyatlar","Modern Olimpiyat Oyunları, 1896 yılında Atina'da yeniden düzenlendi."],
["Müteferrika Matbaası","İbrahim Müteferrika matbaasında Türkçe kitap basımı 1729'da başladı. İlk eser Vankulu Lügati idi."]
],
proverb:[
["Damlaya damlaya göl olur.","Küçük birikimler zamanla büyük sonuçlar doğurur.","Her ay az da olsa para ayırdı; yıllar içinde birikim yaptı."],
["Sakla samanı, gelir zamanı.","Önemsiz görünen şeyler ileride işe yarayabilir.","Eski belgeleri atmadı; yıllar sonra arşiv çalışmasında işe yaradılar."],
["Bir elin nesi var, iki elin sesi var.","Birlikte çalışmak daha güçlü sonuç verir.","Mahalleli el ele verince okul bahçesini yeniledi."],
["Ağaç yaşken eğilir.","İyi alışkanlıklar küçük yaşta daha kolay kazanılır.","Çocuğa kitap sevgisini küçük yaşta kazandırdılar."]
],
discover:[
["Sümela Manastırı • Trabzon","Maçka'nın Altındere Vadisi'nde sarp kayalıklar üzerine kurulu tarihî manastır, freskleri ve mimarisiyle Doğu Karadeniz'in önemli kültür miraslarındandır."],
["Safranbolu • Karabük","Geleneksel Osmanlı şehir dokusunu koruyan Safranbolu; konakları, dar sokakları ve tarihî çarşısıyla UNESCO Dünya Mirası Listesi'ndedir."],
["Göbeklitepe • Şanlıurfa","Anıtsal taş yapılarıyla bilinen Göbeklitepe, Neolitik dönem topluluklarının inanç ve buluşma alanlarına dair bilgileri değiştirdi."],
["Ani Ören Yeri • Kars","Orta Çağ'ın önemli yerleşimlerinden Ani, surları ve farklı dönemlerden kalan anıt yapılarıyla dikkat çeker."]
],
music:[
["Çanakkale Türküsü","Bestekâr: Anonim • Güfte: Anonim halk türküsü","Çanakkale Savaşları'nın halk hafızasındaki izlerini taşıyan ağıt niteliğinde bir türküdür."],
["Üsküdar'a Gider İken (Kâtibim)","Bestekâr: Anonim • Güfte: Geleneksel İstanbul türküsü","İstanbul'la özdeşleşen ezgi, farklı söz ve düzenlemelerle başka ülkelerde de tanınmıştır."],
["Sarı Gelin","Bestekâr: Anonim • Güfte: Geleneksel halk ezgisi","Doğu Anadolu ve Kafkasya çevresinde farklı dillerde ve varyantlarda söylenen ortak kültürel miras örneğidir."],
["Allı Turnam","Bestekâr: Anonim • Güfte: Geleneksel halk türküsü","Gurbetteki kişinin özlemini turna imgesiyle anlatan, kuşaktan kuşağa aktarılan bir halk ezgisidir."]
],
photo:[
["Koyunlu Manzara — Şeker Ahmed Paşa","https://upload.wikimedia.org/wikipedia/commons/9/92/Ahmed-Sheep.jpg","https://commons.wikimedia.org/wiki/File:Ahmed-Sheep.jpg","Şeker Ahmed Paşa (1841–1907) • Kamu malı (Public domain)"]
["Boğaz'dan bir görünüm","Bosphorus Istanbul","Istanbul Bosphorus panorama","Bosphorus waterfront"],
["Karadeniz yaylaları","Black Sea highlands Turkey","Rize highlands Turkey","Trabzon highlands"],
["Kapadokya","Cappadocia Turkey","Göreme fairy chimneys","Nevsehir Cappadocia"]
]
};
function dailyPick(key,dateValue=selectedHistoryDate){const a=dailyExtras[key],parts=(dateValue||istanbulToday).split("-").map(Number),n=Math.floor(Date.UTC(parts[0],parts[1]-1,parts[2])/86400000);return a[((n%a.length)+a.length)%a.length];}
function fillDailyExtras(dateValue=selectedHistoryDate){
let x=dailyPick("poem",dateValue);setDailyText("daily-poem-title",x[0]);setDailyText("daily-poem-text",x[1]);setDailyText("daily-poem-author","Tarihte Bugün için özgün şiir");
x=dailyPick("recipe",dateValue);setDailyText("daily-recipe-title",x[0]);setDailyText("daily-recipe-text",x[1]);
setDailyText("daily-joke",dailyPick("joke",dateValue));
x=dailyPick("riddle",dateValue);setDailyText("daily-riddle",x[0]);setDailyText("daily-riddle-solution",x[1]);
const rb=document.getElementById("daily-riddle-answer"),rs=document.getElementById("daily-riddle-solution");if(rb&&rs){rb.textContent="Cevabı göster";rb.setAttribute("aria-expanded","false");rs.hidden=true;}
x=dailyPick("fact",dateValue);setDailyText("daily-fact-title",x[0]);setDailyText("daily-fact-text",x[1]);
x=dailyPick("proverb",dateValue);setDailyText("daily-proverb",x[0]);setDailyText("daily-proverb-meaning",x[1]);setDailyText("daily-proverb-example","Örnek: "+x[2]);
x=dailyPick("discover",dateValue);setDailyText("daily-discover-title",x[0]);setDailyText("daily-discover-text",x[1]);
x=dailyPick("music",dateValue);setDailyText("daily-music-title",x[0]);setDailyText("daily-music-details",x[1]);setDailyText("daily-music-story",x[2]);
const dailyPhoto=document.getElementById("daily-photo-image");
const dailyPhotoCaption=document.getElementById("daily-photo-caption");
const dailyPhotoCredit=document.getElementById("daily-photo-credit");
if(dailyPhoto){dailyPhoto.hidden=true;dailyPhoto.removeAttribute("src");dailyPhoto.dataset.managed="false";dailyPhoto.alt="Günün sanat eseri";}
if(dailyPhotoCaption)dailyPhotoCaption.textContent="Günün eseri hazırlanıyor…";
if(dailyPhotoCredit)dailyPhotoCredit.textContent="Müze koleksiyonundan lisansı ve görsel adresi kontrol edilmiş eser burada yayımlanır.";
}
function setDailyText(id,value){const n=document.getElementById(id);if(n)n.textContent=value||"";}
async function loadDailyCommons(item,imageId,captionId,creditId){
const img=document.getElementById(imageId),cap=document.getElementById(captionId),credit=document.getElementById(creditId);if(!img||!item)return;
img.dataset.managed="false";img.hidden=true;img.removeAttribute("src");img.alt=item[0];if(cap)cap.textContent=item[0];if(credit)credit.textContent="Fotoğraf arşivi taranıyor…";
const curatedImage=String(item[1]||"");
if(/^https:\/\//i.test(curatedImage)){
 img.src=curatedImage;img.alt=item[0];img.hidden=false;img.dataset.fullsrc=curatedImage;img.dataset.caption=item[0];img.tabIndex=0;img.setAttribute("role","button");img.setAttribute("aria-label",item[0]+" görselini büyüt");
 if(credit){credit.textContent=item[3]||"";if(item[2]){const source=document.createElement("a");source.href=item[2];source.target="_blank";source.rel="noopener noreferrer";source.textContent="Görsel kaynağı";source.style.marginLeft="5px";credit.append(" · ",source);}}
 img.onerror=()=>{img.hidden=true;if(credit)credit.textContent="Seçilen görsel şu anda yüklenemedi.";if(cap)cap.textContent=item[0];};
 return;
}
const terms=item.slice(1).filter(Boolean);
try{
let selected=null;
for(const term of terms){
 const u="https://commons.wikimedia.org/w/api.php?action=query&list=search&srnamespace=6&srsearch="+encodeURIComponent(term)+"&srlimit=12&prop=imageinfo&iiprop=url|extmetadata&iiurlwidth=1000&format=json&origin=*";
 const r=await fetch(u);if(!r.ok)continue;const d=await r.json(),hits=d.query?.search||[];
 if(!hits.length)continue;
 const titles=hits.map(v=>v.title).filter(Boolean).slice(0,8);
 const infoUrl="https://commons.wikimedia.org/w/api.php?action=query&titles="+encodeURIComponent(titles.join("|"))+"&prop=imageinfo&iiprop=url|extmetadata&iiurlwidth=1000&format=json&origin=*";
 const ir=await fetch(infoUrl);if(!ir.ok)continue;const id=await ir.json();
 const pages=Object.values(id.query?.pages||{});
 const ignoredTokens=new Set(["turkey","landscape","village","mountains","highlands","countryside","view","photo","image","the","and","with","from"]);
 const tokens=term.toLowerCase().split(/[^a-z0-9]+/).filter(t=>t.length>=3&&!ignoredTokens.has(t));
 const candidate=pages.find(p=>{
  const candidateInfo=p.imageinfo?.[0];if(!candidateInfo?.thumburl&&!candidateInfo?.url)return false;
  const metadata=candidateInfo.extmetadata||{};
  const text=String([p.title,metadata.ObjectName?.value,metadata.ImageDescription?.value,metadata.Categories?.value].join(" ")).replace(/<[^>]*>/g," ").toLowerCase().replaceAll("bosporus","bosphorus");
  const matches=tokens.filter(token=>text.includes(token)).length;
  return matches >= (tokens.length>=2?2:1);
 });
 if(candidate){selected=candidate;break;}
}
if(!selected)throw new Error("Uygun fotoğraf bulunamadı");
const info=selected.imageinfo[0],meta=info.extmetadata||{};
if(img.dataset.managed==="true")return;
img.src=info.thumburl||info.url;img.alt=item[0];img.hidden=false;
img.dataset.fullsrc=info.url||info.thumburl;img.dataset.caption=item[0];
const clean=v=>String(v||"").replace(/<[^>]*>/g," ").replace(/&nbsp;/g," ").replace(/\s+/g," ").trim();
const artist=clean(meta.Artist?.value)||"Sanatçı bilgisi belirtilmemiş",lic=clean(meta.LicenseShortName?.value)||"Lisans bilgisi";
if(credit){credit.textContent=artist+" • "+lic;const source=document.createElement("a");source.href="https://commons.wikimedia.org/wiki/"+encodeURIComponent(selected.title.replace(/^File:/,"").replace(/ /g,"_"));source.target="_blank";source.rel="noopener noreferrer";source.textContent="Görsel kaynağı";source.style.marginLeft="5px";credit.append(" · ",source);}
img.tabIndex=0;img.setAttribute("role","button");img.setAttribute("aria-label",item[0]+" fotoğrafını büyüt");
img.onerror=()=>{img.hidden=true;if(credit)credit.textContent="Fotoğraf şu anda yüklenemedi.";if(cap)cap.textContent=item[0];};
}catch(e){if(img.dataset.managed==="true")return;if(credit)credit.textContent="Bu başlık için arşivde uygun fotoğraf bulunamadı.";if(cap)cap.textContent=item[0];}
}
function openDailyPhoto(img){
const dialog=document.getElementById("photo-lightbox"),large=document.getElementById("photo-lightbox-image"),caption=document.getElementById("photo-lightbox-caption");
if(!dialog||!large)return;large.src=img.dataset.fullsrc||img.src;large.alt=img.alt; if(caption)caption.textContent=img.dataset.caption||img.alt;
if(typeof dialog.showModal==="function")dialog.showModal();
}
document.querySelectorAll("#daily-photo-image").forEach(img=>{
img.addEventListener("click",()=>openDailyPhoto(img));
img.addEventListener("keydown",e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();openDailyPhoto(img);}});
});
document.getElementById("photo-lightbox-close")?.addEventListener("click",()=>document.getElementById("photo-lightbox")?.close());
document.getElementById("photo-lightbox")?.addEventListener("click",e=>{if(e.target===e.currentTarget)e.currentTarget.close();});
const specialEvents=[
["2027-01-01","Yılbaşı","Resmî gün"],["2027-01-04","Miraç Kandili","Dinî gün"],["2027-01-22","Berat Kandili","Dinî gün"],["2027-02-08","Ramazan ayının başlangıcı","Dinî gün"],["2027-02-14","Sevgililer Günü","Önemli gün"],["2027-03-05","Kadir Gecesi","Dinî gün"],["2027-03-08","Dünya Kadınlar Günü","Önemli gün"],["2027-03-09","Ramazan Bayramı","Dinî bayram"],["2027-04-23","Ulusal Egemenlik ve Çocuk Bayramı","Millî bayram"],["2027-05-01","Emek ve Dayanışma Günü","Resmî gün"],["2027-05-09","Anneler Günü","Önemli gün"],["2027-05-16","Kurban Bayramı","Dinî bayram"],["2027-05-19","Atatürk’ü Anma, Gençlik ve Spor Bayramı","Millî bayram"],["2027-06-05","Dünya Çevre Günü","Önemli gün"],["2027-06-06","Hicrî Yılbaşı","Dinî gün"],["2027-06-15","Aşure Günü","Dinî gün"],["2027-06-20","Babalar Günü","Önemli gün"],["2027-07-15","Demokrasi ve Millî Birlik Günü","Millî gün"],["2027-08-13","Mevlid Kandili","Dinî gün"],["2027-08-30","Zafer Bayramı","Millî bayram"],["2027-10-29","Cumhuriyet Bayramı","Millî bayram"],["2027-11-20","Dünya Çocuk Hakları Günü","Önemli gün"],["2027-11-24","Öğretmenler Günü","Önemli gün"],["2027-11-29","Üç Ayların Başlangıcı","Dinî gün"],["2027-12-02","Regaib Kandili","Dinî gün"],["2027-12-24","Miraç Kandili","Dinî gün"],["2028-02-27","Ramazan Bayramı","Dinî bayram"],["2028-04-23","Ulusal Egemenlik ve Çocuk Bayramı","Millî bayram"],["2028-05-01","Emek ve Dayanışma Günü","Resmî gün"],["2028-05-05","Kurban Bayramı","Dinî bayram"],["2028-05-19","Atatürk’ü Anma, Gençlik ve Spor Bayramı","Millî bayram"],["2028-07-15","Demokrasi ve Millî Birlik Günü","Millî gün"],["2028-08-30","Zafer Bayramı","Millî bayram"],["2028-10-29","Cumhuriyet Bayramı","Millî bayram"]];

/* Sabit millî ve toplumsal günler her yıl otomatik takvime eklenir. */
function nthWeekdayDate(year,month,weekday,nth){
 const first=new Date(Date.UTC(year,month-1,1)).getUTCDay();
 const day=1+((weekday-first+7)%7)+7*(nth-1);
 return year+"-"+String(month).padStart(2,"0")+"-"+String(day).padStart(2,"0");
}
for(let year=2027;year<=2040;year++){
 const add=(date,name,type)=>{if(!specialEvents.some(e=>e[0]===date&&e[1]===name))specialEvents.push([date,name,type]);};
 add(year+"-01-01","Yılbaşı","Resmî gün");
 add(year+"-02-14","Sevgililer Günü","Önemli gün");
 add(year+"-03-08","Dünya Kadınlar Günü","Önemli gün");
 add(year+"-04-23","Ulusal Egemenlik ve Çocuk Bayramı","Millî bayram");
 add(year+"-05-01","Emek ve Dayanışma Günü","Resmî gün");
 add(nthWeekdayDate(year,5,0,2),"Anneler Günü","Önemli gün");
 add(year+"-05-19","Atatürk’ü Anma, Gençlik ve Spor Bayramı","Millî bayram");
 add(year+"-06-05","Dünya Çevre Günü","Önemli gün");
 add(nthWeekdayDate(year,6,0,3),"Babalar Günü","Önemli gün");
 add(year+"-07-15","Demokrasi ve Millî Birlik Günü","Millî gün");
 add(year+"-08-30","Zafer Bayramı","Millî bayram");
 add(year+"-10-29","Cumhuriyet Bayramı","Millî bayram");
 add(year+"-11-20","Dünya Çocuk Hakları Günü","Önemli gün");
 add(year+"-11-24","Öğretmenler Günü","Önemli gün");
}
[
["2028-01-11","Berat Kandili","Dinî gün"],["2028-01-28","Ramazan ayının başlangıcı","Dinî gün"],["2028-02-22","Kadir Gecesi","Dinî gün"],
["2028-02-27","Ramazan Bayramı","Dinî bayram"],["2028-05-05","Kurban Bayramı","Dinî bayram"],["2028-05-25","Hicrî Yılbaşı","Dinî gün"],
["2028-06-03","Aşure Günü","Dinî gün"],["2028-08-02","Mevlid Kandili","Dinî gün"],["2028-11-18","Üç Ayların Başlangıcı","Dinî gün"],
["2028-11-23","Regaib Kandili","Dinî gün"],["2028-12-13","Miraç Kandili","Dinî gün"],["2028-12-30","Berat Kandili","Dinî gün"]
].forEach(e=>{if(!specialEvents.some(x=>x[0]===e[0]&&x[1]===e[1]))specialEvents.push(e);});

function renderSpecialCountdown(managedDays=[],referenceDate=selectedHistoryDate){
const trigger=document.getElementById("special-countdown-trigger"),name=document.getElementById("special-countdown-name"),days=document.getElementById("special-countdown-days"),list=document.getElementById("special-days-list");if(!trigger||!name||!days||!list)return;
const suppressed=new Set(managedDays.filter(e=>e.status==="archived").map(e=>e.content_date+"|"+e.title));
const refYear=Number((referenceDate||selectedHistoryDate||istanbulToday).slice(0,4));
const annual=[];
for(let year=refYear;year<=Math.max(refYear+3,2040);year++){
 const add=(monthDay,name,type)=>annual.push([year+"-"+monthDay,name,type]);
 add("01-01","Yılbaşı","Resmî gün");
 add("02-14","Sevgililer Günü","Önemli gün");
 add("03-08","Dünya Kadınlar Günü","Önemli gün");
 add("04-23","Ulusal Egemenlik ve Çocuk Bayramı","Millî bayram");
 add("05-01","Emek ve Dayanışma Günü","Resmî gün");
 add("05-19","Atatürk’ü Anma, Gençlik ve Spor Bayramı","Millî bayram");
 add("06-05","Dünya Çevre Günü","Önemli gün");
 add("07-15","Demokrasi ve Millî Birlik Günü","Millî gün");
 add("08-30","Zafer Bayramı","Millî bayram");
 add("10-29","Cumhuriyet Bayramı","Millî bayram");
 add("11-20","Dünya Çocuk Hakları Günü","Önemli gün");
 add("11-24","Öğretmenler Günü","Önemli gün");
 annual.push([nthWeekdayDate(year,5,0,2),"Anneler Günü","Önemli gün"]);
 annual.push([nthWeekdayDate(year,6,0,3),"Babalar Günü","Önemli gün"]);
}
const annualMap=new Map([...specialEvents,...annual].map(e=>[e[0]+"|"+e[1],e]));
const base=[...annualMap.values()].filter(e=>!suppressed.has(e[0]+"|"+e[1])).map(e=>({date:e[0],name:e[1],type:e[2],when:new Date(e[0]+"T00:00:00Z")}));
const managed=managedDays.filter(e=>e.status==="published").map(e=>({date:e.content_date,name:e.title,type:e.body||"Önemli gün",when:new Date(e.content_date+"T00:00:00Z")}));
const unique=new Map();[...base,...managed].forEach(e=>unique.set(e.date+"|"+e.name,e));
const today=new Date((referenceDate||selectedHistoryDate||istanbulToday)+"T00:00:00Z"),up=[...unique.values()].filter(e=>e.when>=today).sort((a,b)=>a.when-b.when);
const next=up[0];if(next){const n=Math.round((next.when-today)/86400000);name.textContent=next.name;days.textContent=n===0?"Bugün":n+" gün kaldı";}else{name.textContent="Yeni özel gün takvimi hazırlanıyor";days.textContent="";}
list.replaceChildren();up.slice(0,6).forEach(e=>{const row=document.createElement("div"),left=document.createElement("div"),title=document.createElement("strong"),meta=document.createElement("span"),right=document.createElement("b"),n=Math.round((e.when-today)/86400000);row.className="special-day-row";title.textContent=e.name;meta.textContent=e.type+" • "+new Intl.DateTimeFormat("tr-TR",{day:"numeric",month:"long",year:"numeric",timeZone:"UTC"}).format(e.when);right.textContent=n===0?"Bugün":n+" gün";left.append(title,meta);row.append(left,right);list.append(row);});
}
document.getElementById("special-countdown-trigger")?.addEventListener("click",()=>document.getElementById("special-days-dialog")?.showModal());
document.getElementById("special-days-close")?.addEventListener("click",()=>document.getElementById("special-days-dialog")?.close());
document.getElementById("special-days-dialog")?.addEventListener("click",e=>{if(e.target===e.currentTarget)e.currentTarget.close();});
document.getElementById("daily-riddle-answer")?.addEventListener("click",()=>{const a=document.getElementById("daily-riddle-solution"),b=document.getElementById("daily-riddle-answer");if(a&&b){a.hidden=!a.hidden;b.textContent=a.hidden?"Cevabı göster":"Cevabı gizle";b.setAttribute("aria-expanded",String(!a.hidden));}});

function dayIndex(length,dateValue=selectedHistoryDate){
 const parts=(dateValue||istanbulToday).split("-").map(Number);
 const dayNumber=Math.floor(Date.UTC(parts[0],parts[1]-1,parts[2])/86400000);
 return ((dayNumber%length)+length)%length;
}
let activeManagedDailyDate=null,activeManagedDailyItems=[];
async function renderDailyCulture(dateValue=selectedHistoryDate){
 if(activeManagedDailyDate!==dateValue){activeManagedDailyDate=dateValue;activeManagedDailyItems=[];}
 fillDailyExtras(dateValue);
 const quote=document.getElementById("daily-quote");
 if(quote)quote.textContent="“"+dailyQuotes[dayIndex(dailyQuotes.length)]+"”";
 const wordNode=document.getElementById("daily-word"),meaningNode=document.getElementById("daily-word-meaning"),linkNode=document.getElementById("daily-word-link");
 const selected=dailyWordEntries[dayIndex(dailyWordEntries.length)],word=selected[0],fallbackMeaning=selected[1];
 if(wordNode)wordNode.textContent=word.charAt(0).toLocaleUpperCase("tr-TR")+word.slice(1);
 if(linkNode)linkNode.href="https://sozluk.gov.tr/?ara="+encodeURIComponent(word);
 if(meaningNode)meaningNode.textContent=fallbackMeaning;

 // İsimleri önce ekrana bas: TDK ağ isteği beklese bile isim alanları boş kalmasın.
 function fillDailyName(targetId,list){
  const target=document.getElementById(targetId);if(!target)return;
  target.replaceChildren();
  const [name,meaningText]=list[dayIndex(list.length)];
  const li=document.createElement("li"),strong=document.createElement("strong"),meaning=document.createElement("span"),tdk=document.createElement("a");
  strong.textContent=name;
  meaning.textContent=" — "+meaningText+" ";
  tdk.href="https://sozluk.gov.tr/?ara="+encodeURIComponent(name);
  tdk.target="_blank";tdk.rel="noopener noreferrer";tdk.textContent="TDK";
  tdk.setAttribute("aria-label",name+" adını TDK'de ara");
  li.append(strong,meaning,tdk);
  target.append(li);
 }
 fillDailyName("daily-girl-names",dailyGirls);
 fillDailyName("daily-boy-names",dailyBoys);

 // Günün kelimesinin TDK kaydı ayrıca yüklenir; bu istek isimleri bekletmez.
 try{
  const today=dateValue||selectedHistoryDate;
  const publicKey="sb_publishable_Jpb4QjvdRH5ZFLNGpFlZsA_iYDwH3eG";
  const endpoint="https://milxvgtcxyfeowhfhvej.supabase.co/rest/v1/daily_tdk_words?select=word,meaning,source_url&word_date=eq."+today+"&limit=1";
  const response=await fetch(endpoint,{headers:{apikey:publicKey,Authorization:"Bearer "+publicKey},cache:"no-store"});
  if(!response.ok)throw new Error("Günün TDK kaydı alınamadı: HTTP "+response.status);
  const rows=await response.json(),daily=Array.isArray(rows)?rows[0]:null;
  if(daily?.word&&daily?.meaning&&dateValue===activeManagedDailyDate&&!activeManagedDailyItems.some(x=>x.section_key==="daily_word")){
   if(wordNode)wordNode.textContent=daily.word.charAt(0).toLocaleUpperCase("tr-TR")+daily.word.slice(1);
   if(meaningNode)meaningNode.textContent=daily.meaning;
   if(linkNode)linkNode.href=daily.source_url||("https://sozluk.gov.tr/?ara="+encodeURIComponent(daily.word));
  }
 
}catch(error){console.warn("Günün otomatik TDK kaydı şu an alınamadı; mevcut kelime korunuyor:",error);}
 applyManagedDailyContent(activeManagedDailyItems,dateValue);
}
async function persistGeneratedDailyContent(db,dateValue){
 const text=id=>(document.getElementById(id)?.textContent||"").trim();
 const names=id=>Array.from(document.getElementById(id)?.querySelectorAll("li")||[]).map(li=>{const copy=li.cloneNode(true);copy.querySelectorAll("a").forEach(a=>a.remove());return copy.textContent.trim();}).filter(Boolean).join("\n");
 const quote=text("daily-quote").replace(/^["“”]+|["“”]+$/g,"").trim();
 const photo=document.getElementById("daily-photo-image"),credit=document.getElementById("daily-photo-credit");
 const creditLink=credit?.querySelector("a")?.href||"";
 const rows=[
  ["daily_word",text("daily-word"),text("daily-word-meaning"),"",document.getElementById("daily-word-link")?.href||"",null],
  ["girl_names","Günün Kız İsimleri",names("daily-girl-names"),"","",null],
  ["boy_names","Günün Erkek İsimleri",names("daily-boy-names"),"","",null],
  ["quote","Günün Sözü",quote,"","",null],
  ["poem",text("daily-poem-title"),text("daily-poem-text"),text("daily-poem-author"),"",null],
  ["recipe",text("daily-recipe-title"),text("daily-recipe-text"),"","",null],
  ["joke","Günün Fıkrası",text("daily-joke"),"","",null],
  ["riddle",text("daily-riddle"),text("daily-riddle-solution"),"","",null],
  ["fact",text("daily-fact-title"),text("daily-fact-text"),"","",null],
  ["proverb",text("daily-proverb"),text("daily-proverb-meaning"),text("daily-proverb-example"),"",null],
  ["discover",text("daily-discover-title"),text("daily-discover-text"),"","",null],
  ["music",text("daily-music-title"),text("daily-music-details"),text("daily-music-story"),"",""]
 ];
 // Fotoğraf kaydını tarayıcı üretmez. Yalnızca sunucu tarafındaki günlük görev, erişilebilir görseli doğruladıktan sonra yayımlar.
 const records=rows.filter(row=>row[1]||row[2]).map((row,index)=>({section_key:row[0],title:row[1]||row[0],body:row[2]||"",extra_text:row[3]||"",source_url:row[4]||null,media_url:row[5]||null,content_date:dateValue,sort_order:index,status:"published",updated_at:new Date().toISOString()}));
 if(!records.length)return;
 const {data,error}=await db.rpc("save_daily_snapshot",{p_content_date:dateValue,p_records:records});
 if(error)console.warn("Günün Köşeleri otomatik arşivlenemedi:",error);
 else if(data)console.info("Günün Köşeleri arşivlendi:",dateValue,data,"kayıt");
}
function applyManagedDailyContent(items=[],dateValue=selectedHistoryDate){
 const sectionNodes={daily_word:"daily-word",quote:"daily-quote",poem:"daily-poem-title",recipe:"daily-recipe-title",joke:"daily-joke",riddle:"daily-riddle",fact:"daily-fact-title",proverb:"daily-proverb",discover:"daily-discover-title",music:"daily-music-title",photo:"daily-photo-image",girl_names:"daily-girl-names",boy_names:"daily-boy-names"};
 Object.entries(sectionNodes).forEach(([key,id])=>{const card=document.getElementById(id)?.closest("article");if(card)card.hidden=false;});
 const allRecords=new Map(items.map(x=>[x.section_key,x]));
 Object.entries(sectionNodes).forEach(([key,id])=>{const row=allRecords.get(key);if(row&&row.status!=="published"){const card=document.getElementById(id)?.closest("article");if(card)card.hidden=true;}});
 const records=new Map(items.filter(x=>x.status==="published").map(x=>[x.section_key,x]));
 const put=(id,value)=>{const node=document.getElementById(id);if(node&&value!==undefined&&value!==null)node.textContent=value;};
 const word=records.get("daily_word");
 if(word){put("daily-word",word.title);put("daily-word-meaning",word.body);const link=document.getElementById("daily-word-link");if(link&&word.source_url)link.href=word.source_url;}
 const quote=records.get("quote");if(quote)put("daily-quote",quote.body||quote.title);
 const poem=records.get("poem");if(poem){put("daily-poem-title",poem.title);put("daily-poem-text",poem.body);put("daily-poem-author",poem.extra_text);}
 const recipe=records.get("recipe");if(recipe){put("daily-recipe-title",recipe.title);put("daily-recipe-text",recipe.body);}
 const joke=records.get("joke");if(joke)put("daily-joke",joke.body||joke.title);
 const riddle=records.get("riddle");if(riddle){put("daily-riddle",riddle.title);put("daily-riddle-solution",riddle.body);const answer=document.getElementById("daily-riddle-answer"),solution=document.getElementById("daily-riddle-solution");if(answer&&solution){answer.textContent="Cevabı göster";answer.setAttribute("aria-expanded","false");solution.hidden=true;}}
 const fact=records.get("fact");if(fact){put("daily-fact-title",fact.title);put("daily-fact-text",fact.body);}
 const proverb=records.get("proverb");if(proverb){put("daily-proverb",proverb.title);put("daily-proverb-meaning",proverb.body);put("daily-proverb-example",proverb.extra_text||"");}
 const discover=records.get("discover");if(discover){put("daily-discover-title",discover.title);put("daily-discover-text",discover.body);}
 const music=records.get("music");if(music){put("daily-music-title",music.title);put("daily-music-details",music.body);put("daily-music-story",music.extra_text);}
 const photo=records.get("photo");
 if(photo){const img=document.getElementById("daily-photo-image"),cap=document.getElementById("daily-photo-caption"),credit=document.getElementById("daily-photo-credit");if(img&&photo.media_url){img.dataset.managed="true";img.src=photo.media_url;img.alt=photo.title||"Günün fotoğrafı";img.dataset.fullsrc=photo.media_url;img.dataset.caption=photo.title||"Günün fotoğrafı";img.hidden=false;}if(cap)cap.textContent=photo.title||"";if(credit){credit.replaceChildren();credit.append(document.createTextNode(photo.extra_text||""));if(photo.source_url){const link=document.createElement("a");link.href=photo.source_url;link.target="_blank";link.rel="noopener noreferrer";link.textContent=" Görsel kaynağı";credit.append(link);}}}
 const fillNames=(key,id)=>{const item=records.get(key),target=document.getElementById(id);if(!item||!target)return;target.replaceChildren();String(item.body||"").split(/\r?\n/).map(x=>x.trim()).filter(Boolean).forEach(value=>{const li=document.createElement("li");li.textContent=value;target.append(li);});};
 fillNames("girl_names","daily-girl-names");fillNames("boy_names","daily-boy-names");
}
renderDailyCulture(selectedHistoryDate);
renderSpecialCountdown();

/* Supabase'den yayımlanmış tarihî sayıyı yükle */
async function loadPublishedDate(dateValue){
  const statusNode=document.getElementById("data-status");
  if(statusNode)statusNode.textContent="Tarihî kayıtlar yükleniyor…";
  const setText=(node,value)=>{if(node)node.textContent=value||"";};
  updateDateCounter(dateValue);
  await renderDailyCulture(dateValue);
  try{
    const {createClient}=await import("https://esm.sh/@supabase/supabase-js@2");
    const db=createClient("https://milxvgtcxyfeowhfhvej.supabase.co","sb_publishable_Jpb4QjvdRH5ZFLNGpFlZsA_iYDwH3eG");
    const issueResult=await db.from("issues").select("id,title,issue_date,status").eq("issue_date",dateValue).maybeSingle();
    if(issueResult.error)console.warn("Sayı bilgisi yüklenemedi:",issueResult.error);
    const issue=issueResult.data||null;
    const [eventResult,peopleResult,archiveResult,readerResult,memberVisualResult,editorialResult,periodHistoryResult,dailyContentResult,specialDayResult]=await Promise.all([
      db.from("historical_events").select("id,event_date,country_scope,headline,body,category,verification_status,source_count,independent_source_count,quality_score,is_published,is_suppressed").eq("event_date",dateValue).eq("is_suppressed",false).eq("is_published",true).order("quality_score",{ascending:false}).order("created_at",{ascending:true}),
      db.from("historical_people").select("id,event_date,person_name,record_type,description,verification_status").eq("event_date",dateValue).order("person_name"),
      issue ? db.from("archive_items").select("id,event_id,title,media_url,origin_url,license,attribution").eq("issue_id",issue.id).order("created_at",{ascending:false}).limit(1) : Promise.resolve({data:[],error:null}),
      db.from("reader_submissions").select("id,nickname,title,body,category,created_at,user_id").eq("status","approved").order("created_at",{ascending:false}),
      db.from("member_visual_submissions").select("id,user_id,visual_type,image_path,display_name,caption,created_at").eq("status","approved").order("created_at",{ascending:false}),
      db.from("newspaper_content").select("id,section_key,title,body,source_url").eq("status","published").order("published_at",{ascending:false}),
      db.from("period_history_events").select("id,day_month,event_year,event_text,source_url,source_name").eq("day_month",dateValue.slice(5)).order("event_year",{ascending:true}).limit(100),
      db.from("daily_content").select("id,content_date,section_key,title,body,extra_text,source_url,media_url,status").eq("content_date",dateValue).neq("section_key","special_day").order("sort_order",{ascending:true}),
      db.from("daily_content").select("content_date,title,body,status").eq("section_key","special_day").in("status",["published","archived"]).order("content_date",{ascending:true}).limit(1000)
    ]);
    if(eventResult.error)console.warn("Tarihî olaylar yüklenemedi; diğer bölümler yüklenmeye devam edecek:",eventResult.error);
    if(peopleResult.error)console.warn("Kişi kayıtları yüklenemedi:",peopleResult.error);
    if(archiveResult.error)console.warn("Arşiv görseli yüklenemedi:",archiveResult.error);
    if(readerResult.error)console.warn("Okur katkıları yüklenemedi:",readerResult.error);
    if(memberVisualResult.error)console.warn("Üye görsel paylaşımları yüklenemedi:",memberVisualResult.error);
    if(editorialResult.error)console.warn("Gazete içerikleri yüklenemedi:",editorialResult.error);
    if(periodHistoryResult.error)console.warn("Yıllık tarih arşivi yüklenemedi:",periodHistoryResult.error);
    if(dailyContentResult.error)console.warn("Günlük köşeler yüklenemedi:",dailyContentResult.error);
    if(specialDayResult.error)console.warn("Özel günler yüklenemedi:",specialDayResult.error);
    let events=eventResult.data||[];
    const people=peopleResult.data||[], archiveItems=archiveResult.data||[], readerStories=readerResult.data||[], memberVisuals=memberVisualResult.data||[], editorialItems=editorialResult.data||[], periodHistoryEvents=periodHistoryResult.data||[], dailyContentItems=dailyContentResult.data||[], specialDayItems=specialDayResult.data||[];
    activeManagedDailyDate=dateValue;activeManagedDailyItems=dailyContentItems;applyManagedDailyContent(dailyContentItems,dateValue);
    if(!dailyContentItems.length)await persistGeneratedDailyContent(db,dateValue);
    renderSpecialCountdown(specialDayItems,dateValue);
    const eventIds=events.map(e=>e.id);
    let eventSourceMap=new Map();
    if(eventIds.length){
      const linksResult=await db.from("event_sources").select("event_id,source_id").in("event_id",eventIds);
      if(linksResult.error)console.warn("Olay kaynak bağlantıları yüklenemedi:",linksResult.error);
      const sourceIds=[...new Set((linksResult.data||[]).map(x=>x.source_id))];
      if(sourceIds.length){
        const sourcesResult=await db.from("sources").select("id,institution,source_title,source_url,notes").in("id",sourceIds);
        if(sourcesResult.error)console.warn("Kaynak ayrıntıları yüklenemedi:",sourcesResult.error);
        const sourceMap=new Map((sourcesResult.data||[]).map(x=>[x.id,x]));
        for(const link of linksResult.data||[]){
          const source=sourceMap.get(link.source_id);
          if(!source)continue;
          if(!eventSourceMap.has(link.event_id))eventSourceMap.set(link.event_id,[]);
          eventSourceMap.get(link.event_id).push(source);
        }
      }
    }
    const isLikelyForeignLanguageEvent=value=>{
      const narrative=String(value||"").split(/\n{2,}/)[0].trim();
      if(!narrative)return false;
      const normalized=narrative.normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/ı/g,"i").toLocaleLowerCase("en-US");
      const words=normalized.split(/[^a-z0-9]+/).filter(Boolean);
      if(words.length<5)return false;
      const english=new Set(["the","and","of","from","with","during","under","after","before","first","last","was","were","is","are","by","on","in","at","for","to","as","when","who","which","that","its","his","her","their","has","had","have","been","into","over","against","between","until","while","born","died","captured","launched","opened","closed","signed","king","queen","president","army","forces","city","town","united","states","world","election","coronation","formed","founded","established","documented","sign","celebration","christmas","rome","recorded","released","published","announced","takes","took","control","becomes","became","kingdom","battle","death","birth","recognized","proclaimed","reigned","ruled","fought","defeated","invaded","founded"]);
      const german=new Set(["der","die","das","den","dem","des","ein","eine","einer","eines","und","oder","von","vom","zum","zur","mit","nach","uber","unter","durch","gegen","wird","wurde","werden","ist","war","sind","hat","haben","bei","als","auf","im","am","an","aus","fur","seine","ihrer","nicht","auch","stadt","krieg","schlacht","geboren","gestorben","koenig","koenigs","papst","kaiser","kaisers","reich","heiligen","getauft","taufen","nachweislich","ersten","übernimmt","uebernimmt","krönt","kroent","wird","wurden","wurde","lässt","laesst","sich","seine","seiner","ihre","ihren","ihrem","zum","zur","auf","aus","einer","einem","einen","denen","dass","auch","noch","hatte","hatten","während","waehrend"]);
      const turkish=new Set(["ve","bir","bu","su","ile","olarak","icin","olan","ise","hem","sonra","once","yilinda","tarihinde","tarafindan","oldu","edildi","yapildi","basladi","kabul","ilan","doneminde","acildi","kuruldu","imzalandi","secildi","dogdu","sehrinde","ulkesinde","sirasinda","sonucunda","uzerine","hakkinda","arasinda","gerceklesti","tamamlandi"]);
      const enCount=words.filter(w=>english.has(w)).length;
      const deCount=words.filter(w=>german.has(w)).length;
      const trCount=words.filter(w=>turkish.has(w)).length;
      const hasTrChars=/[çğışıÇĞİŞ]/.test(narrative);
      const hasTrMorphology=/\b[a-z]{4,}(?:larini|lerini|lari|leri|sinda|sinde|dan|den|tan|ten|dir|dır|dur|dür|tir|tır|tur|tür|mis|mış|mus|muş|di|dı|du|dü|ti|tı|tu|tü|yor|arak|erek|ince|irken|nin|nın|nun|nün)\b/i.test(normalized);
      if(trCount>=2||hasTrChars||hasTrMorphology)return false;
      return enCount>=2||deCount>=2;
    };
    const isTurkishEvent=text=>{
      const normalized=text.normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/ı/g,"i").toLocaleLowerCase("en-US");
      const tokens=new Set(normalized.split(/[^a-z0-9]+/).filter(Boolean));
      const markers=["turkiye","turk","turkey","turkish","osmanli","ottoman","selcuklu","seljuk","ankara","istanbul","izmir","bursa","edirne","konya","samsun","erzurum","sivas","canakkale","sakarya","amasya","trabzon","adana","antalya","diyarbakir","urfa","gaziantep","eskisehir","kayseri","corum","rize","mardin","bitlis","hakkari","tunceli","kars","agri","bingol","balikesir","kutahya","afyon","manisa","aydin","mersin","hatay","malatya","elazig","kirsehir","yozgat","tokat","giresun","artvin","bolu","duzce","zonguldak","kastamonu","nigde","nevsehir","mus","sirnak","batman","siirt","igdir","osmaniye","kilis","aksaray","karaman","bayburt","gumushane","sinop","tekirdag","kirklareli","bilecik","isparta","burdur","mugla","denizli","usak","kocaeli","yalova","tbmm","ataturk","necatigil","yok"];
      if(markers.some(marker=>tokens.has(marker)))return true;
      const phrases=["mustafa kemal","ismet inonu","adnan menderes","cumhuriyet halk partisi","turkiye cumhuriyeti","turkiye buyuk millet meclisi","meclis i mebusan","kurtulus savasi","milli mucadele","buyuk taarruz","misak i milli","demokratik toplum partisi","demokrasi partisi","demokrat parti","refah partisi","milliyetci hareket partisi","milli nizam partisi","milli selamet partisi","milli guvenlik kurulu","dogu illeri","birinci genel mufettislik","fikir ve sanat eserleri kanunu","hurriyet gazetesi","ahmet oktay","bebek maksim","van golu","van deprem","van cig","van da","lakap ve unvanlar kaldirildi","adana gorusmesi","sivas kongresi","erzurum kongresi","anadolu ve rumeli mudafaai hukuk","trabzon muhafaza i hukuk"];
      if(phrases.some(phrase=>normalized.includes(phrase)))return true;
      return normalized.includes("anayasa mahkemesi")&&!/(kanada|abd|amerika|birlesik krallik|guney afrika|isvec|fransa|almanya)/.test(normalized);
    };
    // Türkçe tarih akışını da yükle; Türkçe kaynaklı kayıtlar ve varsa makale görselleri kullanılır.
    // EOKA'ya toplu ve tartışmasız biçimde atıf yapan, 1963 olaylarını ve 25 Aralık uçuşlarını
    // tek bir anlatıda birleştiren eski takvim metni doğrulanmış kayıt olarak gösterilmez.
    const isRejectedCyprus1963FeedText=(value,year)=>{
      const normalized=String(value||"").normalize("NFKD")
        .replace(/[\u0300-\u036f]/g,"")
        .replace(/[ıİ]/g,"i")
        .toLocaleLowerCase("tr-TR")
        .replace(/[^a-z0-9]+/g," ")
        .trim();
      // 1963 Kıbrıs kaydında EOKA saldırıları ile 25 Aralık uçuşlarını
      // tek olay gibi birleştiren metin Türkçe canlı akıştan çıkarılır.
      return Number(year)===1963
        && normalized.includes("eoka")
        && normalized.includes("turklere karsi saldirilar")
        && normalized.includes("turkiye savas ucaklari");
    };
    try{
      const month=String(Number(dateValue.slice(5,7))).padStart(2,"0");
      const day=String(Number(dateValue.slice(8,10))).padStart(2,"0");
      const turkishResponse=await fetch("https://api.wikimedia.org/feed/v1/wikipedia/tr/onthisday/events/"+month+"/"+day,{
        headers:{"accept":"application/json"},
        signal:AbortSignal.timeout(12000)
      });
      if(turkishResponse.ok){
        const turkishFeed=await turkishResponse.json();
        const turkishItems=Array.isArray(turkishFeed.events)?turkishFeed.events.slice(0,40):[];
        // Canlı Türkçe tarih akışı her sayfa açılışında yeniden geldiği için,
        // yönetici silme kayıtlarını aynı keşif anahtarıyla burada da uygula.
        const {data:removedFeedRows,error:removedFeedError}=await db
          .from("content_removals").select("discovery_key").eq("issue_date",dateValue);
        if(removedFeedError)throw removedFeedError;
        const removedFeedKeys=new Set((removedFeedRows||[]).map(row=>String(row.discovery_key||"")).filter(Boolean));
        for(let index=0;index<turkishItems.length;index++){
          const item=turkishItems[index];
          const text=String(item.text||"").trim();
          const year=Number(item.year);
          const page=Array.isArray(item.pages)?item.pages.find(x=>x&&x.title):null;
          const pageTitle=String(page?.title||"").replaceAll("_"," ").trim();
          if(!text||!Number.isFinite(year))continue;
          if(isRejectedCyprus1963FeedText(text+" "+pageTitle,year))continue;
          const keyInput=dateValue+"|events|"+year+"|"+text;
          const digest=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(keyInput));
          const discoveryKey=Array.from(new Uint8Array(digest),byte=>byte.toString(16).padStart(2,"0")).join("");
          if(removedFeedKeys.has(discoveryKey))continue;
          const articleUrl=String(page?.content_urls?.desktop?.page||(
            pageTitle?"https://tr.wikipedia.org/wiki/"+encodeURIComponent(pageTitle.replace(/ /g,"_")):""
          ));
          const imageUrl=String(page?.thumbnail?.source||page?.originalimage?.source||"");
          events.push({
            id:"tr-onthisday-"+dateValue.slice(5)+"-"+year+"-"+index,
            event_date:dateValue,
            country_scope:isTurkishEvent(text+" "+pageTitle)?"turkiye":"world",
            headline:text,
            body:year+" yılında: "+text+"\n\nTürkçe tarih kaynağından alınan kayıttır.",
            category:"Türkçe tarih arşivi",
            verification_status:"source_pending",
            source_url:articleUrl,
            source_name:"Türkçe tarih akışı • Türkçe Wikipedia",
            image_url:imageUrl,
            image_source_url:articleUrl,
            image_alt:pageTitle||text
          });
        }
      }
    }catch(error){console.warn("Türkçe tarih akışı yüklenemedi:",error);}
    const existingEventKeys=new Set(events.map(e=>(e.headline||"").toLocaleLowerCase("tr").replace(/[^\p{L}\p{N}]+/gu," ").trim()));
    periodHistoryEvents.forEach(record=>{
      const headline=String(record.event_year)+" — "+record.event_text;
      const key=record.event_text.toLocaleLowerCase("tr").replace(/[^\p{L}\p{N}]+/gu," ").trim();
      if(existingEventKeys.has(key))return;
      events.push({id:"gaste-"+record.id,event_date:dateValue,country_scope:isTurkishEvent(record.event_text)?"turkiye":"world",headline,body:"Kaynak bağlantısı eklenmiştir; okuyucu ayrıntıları ilgili kaynaktan inceleyebilir.",category:"Arşiv kaydı",verification_status:"source_pending",source_url:record.source_url,source_name:record.source_name});
      existingEventKeys.add(key);
    });
    // Osmanlı kronolojisini ayrı bir kutu açmadan mevcut Türkiye haber akışına kat.
    // Bu veri yıl düzeyindedir; seçili günün yıl dönümüymüş gibi gösterilmez.
    try{
      const response=await fetch("https://raw.githubusercontent.com/padisahlaratlasi/padisahlar-atlasi-data/main/events.csv",{cache:"force-cache"});
      if(response.ok){
        const csv=await response.text();
        const parseCsv=(value)=>{
          const rows=[];let row=[],field="",quoted=false;
          for(let i=0;i<value.length;i++){
            const ch=value[i];
            if(quoted){
              if(ch==='"'&&value[i+1]==='"'){field+='"';i++;}
              else if(ch==='"')quoted=false;
              else field+=ch;
            }else if(ch==='"')quoted=true;
            else if(ch===","){row.push(field);field="";}
            else if(ch==="\n"){row.push(field);rows.push(row);row=[];field="";}
            else if(ch!=="\r")field+=ch;
          }
          if(field.length||row.length){row.push(field);rows.push(row);}
          return rows;
        };
        const rows=parseCsv(csv),headers=rows.shift()||[];
        const col=name=>headers.indexOf(name);
        const sourceRows=rows.map(row=>({
          id:row[col("id")],name:row[col("name_tr")],year:Number(row[col("year")]),
          type:row[col("type_tr")],sultan:row[col("sultan_tr")],source:row[col("source_url")]
        })).filter(x=>x.name&&Number.isFinite(x.year)&&String(x.year)!=="0"&&x.year>=1200&&x.year<=2026);
        if(sourceRows.length){
          const seed=(Number(dateValue.slice(5,7))*31+Number(dateValue.slice(8,10)))%sourceRows.length;
          const selected=Array.from({length:6},(_,i)=>sourceRows[(seed+i*7)%sourceRows.length]);
          selected.forEach(item=>{
            const id="ottoman-chronology-"+item.id;
            if(events.some(ev=>ev.id===id))return;
            events.push({
              id,event_date:dateValue,country_scope:"turkiye",
              headline:item.year+" — "+item.name,
              body:"Osmanlı tarihinden kronolojik seçki. Dönem: "+item.year+"; olay türü: "+(item.type||"tarihî olay")+(item.sultan?" • Hükümdar: "+item.sultan:"")+".",
              category:"Osmanlı tarihi",verification_status:"source_pending",
              source_url:item.source||"https://padisahlaratlasi.com/acik-veri/",
              source_name:"Osmanlı kronolojisi • Padişahlar Atlası",chronology_only:true,event_year:item.year
            });
          });
        }
      }
    }catch(error){console.warn("Osmanlı kronolojisi yüklenemedi:",error);}
    // Türkçe sayfada yabancı dilde kalmış başlık/açıklamalar gösterilmez.
    events=events.filter(ev=>!isLikelyForeignLanguageEvent(String(ev.headline||"")+" "+String(ev.body||"")));
    // Aynı tarihî olayı farklı cümlelerle veren kayıtları tek haberde birleştir.
    const normalizeEventText=value=>String(value||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/ı/g,"i").toLocaleLowerCase("en-US").replace(/\b(19|20)\d{2}\b/g," ").replace(/[^a-z0-9]+/g," ").trim();
    const stopEventWords=new Set(["yilinda","oldu","olarak","ile","icin","bir","the","and","was","were","from","that","this","its","of","in","on","at","to","ve","da","de","nin","nın","nun","nün","sonra","once"]);
    const eventTokens=value=>new Set(normalizeEventText(value).split(" ").filter(w=>w.length>2&&!stopEventWords.has(w)));
    const getEventYear=ev=>{const match=String(ev.body||ev.headline||"").match(/\b(1[0-9]{3}|20[0-2][0-9])\b/);return match?Number(match[0]):null;};
    const dedupedEvents=[];
    for(const ev of events){
      const tokens=eventTokens((ev.headline||"")+" "+(ev.body||""));
      const year=getEventYear(ev);
      let duplicate=null;
      if(tokens.size>=2&&year){
        duplicate=dedupedEvents.find(existing=>{
          if(getEventYear(existing)!==year)return false;
          const other=eventTokens((existing.headline||"")+" "+(existing.body||""));
          let overlap=0;for(const token of tokens)if(other.has(token))overlap++;
          return overlap/Math.max(1,Math.min(tokens.size,other.size))>=0.82 && Math.min(tokens.size,other.size)>=3;
        })||null;
      }
      if(!duplicate){dedupedEvents.push(ev);continue;}
      const merged=eventSourceMap.get(duplicate.id)||[];
      const incoming=eventSourceMap.get(ev.id)||[];
      eventSourceMap.set(duplicate.id,[...merged,...incoming]);
      if(ev.image_url&&!duplicate.image_url){
        duplicate.image_url=ev.image_url;
        duplicate.image_source_url=ev.image_source_url||ev.source_url;
        duplicate.image_alt=ev.image_alt||ev.headline;
      }
      if(ev.source_url){
        duplicate._mergedSources=duplicate._mergedSources||[];
        duplicate._mergedSources.push({institution:ev.source_name||"İlişkili kaynak",source_title:ev.headline,source_url:ev.source_url,notes:"Aynı olayın eşleşen ikinci kaydı; ayrı haber olarak gösterilmedi."});
      }
    }
    events.splice(0,events.length,...dedupedEvents);
    const engravingStory=document.getElementById("engraving-story");
    if(engravingStory){
      const engraving=document.querySelector(".engraving");
      const engravingImage=archiveItems.find(x=>x.media_url && x.origin_url);
      if(engraving){
        engraving.classList.toggle("has-photo",!!engravingImage);
        engraving.querySelector(".engraving-photo")?.remove();
        if(engravingImage){
          const photo=document.createElement("img");
          photo.className="engraving-photo";
          photo.src=engravingImage.media_url;
          photo.alt=engravingImage.title||"Tarihten bir arşiv fotoğrafı";
          photo.loading="eager";
          photo.onerror=()=>{photo.remove();engraving.classList.remove("has-photo");};
          engraving.prepend(photo);
        }
      }
      const candidates=events.filter(e=>e.headline && !/(bomb|patlama|saldır|katliam|cinayet|öldür|şehit|savaş|işgal|intihar|terör)/i.test(e.headline));
      const chosen=candidates[0]||events[0];
      engravingStory.replaceChildren();
      if(chosen){
        const label=document.createElement("span");
        label.textContent=chosen.verification_status==="verified"?"TARİHÎ KAYIT • DOĞRULANDI":"TARİHÎ KAYIT • KAYNAKLAR AŞAĞIDA";
        const heading=document.createElement("strong");heading.textContent=chosen.headline;
         const detail=document.createElement("small");detail.textContent=cleanShareText(chosen.body||"");
        engravingStory.append(label,heading,detail);
      }else{
        const label=document.createElement("span");label.textContent="BUGÜNÜN TARİHİNDEN";
        const heading=document.createElement("strong");heading.textContent="Bu tarih için kayıt bekleniyor.";
        const detail=document.createElement("small");detail.textContent="Otomatik tarih taraması tamamlandığında burada güncellenecek.";
        engravingStory.append(label,heading,detail);
      }
    }
    if(statusNode)statusNode.textContent=`${fmtDate} • ${events.length} tarihî olay, ${people.length} kişi kaydı.`;
    for(const [scope,id] of [["turkiye","turkiye"],["world","dunya"]]){
      const section=document.getElementById(id),holder=section?.querySelector(".placeholder-story");
      if(!holder)continue;
      const records=events.filter(e=>e.country_scope===scope);
      holder.replaceChildren();
      if(!records.length){
        const title=document.createElement("h3");title.textContent="Bu tarih için yayımlanmış kayıt yok";
        const p=document.createElement("p");p.textContent="Doğrulanmış olaylar yayımlandığında burada görünecek.";
        holder.append(title,p);continue;
      }
      const viewport=document.createElement("div");viewport.className="news-viewport";
      const track=document.createElement("div");track.className="news-track";
      const makeCard=(ev,withShare=true,isLoopCopy=false)=>{
        const card=document.createElement("article");card.className="news-card";card.id="event-"+ev.id+(isLoopCopy?"-copy":"");
        const chip=document.createElement("span");chip.className="date-chip";chip.textContent=ev.chronology_only?("TARİHTEN SEÇKİ • OSMANLI • "+ev.event_year):ev.source_name?("TARİHÎ KAYIT • "+ev.source_name.toLocaleUpperCase("tr-TR")):"TARİHÎ KAYIT";
        const h=document.createElement("h3");h.textContent=ev.headline;
         const p=document.createElement("p");p.textContent=cleanShareText(ev.body||"");
        card.append(chip,h,p);
        if(ev.image_url){
          const figure=document.createElement("figure");figure.className="event-image";
          const image=document.createElement("img");image.src=ev.image_url;image.alt=ev.image_alt||ev.headline;image.loading="lazy";image.decoding="async";
          image.onerror=()=>figure.remove();
          figure.append(image);
          if(ev.image_source_url){
            const credit=document.createElement("a");credit.href=ev.image_source_url;credit.target="_blank";credit.rel="noopener noreferrer";credit.textContent="Görsel kaynağı: Türkçe Wikipedia";figure.append(credit);
          }
          card.append(figure);
        }
        const linkedSources=(eventSourceMap.get(ev.id)||[])
          .filter(sourceRecord=>{
            const institution=String(sourceRecord.institution||"");
            const title=String(sourceRecord.source_title||"");
            const notes=String(sourceRecord.notes||"");
            if(/wikimedia|wikipedia/i.test(institution))return false;
            // Genel arama formları ve sorgu sayfaları gerçek belge eşleşmesi değildir.
            if(/katalog araması|katalog arama:|tutanak ve karar araması|gazete ve dergi araması|arama bağlantısıdır|formda aranacak ifade/i.test(title+" "+notes))return false;
            if(/^(Library of Congress — resmî dijital koleksiyon|Europeana — Avrupa kültürel miras koleksiyonları)$/.test(institution))return false;
            return true;
          })
          .sort((a,b)=>{
            const rank=name=>["T.C. Cumhurbaşkanlığı Devlet Arşivleri Başkanlığı","Türk Tarih Kurumu Arşivi — katalog sonucu (otomatik aday)","Türk Tarih Kurumu Arşivi","Türkiye Büyük Millet Meclisi — Tutanak Arşivi","Millî Kütüphane — Süreli Yayınlar","Library of Congress — SRU katalog sonucu (otomatik aday)","Library of Congress — katalog sonucu (otomatik aday)","Library of Congress — resmî dijital koleksiyon","Europeana — Avrupa kültürel miras koleksiyonları"].indexOf(name);
            const ar=rank(a.institution),br=rank(b.institution);
            return (ar<0?99:ar)-(br<0?99:br);
          });
        const sourceItems=[...linkedSources,...(ev._mergedSources||[])].slice(0,8).filter(sourceRecord=>sourceRecord.source_url).map(sourceRecord=>({
          label:/^Library of Congress — (?:SRU )?katalog sonucu/i.test(sourceRecord.institution||"") ? "Library of Congress: "+String(sourceRecord.source_title||"Katalog kaydı").slice(0,72) : /^Türk Tarih Kurumu Arşivi — katalog sonucu/i.test(sourceRecord.institution||"") ? "Türk Tarih Kurumu: "+String(sourceRecord.source_title||"Katalog kaydı").slice(0,72) : sourceRecord.institution,
          url:sourceRecord.source_url,
          note:sourceRecord.notes||sourceRecord.source_title||sourceRecord.institution
        }));
        if(ev.source_url)sourceItems.push({label:ev.source_name||"Kaynak kaydı",url:ev.source_url,note:""});
        const uniqueSources=[...new Map(sourceItems.map(item=>[item.url,item])).values()];
        if(uniqueSources.length){
          const sourcePanel=document.createElement("div");sourcePanel.className="event-sources";
          const sourceButton=document.createElement("button");sourceButton.type="button";sourceButton.className="event-sources-toggle";sourceButton.setAttribute("aria-expanded","false");
          sourceButton.innerHTML='<span class="event-sources-icon" aria-hidden="true">↗</span><span>Kaynaklar</span><span class="event-sources-count">'+uniqueSources.length+'</span><span class="event-sources-chevron" aria-hidden="true">⌄</span>';
          const sourceList=document.createElement("div");sourceList.className="event-sources-list";sourceList.hidden=true;
          uniqueSources.forEach(item=>{
            const source=document.createElement("a");source.className="event-source-link";source.href=item.url;source.target="_blank";source.rel="noopener noreferrer";source.textContent=item.label+" ↗";if(item.note)source.title=item.note;sourceList.append(source);
          });
          sourceButton.addEventListener("click",()=>{
            const opening=sourceList.hidden;sourceList.hidden=!opening;sourceButton.setAttribute("aria-expanded",String(opening));sourcePanel.classList.toggle("is-open",opening);
          });
          sourcePanel.append(sourceButton,sourceList);card.append(sourcePanel);
        }
        if(withShare){card.append(makeQuickShare(ev.headline,ev.body,card.id));}return card;
      };
      // Haber kartları tek kez oluşturulur; otomatik akış aynı kartları sırayla dolaştırır.
      records.forEach(ev=>track.append(makeCard(ev)));
      viewport.append(track);
      const resume=document.createElement("button");
      resume.type="button";
      resume.className="news-resume";
      resume.textContent="Otomatik akışa dön";
      resume.hidden=true;
      let lastFrame=0,pausedByPointer=false;
      const ticker=now=>{
        const maxScroll=viewport.scrollHeight-viewport.clientHeight;
        if(!viewport.classList.contains("is-manual")&&!pausedByPointer&&records.length>1&&maxScroll>4){
          if(lastFrame){
            viewport.scrollTop+=(now-lastFrame)*0.022;
            if(viewport.scrollTop>=maxScroll)viewport.scrollTop=0;
          }
        }
        lastFrame=now;
        requestAnimationFrame(ticker);
      };
      viewport.addEventListener("wheel",()=>{
        viewport.classList.add("is-manual");
        resume.hidden=false;
      },{passive:true});
      viewport.addEventListener("touchstart",()=>{
        viewport.classList.add("is-manual");
        resume.hidden=false;
      },{passive:true});
      viewport.addEventListener("pointerdown",()=>{
        viewport.classList.add("is-manual");
        resume.hidden=false;
      });
      viewport.addEventListener("pointerenter",()=>{pausedByPointer=true;});
      viewport.addEventListener("pointerleave",()=>{pausedByPointer=false;lastFrame=0;});
      resume.addEventListener("click",()=>{
        viewport.scrollTop=0;
        viewport.classList.remove("is-manual");
        resume.hidden=true;
        lastFrame=0;
      });
      holder.append(viewport,resume);
      requestAnimationFrame(ticker);
    }
    const witnessSection=document.querySelector(".witness");
    const witness=document.querySelector(".witness-archive");
    const witnessTitle=document.getElementById("witness-title");
    const witnessDate=document.getElementById("witness-date");
    const witnessRecord=document.querySelector(".witness-record");
    const witnessStory=document.querySelector(".witness-story");
    const item=archiveItems[0];
    if(witnessSection&&witness&&witnessTitle&&witnessDate&&witnessRecord){
      witness.replaceChildren();
      witnessRecord.replaceChildren();
      if(item){
        witnessSection.hidden=false;
        witnessTitle.textContent="O Günün Tanığı";
        witnessDate.dataset.gregorianDate=issue.issue_date||dateValue;
        witnessDate.textContent="GAZETE YAYIN TARİHİ • "+formatCalendarDate(new Date(witnessDate.dataset.gregorianDate+"T12:00:00"),selectedCalendarType);
        if(witnessStory){
          witnessStory.replaceChildren();
          const paragraph=document.createElement("p");
          paragraph.textContent=String(item.title||"").toLowerCase().includes("turkey cia map")
            ?"Türkiye'nin coğrafi konumunu ve sınırlarını gösteren tarihî harita."
            :"Bu tarihî görsel, ait olduğu arşiv belgesini göstermektedir.";
          witnessStory.append(paragraph);
          witnessStory.hidden=false;
        }
        if(item.media_url){
          const image=document.createElement("img");
          image.className="archive-real-image";
          image.src=item.media_url;
          image.alt=item.title||"Tarihî arşiv belgesi";
          image.loading="eager";
          image.decoding="async";
          image.onerror=()=>{
            const fileName=item.origin_url?.includes("/wiki/File:")?decodeURIComponent((item.origin_url.split("/wiki/File:")[1]||"").split("#")[0]):"";
            if(fileName&&!image.dataset.fallback){
              image.dataset.fallback="1";
              image.src="https://commons.wikimedia.org/wiki/Special:Redirect/file/"+encodeURIComponent(fileName);
            }else{
              image.remove();
              const note=document.createElement("p");
              note.className="archive-image-note";
              note.textContent="Belge görseli şu anda kaynağından yüklenemiyor.";
              witness.append(note);
            }
          };
          witness.append(image);
        }
        if(item.origin_url){
          const link=document.createElement("a");
          link.className="archive-image-note";
          link.href=item.origin_url;
          link.target="_blank";
          link.rel="noopener noreferrer";
          link.textContent="Özgün arşiv kaynağını aç ↗";
          witness.append(link);
        }
        const label=document.createElement("span");
        label.className="record-label";
        label.textContent="ARŞİV KÜNYESİ";
        witnessRecord.append(label);
        for(const [name,value] of [["Belge / fotoğraf",item.title],["Eser sahibi / katkı",item.attribution],["Hak bilgisi",item.license]]){
          if(!value)continue;
          const p=document.createElement("p"),strong=document.createElement("strong");
          strong.textContent=name+": ";
          p.append(strong,document.createTextNode(value));
          witnessRecord.append(p);
        }
        witnessRecord.hidden=false;
      }else{
        witnessSection.hidden=true;
      }
    }
     const peopleGrid=document.querySelector(".people-scroll .people-grid");
    if(peopleGrid){
      const groups=[{type:"born",label:"BUGÜN DOĞANLAR",fallback:"Bu tarihte dünyaya gelen kişiler henüz eklenmedi."},{type:"died",label:"VEFAT EDENLER",fallback:"Bu tarihte hayatını kaybeden kişiler henüz eklenmedi."}];
      peopleGrid.replaceChildren();
      groups.forEach(group=>{
        const wrap=document.createElement("div"),label=document.createElement("h3");label.className="people-column-title";label.textContent=group.label;wrap.append(label);
        const records=people.filter(p=>p.record_type===group.type);
        if(!records.length){const p=document.createElement("p");p.textContent=group.fallback;wrap.append(p);}
        records.forEach(person=>{const item=document.createElement("div");item.className="person-mini";const h=document.createElement("h3");h.textContent=person.person_name;item.append(h);if(person.description){const p=document.createElement("p");p.className="person-description";p.textContent=person.description;item.append(p);}wrap.append(item);});
        peopleGrid.append(wrap);
      });
    }
    const headlineItem=editorialItems.find(x=>x.section_key==="today_headline");
    const sliceItem=editorialItems.find(x=>x.section_key==="historical_slice");
    const headlineNode=document.getElementById("editorial-headline");
    const sliceNode=document.getElementById("editorial-slice");
    if(headlineNode&&headlineItem){headlineNode.hidden=false;headlineNode.querySelector("h2").textContent=headlineItem.title;headlineNode.querySelector("p:not(.kicker)").textContent=headlineItem.body;}
    if(sliceNode&&sliceItem){sliceNode.hidden=false;sliceNode.querySelector("h2").textContent=sliceItem.title;sliceNode.querySelector("p:not(.kicker)").textContent=sliceItem.body;}
    const visualUrlById=new Map();
    await Promise.all(memberVisuals.map(async visual=>{
      const {data,error}=await db.storage.from("member-visuals").createSignedUrl(visual.image_path,3600);
      if(!error&&data?.signedUrl)visualUrlById.set(visual.id,data.signedUrl);
    }));
    const avatarByUser=new Map();
    memberVisuals.filter(v=>v.visual_type==="avatar").forEach(v=>{if(!avatarByUser.has(v.user_id))avatarByUser.set(v.user_id,visualUrlById.get(v.id));});
    const readerList=document.getElementById("reader-public-list");
    if(readerList){
      readerList.replaceChildren();
      if(!readerStories.length){const empty=document.createElement("p");empty.textContent="Henüz yayımlanmış okur katkısı yok. Onaylanan yazılar bu alanda yer alacak.";readerList.append(empty);}
      else{
        const controls=document.createElement("div");controls.className="reader-archive-controls";
        const mode=document.createElement("select");mode.setAttribute("aria-label","Yazıları gruplandır");mode.innerHTML='<option value="all">Tüm yazılar</option><option value="category">Kategorilere göre</option><option value="author">Yazarlara göre</option>';
        const filter=document.createElement("select");filter.setAttribute("aria-label","Kategori veya yazar seç");filter.hidden=true;
        const cards=document.createElement("div");cards.className="reader-archive-results";
        const categories=[...new Set(readerStories.map(s=>s.category||"Genel"))].sort((a,b)=>a.localeCompare(b,"tr"));
        const authorKey=s=>s.user_id?"member:"+s.user_id:"guest:"+String(s.nickname||"Bir okur").toLocaleLowerCase("tr");
        const authorNames=new Map();readerStories.forEach(s=>authorNames.set(authorKey(s),(s.nickname||"Bir okur")+(s.user_id?" • Üye":" • Misafir")));
        function renderReaderArchive(){
          const kind=mode.value,selected=filter.value;
          filter.hidden=kind==="all";
          filter.replaceChildren();
          if(kind==="category")categories.forEach(v=>{const o=document.createElement("option");o.value=v;o.textContent=v;filter.append(o);});
          if(kind==="author")[...authorNames.entries()].sort((a,b)=>a[1].localeCompare(b[1],"tr")).forEach(([v,n])=>{const o=document.createElement("option");o.value=v;o.textContent=n;filter.append(o);});
          if(kind!=="all"&&selected&&[...filter.options].some(o=>o.value===selected))filter.value=selected;
          const current=kind==="all"?readerStories:readerStories.filter(s=>kind==="category"?(s.category||"Genel")===filter.value:authorKey(s)===filter.value);
          cards.replaceChildren();
          current.forEach(story=>{
            const article=document.createElement("article");article.className="reader-story";
            const category=document.createElement("span");category.className="mini-label";category.textContent=story.category||"OKUR KATKISI";
            const heading=document.createElement("h3");heading.textContent=story.title;
            const byline=document.createElement("p");byline.className="reader-byline";const author=document.createElement("span");author.className="reader-author-name";author.textContent=story.nickname||"Bir okur";const role=document.createElement("span");role.className=story.user_id?"reader-author-role is-member":"reader-author-role is-guest";role.textContent=story.user_id?"ÜYE":"MİSAFİR";const date=document.createElement("time");date.className="reader-story-date";date.dateTime=story.created_at||"";date.textContent=new Date(story.created_at).toLocaleDateString("tr-TR");if(story.user_id&&avatarByUser.get(story.user_id)){const avatar=document.createElement("img");avatar.className="reader-member-avatar";avatar.src=avatarByUser.get(story.user_id);avatar.alt="Üye profil fotoğrafı";byline.append(avatar);}byline.append(author,role,date);
            const body=document.createElement("p");body.textContent=story.body;
            article.append(category,heading,byline,body);cards.append(article);
          });
          if(!current.length){const empty=document.createElement("p");empty.textContent="Bu grupta henüz yazı yok.";cards.append(empty);}
        }
        mode.addEventListener("change",()=>{filter.value="";renderReaderArchive();});
        filter.addEventListener("change",renderReaderArchive);
        controls.append(mode,filter);readerList.append(controls,cards);renderReaderArchive();
      }
    }
    const gallery=document.getElementById("member-gallery-public");
    if(gallery){
      gallery.replaceChildren();
      const galleryItems=memberVisuals.filter(v=>v.visual_type==="gallery"&&visualUrlById.has(v.id));
      if(!galleryItems.length){
        const empty=document.createElement("p");empty.className="member-gallery-empty";
        empty.textContent="Henüz yönetici onayından geçmiş üye fotoğrafı yok.";gallery.append(empty);
      }else{
        const grouped=new Map();
        galleryItems.forEach(item=>{const key=item.user_id||("guest-"+item.id);if(!grouped.has(key))grouped.set(key,[]);grouped.get(key).push(item);});
        grouped.forEach((items,userId)=>{
          const member=document.createElement("section");member.className="member-gallery-member";
          const first=items[0],authorLine=document.createElement("div");authorLine.className="member-gallery-author";
          const avatarUrl=avatarByUser.get(userId);
          if(avatarUrl){const avatar=document.createElement("img");avatar.className="reader-member-avatar";avatar.src=avatarUrl;avatar.alt="Üye profil fotoğrafı";authorLine.append(avatar);}
          const name=document.createElement("h3");name.textContent=first.display_name||"Üye";
          const role=document.createElement("span");role.className="reader-author-role is-member";role.textContent="ÜYE";
          const count=document.createElement("span");count.className="member-gallery-count";count.textContent=items.length+" fotoğraf";
          authorLine.append(name,role,count);
          const viewport=document.createElement("div");viewport.className="member-gallery-viewport";viewport.setAttribute("aria-label",(first.display_name||"Üye")+" fotoğrafları; yatay haber bandı");
          const track=document.createElement("div");track.className="member-gallery-track";
          const makePhoto=(item,duplicate=false)=>{
            const tile=document.createElement("figure");tile.className="member-gallery-tile";
            if(duplicate)tile.setAttribute("aria-hidden","true");
            const img=document.createElement("img");img.className="gallery-photo";img.src=visualUrlById.get(item.id);img.alt=item.caption||"Üye fotoğraf paylaşımı";img.loading="lazy";img.tabIndex=duplicate?-1:0;img.setAttribute("role","button");img.setAttribute("aria-label","Fotoğrafı büyüt");
            tile.append(img);
            if(item.caption){const caption=document.createElement("figcaption");caption.textContent=item.caption;tile.append(caption);}
            const date=document.createElement("time");date.dateTime=item.created_at||"";date.textContent=new Date(item.created_at).toLocaleDateString("tr-TR");tile.append(date);
            return tile;
          };
          items.forEach(item=>track.append(makePhoto(item)));
          viewport.append(track);
          const resume=document.createElement("button");resume.type="button";resume.className="news-resume member-gallery-resume";resume.textContent="Otomatik akışa dön";resume.hidden=true;
          let lastFrame=0;
          const ticker=(now)=>{
            if(!viewport.classList.contains("is-manual")&&items.length>1&&viewport.scrollWidth>viewport.clientWidth){
              if(lastFrame){viewport.scrollLeft+=(now-lastFrame)*0.022;const endPoint=viewport.scrollWidth-viewport.clientWidth;if(endPoint>0&&viewport.scrollLeft>=endPoint)viewport.scrollLeft=0;}
            }
            lastFrame=now;requestAnimationFrame(ticker);
          };
          viewport.addEventListener("wheel",()=>{viewport.classList.add("is-manual");resume.hidden=false;},{passive:true});
          viewport.addEventListener("touchstart",()=>{viewport.classList.add("is-manual");resume.hidden=false;},{passive:true});
          viewport.addEventListener("pointerdown",()=>{viewport.classList.add("is-manual");resume.hidden=false;});
          resume.addEventListener("click",()=>{viewport.scrollLeft=0;viewport.classList.remove("is-manual");resume.hidden=true;lastFrame=0;});
          viewport.addEventListener("click",e=>{
            const img=e.target.closest("img.gallery-photo");if(!img||img.closest('[aria-hidden="true"]'))return;
            const dialog=document.getElementById("gallery-lightbox"),large=dialog?.querySelector("img"),captionNode=dialog?.querySelector(".gallery-lightbox-caption");
            if(dialog&&large){
              const tile=img.closest(".member-gallery-tile"),caption=tile?.querySelector("figcaption")?.textContent||"";
              large.src=img.src;large.alt=img.alt;
              if(captionNode){captionNode.textContent=caption;captionNode.hidden=!caption;}
              if(typeof dialog.showModal==="function")dialog.showModal();else window.open(img.src,"_blank","noopener");
            }
          });
          viewport.addEventListener("keydown",e=>{if((e.key==="Enter"||e.key===" ")&&e.target.matches("img.gallery-photo")){e.preventDefault();e.target.click();}});
          member.append(authorLine,viewport,resume);gallery.append(member);
          requestAnimationFrame(ticker);
        });
      }
    }
    const lightbox=document.getElementById("gallery-lightbox");
    if(lightbox&&!lightbox.dataset.bound){
      lightbox.dataset.bound="true";
      lightbox.querySelector(".gallery-lightbox-close")?.addEventListener("click",()=>lightbox.close());
      lightbox.addEventListener("click",e=>{if(e.target===lightbox)lightbox.close();});
    }
    const hintNode=document.getElementById("calendar-hint");
    if(hintNode)hintNode.textContent=issue||events.length||people.length?fmtDate+" tarihli arşiv kayıtları görüntüleniyor.":"Bu tarih için henüz arşiv kaydı bulunmuyor.";
  }catch(error){
    console.error("Tarihî sayı yüklenemedi:",error);
    const statusNode=document.getElementById("data-status");
    if(statusNode)statusNode.textContent="Tarihî kayıtlar yüklenemedi: "+(error?.message||"Bağlantı hatası");
    const hintNode=document.getElementById("calendar-hint");
    if(hintNode)hintNode.textContent="Arşiv verileri şu anda yüklenemedi. Lütfen daha sonra yeniden deneyin.";
  }
}
updateDateCounter(selectedHistoryDate);renderEditionShare();

// Paylaşılan veya doğrudan açılan bölüm bağlantısını, sayfa ve tarihli içerikler
// yüklendikten sonra yeniden konumlandır. Böylece ilk yüklemedeki geç kaymalar önlenir.
function scrollToHashTarget(){
 const hash=window.location.hash;
 if(!hash)return;
 let target=null;
 try{target=document.getElementById(decodeURIComponent(hash.slice(1)));}catch(error){}
 if(!target)return;
 requestAnimationFrame(()=>requestAnimationFrame(()=>target.scrollIntoView({behavior:"auto",block:"start"})));
}
window.addEventListener("hashchange",scrollToHashTarget);
const pageLoadReady=document.readyState==="complete"?Promise.resolve():new Promise(resolve=>window.addEventListener("load",resolve,{once:true}));
Promise.all([loadPublishedDate(selectedHistoryDate),pageLoadReady]).then(scrollToHashTarget);
const workPolicyDialog=document.getElementById("work-policy-dialog");
document.getElementById("open-work-policy")?.addEventListener("click",event=>{event.preventDefault();workPolicyDialog?.showModal();});
document.getElementById("work-policy-close")?.addEventListener("click",()=>workPolicyDialog?.close());
workPolicyDialog?.addEventListener("click",event=>{if(event.target===workPolicyDialog)workPolicyDialog.close();});

