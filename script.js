const now = new Date();
const monthNames = ["Ocak","Şubat","Mart","Nisan","Mayıs","Haziran","Temmuz","Ağustos","Eylül","Ekim","Kasım","Aralık"];
const weekdays = ["Pazar","Pazartesi","Salı","Çarşamba","Perşembe","Cuma","Cumartesi"];
const fmt = new Intl.DateTimeFormat("tr-TR",{day:"numeric",month:"long",year:"numeric"});
document.getElementById("today-label").textContent = `${now.getDate()} ${monthNames[now.getMonth()].toLocaleUpperCase("tr-TR")} ${now.getFullYear()} • ${weekdays[now.getDay()].toLocaleUpperCase("tr-TR")}`;
document.getElementById("date-long").textContent = fmt.format(now);
document.getElementById("edition-date").textContent = `${now.getDate()} ${monthNames[now.getMonth()].toLocaleUpperCase("tr-TR")}`;
document.getElementById("year").textContent = now.getFullYear();

let shownYear = now.getFullYear(), shownMonth = now.getMonth();
const daysEl = document.getElementById("calendar-days");
const monthEl = document.getElementById("month-name");
const hint = document.getElementById("calendar-hint");
function drawCalendar(){
  monthEl.textContent = `${monthNames[shownMonth]} ${shownYear}`;
  daysEl.innerHTML = "";
  const first = new Date(shownYear,shownMonth,1);
  const offset = (first.getDay()+6)%7;
  const count = new Date(shownYear,shownMonth+1,0).getDate();
  for(let i=0;i<offset;i++){const blank=document.createElement("span");daysEl.append(blank);}
  for(let day=1;day<=count;day++){
    const b=document.createElement("button");
    b.type="button"; b.textContent=day;
    if(day===now.getDate()&&shownMonth===now.getMonth()&&shownYear===now.getFullYear()) b.classList.add("today");
    b.addEventListener("click",()=>{
      document.querySelectorAll(".days button").forEach(x=>x.classList.remove("selected"));
      b.classList.add("selected");
      hint.textContent=`${day} ${monthNames[shownMonth]} ${shownYear} tarihli sayı yükleniyor…`;
      loadPublishedDate(`${shownYear}-${String(shownMonth+1).padStart(2,"0")}-${String(day).padStart(2,"0")}`);
    });
    daysEl.append(b);
  }
}
document.getElementById("prev-month").addEventListener("click",()=>{shownMonth--;if(shownMonth<0){shownMonth=11;shownYear--;}drawCalendar();});
document.getElementById("next-month").addEventListener("click",()=>{shownMonth++;if(shownMonth>11){shownMonth=0;shownYear++;}drawCalendar();});
drawCalendar();



async function loadIssueDirectory(db){
  const holder=document.getElementById("issue-directory");
  if(!holder)return;
  try{
    const {data,error}=await db.from("issues").select("issue_date,title,status").order("issue_date",{ascending:false}).limit(24);
    if(error)throw error;
    holder.replaceChildren();
    if(!data?.length){const p=document.createElement("p");p.textContent="Otomasyon günlük sayıları oluşturdukça tarihler burada listelenecek.";holder.append(p);return;}
    data.forEach(issue=>{
      const button=document.createElement("button");button.type="button";button.className="issue-link";
      const label=new Intl.DateTimeFormat("tr-TR",{day:"numeric",month:"long",year:"numeric"}).format(new Date(issue.issue_date+"T12:00:00"));
      const strong=document.createElement("strong");strong.textContent=label;
      const span=document.createElement("span");span.textContent=issue.title||"Tarihte Bugün";
      button.append(strong,span);
      button.addEventListener("click",()=>{
        document.querySelectorAll(".issue-link").forEach(x=>x.classList.remove("selected"));
        button.classList.add("selected");loadPublishedDate(issue.issue_date);
        document.getElementById("ana-manset")?.scrollIntoView({behavior:"smooth",block:"start"});
      });
      holder.append(button);
    });
  }catch(error){console.error("Günlük gazete listesi:",error);holder.textContent="Günlük gazete listesi şu anda yüklenemedi.";}
}

