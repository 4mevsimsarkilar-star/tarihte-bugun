import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
const supabase=createClient("https://milxvgtcxyfeowhfhvej.supabase.co","sb_publishable_Jpb4QjvdRH5ZFLNGpFlZsA_iYDwH3eG");
const $=s=>document.querySelector(s),status=$("#status");
const fmt=n=>Number(n||0).toLocaleString("tr-TR");
const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
function say(message,error=false){status.textContent=message;status.style.borderLeftColor=error?"#a33225":"#783d2e";}
let currentProfile=null,currentAnalytics=null;
async function guard(){
 const {data:{user},error}=await supabase.auth.getUser();
 if(error||!user){say("Yönetici oturumu bulunamadı. Giriş sayfasına yönlendiriliyorsunuz.",true);setTimeout(()=>location.replace("auth.html?next=reklam"),700);return false;}
 const {data:roles,error:roleError}=await supabase.from("user_roles").select("role").eq("user_id",user.id);
 if(roleError||!roles?.some(x=>x.role==="admin")){say("Bu bölüme erişim için yönetici yetkisi gerekiyor.",true);return false;}
 say("Yönetici yetkisi doğrulandı.");return true;
}
async function loadAnalytics(){
 const days=Number($("#period").value)||30;
 const {data,error}=await supabase.rpc("get_advertising_analytics",{days});
 if(error)throw error;currentAnalytics=data||{};
 $("#views").textContent=fmt(currentAnalytics.pageviews);
 $("#visitors").textContent=fmt(currentAnalytics.visitors);
 $("#top-count").textContent=fmt((currentAnalytics.top_pages||[]).length);
 $("#analytics-note").textContent="Dönem: son "+days+" gün. Tekil ziyaretçi sayısı, aynı anonim tarayıcı kimliğini bir kez sayar.";
 $("#top-pages").innerHTML=(currentAnalytics.top_pages||[]).length?(currentAnalytics.top_pages||[]).map((p,i)=>'<div class="adm-page-row"><span>'+ (i+1)+'. '+esc(p.page_path)+'</span><strong>'+fmt(p.views)+'</strong></div>').join(""):'<p class="adm-muted">Bu dönem için henüz ölçüm kaydı yok.</p>';
 const daily=currentAnalytics.daily_views||[],maxDaily=Math.max(1,...daily.map(x=>Number(x.views)||0));
 $("#daily-chart").innerHTML=daily.length?daily.map(x=>'<div class="adm-bar" title="'+esc(x.day)+': '+fmt(x.views)+' görüntüleme" style="height:'+Math.max(3,Math.round((Number(x.views)||0)/maxDaily*140))+'px"><span>'+esc(String(x.day).slice(5))+'</span></div>').join(""):'<p class="adm-muted">Günlük akış için henüz veri yok.</p>';
 $("#top-sources").innerHTML=(currentAnalytics.top_sources||[]).map(x=>'<div class="adm-page-row"><span>'+esc(x.source)+'</span><strong>'+fmt(x.visits)+'</strong></div>').join("")||'<p class="adm-muted">Kaynak verisi yok.</p>';
 const deviceNames={mobile:"Mobil",tablet:"Tablet",desktop:"Masaüstü",unknown:"Bilinmiyor"};
 $("#devices").innerHTML='<h3>Cihaz dağılımı</h3>'+((currentAnalytics.devices||[]).map(x=>'<div class="adm-page-row"><span>'+deviceNames[x.device_type]+'</span><strong>'+fmt(x.visits)+'</strong></div>').join("")||'<p class="adm-muted">Cihaz verisi yok.</p>');
}
async function loadProfile(){
 const {data,error}=await supabase.from("advertising_profile").select("*").eq("id",1).maybeSingle();
 if(error)throw error;currentProfile=data;
 $("#headline").value=data?.headline||"Tarihe tanıklık edenlerin gazetesi.";
 $("#introduction").value=data?.introduction||"Markanızı kültür, tarih ve bilgiyle buluşturun.";
 $("#contact-email").value=data?.contact_email||"";
 $("#published").value=String(!!data?.is_published);
}
async function loadSlots(){
 const {data,error}=await supabase.from("advertising_slots").select("*").order("sort_order");
 if(error)throw error;
 $("#slots").innerHTML=(data||[]).map(slot=>'<article class="adm-card" data-slot="'+esc(slot.id)+'"><h3>'+esc(slot.title)+'</h3><p>'+esc(slot.description)+'</p><div class="adm-grid"><div class="adm-field"><label>Haftalık fiyat (₺)</label><input type="number" min="0" step="0.01" data-weekly value="'+(slot.weekly_price??"")+'"></div><div class="adm-field"><label>Aylık fiyat (₺)</label><input type="number" min="0" step="0.01" data-monthly value="'+(slot.monthly_price??"")+'"></div></div><div class="adm-grid"><div class="adm-field"><label>Alan durumu</label><select data-active><option value="true" '+(slot.is_active?"selected":"")+'>Aktif</option><option value="false" '+(!slot.is_active?"selected":"")+'>Pasif</option></select></div><div class="adm-field"><label>Reklam sayfasında göster</label><select data-public><option value="true" '+(slot.show_publicly?"selected":"")+'>Göster</option><option value="false" '+(!slot.show_publicly?"selected":"")+'>Gizle</option></select></div></div><div class="adm-actions"><button data-save-slot="'+esc(slot.id)+'">Alanı kaydet</button></div></article>').join("")||'<p class="adm-muted">Henüz reklam alanı tanımlanmamış.</p>';
}
async function loadInquiries(){
 const {data,error}=await supabase.from("advertising_inquiries").select("*").order("created_at",{ascending:false}).limit(100);
 if(error)throw error;
 const labels={new:"Yeni",contacted:"İletişime geçildi",quoted:"Teklif verildi",accepted:"Kabul edildi",declined:"Reddedildi",closed:"Kapatıldı"};
 $("#inquiries").innerHTML=(data||[]).map(x=>'<article class="adm-card"><h3>'+esc(x.company_name)+' — '+esc(x.contact_name)+'</h3><p><a href="mailto:'+encodeURIComponent(x.email)+'">'+esc(x.email)+'</a>'+(x.phone?' · '+esc(x.phone):"")+'</p><p>'+esc(x.message||"Mesaj bırakılmadı")+'</p><p class="adm-muted">'+new Date(x.created_at).toLocaleString("tr-TR")+' · '+esc(x.slot_key||"Alan seçilmedi")+' · '+esc(x.duration||"Süre belirtilmedi")+'</p><div class="adm-field"><label>Talep durumu</label><select data-inquiry-status="'+esc(x.id)+'">'+Object.entries(labels).map(([v,l])=>'<option value="'+v+'" '+(x.status===v?"selected":"")+'>'+l+'</option>').join("")+'</select></div></article>').join("")||'<p class="adm-muted">Henüz reklam talebi gelmedi.</p>';
}
async function refreshAll(){
 try{await Promise.all([loadAnalytics(),loadProfile(),loadSlots(),loadInquiries()]);say("Analizler ve reklam ayarları güncel.");}
 catch(error){say("Veriler yüklenemedi: "+(error.message||"Bağlantı hatası"),true);}
}
$("#refresh").addEventListener("click",()=>refreshAll());
$("#period").addEventListener("change",()=>loadAnalytics().catch(e=>say("Analiz yüklenemedi: "+e.message,true)));
$("#publish-metrics").addEventListener("click",async()=>{
 try{
  const {data,error}=await supabase.rpc("get_advertising_analytics",{days:30});if(error)throw error;
  const {error:updateError}=await supabase.from("advertising_profile").update({monthly_visitors:data.visitors||0,monthly_pageviews:data.pageviews||0,metrics_period:"Son 30 gün",metrics_updated_at:new Date().toISOString(),updated_at:new Date().toISOString()}).eq("id",1);
  if(updateError)throw updateError;say("Son 30 günün gerçek ölçüm özeti reklam sayfasına aktarıldı.");await loadProfile();
 }catch(error){say("İstatistikler yayımlanamadı: "+error.message,true);}
});
$("#profile-form").addEventListener("submit",async e=>{
 e.preventDefault();try{
  const payload={headline:$("#headline").value.trim(),introduction:$("#introduction").value.trim(),contact_email:$("#contact-email").value.trim()||null,is_published:$("#published").value==="true",updated_at:new Date().toISOString()};
  const {error}=await supabase.from("advertising_profile").update(payload).eq("id",1);if(error)throw error;
  say("Reklam sayfası ayarları kaydedildi.");
 }catch(error){say("Ayarlar kaydedilemedi: "+error.message,true);}
});
$("#slots").addEventListener("click",async e=>{
 const b=e.target.closest("[data-save-slot]");if(!b)return;
 const card=b.closest("[data-slot]");b.disabled=true;
 try{
  const numberOrNull=v=>v===""?null:Number(v);
  const payload={weekly_price:numberOrNull(card.querySelector("[data-weekly]").value),monthly_price:numberOrNull(card.querySelector("[data-monthly]").value),is_active:card.querySelector("[data-active]").value==="true",show_publicly:card.querySelector("[data-public]").value==="true",updated_at:new Date().toISOString()};
  const {error}=await supabase.from("advertising_slots").update(payload).eq("id",Number(b.dataset.saveSlot));if(error)throw error;say("Reklam alanı ve fiyat ayarları kaydedildi.");
 }catch(error){say("Reklam alanı kaydedilemedi: "+error.message,true);}finally{b.disabled=false;}
});
$("#inquiries").addEventListener("change",async e=>{
 const select=e.target.closest("[data-inquiry-status]");if(!select)return;
 try{const {error}=await supabase.from("advertising_inquiries").update({status:select.value}).eq("id",Number(select.dataset.inquiryStatus));if(error)throw error;say("Reklam talebinin durumu güncellendi.");}
 catch(error){say("Talep durumu güncellenemedi: "+error.message,true);}
});
$("#copy-public").addEventListener("click",async()=>{
 const url=new URL("reklam.html",location.href).href;
 try{await navigator.clipboard.writeText(url);say("Reklam sayfası bağlantısı kopyalandı.");}
 catch{say("Bağlantı: "+url);}
});
$("#logout").addEventListener("click",async()=>{await supabase.auth.signOut();location.replace("index.html");});
if(await guard())await refreshAll();
