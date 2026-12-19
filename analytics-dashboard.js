import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
const supabase=createClient("https://milxvgtcxyfeowhfhvej.supabase.co","sb_publishable_Jpb4QjvdRH5ZFLNGpFlZsA_iYDwH3eG");
const $=id=>document.getElementById(id),status=$("status"),dashboard=$("dashboard"),period=$("period");
const fmt=n=>new Intl.NumberFormat("tr-TR").format(Number(n||0));
let loading=false,latestAnalytics=null;
document.addEventListener("click",event=>{
 const button=event.target.closest(".analytics-info");
 if(button){const tip=$(button.getAttribute("aria-controls")),opening=button.getAttribute("aria-expanded")!=="true";
  document.querySelectorAll(".analytics-info[aria-expanded='true']").forEach(other=>{other.setAttribute("aria-expanded","false");const t=$(other.getAttribute("aria-controls"));if(t)t.hidden=true;});
  button.setAttribute("aria-expanded",String(opening));if(tip)tip.hidden=!opening;return;}
 if(!event.target.closest(".analytics-info-wrap"))document.querySelectorAll(".analytics-info[aria-expanded='true']").forEach(other=>{other.setAttribute("aria-expanded","false");const t=$(other.getAttribute("aria-controls"));if(t)t.hidden=true;});
});
document.addEventListener("keydown",e=>{if(e.key==="Escape")document.querySelectorAll(".analytics-info[aria-expanded='true']").forEach(b=>{b.setAttribute("aria-expanded","false");const t=$(b.getAttribute("aria-controls"));if(t)t.hidden=true;});});
function ensureInfoButtons(){
 const descriptions={
  "Tekil ziyaretçi":"GitHub Pages ve tarihtebugun.online ziyaretleri birlikte gösterilir. Aynı kişi iki alan adını da kullanırsa farklı tarayıcı kimlikleri nedeniyle iki kez sayılabilir.",
  "Şu anda sitede":"Son 60 saniyede gazetemizde etkin olan farklı tarayıcıları gösterir. Yaklaşık 10 saniyede bir yenilenir.",
  "Son 30 dakikada":"Son yarım saat içinde en az bir sayfa açan farklı tarayıcıların sayısıdır.",
  "Ölçümde ilk kez görülen tarayıcılar":"Bu ölçüm sisteminde seçilen dönem içinde ilk kez kaydedilen tarayıcıları gösterir. Ölçüm kurulmadan önceki ziyaret geçmişi bilinemez.",
  "Daha önce kaydı bulunan tarayıcılar":"Bu ölçüm sisteminde seçilen dönemden önce de kaydı bulunan tarayıcıları gösterir.",
  "Oturum sayısı":"Bir tarayıcı sekmesinde başlayan ziyaret oturumlarının sayısıdır.",
  "Oturum başına ölçülen etkileşim süresi":"Görünür sayfada ölçülen etkileşim sürelerinin oturum başına ortalamasıdır; kesin okuma süresi değildir.",
  "Oturum başına en yüksek kaydırma":"Her oturumda ulaşılan en yüksek kaydırma yüzdelerinin ortalamasıdır.",
  "Sayfa görüntülenme artışı":"Seçilen dönemi, hemen önceki aynı uzunluktaki dönemle karşılaştırır.",
  "Şu anda okunan sayfalar":"Son 60 saniyede etkin ziyaretçilerin bulunduğu sayfaları gösterir.",
  "Canlı ziyaretçi hareketi · Son 30 dakika":"Çizgi üzerindeki herhangi bir noktaya gelerek o dakikadaki tekil ziyaretçi sayısını görebilirsiniz. Grafik 10 saniyede bir yenilenir.",
  "En çok okunan saatler":"Ziyaretlerin Türkiye saatine göre günün hangi saatlerinde yoğunlaştığını gösterir.",
  "Haftanın günlerine göre ziyaret":"Ziyaretlerin haftanın hangi günlerinde yoğunlaştığını gösterir.",
  "Önceki dönemle ziyaretçi değişimi":"Seçilen dönemdeki tekil ziyaretçileri, hemen önceki aynı uzunluktaki dönemle karşılaştırır.",
  "İndirilen dosyalar":"Gazete sayfalarındaki PDF ve görsel dosyalarına yapılan bağlantı tıklamalarını sayar.",
  "Google arama raporları":"Google Search Console bağlantısı kuruldu; ancak arama sorguları, gösterimler ve tıklanma oranı henüz bu panele aktarılmıyor.",
  "Ülke ve şehir dağılımı":"Konum verisi şu anda toplanmıyor. IP adresi kaydetmediğimiz için şehir ve ülke bilgisi gösterilmiyor."
 };
 document.querySelectorAll(".analytics-card small,.analytics-panel h2").forEach((heading,index)=>{
  if(heading.querySelector(".analytics-info"))return;
  const label=heading.textContent.trim();
  const wrap=document.createElement("span");wrap.className="analytics-info-wrap";
  const button=document.createElement("button");button.className="analytics-info";button.type="button";
  button.textContent="?";button.setAttribute("aria-label",label+" hakkında bilgi");button.setAttribute("aria-expanded","false");
  const tip=document.createElement("span");tip.className="analytics-tip";tip.id="tip-extra-"+index;tip.setAttribute("role","tooltip");tip.hidden=true;
  button.setAttribute("aria-controls",tip.id);tip.textContent=descriptions[label]||"Bu bölüm, seçilen tarih aralığındaki ziyaretçi ölçümlerini açıklar.";
  wrap.append(button,tip);heading.append(" ",wrap);
 });
}
function say(message,isError=false){status.textContent=message;status.style.borderLeftColor=isError?"#a33225":"#783d2e";}
async function guard(){
 const {data:{user},error}=await supabase.auth.getUser();
 if(error||!user){say("Yönetici oturumu bulunamadı. Giriş sayfasına yönlendiriliyorsunuz.",true);setTimeout(()=>location.replace("admin-login.html"),700);return false;}
 const {data:roles,error:roleError}=await supabase.from("user_roles").select("role").eq("user_id",user.id);
 if(roleError||!roles?.some(item=>["admin","viewer"].includes(item.role))){say("Bu hesapta analiz görüntüleme yetkisi bulunamadı. Erişim reddedildi.",true);return false;}
 say(roles.some(item=>item.role==="admin")?"Yönetici yetkisi doğrulandı.":"Görüntüleyici yetkisi doğrulandı.");dashboard.hidden=false;return true;
}
function empty(el,message){el.innerHTML='<div class="analytics-empty">'+message+'</div>';}
function renderBars(el,items,labelKey,valueKey){
 if(!items?.length){empty(el,"Bu dönemde henüz veri yok.");return;}
 const max=Math.max(1,...items.map(x=>Number(x[valueKey]||0)));
 el.innerHTML=items.map(item=>{const label=String(item[labelKey]||"Bilinmiyor"),safe=label.replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));return '<div class="analytics-bar-row"><span title="'+safe+'">'+safe+'</span><div class="analytics-bar-track"><div class="analytics-bar-fill" style="width:'+Math.max(0,Math.min(100,Number(item[valueKey]||0)/max*100))+'%"></div></div><strong>'+fmt(item[valueKey])+'</strong></div>';}).join("");
}
function dateKey(date){
 return date.getFullYear()+"-"+String(date.getMonth()+1).padStart(2,"0")+"-"+String(date.getDate()).padStart(2,"0");
}
function renderTopPages(items){
 const totals=new Map();
 for(const item of (items||[])){
  let path=String(item.page_path||"/").trim();
  path=path.replace(/^\/tarihte-bugun(?=\/|$)/,"")||"/";
  if(path==="/index.html"||path==="index.html"||path==="/")path="/";
  if(["/auth.html","/gonderi.html","/admin.html","/admin-login.html","/analytics-dashboard.html","/customer-report.html","/uye-paneli.html","/logo-onizleme.html"].includes(path))continue;
  const current=totals.get(path)||{views:0,visitors:0};
  current.views+=Number(item.views||0);
  current.visitors+=Number(item.visitors||0);
  totals.set(path,current);
 }
 const rows=[...totals].map(([path,counts])=>({path,...counts})).sort((a,b)=>b.views-a.views).slice(0,10);
 if(!rows.length){empty($("top-pages"),"Bu dönemde ölçülmüş gerçek içerik sayfası bulunmuyor.");return;}
 const max=Math.max(1,...rows.map(x=>x.views));
 const names={"/":"Gazetenin ana sayfası"};
 $("top-pages").innerHTML=rows.map(item=>{
  const label=names[item.path]||item.path;
  const safe=label.replace(/[&<>"]/g,ch=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[ch]));
  const pathSafe=item.path.replace(/[&<>"]/g,ch=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[ch]));
  return '<div class="analytics-bar-row analytics-page-row"><span title="'+pathSafe+'">'+safe+'</span><div class="analytics-bar-track"><div class="analytics-bar-fill" style="width:'+Math.max(0,Math.min(100,item.views/max*100))+'%"></div></div><strong>'+fmt(item.views)+'</strong><small>'+fmt(item.visitors)+' tekil ziyaretçi</small></div>';
 }).join("");
}
function renderChart(rows,days){
 const svg=$("trend-chart"),title=$("trend-title");
 const map=new Map((rows||[]).map(row=>[String(row.local_day||row.day||""),Number(row.visitors||0)]));
 const today=new Date();today.setHours(12,0,0,0);
 const start=new Date(today);start.setDate(start.getDate()-Math.max(1,days)+1);
 const full=[];
 for(let d=new Date(start);d<=today;d.setDate(d.getDate()+1)){
  const key=dateKey(d);full.push({key,date:new Date(d),visitors:map.get(key)||0});
 }
 let buckets;
 if(days>90){
  buckets=[];
  const monthCursor=new Date(start);monthCursor.setDate(1);
  while(monthCursor<=today){
   const d=new Date(monthCursor);monthCursor.setMonth(monthCursor.getMonth()+1);
   const key=d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0");
   const group=full.filter(x=>x.date.getFullYear()===d.getFullYear()&&x.date.getMonth()===d.getMonth());
   if(group.length)buckets.push({key,label:d.toLocaleDateString("tr-TR",{month:"short"}),visitors:group.reduce((sum,x)=>sum+x.visitors,0),detail:d.toLocaleDateString("tr-TR",{month:"long",year:"numeric"})});
  }
  title.textContent="Aylık tekil ziyaretçiler";
 }else{
  buckets=full.map(x=>({...x,label:days<=7?x.date.toLocaleDateString("tr-TR",{weekday:"short"}):x.date.toLocaleDateString("tr-TR",{day:"2-digit",month:"2-digit"}),detail:x.date.toLocaleDateString("tr-TR",{weekday:"long",day:"numeric",month:"long",year:"numeric"})}));
  title.textContent="Günlük tekil ziyaretçiler";
 }
 if(!buckets.length){svg.innerHTML='<text x="360" y="120" text-anchor="middle" fill="#695a43" font-size="14">Bu dönemde ölçüm verisi bulunamadı.</text>';return;}
 const W=720,H=270,left=48,right=704,top=24,bottom=218,plotH=bottom-top,plotW=right-left;
 const max=Math.max(1,...buckets.map(x=>x.visitors));
 const rawStep=max/4,power=Math.pow(10,Math.floor(Math.log10(rawStep||1)));
 const choices=[1,2,2.5,5,10];const step=choices.find(v=>v*power>=rawStep)*power;
 const axisMax=Math.max(step,Math.ceil(max/step)*step);
 const ticks=[];
 for(let v=0;v<=axisMax;v+=step){
  const y=bottom-(v/axisMax)*plotH;
  ticks.push('<line class="chart-grid" x1="'+left+'" y1="'+y+'" x2="'+right+'" y2="'+y+'"/><text class="chart-axis" x="'+(left-9)+'" y="'+(y+4)+'" text-anchor="end">'+fmt(v)+'</text>');
 }
 const slot=plotW/buckets.length,barW=Math.max(2,Math.min(days>90?28:34,slot*.66));
 const bars=buckets.map((x,i)=>{
  const height=x.visitors/axisMax*plotH,xPos=left+i*slot+(slot-barW)/2,y=bottom-height;
  const peak=x.visitors===max&&x.visitors>0;
  const tip=x.detail+": "+fmt(x.visitors)+" tekil ziyaretçi";
  return '<rect class="chart-bar'+(peak?' is-peak':'')+'" x="'+xPos.toFixed(1)+'" y="'+y.toFixed(1)+'" width="'+barW.toFixed(1)+'" height="'+Math.max(0,height).toFixed(1)+'" rx="2"><title>'+tip+'</title></rect>';
 }).join("");
 const interval=buckets.length<=7?1:buckets.length<=31?Math.ceil(buckets.length/7):Math.ceil(buckets.length/6);
 const labels=buckets.map((x,i)=>{
  if(i%interval!==0&&i!==buckets.length-1)return "";
  const xPos=left+i*slot+slot/2;
  return '<text class="chart-axis" x="'+xPos.toFixed(1)+'" y="240" text-anchor="middle">'+x.label+'</text>';
 }).join("");
 const peak=buckets.reduce((best,x)=>x.visitors>best.visitors?x:best,buckets[0]);
 svg.setAttribute("viewBox","0 0 "+W+" "+H);
 svg.setAttribute("aria-label",title.textContent+". En yüksek değer "+peak.detail+": "+fmt(peak.visitors)+" tekil ziyaretçi.");
 svg.innerHTML=ticks.join("")+'<line class="chart-zero" x1="'+left+'" y1="'+bottom+'" x2="'+right+'" y2="'+bottom+'"/>'+bars+labels+
 '<text class="chart-caption" x="'+left+'" y="262">En yüksek: '+fmt(peak.visitors)+' · Sütun üzerine gelerek ayrıntıyı görün</text>';
}
function set(id,value){const el=$(id);if(el)el.textContent=value;}

async function loadLiveStream(){
 const chart=$("live-stream-chart"),updated=$("live-stream-updated");if(!chart)return;
 const now=new Date(),from=new Date(now.getTime()-60*60*1000),activeFrom=new Date(now.getTime()-2*60*1000);
 try{
  const {data,error}=await supabase.from("site_analytics_events").select("visitor_id,page_path,event_type,created_at,site_host").gte("created_at",from.toISOString()).in("site_host",["4mevsimsarkilar-star.github.io","tarihtebugun.online","www.tarihtebugun.online"]).in("event_type",["pageview","heartbeat","engagement"]);
  if(error)throw error;
  const rows=(data||[]).filter(x=>x.created_at&&x.visitor_id);
  const active=new Set(rows.filter(x=>new Date(x.created_at)>=activeFrom).map(x=>x.visitor_id));
  set("current-visitors",fmt(active.size));set("last-30m",fmt(new Set(rows.filter(x=>new Date(x.created_at)>=new Date(now.getTime()-60*60*1000)).map(x=>x.visitor_id)).size));
  const buckets=Array.from({length:60},(_,i)=>({minute:new Date(now.getTime()-(59-i)*60000),visitors:new Set()}));
  for(const row of rows){const age=Math.floor((now.getTime()-new Date(row.created_at).getTime())/60000);if(age>=0&&age<60)buckets[59-age].visitors.add(row.visitor_id);}
  const values=buckets.map(x=>x.visitors.size),max=Math.max(1,...values),W=900,H=210,left=8,right=892,top=18,bottom=174,plotH=bottom-top;
  const pts=values.map((v,i)=>({x:left+i*(right-left)/59,y:bottom-(v/max)*(plotH*.88)}));
  const line=pts.map((p,i)=>(i?"L":"M")+p.x.toFixed(1)+" "+p.y.toFixed(1)).join(" ");
  const area=line+" L "+right+" "+bottom+" L "+left+" "+bottom+" Z";
  const grid=[0,.5,1].map(f=>{const y=bottom-f*plotH;return '<line class="live-grid" x1="'+left+'" y1="'+y+'" x2="'+right+'" y2="'+y+'"/>';}).join("");
  const last=pts[pts.length-1],dot='<circle class="live-point" cx="'+last.x+'" cy="'+last.y+'" r="5"><title>En son dakika: '+fmt(values[59])+' tekil ziyaretçi</title></circle>';
  const hitTargets=pts.map((p,i)=>{
   const time=buckets[i].minute.toLocaleTimeString("tr-TR",{hour:"2-digit",minute:"2-digit"});
   return '<circle class="live-hit" cx="'+p.x.toFixed(1)+'" cy="'+p.y.toFixed(1)+'" r="9" tabindex="0" role="img" aria-label="'+time+': '+fmt(values[i])+' tekil ziyaretçi" data-count="'+values[i]+'" data-time="'+time+'"><title>'+time+' · '+fmt(values[i])+' tekil ziyaretçi</title></circle>';
  }).join("");
  const svg='<svg viewBox="0 0 '+W+' '+H+'" role="img" aria-label="Son 60 dakikada dakika başına tekil ziyaretçi sayısı">'+grid+'<path class="live-area" d="'+area+'"/><path class="live-line" d="'+line+'"/>'+hitTargets+dot+'</svg>';
  chart.innerHTML=svg+'<div class="live-chart-tooltip" hidden></div>';
  const tooltip=chart.querySelector(".live-chart-tooltip");
  const showPoint=target=>{
   tooltip.textContent=target.dataset.time+" · "+fmt(target.dataset.count)+" tekil ziyaretçi";
   tooltip.hidden=false;
   const r=target.getBoundingClientRect(),cr=chart.getBoundingClientRect();
   tooltip.style.left=Math.max(4,Math.min(cr.width-190,r.left-cr.left+r.width/2-90))+"px";
   tooltip.style.top=Math.max(0,r.top-cr.top-34)+"px";
  };
  chart.querySelectorAll(".live-hit").forEach(point=>{
   point.addEventListener("pointerenter",()=>showPoint(point));
   point.addEventListener("pointermove",()=>showPoint(point));
   point.addEventListener("pointerleave",()=>{tooltip.hidden=true;});
   point.addEventListener("focus",()=>showPoint(point));
   point.addEventListener("blur",()=>{tooltip.hidden=true;});
  });
  updated.textContent="Son güncelleme "+now.toLocaleTimeString("tr-TR",{hour:"2-digit",minute:"2-digit",second:"2-digit"});
 }catch(error){updated.textContent="Canlı veri alınamadı";if(!chart.dataset.errorShown){chart.innerHTML='<div class="analytics-empty">Canlı grafik verisi alınamadı: '+String(error.message||error).replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]))+'</div>';chart.dataset.errorShown="1";}}
}

async function load(){
 if(loading)return;loading=true;$("refresh").disabled=true;
 const days=Number(period.value)||30;
 try{
  const {data,error}=await supabase.rpc("get_site_analytics",{days});
  if(error)throw error;const d=data||{};latestAnalytics=d;
  set("pageviews",fmt(d.pageviews));set("visitors",fmt(d.visitors));
  set("views-per-visitor",d.visitors?(Number(d.pageviews)/Number(d.visitors)).toLocaleString("tr-TR",{maximumFractionDigits:2}):"0");
  set("period-label",days===365?"12 ay":days+" gün");
  set("current-visitors",fmt(d.current_visitors));set("last-30m",fmt(d.last_30m_visitors));set("sessions-per-visitor",d.visitors?(Number(d.sessions||0)/Number(d.visitors)).toLocaleString("tr-TR",{maximumFractionDigits:2}):"0");
  set("new-visitors",fmt(d.new_visitors));set("returning-visitors",fmt(d.returning_visitors));set("sessions",fmt(d.sessions));
  set("reading-time",Number(d.avg_reading_seconds||0).toLocaleString("tr-TR")+" sn");set("scroll-depth",Number(d.avg_scroll_percent||0).toLocaleString("tr-TR")+"%");
  set("growth-pageviews",d.growth_pageviews===null?"Önceki dönemde veri yok":(d.growth_pageviews>0?"+":"")+d.growth_pageviews+"%");
  set("growth-visitors",d.growth_visitors===null?"Önceki dönemde veri yok":(d.growth_visitors>0?"+":"")+d.growth_visitors+"%");
  renderChart(d.daily_views||[],days);
  renderTopPages(d.top_pages||[]);
  renderBars($("sources"),d.top_sources||[],"source","visitors");
  renderBars($("devices"),d.devices||[],"device_type","visitors");
  renderBars($("live-pages"),d.live_pages||[],"page_path","visitors");
  renderBars($("live-sources"),d.live_sources||[],"source","visitors");
  renderBars($("languages"),d.languages||[],"language","visitors");
  renderBars($("hourly"),(d.hourly_visitors||[]).map(x=>({...x,hour:String(x.local_hour??x.hour).padStart(2,"0")+":00"})),"hour","visitors");
  const daysTR=["","Pazartesi","Salı","Çarşamba","Perşembe","Cuma","Cumartesi","Pazar"];
  renderBars($("weekdays"),(d.weekday_visitors||[]).map(x=>({...x,day:daysTR[x.local_weekday??x.weekday]||"Bilinmiyor"})),"day","visitors");
  renderBars($("downloads"),d.downloads||[],"file","downloads");
  say("Otomatik güncellendi: "+new Date().toLocaleTimeString("tr-TR")+" · Canlı sayılar 10 saniyede bir yenilenir.");
 }catch(error){say("Analiz verileri alınamadı: "+error.message,true);}
 finally{loading=false;$("refresh").disabled=false;}
}
$("refresh").addEventListener("click",event=>{event.preventDefault();if(loading){say("Analizler zaten güncelleniyor; lütfen birkaç saniye bekleyin.");return;}say("Analizler yenileniyor…");load();});
$("customer-report").addEventListener("click",event=>{
 event.preventDefault();
 if(!latestAnalytics){say("Rapor oluşturulamadı: analiz verileri henüz yüklenmedi. Önce Yenile’ye basın.",true);return;}
 const snapshot={generatedAt:new Date().toISOString(),days:Number(period.value)||30,site:"Tarihte Bugün",metrics:{
 pageviews:Number(latestAnalytics.pageviews||0),visitors:Number(latestAnalytics.visitors||0),
 currentVisitors:Number(latestAnalytics.current_visitors||0),last30m:Number(latestAnalytics.last_30m_visitors||0),
 newVisitors:Number(latestAnalytics.new_visitors||0),returningVisitors:Number(latestAnalytics.returning_visitors||0),
 avgReadingSeconds:Number(latestAnalytics.avg_reading_seconds||0),avgScrollPercent:Number(latestAnalytics.avg_scroll_percent||0),
 growthVisitors:latestAnalytics.growth_visitors??null,growthPageviews:latestAnalytics.growth_pageviews??null,
 topPages:(latestAnalytics.top_pages||[]).slice(0,5).map(x=>({page:String(x.page_path||""),views:Number(x.views||0),visitors:Number(x.visitors||0)})),
 devices:(latestAnalytics.devices||[]).slice(0,4).map(x=>({name:String(x.device_type||"Diğer"),visits:Number(x.visitors||0)})),
 sources:(latestAnalytics.top_sources||[]).slice(0,5).map(x=>({name:String(x.source||"Bilinmiyor"),visits:Number(x.visitors||0)})),
 daily:(latestAnalytics.daily_views||[]).slice(-30).map(x=>({day:String(x.local_day||x.day||""),visitors:Number(x.visitors||0)}))
 }};
 const encoded=btoa(unescape(encodeURIComponent(JSON.stringify(snapshot)))).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,"");
 const url=new URL("customer-report.html",location.href);url.hash=encoded;const opened=window.open(url.toString(),"_blank");
 if(!opened){say("Yeni sekme engellendi; rapor bu sekmede açılıyor.");location.assign(url.toString());}
});
period.addEventListener("change",load);
$("logout").addEventListener("click",async()=>{await supabase.auth.signOut();location.replace("admin-login.html");});
ensureInfoButtons();
if(await guard()){await load();await loadLiveStream();setInterval(load,10000);setInterval(loadLiveStream,10000);}