/* Supabase'den yayımlanmış tarihî sayıyı yükle */
async function loadPublishedDate(dateValue){
  const setText=(node,value)=>{if(node)node.textContent=value||"";};
  const dateLabel=new Date(dateValue+"T12:00:00");
  const fmtDate=new Intl.DateTimeFormat("tr-TR",{day:"numeric",month:"long",year:"numeric"}).format(dateLabel);
  setText(document.getElementById("edition-date"),fmtDate.toLocaleUpperCase("tr-TR"));
  try{
    const {createClient}=await import("https://esm.sh/@supabase/supabase-js@2");
    const db=createClient("https://milxvgtcxyfeowhfhvej.supabase.co","sb_publishable_Jpb4QjvdRH5ZFLNGpFlZsA_iYDwH3eG");
    const issueResult=await db.from("issues").select("id,title,issue_date,status").eq("issue_date",dateValue).maybeSingle();
    loadIssueDirectory(db);
    if(issueResult.error)throw issueResult.error;
    const issue=issueResult.data;
    const [eventResult,peopleResult,archiveResult,readerResult,editorialResult]=await Promise.all([
      db.from("historical_events").select("id,event_date,country_scope,headline,body,category,verification_status,is_published,is_suppressed").eq("event_date",dateValue).eq("is_suppressed",false).order("created_at",{ascending:true}),
      db.from("historical_people").select("id,event_date,person_name,record_type,description,verification_status").eq("event_date",dateValue).order("person_name"),
      issue ? db.from("archive_items").select("id,title,media_url,origin_url,license,attribution").eq("issue_id",issue.id).order("created_at",{ascending:false}).limit(1) : Promise.resolve({data:[],error:null}),
      db.from("reader_submissions").select("id,nickname,title,body,category,created_at").eq("status","approved").order("created_at",{ascending:false}).limit(8),
      db.from("newspaper_content").select("id,section_key,title,body,source_url").eq("status","published").order("published_at",{ascending:false})
    ]);
    if(eventResult.error)throw eventResult.error;
    if(peopleResult.error)throw peopleResult.error;
    if(archiveResult.error)throw archiveResult.error;
    if(readerResult.error)throw readerResult.error;
    if(editorialResult.error)throw editorialResult.error;
    const events=eventResult.data||[], people=peopleResult.data||[], archiveItems=archiveResult.data||[], readerStories=readerResult.data||[], editorialItems=editorialResult.data||[];
    const lead=events[0];
    const leadTitle=document.querySelector(".lead-story h2"),leadIntro=document.querySelector(".lead-story .lead-intro"),leadBody=document.querySelector(".lead-story .story-text"),leadDemo=document.querySelector(".lead-story .demo-note");
    if(issue||lead){
      setText(leadTitle,lead?.headline||issue?.title||"Tarihte Bugün");
      setText(leadIntro,lead?.category||"Bu tarihin hafızasından seçilen kayıtlar.");
      setText(leadBody,lead?.body||"Bu tarihli sayı yayımlandı. Ayrıntılı olay kayıtları aşağıda yer alıyor.");
      if(leadDemo){leadDemo.hidden=false;leadDemo.textContent=lead?.verification_status==="verified"?"Kaynakları doğrulanmış tarihî kayıt.":"Otomatik taramayla bulunan kayıt. Bağımsız kaynak doğrulaması henüz tamamlanmadı.";}
    }else{
      setText(leadTitle,"Geçmiş, her gün yeniden okunmayı bekler.");
      setText(leadIntro,"Bu tarih için henüz yayımlanmış bir günlük sayı bulunmuyor.");
      setText(leadBody,"Arşiv kayıtları hazırlandıkça bu sayfada doğrulanmış tarihî olaylar yer alacak.");
      if(leadDemo)leadDemo.hidden=false;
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
      const makeCard=ev=>{
        const card=document.createElement("article");card.className="news-card";
        const chip=document.createElement("span");chip.className="date-chip";chip.textContent=ev.verification_status==="verified"?"KAYNAĞI DOĞRULANDI":"OTOMATİK KAYIT • DOĞRULAMA BEKLİYOR";
        const h=document.createElement("h3");h.textContent=ev.headline;
        const p=document.createElement("p");p.textContent=ev.body;
        card.append(chip,h,p);return card;
      };
      records.forEach(ev=>track.append(makeCard(ev)));
      if(records.length>1){
        records.forEach(ev=>{const clone=makeCard(ev);clone.setAttribute("aria-hidden","true");track.append(clone);});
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
        image.alt=item.title || "Library of Congress arşiv görseli";
        image.loading="lazy";
        image.referrerPolicy="no-referrer";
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
      else readerStories.forEach(story=>{
        const article=document.createElement("article");article.className="reader-story";
        const category=document.createElement("span");category.className="mini-label";category.textContent=story.category||"OKUR KATKISI";
        const heading=document.createElement("h3");heading.textContent=story.title;
        const byline=document.createElement("p");byline.className="reader-byline";byline.textContent=(story.nickname||"Bir okur")+" • "+new Date(story.created_at).toLocaleDateString("tr-TR");
        const body=document.createElement("p");body.textContent=story.body;
        article.append(category,heading,byline,body);readerList.append(article);
      });
    }
    const hintNode=document.getElementById("calendar-hint");
    if(hintNode)hintNode.textContent=issue||events.length||people.length?fmtDate+" tarihli arşiv kayıtları görüntüleniyor. Doğrulama bekleyen kayıtlar ayrıca işaretlenmiştir.":"Bu tarih için henüz arşiv kaydı bulunmuyor.";
  }catch(error){
    console.error("Tarihî sayı yüklenemedi:",error);
    const hintNode=document.getElementById("calendar-hint");
    if(hintNode)hintNode.textContent="Arşiv verileri şu anda yüklenemedi. Lütfen daha sonra yeniden deneyin.";
  }
}
loadPublishedDate(new Intl.DateTimeFormat("en-CA",{timeZone:"Europe/Istanbul",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date()));


