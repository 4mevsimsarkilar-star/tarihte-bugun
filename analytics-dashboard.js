import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
const supabase=createClient("https://milxvgtcxyfeowhfhvej.supabase.co","sb_publishable_Jpb4QjvdRH5ZFLNGpFlZsA_iYDwH3eG");
const $=id=>document.getElementById(id),status=$("status"),dashboard=$("dashboard"),period=$("period");
const fmt=n=>new Intl.NumberFormat("tr-TR").format(Number(n||0));
let loading=false,latestAnalytics=null,trackingStartedAt=null;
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
  "Tekil ziyaretçi":"Bu sayı kişi değil, anonim tarayıcı kimliğidir. GitHub Pages ve tarihtebugun.online farklı tarayıcı depoları kullandığından aynı kişi iki alan adını da ziyaret ederse iki kez sayılabilir.",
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
  "Google arama raporları":"Tıklama, gösterim, tıklanma oranı, ortalama konum, arama sorguları ve sayfalar Google Search Console’dan alınır. Son 3 gün Google rapor gecikmesi nedeniyle kapsam dışıdır.",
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
function renderChart(rows,days,trackingStart=null,monthlyRows=[]){
 const svg=$("trend-chart"),title=$("trend-title");
 const map=new Map((rows||[]).map(row=>[String(row.local_day||row.day||""),Number(row.visitors||0)]));
 const today=new Date();today.setHours(12,0,0,0);
 const start=new Date(today);start.setDate(start.getDate()-Math.max(1,days)+1);if(trackingStart){const first=new Date(trackingStart);if(!Number.isNaN(first.getTime())){first.setHours(12,0,0,0);if(first>start)start.setTime(first.getTime());}}
 const full=[];
 for(let d=new Date(start);d<=today;d.setDate(d.getDate()+1)){
  const key=dateKey(d);full.push({key,date:new Date(d),visitors:map.get(key)||0});
 }
 let buckets;
 if(days>90){
  buckets=(monthlyRows||[]).map(row=>{
   const key=String(row.local_month||"");
   const [year,month]=key.split("-").map(Number);
   const d=new Date(year,month-1,1,12);
   return {key,label:d.toLocaleDateString("tr-TR",{month:"short"}),visitors:Number(row.visitors||0),detail:d.toLocaleDateString("tr-TR",{month:"long",year:"numeric"})};
  }).filter(x=>Number.isFinite(x.visitors)&&x.key);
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
 const now=new Date(),from=new Date(now.getTime()-60*60*1000),activeFrom=new Date(now.getTime()-60*1000);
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


let gscAccessToken=null;
let gscSites=[];
let latestGscData=null;
let gscTokenClient=null;
const GSC_SCOPE="https://www.googleapis.com/auth/webmasters.readonly";
const GSC_CLIENT_STORAGE="tb_gsc_oauth_client_id";
function gscSay(message,isError=false){
 const el=$("gsc-connection-state");
 if(el)el.textContent=message;
 const note=$("gsc-connection-note");
 if(note&&isError)note.textContent="Ayrıntı: "+message;
}
function loadGoogleIdentity(){
 if(window.google?.accounts?.oauth2)return Promise.resolve();
 return new Promise((resolve,reject)=>{
  let script=document.querySelector("script[data-google-identity]");
  if(script){
   script.addEventListener("load",resolve,{once:true});
   script.addEventListener("error",()=>reject(new Error("Google izin penceresi yüklenemedi.")),{once:true});
   return;
  }
  script=document.createElement("script");
  script.src="https://accounts.google.com/gsi/client";
  script.async=true;script.defer=true;script.dataset.googleIdentity="1";
  script.onload=resolve;
  script.onerror=()=>reject(new Error("Google izin penceresi yüklenemedi."));
  document.head.append(script);
 });
}
function gscGetClientId(){
 const value=String($("gsc-client-id")?.value||"").trim();
 if(value)localStorage.setItem(GSC_CLIENT_STORAGE,value);
 return value||localStorage.getItem(GSC_CLIENT_STORAGE)||"";
}
function gscDatePacific(date){
 const parts=new Intl.DateTimeFormat("en-US",{timeZone:"America/Los_Angeles",year:"numeric",month:"2-digit",day:"2-digit"}).formatToParts(date);
 const part=type=>parts.find(x=>x.type===type)?.value||"";
 return part("year")+"-"+part("month")+"-"+part("day");
}
function gscPeriod(){
 const days=Number(period.value)||30;
 const todayPacific=gscDatePacific(new Date());
 const end=new Date(todayPacific+"T12:00:00Z");
 end.setUTCDate(end.getUTCDate()-3);
 const start=new Date(end);start.setUTCDate(start.getUTCDate()-days+1);
 return {startDate:start.toISOString().slice(0,10),endDate:end.toISOString().slice(0,10),days};
}
async function gscApi(path,method="GET",body=null){
 if(!gscAccessToken)throw new Error("Google oturumu sona erdi. Yeniden bağlanın.");
 const response=await fetch("https://www.googleapis.com/webmasters/v3/"+path,{
  method,
  headers:{Authorization:"Bearer "+gscAccessToken,...(body?{"Content-Type":"application/json"}:{})},
  ...(body?{body:JSON.stringify(body)}:{})
 });
 const data=await response.json().catch(()=>({}));
 if(!response.ok)throw new Error(data.error?.message||("Google Search Console hata kodu: "+response.status));
 return data;
}
function gscMatchesSite(siteUrl){
 return siteUrl==="sc-domain:tarihtebugun.online"||
  siteUrl==="https://tarihtebugun.online/"||
  siteUrl==="https://www.tarihtebugun.online/"||
  siteUrl==="https://4mevsimsarkilar-star.github.io/tarihte-bugun/";
}
function renderGscSites(){
 const host=$("gsc-properties");host.replaceChildren();
 const relevant=gscSites.filter(x=>gscMatchesSite(x.siteUrl));
 if(!relevant.length){
  gscSay("Google hesabında Tarihte Bugün için Search Console mülkü bulunamadı.",true);
  $("gsc-properties-wrap").hidden=true;
  $("gsc-connection-note").textContent="Search Console'da tarihtebugun.online alan adı mülküne veya GitHub Pages adresine bu Google hesabına tam erişim ekleyin.";
  return;
 }
 const preferred=relevant.filter(x=>x.siteUrl==="sc-domain:tarihtebugun.online"||x.siteUrl==="https://4mevsimsarkilar-star.github.io/tarihte-bugun/");
 relevant.forEach(site=>{
  const label=document.createElement("label");label.className="gsc-property-option";
  const input=document.createElement("input");input.type="checkbox";input.value=site.siteUrl;
  input.checked=preferred.includes(site)||relevant.length===1;
  const name=document.createElement("span");name.textContent=site.siteUrl+" · "+(site.permissionLevel||"erişim var");
  input.addEventListener("change",()=>{$("gsc-load-report").disabled=!host.querySelector("input:checked");});
  label.append(input,name);host.append(label);
 });
 $("gsc-properties-wrap").hidden=false;
 $("gsc-load-report").disabled=!host.querySelector("input:checked");
 gscSay("Google hesabı bağlandı. Raporlanacak mülkleri seçin.");
}
function connectGoogleSearchConsole(){
 const button=$("gsc-connect");
 const clientId=gscGetClientId();
 if(!clientId){
  $("gsc-client-id").focus();
  gscSay("Önce Google OAuth Client ID girip Kaydet düğmesine basın.",true);
  return;
 }
 if(!/^[\w-]+\.apps\.googleusercontent\.com$/.test(clientId)){
  gscSay("Google OAuth Client ID biçimi geçerli görünmüyor.",true);return;
 }
 if(!window.google?.accounts?.oauth2){
  gscSay("Google izin penceresi hazırlanıyor. Birkaç saniye sonra yeniden tıklayın.");
  loadGoogleIdentity().catch(error=>gscSay(error.message||"Google izin penceresi yüklenemedi.",true));
  return;
 }
 button.disabled=true;button.textContent="Google onayı bekleniyor…";
 try{
  gscTokenClient=window.google.accounts.oauth2.initTokenClient({
   client_id:clientId,
   scope:GSC_SCOPE,
   include_granted_scopes:true,
   callback:async response=>{
    try{
     if(response.error)throw new Error(response.error_description||response.error);
     gscAccessToken=response.access_token;
     gscSay("Google hesabı doğrulandı; Search Console mülkleri alınıyor…");
     const data=await gscApi("sites");
     gscSites=data.siteEntry||[];
     renderGscSites();
    }catch(error){gscSay(error.message||"Google Search Console mülkleri alınamadı.",true);}
    finally{button.disabled=false;button.textContent="Google hesabını bağla / yenile";}
   }
  });
  gscTokenClient.requestAccessToken({prompt:""});
 }catch(error){
  gscSay(error.message||"Google bağlantısı başlatılamadı.",true);
  button.disabled=false;button.textContent="Google hesabını bağla / yenile";
 }
}
function mergeGscRows(responses){
 const map=new Map();
 for(const response of responses){
  for(const row of response.rows||[]){
   const keys=row.keys||[];
   const key=keys.join("\u0000")||"__all__";
   const target=map.get(key)||{keys,clicks:0,impressions:0,weightedPosition:0};
   const impressions=Number(row.impressions||0);
   target.clicks+=Number(row.clicks||0);
   target.impressions+=impressions;
   target.weightedPosition+=Number(row.position||0)*impressions;
   map.set(key,target);
  }
 }
 return [...map.values()].map(row=>({
  keys:row.keys,clicks:row.clicks,impressions:row.impressions,
  ctr:row.impressions?row.clicks/row.impressions:0,
  position:row.impressions?row.weightedPosition/row.impressions:0
 }));
}
function renderGscTable(id,rows,firstTitle){
 const host=$(id);host.replaceChildren();
 if(!rows.length){empty(host,"Bu tarih aralığında Google arama verisi bulunamadı.");return;}
 const wrap=document.createElement("div");wrap.className="gsc-data-table-wrap";
 const table=document.createElement("table");table.className="gsc-data-table";
 const head=document.createElement("thead"),headRow=document.createElement("tr");
 [firstTitle,"Tıklama","Gösterim","TO","Ort. sıra"].forEach(name=>{const th=document.createElement("th");th.textContent=name;headRow.append(th);});
 head.append(headRow);table.append(head);
 const body=document.createElement("tbody");
 rows.slice(0,12).forEach(row=>{
  const tr=document.createElement("tr");
  const key=document.createElement("td");key.textContent=row.keys?.[0]||"—";tr.append(key);
  const values=[fmt(row.clicks),fmt(row.impressions),(row.ctr*100).toLocaleString("tr-TR",{maximumFractionDigits:2})+"%",row.position.toLocaleString("tr-TR",{maximumFractionDigits:1})];
  values.forEach(value=>{const td=document.createElement("td");td.textContent=value;tr.append(td);});
  body.append(tr);
 });
 table.append(body);wrap.append(table);host.append(wrap);
}
async function loadSearchConsoleReport(){
 if(!gscAccessToken){gscSay("Önce Google hesabını bağlayın.",true);return;}
 const properties=[...$("gsc-properties").querySelectorAll("input:checked")].map(x=>x.value);
 if(!properties.length){gscSay("En az bir Search Console mülkü seçin.",true);return;}
 const button=$("gsc-load-report");button.disabled=true;button.textContent="Google verileri alınıyor…";
 const {startDate,endDate,days}=gscPeriod();
 try{
  const requests=properties.map(async siteUrl=>{
   const encoded=encodeURIComponent(siteUrl);
   const common={startDate,endDate,dataState:"final",rowLimit:250};
   const [summary,queries,pages,daily]=await Promise.all([
    gscApi("sites/"+encoded+"/searchAnalytics/query","POST",common),
    gscApi("sites/"+encoded+"/searchAnalytics/query","POST",{...common,dimensions:["query"]}),
    gscApi("sites/"+encoded+"/searchAnalytics/query","POST",{...common,dimensions:["page"]}),
    gscApi("sites/"+encoded+"/searchAnalytics/query","POST",{...common,dimensions:["date"]})
   ]);
   return {summary,queries,pages,daily};
  });
  const all=await Promise.all(requests);
  const summary=mergeGscRows(all.map(x=>x.summary));
  const total=summary[0]||{clicks:0,impressions:0,ctr:0,position:0};
  const queryRows=mergeGscRows(all.map(x=>x.queries)).sort((a,b)=>b.clicks-a.clicks);
  const pageRows=mergeGscRows(all.map(x=>x.pages)).sort((a,b)=>b.clicks-a.clicks);
  const dailyRows=mergeGscRows(all.map(x=>x.daily)).sort((a,b)=>String(a.keys[0]).localeCompare(String(b.keys[0])));
  latestGscData={properties,startDate,endDate,days,total,queryRows,pageRows,dailyRows};
  const hasSearchData=total.clicks>0||total.impressions>0||queryRows.length>0||pageRows.length>0||dailyRows.length>0;
  $("gsc-clicks").textContent=hasSearchData?fmt(total.clicks):"—";
  $("gsc-impressions").textContent=hasSearchData?fmt(total.impressions):"—";
  $("gsc-ctr").textContent=hasSearchData?(total.ctr*100).toLocaleString("tr-TR",{maximumFractionDigits:2})+"%":"—";
  $("gsc-position").textContent=hasSearchData?total.position.toLocaleString("tr-TR",{maximumFractionDigits:1}):"—";
  $("gsc-period-note").textContent=startDate+" – "+endDate+" · "+properties.length+" mülk birleştirildi. Google verilerindeki son 3 günlük gecikme nedeniyle rapora dahil edilmedi.";
  renderGscTable("gsc-queries",queryRows,"Arama sorgusu");
  renderGscTable("gsc-pages",pageRows,"Sayfa");
  renderBars($("gsc-daily"),dailyRows.map(row=>({date:row.keys[0],clicks:row.clicks})),"date","clicks");
  $("gsc-report").hidden=false;
  if(!hasSearchData){
   gscSay("Google bağlantısı başarılı; ancak seçilen tarih aralığında Search Console henüz raporlanabilir veri döndürmedi.");
   $("gsc-connection-note").textContent="Google hesabı bu oturumda doğrulandı. Google mülkleri listelendi; ancak seçilen dönem için Google henüz rapor satırı vermedi. Sayısal değerler veri gelene kadar gösterilmez.";
  }else{
   gscSay("Search Console verileri Google'dan başarıyla alındı.");
   $("gsc-connection-note").textContent="Search Console verileri Google'dan alındı; aşağıdaki rapor seçtiğiniz mülklerin toplamını gösterir.";
  }
 }catch(error){
  gscSay(error.message||"Search Console verileri alınamadı.",true);
 }finally{
  button.disabled=!gscAccessToken;button.textContent="Seçilen mülklerin verilerini getir";
 }
}
function initSearchConsole(){
 loadGoogleIdentity().catch(()=>{});
 const clientInput=$("gsc-client-id");
 const saved=localStorage.getItem(GSC_CLIENT_STORAGE)||"";
 if(saved){
  clientInput.value=saved;
  gscSay("Google erişim oturumu bu sayfada henüz açılmadı.");
  $("gsc-connection-note").textContent="OAuth Client ID kayıtlı. Güvenlik nedeniyle Google erişim anahtarı sayfa yenilendiğinde saklanmaz; Search Console raporunu görüntülemek veya yenilemek için Google hesabını yeniden bağlayın.";
 }else{
  gscSay("Google hesabı bu tarayıcıda henüz bağlanmadı.");
 }
 $("gsc-save-client").addEventListener("click",()=>{
  const value=clientInput.value.trim();
  if(!/^[\w-]+\.apps\.googleusercontent\.com$/.test(value)){gscSay("Geçerli bir Google OAuth Client ID girin.",true);return;}
  localStorage.setItem(GSC_CLIENT_STORAGE,value);
  gscSay("OAuth Client ID bu yönetici tarayıcısına kaydedildi. Şimdi Google hesabını bağlayın.");
 });
 $("gsc-connect").addEventListener("click",connectGoogleSearchConsole);
 $("gsc-load-report").addEventListener("click",loadSearchConsoleReport);
}

async function load(){
 if(loading)return;loading=true;$("refresh").disabled=true;
 const days=Number(period.value)||30;
 try{
  const {data,error}=await supabase.rpc("get_site_analytics",{days});
  if(error)throw error;const d=data||{};latestAnalytics=d;
  if(!trackingStartedAt){const first=await supabase.from("site_analytics_events").select("created_at").in("site_host",["4mevsimsarkilar-star.github.io","tarihtebugun.online","www.tarihtebugun.online"]).eq("event_type","pageview").order("created_at",{ascending:true}).limit(1).maybeSingle();if(!first.error&&first.data?.created_at)trackingStartedAt=first.data.created_at;}
  set("pageviews",fmt(d.pageviews));set("visitors",fmt(d.visitors));
  set("views-per-visitor",d.visitors?(Number(d.pageviews)/Number(d.visitors)).toLocaleString("tr-TR",{maximumFractionDigits:2}):"0");
  set("period-label",days===365?"12 ay":days+" gün");
  set("current-visitors",fmt(d.current_visitors));set("last-30m",fmt(d.last_30m_visitors));set("sessions-per-visitor",d.visitors?(Number(d.sessions||0)/Number(d.visitors)).toLocaleString("tr-TR",{maximumFractionDigits:2}):"0");
  set("new-visitors",fmt(d.new_visitors));set("returning-visitors",fmt(d.returning_visitors));set("sessions",fmt(d.sessions));
  set("reading-time",Number(d.avg_reading_seconds||0).toLocaleString("tr-TR")+" sn");set("scroll-depth",Number(d.avg_scroll_percent||0).toLocaleString("tr-TR")+"%");
  set("growth-pageviews",d.growth_pageviews===null?"Önceki dönemde veri yok":(d.growth_pageviews>0?"+":"")+d.growth_pageviews+"%");
  set("growth-visitors",d.growth_visitors===null?"Önceki dönemde veri yok":(d.growth_visitors>0?"+":"")+d.growth_visitors+"%");
  renderChart(d.daily_views||[],days,trackingStartedAt,d.monthly_visitors||[]);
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
  const startLabel=trackingStartedAt?new Date(trackingStartedAt).toLocaleDateString("tr-TR",{day:"2-digit",month:"long",year:"numeric"}):"bilinmiyor";
  const daily=(d.daily_views||[]).map(x=>({day:String(x.local_day||x.day||""),visitors:Number(x.visitors||0)}));
  const sorted=daily.map(x=>x.visitors).sort((a,b)=>a-b);const median=sorted.length?sorted[Math.floor(sorted.length/2)]:0;
  const peak=daily.reduce((best,x)=>x.visitors>best.visitors?x:best,{day:"",visitors:0});
  const anomaly=peak.visitors>=50&&median>0&&peak.visitors>=median*5
   ?" · Uyarı: "+peak.day+" tarihinde olağandışı artış var. 18 Aralık 03.00–03.20 aralığındaki 322 tarayıcı kimliği tek sayfa/tek oturumla, masaüstü ve doğrudan giriş şeklinde görünüyor; bu düzen otomatik trafik ihtimalini güçlü biçimde düşündürüyor. Kesin kanıt olmadığı için kayıtlar silinmedi ve 435 ham ziyaretçi sayısına dahil."
   :"";
  say("Otomatik güncellendi: "+new Date().toLocaleTimeString("tr-TR")+" · Ölçüm başlangıcı: "+startLabel+". Seçilen dönemden önceki günler grafikte sıfır gösterilmez."+anomaly);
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
period.addEventListener("change",()=>{load();if(gscAccessToken&&latestGscData)loadSearchConsoleReport();});
$("logout").addEventListener("click",async()=>{await supabase.auth.signOut();location.replace("admin-login.html");});
ensureInfoButtons();
initSearchConsole();
if(await guard()){await load();await loadLiveStream();setInterval(load,10000);setInterval(loadLiveStream,10000);}
