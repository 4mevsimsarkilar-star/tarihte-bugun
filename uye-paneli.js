import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
const db=createClient("https://milxvgtcxyfeowhfhvej.supabase.co","sb_publishable_Jpb4QjvdRH5ZFLNGpFlZsA_iYDwH3eG");
const status=document.getElementById("member-status");let currentUser=null;
const tr=(turkish,english)=>document.documentElement.lang==="en"?english:turkish;
const esc=value=>String(value??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
async function load(){
 const {data:{user},error}=await db.auth.getUser();
 if(error||!user){status.textContent=tr("Üye panelini görmek için giriş yapmalısınız.","Sign in to view your member dashboard.");setTimeout(()=>location.replace("auth.html"),900);return;}
 document.getElementById("member-email").textContent=user.email||"";currentUser=user;
 let {data:profile}=await db.from("member_profiles").select("*").eq("user_id",user.id).maybeSingle();
 if(!profile){const nickname=(user.user_metadata?.nickname||user.email?.split("@")[0]||"Okur").slice(0,40);const created=await db.from("member_profiles").insert({user_id:user.id,email:user.email,nickname}).select().single();profile=created.data;}
 document.getElementById("member-nickname").value=profile?.nickname||"";
 const {data:roles}=await db.from("user_roles").select("role").eq("user_id",user.id);
 if(roles?.some(x=>x.role==="admin")){document.getElementById("member-role").textContent=tr("Üyelik: Yönetici hesabı","Membership: Administrator account");}
 const {data:rows,error:rowsError}=await db.from("reader_submissions").select("id,title,category,status,created_at").eq("user_id",user.id).order("created_at",{ascending:false});
 const box=document.getElementById("my-submissions");
 status.textContent=tr("Hoş geldiniz. Üye hesabınız açık.","Welcome. Your member account is active.");
 if(rowsError){box.textContent=tr("Gönderiler yüklenemedi: ","Could not load submissions: ")+rowsError.message;return;}
 if(!rows?.length){box.textContent=tr("Henüz hesabınızla ilişkilendirilmiş bir gönderiniz yok.","No submissions are linked to your account yet.");return;}
 box.innerHTML=rows.map(x=>'<article class="member-submission"><h3>'+esc(x.title)+'</h3><p>'+esc(x.category||"Okur katkısı")+' • '+new Date(x.created_at).toLocaleDateString(document.documentElement.lang==="en"?"en-US":"tr-TR")+' • '+(x.status==="approved"?tr("Yayımlandı","Published"):x.status==="rejected"?tr("Uygun bulunmadı","Not accepted"):tr("Editör incelemesinde","Under editorial review"))+'</p></article>').join("");
 
}
document.getElementById("save-nickname").addEventListener("click",async()=>{if(!currentUser)return;const nickname=document.getElementById("member-nickname").value.trim();const out=document.getElementById("nickname-status");if(nickname.length<2||nickname.length>40){out.textContent=tr("Rumuz 2–40 karakter olmalı.","Pen name must be 2–40 characters.");return;}const {error}=await db.from("member_profiles").upsert({user_id:currentUser.id,email:currentUser.email,nickname,updated_at:new Date().toISOString()});if(error){out.textContent=tr("Kaydedilemedi: ","Could not save: ")+error.message;return;}out.textContent=tr("Rumuz kaydedildi. Eski ve yeni yazılarınız aynı yazar arşivinde kalır.","Pen name saved. Your past and future submissions stay in the same author archive.");});
document.getElementById("member-logout").addEventListener("click",async()=>{await db.auth.signOut();location.replace("index.html");});
load();

