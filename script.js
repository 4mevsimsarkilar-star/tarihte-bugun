const now = new Date();
const monthNames = ["Ocak","Şubat","Mart","Nisan","Mayıs","Haziran","Temmuz","Ağustos","Eylül","Ekim","Kasım","Aralık"];
const weekdays = ["Pazar","Pazartesi","Salı","Çarşamba","Perşembe","Cuma","Cumartesi"];
const fmt = new Intl.DateTimeFormat("tr-TR",{day:"numeric",month:"long",year:"numeric"});
document.getElementById("today-label").textContent = `${now.getDate()} ${monthNames[now.getMonth()].toLocaleUpperCase("tr-TR")} ${now.getFullYear()} • ${weekdays[now.getDay()].toLocaleUpperCase("tr-TR")}`;
document.getElementById("date-long").textContent = fmt.format(now);
document.getElementById("edition-date").textContent = `${now.getDate()} ${monthNames[now.getMonth()].toLocaleUpperCase("tr-TR")}`;
document.getElementById("year").textContent = now.getFullYear();

const istanbulToday = new Intl.DateTimeFormat("en-CA",{timeZone:"Europe/Istanbul",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date());
const dateCounter = document.getElementById("date-counter");
const calendarPanel = document.getElementById("history-calendar");
const calendarDays = document.getElementById("calendar-days");
const calendarMonth = document.getElementById("calendar-month");
let calendarCursor = new Date(istanbulToday+"T12:00:00");
const requestedDate = new URLSearchParams(window.location.search).get("date");
let selectedHistoryDate = /^\d{4}-\d{2}-\d{2}$/.test(requestedDate||"") ? requestedDate : istanbulToday;
function isoLocalDate(date){return date.getFullYear()+"-"+String(date.getMonth()+1).padStart(2,"0")+"-"+String(date.getDate()).padStart(2,"0");}
function updateDateCounter(value){
 if(!value)return; selectedHistoryDate=value;
 const shareUrl=new URL(window.location.href);shareUrl.searchParams.set("date",value);history.replaceState(null,"",shareUrl.pathname+shareUrl.search+shareUrl.hash);
 renderEditionShare();
 const selected=new Date(value+"T12:00:00");
 dateCounter.textContent="✦ "+selected.getDate()+" "+monthNames[selected.getMonth()].toLocaleUpperCase("tr-TR")+" "+selected.getFullYear()+" ▾";
 dateCounter.setAttribute("aria-label","Takvimden tarih seç: "+selected.getDate()+" "+monthNames[selected.getMonth()]+" "+selected.getFullYear());
}
function pageShareUrl(anchor=""){const u=new URL(window.location.href);u.searchParams.set("date",selectedHistoryDate);u.hash=anchor;return u.toString();}
function makeShareTools(title,description="",anchor=""){
 const wrap=document.createElement("div");wrap.className="share-actions share-dropdown";
 const trigger=document.createElement("button");trigger.type="button";trigger.className="share-link share-trigger";trigger.textContent="↗ Paylaş";trigger.setAttribute("aria-expanded","false");
 const menu=document.createElement("div");menu.className="share-menu";menu.hidden=true;
 const url=pageShareUrl(anchor),textContent=[title,description].filter(Boolean).join(" — ");
 const options=[
  ["WhatsApp","https://wa.me/?text="+encodeURIComponent(textContent+" "+url),"whatsapp"],
  ["Facebook","https://www.facebook.com/sharer/sharer.php?u="+encodeURIComponent(url),"facebook"],
  ["X","https://x.com/intent/post?text="+encodeURIComponent(textContent)+"&url="+encodeURIComponent(url),"x"],
  ["Telegram","https://t.me/share/url?url="+encodeURIComponent(url)+"&text="+encodeURIComponent(textContent),"telegram"],
  ["E-posta","mailto:?subject="+encodeURIComponent(title)+"&body="+encodeURIComponent(textContent+"\n"+url),"email"]
 ];
 options.forEach(([label,href,kind])=>{const link=document.createElement("a");link.href=href;link.className="share-menu-item share-"+kind;link.textContent=label;if(kind!=="email"){link.target="_blank";link.rel="noopener noreferrer";}menu.append(link);});
 const native=document.createElement("button");native.type="button";native.className="share-menu-item";native.textContent="Diğer uygulamalar (NSosyal dahil)";
 native.addEventListener("click",async()=>{try{if(navigator.share){await navigator.share({title,text:description||title,url});}else{await navigator.clipboard.writeText(url);native.textContent="Bağlantı kopyalandı";}}catch(e){if(e?.name!=="AbortError"){} }});
 menu.append(native);
 const copy=document.createElement("button");copy.type="button";copy.className="share-menu-item";copy.textContent="Bağlantıyı kopyala";
 copy.addEventListener("click",async()=>{try{await navigator.clipboard.writeText(url);copy.textContent="Kopyalandı ✓";}catch{const input=document.createElement("textarea");input.value=url;document.body.append(input);input.select();try{document.execCommand("copy");copy.textContent="Kopyalandı ✓";}catch{copy.textContent="Kopyalanamadı";}input.remove();}setTimeout(()=>copy.textContent="Bağlantıyı kopyala",1600);});
 menu.append(copy);trigger.addEventListener("click",()=>{const opening=menu.hidden;document.querySelectorAll(".share-menu").forEach(m=>{m.hidden=true;const t=m.parentElement?.querySelector(".share-trigger");if(t)t.setAttribute("aria-expanded","false");});menu.hidden=!opening;trigger.setAttribute("aria-expanded",String(opening));});
 wrap.append(trigger,menu);return wrap;
}
function makeQuickShare(title,description="",anchor=""){return makeShareTools(title,description,anchor);}
function renderEditionShare(){const host=document.querySelector("#edition-share .share-actions");if(host){host.replaceWith(makeShareTools("Tarihte Bugün • "+selectedHistoryDate));}}
function renderHistoryCalendar(){
 const year=calendarCursor.getFullYear(),month=calendarCursor.getMonth();
 calendarMonth.textContent=monthNames[month]+" "+year;calendarDays.innerHTML="";
 const offset=(new Date(year,month,1).getDay()+6)%7,count=new Date(year,month+1,0).getDate();
 for(let i=0;i<offset;i++){const blank=document.createElement("span");blank.className="empty";calendarDays.append(blank);}
 for(let day=1;day<=count;day++){
  const value=isoLocalDate(new Date(year,month,day)),button=document.createElement("button");
  button.type="button";button.textContent=day;button.dataset.date=value;
  if(value===selectedHistoryDate)button.classList.add("selected");
  if(value===istanbulToday)button.classList.add("today");
  calendarDays.append(button);
 }
}
dateCounter?.addEventListener("click",()=>{
 const opening=calendarPanel.hidden;calendarPanel.hidden=!opening;
 dateCounter.setAttribute("aria-expanded",String(opening));if(opening)renderHistoryCalendar();
});
document.getElementById("calendar-prev")?.addEventListener("click",()=>{calendarCursor=new Date(calendarCursor.getFullYear(),calendarCursor.getMonth()-1,1);renderHistoryCalendar();});
document.getElementById("calendar-next")?.addEventListener("click",()=>{calendarCursor=new Date(calendarCursor.getFullYear(),calendarCursor.getMonth()+1,1);renderHistoryCalendar();});
calendarDays?.addEventListener("click",event=>{
 const button=event.target.closest("button[data-date]");if(!button)return;
 const value=button.dataset.date;calendarPanel.hidden=true;dateCounter.setAttribute("aria-expanded","false");
 updateDateCounter(value);loadPublishedDate(value);
});
document.addEventListener("click",event=>{
 if(calendarPanel&&!calendarPanel.hidden&&!event.target.closest(".nav-date-control")){calendarPanel.hidden=true;dateCounter.setAttribute("aria-expanded","false");}
});
updateDateCounter(istanbulToday);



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
const dailyWords=["letafet","latif","zarafet","nezaket","incelik","naif","müşfik","şefkat","merhamet","muhabbet","ülfet","vefa","sadakat","kanaat","itidal","sükûnet","huzur","esenlik","dirlik","gönül","güzide","müjde","esin","ilham","sezgi","feraset","basiret","hikmet","irfan","marifet","kıvanç","sevinç","neşe","şevk","coşku","heyecan","umut","teselli","teskin","dayanışma","ahenk","uyum","denge","dingin","sükûn","ferahlık","şavk","çerağ","yadigâr","hatıra","özlem","hasret","vuslat","kavuşma","bahar","tomurcuk","filiz","çiğdem","lale","nergis","menekşe","şebnem","revnak","parıltı","ışık","aydınlık","seher","şafak","ufuk","engin","özgün","seçkin","nadide","ender","müstesna","hoşnut","şükran","minnet","ikram","lütuf","ihsan","ünsiyet"];\nconst dailyGirls=[
 ["Umay","Türk mitolojisinde çocukları koruduğuna inanılan tanrıça"],["Duru","Bulanık olmayan, temiz; saf"],["Ayla","Ayın ve güneşin etrafındaki ışık halkası"],["Nehir","Büyük akarsu"],["Ece","Kraliçe, güzel kadın"],["İlke","Temel düşünce, prensip"],["Bahar","İlkbahar mevsimi"],["Deniz","Yeryüzünün büyük bölümünü kaplayan tuzlu su kütlesi"]
];
const dailyBoys=[
 ["Alp","Yiğit, kahraman"],["Aras","Doğu Anadolu'da doğup Hazar Denizi'ne dökülen akarsu"],["Doruk","Dağ, tepe gibi yüksek yerlerin en üst noktası"],["Eren","Ermiş, iyi yetişmiş kimse"],["Barış","Savaşın sona ermesi, uzlaşma"],["Umut","Olması beklenilen veya olacağı düşünülen şey"],["Deniz","Yeryüzünün büyük bölümünü kaplayan tuzlu su kütlesi"],["Toprak","Yerkabuğunun yüzeyini kaplayan, bitkilerin yetiştiği madde"]
];
function dayIndex(length){const parts=new Intl.DateTimeFormat("en-CA",{timeZone:"Europe/Istanbul",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date()).split("-").map(Number);const dayNumber=Math.floor(Date.UTC(parts[0],parts[1]-1,parts[2])/86400000);return ((dayNumber%length)+length)%length;}
async function renderDailyCulture(){
 const quote=document.getElementById("daily-quote");if(quote)quote.textContent="“"+dailyQuotes[dayIndex(dailyQuotes.length)]+"”";
 const wordNode=document.getElementById("daily-word"),meaningNode=document.getElementById("daily-word-meaning"),linkNode=document.getElementById("daily-word-link");
 if(meaningNode)meaningNode.textContent="TDK sözlüğünden kelime seçiliyor…";
 try{
  const response=await fetch("https://sozluk.gov.tr/autocomplete.json",{cache:"no-cache"});
  if(!response.ok)throw new Error("TDK kelime listesi alınamadı");
  const catalogue=await response.json();
  const officialWords=new Set((Array.isArray(catalogue)?catalogue:[]).map(item=>String(item.madde||"").trim().toLocaleLowerCase("tr-TR")));
  const eligible=dailyWords.filter(word=>officialWords.has(word.toLocaleLowerCase("tr-TR")));
  if(!eligible.length)throw new Error("Seçki için TDK kaydı bulunamadı");
  const word=eligible[dayIndex(eligible.length)];
  if(wordNode)wordNode.textContent=word.charAt(0).toLocaleUpperCase("tr-TR")+word.slice(1);
  if(linkNode)linkNode.href="https://sozluk.gov.tr/?ara="+encodeURIComponent(word);
  const detail=await fetch("https://sozluk.gov.tr/gts?ara="+encodeURIComponent(word),{cache:"no-cache"});
  if(!detail.ok)throw new Error("TDK kelime anlamı alınamadı");
  const data=await detail.json(),entry=Array.isArray(data)?data.find(item=>String(item.madde||"").toLocaleLowerCase("tr-TR")===word.toLocaleLowerCase("tr-TR"))||data[0]:null;
  const meaning=(entry?.anlamlarListe||[]).map(item=>item.anlam).filter(Boolean).slice(0,2).join(" • ");
  if(meaningNode)meaningNode.textContent=meaning||"Bu kelimenin anlamı TDK sayfasında görüntülenebilir.";
 }catch(error){
  console.warn("TDK günün kelimesi yüklenemedi:",error);
  if(wordNode)wordNode.textContent="TDK sözlüğü";
  if(linkNode)linkNode.href="https://sozluk.gov.tr/";
  if(meaningNode)meaningNode.textContent="TDK sözlüğüne şu anda ulaşılamıyor. Lütfen daha sonra yeniden deneyin.";
 }
 async function fillNames(targetId,list){const target=document.getElementById(targetId);if(!target)return;target.replaceChildren();const start=dayIndex(list.length);for(let i=0;i<3;i++){const [name]=list[(start+i)%list.length];const li=document.createElement("li");const strong=document.createElement("strong");strong.textContent=name;const meaning=document.createElement("span");meaning.textContent=" — TDK anlamı yükleniyor… ";li.append(strong,meaning);const a=document.createElement("a");a.href="https://sozluk.gov.tr/?ara="+encodeURIComponent(name);a.target="_blank";a.rel="noopener noreferrer";a.textContent="TDK";a.setAttribute("aria-label",name+" adını TDK Kişi Adları Sözlüğü'nde incele");li.append(a);target.append(li);fetch("https://sozluk.gov.tr/adlar?ara="+encodeURIComponent(name)+"&gore=1&cins=4").then(r=>{if(!r.ok)throw new Error("TDK yanıt vermedi");return r.json();}).then(data=>{const entry=Array.isArray(data)?data.find(x=>x.anlam||x.aciklama||x.mana)||data[0]:null;const text=entry?.anlam||entry?.aciklama||entry?.mana||entry?.anlami;meaning.textContent=text?" — "+text+" ":" — TDK anlamı şu anda alınamadı. ";}).catch(()=>{meaning.textContent=" — Anlam için TDK bağlantısını açın. ";});}}
 fillNames("daily-girl-names",dailyGirls);fillNames("daily-boy-names",dailyBoys);
}
renderDailyCulture();

/* Supabase'den yayımlanmış tarihî sayıyı yükle */
async function loadPublishedDate(dateValue){
  const statusNode=document.getElementById("data-status");
  if(statusNode)statusNode.textContent="Tarihî kayıtlar yükleniyor…";
  const setText=(node,value)=>{if(node)node.textContent=value||"";};
  const dateLabel=new Date(dateValue+"T12:00:00");
  const fmtDate=new Intl.DateTimeFormat("tr-TR",{day:"numeric",month:"long",year:"numeric"}).format(dateLabel);
  setText(document.getElementById("edition-date"),fmtDate.toLocaleUpperCase("tr-TR"));
  setText(document.getElementById("date-long"),fmtDate);
  updateDateCounter(dateValue);
  try{
    const {createClient}=await import("https://esm.sh/@supabase/supabase-js@2");
    const db=createClient("https://milxvgtcxyfeowhfhvej.supabase.co","sb_publishable_Jpb4QjvdRH5ZFLNGpFlZsA_iYDwH3eG");
    const issueResult=await db.from("issues").select("id,title,issue_date,status").eq("issue_date",dateValue).maybeSingle();
    if(issueResult.error)throw issueResult.error;
    const issue=issueResult.data;
    const [eventResult,peopleResult,archiveResult,readerResult,editorialResult,periodHistoryResult]=await Promise.all([
      db.from("historical_events").select("id,event_date,country_scope,headline,body,category,verification_status,is_published,is_suppressed").eq("event_date",dateValue).eq("is_suppressed",false).order("created_at",{ascending:true}),
      db.from("historical_people").select("id,event_date,person_name,record_type,description,verification_status").eq("event_date",dateValue).order("person_name"),
      issue ? db.from("archive_items").select("id,title,media_url,origin_url,license,attribution").eq("issue_id",issue.id).order("created_at",{ascending:false}).limit(1) : Promise.resolve({data:[],error:null}),
      db.from("reader_submissions").select("id,nickname,title,body,category,created_at,user_id").eq("status","approved").order("created_at",{ascending:false}),
      db.from("newspaper_content").select("id,section_key,title,body,source_url").eq("status","published").order("published_at",{ascending:false}),
      db.from("period_history_events").select("id,day_month,event_year,event_text,source_url,source_name").eq("day_month",dateValue.slice(5)).order("event_year",{ascending:true}).limit(100)
    ]);
    if(eventResult.error)throw eventResult.error;
    if(peopleResult.error)throw peopleResult.error;
    if(archiveResult.error)throw archiveResult.error;
    if(readerResult.error)throw readerResult.error;
    if(editorialResult.error)throw editorialResult.error;
    if(periodHistoryResult.error)throw periodHistoryResult.error;
    const events=eventResult.data||[], people=peopleResult.data||[], archiveItems=archiveResult.data||[], readerStories=readerResult.data||[], editorialItems=editorialResult.data||[], periodHistoryEvents=periodHistoryResult.data||[];
    const eventIds=events.map(e=>e.id);
    let eventSourceMap=new Map();
    if(eventIds.length){
      const linksResult=await db.from("event_sources").select("event_id,source_id").in("event_id",eventIds);
      if(linksResult.error)throw linksResult.error;
      const sourceIds=[...new Set((linksResult.data||[]).map(x=>x.source_id))];
      if(sourceIds.length){
        const sourcesResult=await db.from("sources").select("id,institution,source_title,source_url,notes").in("id",sourceIds);
        if(sourcesResult.error)throw sourcesResult.error;
        const sourceMap=new Map((sourcesResult.data||[]).map(x=>[x.id,x]));
        for(const link of linksResult.data||[]){
          const source=sourceMap.get(link.source_id);
          if(!source)continue;
          if(!eventSourceMap.has(link.event_id))eventSourceMap.set(link.event_id,[]);
          eventSourceMap.get(link.event_id).push(source);
        }
      }
    }
    const isTurkishEvent=text=>{
      const normalized=text.normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/ı/g,"i").toLocaleLowerCase("en-US");
      const tokens=new Set(normalized.split(/[^a-z0-9]+/).filter(Boolean));
      const markers=["turkiye","turk","turkey","turkish","osmanli","ottoman","selcuklu","seljuk","ankara","istanbul","izmir","bursa","edirne","konya","samsun","erzurum","sivas","canakkale","sakarya","amasya","trabzon","adana","antalya","diyarbakir","urfa","gaziantep","eskisehir","kayseri","corum","rize","mardin","bitlis","hakkari","tunceli","kars","agri","bingol","balikesir","kutahya","afyon","manisa","aydin","mersin","hatay","malatya","elazig","kirsehir","yozgat","tokat","giresun","artvin","bolu","duzce","zonguldak","kastamonu","nigde","nevsehir","mus","sirnak","batman","siirt","igdir","osmaniye","kilis","aksaray","karaman","bayburt","gumushane","sinop","tekirdag","kirklareli","bilecik","isparta","burdur","mugla","denizli","usak","kocaeli","yalova","tbmm","ataturk","necatigil","yok"];
      if(markers.some(marker=>tokens.has(marker)))return true;
      const phrases=["mustafa kemal","ismet inonu","adnan menderes","cumhuriyet halk partisi","turkiye cumhuriyeti","turkiye buyuk millet meclisi","meclis i mebusan","kurtulus savasi","milli mucadele","buyuk taarruz","misak i milli","demokratik toplum partisi","demokrasi partisi","demokrat parti","refah partisi","milliyetci hareket partisi","milli nizam partisi","milli selamet partisi","milli guvenlik kurulu","dogu illeri","birinci genel mufettislik","fikir ve sanat eserleri kanunu","hurriyet gazetesi","ahmet oktay","bebek maksim","van golu","van deprem","van cig","van da","lakap ve unvanlar kaldirildi","adana gorusmesi","sivas kongresi","erzurum kongresi","anadolu ve rumeli mudafaai hukuk","trabzon muhafaza i hukuk"];
      if(phrases.some(phrase=>normalized.includes(phrase)))return true;
      return normalized.includes("anayasa mahkemesi")&&!/(kanada|abd|amerika|birlesik krallik|guney afrika|isvec|fransa|almanya)/.test(normalized);
    };
    const existingEventKeys=new Set(events.map(e=>(e.headline||"").toLocaleLowerCase("tr").replace(/[^\p{L}\p{N}]+/gu," ").trim()));
    periodHistoryEvents.forEach(record=>{
      const headline=String(record.event_year)+" — "+record.event_text;
      const key=record.event_text.toLocaleLowerCase("tr").replace(/[^\p{L}\p{N}]+/gu," ").trim();
      if(existingEventKeys.has(key))return;
      events.push({id:"gaste-"+record.id,event_date:dateValue,country_scope:isTurkishEvent(record.event_text)?"turkiye":"world",headline,body:"Gaste Arşivi kaynak kaydı. Bağımsız tarihî doğrulama bekliyor.",category:"Arşiv kaydı",verification_status:"source_pending",source_url:record.source_url,source_name:record.source_name});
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
              body:"Osmanlı tarihinden kronolojik seçki. Dönem: "+item.year+"; olay türü: "+(item.type||"tarihî olay")+(item.sultan?" • Hükümdar: "+item.sultan:"")+". Bu kayıt yıl bilgisine dayalıdır; seçilen takvim gününün yıl dönümü olduğu iddia edilmez.",
              category:"Osmanlı tarihi",verification_status:"source_pending",
              source_url:item.source||"https://padisahlaratlasi.com/acik-veri/",
              source_name:"Osmanlı kronolojisi • Padişahlar Atlası",chronology_only:true,event_year:item.year
            });
          });
        }
      }
    }catch(error){console.warn("Osmanlı kronolojisi yüklenemedi:",error);}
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
          return overlap/Math.max(1,Math.min(tokens.size,other.size))>=0.68;
        })||null;
      }
      if(!duplicate){dedupedEvents.push(ev);continue;}
      const merged=eventSourceMap.get(duplicate.id)||[];
      const incoming=eventSourceMap.get(ev.id)||[];
      eventSourceMap.set(duplicate.id,[...merged,...incoming]);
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
        label.textContent=chosen.verification_status==="verified"?"TARİHÎ KAYIT • DOĞRULANDI":"TARİHÎ KAYIT • KAYNAK KONTROLÜ BEKLİYOR";
        const heading=document.createElement("strong");heading.textContent=chosen.headline;
        const detail=document.createElement("small");detail.textContent=(chosen.body||"").split(/\\n\\n/)[0];
        engravingStory.append(label,heading,detail);
      }else{
        const label=document.createElement("span");label.textContent="BUGÜNÜN TARİHİNDEN";
        const heading=document.createElement("strong");heading.textContent="Bu tarih için kayıt bekleniyor.";
        const detail=document.createElement("small");detail.textContent="Otomatik tarih taraması tamamlandığında burada güncellenecek.";
        engravingStory.append(label,heading,detail);
      }
    }
    if(statusNode)statusNode.textContent=`${fmtDate} • ${events.length} tarihî olay, ${people.length} kişi kaydı. Doğrulama bekleyenler ayrıca işaretlidir.`;
    const lead=events.find(e=>e.country_scope==="turkiye")||null;
    const leadTitle=document.querySelector(".lead-story h2"),leadIntro=document.querySelector(".lead-story .lead-intro"),leadBody=document.querySelector(".lead-story .story-text"),leadDemo=document.querySelector(".lead-story .demo-note");
    if(issue||lead){
      setText(leadTitle,lead?.headline||issue?.title||"Tarihte Bugün");
      setText(leadIntro,lead?.category||"Bu tarihin hafızasından seçilen kayıtlar.");
      setText(leadBody,lead?.body||"Bu tarihli sayı yayımlandı. Ayrıntılı olay kayıtları aşağıda yer alıyor.");
      if(leadDemo){leadDemo.hidden=true;leadDemo.textContent="";}
    }else{
      setText(leadTitle,"Geçmiş, her gün yeniden okunmayı bekler.");
      setText(leadIntro,"Bu tarih için henüz yayımlanmış bir günlük sayı bulunmuyor.");
      setText(leadBody,"Arşiv kayıtları hazırlandıkça bu sayfada doğrulanmış tarihî olaylar yer alacak.");
      if(leadDemo){leadDemo.hidden=true;leadDemo.textContent="";}
    }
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
      const makeCard=(ev,withShare=true)=>{
        const card=document.createElement("article");card.className="news-card";if(withShare)card.id="event-"+ev.id;
        const chip=document.createElement("span");chip.className="date-chip";chip.textContent=ev.chronology_only?("TARİHTEN SEÇKİ • OSMANLI • "+ev.event_year):ev.verification_status==="verified"?"KAYNAĞI DOĞRULANDI":ev.source_name?("ARŞİV KAYDI • "+ev.source_name.toLocaleUpperCase("tr-TR")+" • DOĞRULAMA BEKLİYOR"):"OTOMATİK KAYIT • DOĞRULAMA BEKLİYOR";
        const h=document.createElement("h3");h.textContent=ev.headline;
        const p=document.createElement("p");p.textContent=ev.body;
        card.append(chip,h,p);
        const linkedSources=(eventSourceMap.get(ev.id)||[])
          .filter(sourceRecord=>!/(wikimedia|wikipedia)/i.test(sourceRecord.institution||""))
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
        if(withShare){card.append(makeQuickShare(ev.headline,ev.body,"event-"+ev.id));}return card;
      };
      records.forEach(ev=>track.append(makeCard(ev)));
      if(records.length>1){
        records.forEach(ev=>{const clone=makeCard(ev,false);clone.setAttribute("aria-hidden","true");track.append(clone);});
        track.style.setProperty("--news-duration",Math.max(32,records.length*12)+"s");
      }else track.classList.add("is-static");
      viewport.append(track);
      const resume=document.createElement("button");resume.type="button";resume.className="news-resume";resume.textContent="Otomatik akışa dön";resume.hidden=true;
      viewport.addEventListener("scroll",()=>{
        if(!viewport.classList.contains("is-manual")){
          viewport.classList.add("is-manual");resume.hidden=false;
        }
      },{passive:true});
      resume.addEventListener("click",()=>{
        viewport.scrollTop=0;viewport.classList.remove("is-manual");resume.hidden=true;
      });
      holder.append(viewport,resume);
    }
    const witness=document.querySelector(".witness-archive");
    if(witness){
      const item=archiveItems[0];
      witness.replaceChildren();
      if(item && item.media_url && item.origin_url){
        const image=document.createElement("img");
        image.className="archive-real-image";
        image.src=item.media_url;
        image.alt=item.title || "Tarihî arşiv görseli";
        image.loading="eager";
        image.decoding="async";
        image.onerror=()=>{
          const fileName=decodeURIComponent((item.origin_url.split("/wiki/File:")[1]||"").split("#")[0]);
          if(fileName && !image.dataset.fallback){
            image.dataset.fallback="1";
            image.src="https://commons.wikimedia.org/wiki/Special:Redirect/file/"+encodeURIComponent(fileName);
          }else{
            image.remove();
            const note=document.createElement("p");
            note.className="archive-image-note";
            note.textContent="Bu arşiv görseli kaynağından şu anda yüklenemiyor.";
            witness.append(note);
          }
        };
        const link=document.createElement("a");
        link.className="archive-image-note";
        link.href=item.origin_url;
        link.target="_blank";
        link.rel="noopener noreferrer";
        link.textContent="Arşiv kaydını ve görsel künyesini aç ↗";
        witness.append(image,link);
        const record=document.querySelector(".witness-record");
        if(record){
          record.replaceChildren();
          const label=document.createElement("span");label.className="record-label";label.textContent="ARŞİV KÜNYESİ";record.append(label);
          for(const [name,value] of [["Belge / fotoğraf",item.title],["Eser sahibi / katkı",item.attribution],["Hak bilgisi",item.license]]){
            const p=document.createElement("p"),strong=document.createElement("strong");
            strong.textContent=name+": ";p.append(strong,document.createTextNode(value||"Kayıtta belirtilmemiş"));record.append(p);
          }
        }
      }else{
        const stamp=document.createElement("div");stamp.className="archive-stamp";stamp.textContent="ARŞİVDEN BİR PARÇA";
        const sheet=document.createElement("div");sheet.className="archive-sheet";
        const label=document.createElement("span");label.className="sheet-kicker";label.textContent="TARİHÎ TANIKLIK";
        const rule=document.createElement("span");rule.className="sheet-rule";
        const caption=document.createElement("span");caption.className="sheet-caption";caption.textContent="GERÇEK BELGE GÖRSELİ BEKLENİYOR";
        sheet.append(label,rule,caption);
        const note=document.createElement("p");note.className="archive-image-note";note.textContent="Bu sayı için uygun hak bilgisine sahip görsel henüz bulunamadı.";
        witness.append(stamp,sheet,note);
      }
    }
    const peopleGrid=document.querySelector(".people-scroll .people-grid");
    if(peopleGrid){
      const groups=[{type:"born",label:"BUGÜN DOĞANLAR",fallback:"Bu tarihte doğan kişiler henüz eklenmedi."},{type:"died",label:"BUGÜN VEFAT EDENLER",fallback:"Bu tarihte vefat eden kişiler henüz eklenmedi."}];
      peopleGrid.replaceChildren();
      groups.forEach(group=>{
        const wrap=document.createElement("div"),label=document.createElement("span");label.className="mini-label";label.textContent=group.label;wrap.append(label);
        const records=people.filter(p=>p.record_type===group.type);
        if(!records.length){const p=document.createElement("p");p.textContent=group.fallback;wrap.append(p);}
        records.forEach(person=>{const item=document.createElement("div");item.className="person-mini";const h=document.createElement("h3");h.textContent=person.person_name;item.append(h);const status=document.createElement("span");status.className="date-chip";status.textContent=person.verification_status==="verified"?"KAYNAĞI DOĞRULANDI":"KAYNAK KONTROLÜ BEKLİYOR";item.append(status);if(person.description){const p=document.createElement("p");p.textContent=person.description;item.append(p);}wrap.append(item);});
        peopleGrid.append(wrap);
      });
    }
    const headlineItem=editorialItems.find(x=>x.section_key==="today_headline");
    const sliceItem=editorialItems.find(x=>x.section_key==="historical_slice");
    const headlineNode=document.getElementById("editorial-headline");
    const sliceNode=document.getElementById("editorial-slice");
    if(headlineNode&&headlineItem){headlineNode.hidden=false;headlineNode.querySelector("h2").textContent=headlineItem.title;headlineNode.querySelector("p:not(.kicker)").textContent=headlineItem.body;}
    if(sliceNode&&sliceItem){sliceNode.hidden=false;sliceNode.querySelector("h2").textContent=sliceItem.title;sliceNode.querySelector("p:not(.kicker)").textContent=sliceItem.body;}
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
            const byline=document.createElement("p");byline.className="reader-byline";byline.textContent=(story.nickname||"Bir okur")+" • "+(story.user_id?"ÜYE":"MİSAFİR OKUR")+" • "+new Date(story.created_at).toLocaleDateString("tr-TR");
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
    const hintNode=document.getElementById("calendar-hint");
    if(hintNode)hintNode.textContent=issue||events.length||people.length?fmtDate+" tarihli arşiv kayıtları görüntüleniyor. Doğrulama bekleyen kayıtlar ayrıca işaretlenmiştir.":"Bu tarih için henüz arşiv kaydı bulunmuyor.";
  }catch(error){
    console.error("Tarihî sayı yüklenemedi:",error);
    const statusNode=document.getElementById("data-status");
    if(statusNode)statusNode.textContent="Tarihî kayıtlar yüklenemedi: "+(error?.message||"Bağlantı hatası");
    const hintNode=document.getElementById("calendar-hint");
    if(hintNode)hintNode.textContent="Arşiv verileri şu anda yüklenemedi. Lütfen daha sonra yeniden deneyin.";
  }
}
updateDateCounter(selectedHistoryDate);renderEditionShare();loadPublishedDate(selectedHistoryDate);


