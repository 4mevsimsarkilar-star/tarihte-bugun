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
 const wrap=document.createElement("div");wrap.className="share-actions";
 const url=pageShareUrl(anchor),message=[title,description,url].filter(Boolean).join("\n");
 const links=[
  ["WA","https://wa.me/?text="+encodeURIComponent(message),"whatsapp","WhatsApp'ta paylaş"],
  ["f","https://www.facebook.com/sharer/sharer.php?u="+encodeURIComponent(url),"facebook","Facebook'ta paylaş"],
  ["𝕏","https://x.com/intent/tweet?text="+encodeURIComponent(title+" "+description)+"&url="+encodeURIComponent(url),"x","X'te paylaş"],
  ["TG","https://t.me/share/url?url="+encodeURIComponent(url)+"&text="+encodeURIComponent(title+" "+description),"telegram","Telegram'da paylaş"],
  ["✉","mailto:?subject="+encodeURIComponent(title)+"&body="+encodeURIComponent(message),"email","E-posta ile paylaş"]
 ];
 links.forEach(([label,href,kind,aria])=>{
  const a=document.createElement("a");a.className="share-link share-"+kind;a.href=href;a.textContent=label;a.title=aria;a.setAttribute("aria-label",aria);
  if(kind!=="email"){a.target="_blank";a.rel="noopener noreferrer";}wrap.append(a);
 });
 const native=document.createElement("button");native.type="button";native.className="share-link share-native";native.textContent="•••";native.title="Diğer uygulamalarla paylaş (NSosyal dahil)";native.setAttribute("aria-label",native.title);
 native.addEventListener("click",async()=>{try{if(navigator.share){await navigator.share({title,text:description||title,url});}else{await navigator.clipboard.writeText(url);native.textContent="✓";setTimeout(()=>native.textContent="•••",1600);}}catch(error){if(error?.name!=="AbortError"){try{await navigator.clipboard.writeText(url);native.textContent="✓";setTimeout(()=>native.textContent="•••",1600);}catch{}}}});
 wrap.append(native);
 const copy=document.createElement("button");copy.type="button";copy.className="share-link share-copy";copy.textContent="⧉";copy.title="Bağlantıyı kopyala";copy.setAttribute("aria-label","Bağlantıyı kopyala");
 copy.addEventListener("click",async()=>{try{await navigator.clipboard.writeText(url);copy.textContent="✓";}catch{const field=document.createElement("textarea");field.value=url;document.body.append(field);field.select();try{document.execCommand("copy");copy.textContent="✓";}catch{copy.textContent="!";}field.remove();}setTimeout(()=>copy.textContent="⧉",1800);});
 wrap.append(copy);return wrap;
}
function makeQuickShare(title,description="",anchor=""){
 const button=document.createElement("button");button.type="button";button.className="share-link card-share-button";button.textContent="↗ Paylaş";
 button.addEventListener("click",async()=>{const url=pageShareUrl(anchor);try{if(navigator.share){await navigator.share({title,text:description||title,url});}else{await navigator.clipboard.writeText(url);button.textContent="✓ Kopyalandı";setTimeout(()=>button.textContent="↗ Paylaş",1800);}}catch(error){if(error?.name!=="AbortError"){try{await navigator.clipboard.writeText(url);button.textContent="✓ Kopyalandı";setTimeout(()=>button.textContent="↗ Paylaş",1800);}catch{}}}});
 return button;
}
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
    const [eventResult,peopleResult,archiveResult,readerResult,editorialResult]=await Promise.all([
      db.from("historical_events").select("id,event_date,country_scope,headline,body,category,verification_status,is_published,is_suppressed").eq("event_date",dateValue).eq("is_suppressed",false).order("created_at",{ascending:true}),
      db.from("historical_people").select("id,event_date,person_name,record_type,description,verification_status").eq("event_date",dateValue).order("person_name"),
      issue ? db.from("archive_items").select("id,title,media_url,origin_url,license,attribution").eq("issue_id",issue.id).order("created_at",{ascending:false}).limit(1) : Promise.resolve({data:[],error:null}),
      db.from("reader_submissions").select("id,nickname,title,body,category,created_at,user_id").eq("status","approved").order("created_at",{ascending:false}),
      db.from("newspaper_content").select("id,section_key,title,body,source_url").eq("status","published").order("published_at",{ascending:false})
    ]);
    if(eventResult.error)throw eventResult.error;
    if(peopleResult.error)throw peopleResult.error;
    if(archiveResult.error)throw archiveResult.error;
    if(readerResult.error)throw readerResult.error;
    if(editorialResult.error)throw editorialResult.error;
    const events=eventResult.data||[], people=peopleResult.data||[], archiveItems=archiveResult.data||[], readerStories=readerResult.data||[], editorialItems=editorialResult.data||[];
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
    const lead=events[0];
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
        const chip=document.createElement("span");chip.className="date-chip";chip.textContent=ev.verification_status==="verified"?"KAYNAĞI DOĞRULANDI":"OTOMATİK KAYIT • DOĞRULAMA BEKLİYOR";
        const h=document.createElement("h3");h.textContent=ev.headline;
        const p=document.createElement("p");p.textContent=ev.body;
        card.append(chip,h,p);if(withShare){card.append(makeQuickShare(ev.headline,ev.body,"event-"+ev.id));}return card;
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


