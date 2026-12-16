import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
const supabase=createClient("https://milxvgtcxyfeowhfhvej.supabase.co","sb_publishable_Jpb4QjvdRH5ZFLNGpFlZsA_iYDwH3eG");
const $=s=>document.querySelector(s);
const number=n=>Number(n||0).toLocaleString("tr-TR");
function showStatus(message,error=false){const el=$("#ad-status");if(el){el.textContent=message;el.style.color=error?"#9b3024":"#783d2e";}}
async function loadMediaKit(){
  const [{data:profile,error:profileError},{data:slots,error:slotsError}]=await Promise.all([
    supabase.from("advertising_profile").select("*").eq("id",1).maybeSingle(),
    supabase.from("advertising_slots").select("*").eq("is_active",true).eq("show_publicly",true).order("sort_order")
  ]);
  if(profileError&&profileError.code!=="PGRST116")throw profileError;
  if(!profile){document.querySelector(".ad-wrap").innerHTML='<header class="ad-head"><p class="kicker">TARİHTE BUGÜN</p><h1>Reklam ve İş Birliği</h1><p>Bu tanıtım sayfası henüz yayına açılmadı.</p></header><p class="ad-intro"><a href="index.html">Gazeteye dön</a></p>';return;}
  if(profile){
    $("#ad-headline").textContent=profile.headline||"Tarihe tanıklık edenlerin gazetesi.";
    $("#ad-introduction").textContent=profile.introduction||"Markanızı kültür, tarih ve bilgiyle buluşturun.";
    if(profile.contact_email)$("#public-contact-email").innerHTML='Doğrudan iletişim: <a href="mailto:'+encodeURIComponent(profile.contact_email)+'">'+escapeHtml(profile.contact_email)+'</a>';
    if(profile.monthly_visitors!==null&&profile.monthly_pageviews!==null&&profile.metrics_period){
      $("#metric-visitors").textContent=number(profile.monthly_visitors);
      $("#metric-views").textContent=number(profile.monthly_pageviews);
      $("#metric-period").textContent=profile.metrics_period;
      $("#metrics-note").textContent="Yayın yönetimi tarafından yayımlanan ölçüm özeti.";
    }
  }
  if(slotsError)throw slotsError;
  const container=$("#ad-slots"),select=$("#placement");
  if(!slots?.length){container.innerHTML='<div class="ad-slot"><h3>Reklam alanları hazırlanıyor</h3><p>Yeni reklam seçenekleri yakında burada yer alacak.</p></div>';return;}
  container.innerHTML=slots.map(slot=>{
    const price=slot.weekly_price!=null||slot.monthly_price!=null
      ?[slot.weekly_price!=null?"Haftalık "+number(slot.weekly_price)+" ₺":"",slot.monthly_price!=null?"Aylık "+number(slot.monthly_price)+" ₺":""].filter(Boolean).join(" · ")
      :"Fiyat ve yayın planı için teklif isteyin";
    return '<article class="ad-slot"><h3>'+escapeHtml(slot.title)+'</h3><p>'+escapeHtml(slot.description||"")+'</p><div class="ad-price">'+escapeHtml(price)+'</div></article>';
  }).join("");
  for(const slot of slots){const option=document.createElement("option");option.value=slot.slot_key;option.textContent=slot.title;select.append(option);}
}
function escapeHtml(value){return String(value??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
$("#ad-inquiry").addEventListener("submit",async event=>{
  event.preventDefault();const form=event.currentTarget,button=$("#send-inquiry");
  button.disabled=true;button.textContent="Gönderiliyor…";showStatus("");
  const values=Object.fromEntries(new FormData(form).entries());
  const payload={
    company_name:values.company_name.trim(),contact_name:values.contact_name.trim(),
    email:values.email.trim(),phone:values.phone.trim()||null,
    slot_key:values.slot_key||null,duration:values.duration||null,message:values.message.trim()
  };
  try{
    const {error}=await supabase.from("advertising_inquiries").insert(payload);
    if(error)throw error;
    form.reset();showStatus("Talebiniz alındı. İnceleme sonrasında sizinle iletişime geçilecektir.");
  }catch(error){
    showStatus("Talep şu anda gönderilemedi. Lütfen daha sonra yeniden deneyin.",true);
  }finally{button.disabled=false;button.textContent="İş birliği talebini gönder";}
});
loadMediaKit().catch(()=>{$("#ad-slots").innerHTML='<div class="ad-slot"><h3>Reklam alanları</h3><p>Veri bağlantısı hazır olduğunda seçenekler burada gösterilecek.</p></div>';});
