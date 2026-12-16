const URL="https://milxvgtcxyfeowhfhvej.supabase.co";
const KEY="sb_publishable_Jpb4QjvdRH5ZFLNGpFlZsA_iYDwH3eG";
let createClient;
try {
  ({ createClient } = await import("https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm"));
} catch (firstError) {
  try {
    ({ createClient } = await import("https://esm.sh/@supabase/supabase-js@2"));
  } catch (secondError) {
    const status = document.getElementById("message");
    if (status) status.textContent = "Giriş sistemi yüklenemedi. İnternet bağlantınızı kontrol edip sayfayı yenileyin. Sorun sürerse site yöneticisine bildirin.";
    throw secondError;
  }
}
const supabase=createClient(URL,KEY);
const $=id=>document.getElementById(id),message=$("message");
const panels=["login-panel","signup-panel","forgot-panel","reset-panel"];
const say=t=>message.textContent=t;
function showPanel(id){panels.forEach(x=>$(x).hidden=x!==id);say("");}
async function access(payload){
 const response=await fetch(URL+"/functions/v1/member-account-access",{method:"POST",headers:{"Content-Type":"application/json","apikey":KEY},body:JSON.stringify(payload)});
 const result=await response.json();if(!response.ok)throw new Error(result.error||"İşlem gerçekleştirilemedi.");return result;
}
async function openMember(data){
 const {error}=await supabase.auth.setSession({access_token:data.session.access_token,refresh_token:data.session.refresh_token});
 if(error)throw error;
 const {data:roles}=await supabase.from("user_roles").select("role").eq("user_id",data.user.id);
 const isAdmin=(roles||[]).some(x=>x.role==="admin"),adminFlow=new URLSearchParams(location.search).get("next")==="admin";
 if(adminFlow&&isAdmin){location.replace("admin.html");return;}
 location.replace("uye-paneli.html");
}
$("login-form").addEventListener("submit",async e=>{
 e.preventDefault();const button=e.currentTarget.querySelector("button[type=submit]");button.disabled=true;say("Giriş kontrol ediliyor…");
 try{const data=await access({action:"login",nickname:$("login-nickname").value.trim(),password:$("login-password").value});await openMember(data);}
 catch(err){say(err.message||"Giriş yapılamadı.");}finally{button.disabled=false;}
});
$("signup-form").addEventListener("submit",async e=>{
 e.preventDefault();const form=e.currentTarget,button=form.querySelector("button[type=submit"]),nickname=$("signup-nickname").value.trim(),email=$("signup-email").value.trim(),password=$("signup-password").value,confirm=$("signup-confirm").value;
 if(password.length<8)return say("Şifre en az 8 karakter olmalı.");
 if(password!==confirm)return say("Şifreler birbiriyle aynı değil.");
 button.disabled=true;say("Üyelik oluşturuluyor…");
 try{
  const check=await access({action:"nickname_check",nickname});if(!check.available)throw new Error("Bu rumuz daha önce alınmış. Başka bir rumuz seçin.");
  const {data,error}=await supabase.auth.signUp({email,password,options:{data:{nickname},emailRedirectTo:location.origin+location.pathname.replace(/[^/]*$/,"uye-paneli.html")}});
  if(error)throw error;
  if(data.user&&!data.session&&(!data.user.identities||data.user.identities.length===0))throw new Error("Bu e-posta adresiyle daha önce üyelik oluşturulmuş.");
  if(data.session)await supabase.auth.signOut();
  form.reset();$("login-nickname").value=nickname;showPanel("login-panel");
  say("Üyelik kaydınız alındı. E-posta adresinize gelen doğrulama bağlantısını onaylayın. Ardından rumuz ve şifrenizle giriş yapabilirsiniz.");
 }catch(err){say(err.message||"Üyelik oluşturulamadı.");}finally{button.disabled=false;}
});
$("show-signup").addEventListener("click",()=>showPanel("signup-panel"));
$("back-login-from-signup").addEventListener("click",()=>showPanel("login-panel"));
$("show-forgot").addEventListener("click",()=>{ $("email-check-wrap").hidden=true;$("lookup-form").reset();$("recover-form").reset();showPanel("forgot-panel");});
$("back-login-from-forgot").addEventListener("click",()=>showPanel("login-panel"));
$("lookup-form").addEventListener("submit",async e=>{
 e.preventDefault();const button=e.currentTarget.querySelector("button");button.disabled=true;say("Hesap aranıyor…");
 try{const data=await access({action:"lookup",nickname:$("forgot-nickname").value.trim()});if(!data.found)throw new Error(data.message||"Rumuz bulunamadı.");$("masked-email").textContent=data.maskedEmail;$("email-check-wrap").hidden=false;say("Kayıtlı e-posta adresinizi kontrol edin.");}
 catch(err){$("email-check-wrap").hidden=true;say(err.message);}finally{button.disabled=false;}
});
$("recover-form").addEventListener("submit",async e=>{
 e.preventDefault();const button=e.currentTarget.querySelector("button");button.disabled=true;say("Bilgiler kontrol ediliyor…");
 try{const data=await access({action:"recover",nickname:$("forgot-nickname").value.trim(),email:$("forgot-email").value.trim()});say(data.message);}
 catch(err){say(err.message||"Şifre yenileme bağlantısı gönderilemedi.");}finally{button.disabled=false;}
});
let recoveryMode=new URLSearchParams(location.search).get("mode")==="recovery";
supabase.auth.onAuthStateChange((event,session)=>{if(event==="PASSWORD_RECOVERY"&&session){recoveryMode=true;showPanel("reset-panel");say("Yeni şifrenizi belirleyebilirsiniz.");}});
if(recoveryMode)showPanel("reset-panel");
if(new URLSearchParams(location.search).get("confirmed")==="1"){showPanel("login-panel");say("E-posta adresiniz doğrulandı. Rumuz ve şifrenizle giriş yapabilirsiniz.");}
$("reset-form").addEventListener("submit",async e=>{
 e.preventDefault();const button=e.currentTarget.querySelector("button"),password=$("new-password").value,confirm=$("new-password-confirm").value;
 if(password.length<8)return say("Şifre en az 8 karakter olmalı.");
 if(password!==confirm)return say("Şifreler birbiriyle aynı değil.");
 button.disabled=true;say("Şifreniz güncelleniyor…");
 try{const {error}=await supabase.auth.updateUser({password});if(error)throw error;await supabase.auth.signOut();$("reset-form").reset();showPanel("login-panel");say("Şifreniz yenilendi. Yeni şifrenizle giriş yapabilirsiniz.");}
 catch(err){say(err.message||"Şifre güncellenemedi.");}finally{button.disabled=false;}
});
document.documentElement.dataset.authReady="1";
