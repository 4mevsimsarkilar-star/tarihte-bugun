import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
const db=createClient("https://milxvgtcxyfeowhfhvej.supabase.co","sb_publishable_Jpb4QjvdRH5ZFLNGpFlZsA_iYDwH3eG");
const status=document.getElementById("member-status");
const esc=value=>String(value??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
async function load(){
 const {data:{user},error}=await db.auth.getUser();
 if(error||!user){status.textContent="Üye panelini görmek için giriş yapmalısınız.";setTimeout(()=>location.replace("auth.html"),900);return;}
 document.getElementById("member-email").textContent=user.email||"";
 const {data:roles}=await db.from("user_roles").select("role").eq("user_id",user.id);
 if(roles?.some(x=>x.role==="admin")){const p=document.getElementById("member-role");p.textContent="Üyelik: Yönetici";const a=document.createElement("a");a.href="admin.html";a.textContent="Yönetim paneli";a.style.marginLeft="10px";p.append(a);}
 const {data:rows,error:rowsError}=await db.from("reader_submissions").select("id,title,category,status,created_at").eq("user_id",user.id).order("created_at",{ascending:false});
 const box=document.getElementById("my-submissions");
 if(rowsError){box.textContent="Gönderiler yüklenemedi: "+rowsError.message;return;}
 if(!rows?.length){box.textContent="Henüz hesabınızla ilişkilendirilmiş bir gönderiniz yok.";return;}
 box.innerHTML=rows.map(x=>'<article class="member-submission"><h3>'+esc(x.title)+'</h3><p>'+esc(x.category||"Okur katkısı")+' • '+new Date(x.created_at).toLocaleDateString("tr-TR")+' • '+(x.status==="approved"?"Yayımlandı":x.status==="rejected"?"Uygun bulunmadı":"Editör incelemesinde")+'</p></article>').join("");
 status.textContent="Hoş geldiniz. Üye hesabınız açık.";
}
document.getElementById("member-logout").addEventListener("click",async()=>{await db.auth.signOut();location.replace("index.html");});
load();
