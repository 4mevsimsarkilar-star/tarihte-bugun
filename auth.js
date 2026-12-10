import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
const supabase=createClient("https://milxvgtcxyfeowhfhvej.supabase.co","sb_publishable_Jpb4QjvdRH5ZFLNGpFlZsA_iYDwH3eG");
const form=document.querySelector("#auth-form"),message=document.querySelector("#message"),signedIn=document.querySelector("#signed-in");
const emailInput=document.querySelector("#email"),passwordInput=document.querySelector("#password");
const adminFlow=new URLSearchParams(location.search).get("next")==="admin";
const say=t=>message.textContent=t;
async function rolesFor(id){const {data,error}=await supabase.from("user_roles").select("role").eq("user_id",id);if(error)throw error;return data||[];}
async function showSession(){
 const {data:{session}}=await supabase.auth.getSession();if(!session?.user)return;
 signedIn.textContent=session.user.email+" hesabıyla giriş yaptınız. ";
 const link=document.createElement("a");link.href="uye-paneli.html";link.textContent="Üye panelini aç";signedIn.append(link);
 const roles=await rolesFor(session.user.id);
 if(roles.some(x=>x.role==="admin")){const a=document.createElement("a");a.href="admin.html";a.textContent=" • Yönetim paneli";signedIn.append(a);}
}
form.addEventListener("submit",async e=>{
 e.preventDefault();
 const {data,error}=await supabase.auth.signInWithPassword({email:emailInput.value.trim(),password:passwordInput.value});
 if(error)return say(error.message);
 try{
  const roles=await rolesFor(data.user.id),isAdmin=roles.some(x=>x.role==="admin");
  if(adminFlow&&isAdmin){say("Yönetici girişi başarılı. Panel açılıyor…");location.replace("admin.html");return;}
  say(adminFlow&&!isAdmin?"Bu hesap yönetici yetkisine sahip değil. Üye paneliniz açılıyor.":"Giriş başarılı. Üye paneliniz açılıyor…");
  location.replace("uye-paneli.html");
 }catch(err){say("Yetki bilgisi alınamadı: "+err.message);}
});
document.querySelector("#signup").addEventListener("click",async()=>{
 const {data,error}=await supabase.auth.signUp({email:emailInput.value.trim(),password:passwordInput.value,options:{emailRedirectTo:location.origin+location.pathname.replace(/[^/]*$/,"uye-paneli.html")}});
 if(error)return say(error.message);
 if(data.session){say("Üyeliğiniz oluşturuldu. Üye paneliniz açılıyor…");location.replace("uye-paneli.html");}
 else say("Kayıt alındı. E-posta adresinize gelen doğrulama bağlantısına tıklayın.");
});
supabase.auth.onAuthStateChange(()=>showSession());showSession();
