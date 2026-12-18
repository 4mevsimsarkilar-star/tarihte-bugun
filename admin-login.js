let createClient;
try{
 ({createClient}=await import("https://esm.sh/@supabase/supabase-js@2"));
}catch(primaryError){
 console.warn("Supabase ana CDN yüklenemedi; yedek CDN deneniyor.",primaryError);
 try{
  ({createClient}=await import("https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm"));
 }catch(fallbackError){
  console.error("Supabase kitaplığı yüklenemedi.",primaryError,fallbackError);
  const message=document.querySelector("#message");
  if(message)message.textContent="Giriş sistemi başlatılamadı: Gerekli bağlantı kitaplığı yüklenemedi. İnternet bağlantısını kontrol edip sayfayı yenileyin.";
  throw fallbackError;
 }
}
const supabase=createClient("https://milxvgtcxyfeowhfhvej.supabase.co","sb_publishable_Jpb4QjvdRH5ZFLNGpFlZsA_iYDwH3eG");
const form=document.querySelector("#admin-login-form");
const message=document.querySelector("#message");
form.addEventListener("submit",async event=>{
 event.preventDefault();
 message.textContent="Giriş kontrol ediliyor…";
 const {data,error}=await supabase.auth.signInWithPassword({
  email:document.querySelector("#email").value.trim(),
  password:document.querySelector("#password").value
 });
 if(error){message.textContent=error.message;return;}
 const {data:roles,error:roleError}=await supabase.from("user_roles").select("role").eq("user_id",data.user.id);
 if(roleError||!roles?.some(item=>["admin","editor","viewer"].includes(item.role))){
  await supabase.auth.signOut();
  message.textContent="Bu hesapta yönetim paneli yetkisi bulunamadı.";
  return;
 }
 message.textContent="Yetki doğrulandı. Panel açılıyor…";
 window.location.replace("admin.html?v=39&panel=1");
});