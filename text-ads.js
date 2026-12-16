import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
const supabase=createClient("https://milxvgtcxyfeowhfhvej.supabase.co","sb_publishable_Jpb4QjvdRH5ZFLNGpFlZsA_iYDwH3eG");
const area=document.querySelector("#text-ad-area");
const headline=document.querySelector("#text-ad-headline");
const body=document.querySelector("#text-ad-body");
const action=document.querySelector("#text-ad-action");
const dots=document.querySelector("#text-ad-dots");
let ads=[],index=0,timer=null;
const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
function render(){
 if(!area)return;
 const ad=ads[index];
 if(!ad){
  headline.textContent="Markanızı okurlarımızla buluşturun.";
  body.textContent="Tarihte Bugün’de yerinizi alın. Reklam ve iş birliği seçeneklerimizi inceleyin.";
  action.textContent="Reklam ve iş birliği bilgisi";
  action.href="reklam.html";
  area.hidden=false;
  dots.hidden=true;
  return;
 }
 headline.textContent=ad.headline;
 body.textContent=ad.body||"";
 if(ad.cta_label&&ad.target_url){
  action.textContent=ad.cta_label;
  action.href=ad.target_url;
  action.hidden=false;
 }else{
  action.hidden=true;
 }
 dots.hidden=ads.length<2;
 dots.textContent=ads.length>1?(index+1)+" / "+ads.length:"";
 area.hidden=false;
}
function advance(){
 if(ads.length<2)return;
 area.classList.add("is-changing");
 window.setTimeout(()=>{
  index=(index+1)%ads.length;
  render();
  area.classList.remove("is-changing");
 },250);
}
async function init(){
 if(!area)return;
 try{
  const {data,error}=await supabase.from("advertising_text_ads")
   .select("id,headline,body,cta_label,target_url,sort_order")
   .eq("is_active",true).order("sort_order").order("created_at",{ascending:false});
  if(error)throw error;
  ads=data||[];
  render();
  if(ads.length>1)timer=window.setInterval(advance,8000);
 }catch(error){
  console.warn("Yazılı reklam alanı yüklenemedi:",error);
  render();
 }
}
init();
