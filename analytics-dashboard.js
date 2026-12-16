import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
const supabase=createClient("https://milxvgtcxyfeowhfhvej.supabase.co","sb_publishable_Jpb4QjvdRH5ZFLNGpFlZsA_iYDwH3eG");
const $=id=>document.getElementById(id);
const status=$("status"),dashboard=$("dashboard"),period=$("period");
const fmt=n=>new Intl.NumberFormat("tr-TR").format(Number(n||0));
document.addEventListener("click",event=>{
 const button=event.target.closest(".analytics-info");
 if(button){
  const tip=$(button.getAttribute("aria-controls"));
  const opening=button.getAttribute("aria-expanded")!=="true";
  document.querySelectorAll(".analytics-info[aria-expanded='true']").forEach(other=>{
   other.setAttribute("aria-expanded","false");
   const otherTip=$(other.getAttribute("aria-controls"));if(otherTip)otherTip.hidden=true;
  });
  button.setAttribute("aria-expanded",String(opening));
  if(tip)tip.hidden=!opening;
  return;
 }
 if(!event.target.closest(".analytics-info-wrap")){
  document.querySelectorAll(".analytics-info[aria-expanded='true']").forEach(other=>{
   other.setAttribute("aria-expanded","false");
   const tip=$(other.getAttribute("aria-controls"));if(tip)tip.hidden=true;
  });
 }
});
document.addEventListener("keydown",event=>{
 if(event.key==="Escape"){
  document.querySelectorAll(".analytics-info[aria-expanded='true']").forEach(button=>{
   button.setAttribute("aria-expanded","false");
   const tip=$(button.getAttribute("aria-controls"));if(tip)tip.hidden=true;
  });
 }
});
function say(message,isError=false){status.textContent=message;status.style.borderLeftColor=isError?"#a33225":"#783d2e";}
async function guard(){
 const {data:{user},error}=await supabase.auth.getUser();
 if(error||!user){say("Yönetici oturumu bulunamadı. Giriş sayfasına yönlendiriliyorsunuz.",true);setTimeout(()=>location.replace("admin-login.html"),700);return false;}
 const {data:roles,error:roleError}=await supabase.from("user_roles").select("role").eq("user_id",user.id);
 if(roleError||!roles?.some(item=>item.role==="admin")){say("Bu hesapta yönetici yetkisi bulunamadı. Erişim reddedildi.",true);return false;}
 say("Yönetici yetkisi doğrulandı.");
 dashboard.hidden=false;
 return true;
}
function empty(el,message){el.innerHTML='<div class="analytics-empty">'+message+'</div>';}
function renderBars(el,items,labelKey,valueKey){
 if(!items?.length){empty(el,"Bu dönemde henüz veri yok.");return;}
 const max=Math.max(1,...items.map(x=>Number(x[valueKey]||0)));
 el.innerHTML=items.map(item=>'<div class="analytics-bar-row"><span title="'+String(item[labelKey]||"").replace(/"/g,"&quot;")+'">'+String(item[labelKey]||"Bilinmiyor").replace(/[&<>]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;"}[c]))+'</span><div class="analytics-bar-track"><div class="analytics-bar-fill" style="width:'+Math.max(0,Math.min(100,Number(item[valueKey]||0)/max*100))+'%"></div></div><strong>'+fmt(item[valueKey])+'</strong></div>').join("");
}
function renderChart(rows){
 const svg=$("trend-chart");
 if(!rows?.length){svg.innerHTML='<text x="360" y="115" text-anchor="middle" fill="#695a43" font-size="14">Henüz ölçüm verisi yok.</text>';return;}
 const values=rows.map(x=>Number(x.visitors||0)),max=Math.max(1,...values),left=42,right=700,top=18,bottom=188;
 const points=values.map((v,i)=>({x:left+(rows.length===1?0:i*(right-left)/(rows.length-1)),y:bottom-(v/max)*(bottom-top)}));
 const poly=points.map(p=>p.x+","+p.y).join(" ");
 const labels=rows.length>15?rows.filter((_,i)=>i===0||i===rows.length-1||i%Math.ceil(rows.length/6)===0):rows;
 const grid=[0,.5,1].map(r=>{const y=bottom-r*(bottom-top);return '<line x1="'+left+'" y1="'+y+'" x2="'+right+'" y2="'+y+'" stroke="#c8b894" stroke-width="1"/><text x="34" y="'+(y+4)+'" text-anchor="end" fill="#78694f" font-size="10">'+Math.round(max*r)+'</text>';}).join("");
 const ticks=labels.map(row=>{const i=rows.indexOf(row),x=points[i].x;return '<text x="'+x+'" y="211" text-anchor="middle" fill="#78694f" font-size="10">'+new Date(row.day+"T12:00:00").toLocaleDateString("tr-TR",{day:"2-digit",month:"2-digit"})+'</text>';}).join("");
 svg.innerHTML=grid+'<polyline points="'+poly+'" fill="none" stroke="#783d2e" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>'+points.map(p=>'<circle cx="'+p.x+'" cy="'+p.y+'" r="3.5" fill="#783d2e"/>').join("")+ticks;
}
async function load(){
 $("refresh").disabled=true;say("Analiz verileri yükleniyor…");
 const days=Number(period.value)||30;
 const {data,error}=await supabase.rpc("get_site_analytics",{days});
 $("refresh").disabled=false;
 if(error){say("Analiz verileri alınamadı: "+error.message,true);return;}
 const d=data||{};
 $("pageviews").textContent=fmt(d.pageviews);
 $("visitors").textContent=fmt(d.visitors);
 $("views-per-visitor").textContent=d.visitors?((Number(d.pageviews)/Number(d.visitors)).toLocaleString("tr-TR",{maximumFractionDigits:2})):"0";
 $("period-label").textContent=days===365?"12 ay":days+" gün";
 renderChart(d.daily_views||[]);
 renderBars($("top-pages"),d.top_pages||[],"page_path","views");
 renderBars($("sources"),d.top_sources||[],"source","visits");
 renderBars($("devices"),d.devices||[],"device_type","visits");
 say("Veriler güncellendi. Son "+(days===365?"12 ay":days+" gün")+" gösteriliyor.");
}
$("refresh").addEventListener("click",load);
period.addEventListener("change",load);
$("logout").addEventListener("click",async()=>{await supabase.auth.signOut();location.replace("admin-login.html");});
if(await guard())await load();
