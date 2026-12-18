import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
const db=createClient("https://milxvgtcxyfeowhfhvej.supabase.co","sb_publishable_Jpb4QjvdRH5ZFLNGpFlZsA_iYDwH3eG");
const form=document.getElementById("reader-submission-form");
const categorySelect=document.getElementById("reader-category"),customWrap=document.getElementById("custom-category-wrap"),customInput=document.getElementById("custom-category");
const readerBody=document.getElementById("reader-body"),readerBodyCount=document.getElementById("reader-body-count");
function updateReaderBodyCount(){if(readerBodyCount&&readerBody)readerBodyCount.textContent=readerBody.value.length.toLocaleString("tr-TR")+" karakter";}
readerBody.addEventListener("input",updateReaderBodyCount);updateReaderBodyCount();
categorySelect.addEventListener("change",()=>{customWrap.hidden=categorySelect.value!=="Diğer";});
(async()=>{const {data:{user}}=await db.auth.getUser();if(user){const {data:profile}=await db.from("member_profiles").select("nickname").eq("user_id",user.id).maybeSingle();if(profile?.nickname){document.getElementById("reader-nickname").value=profile.nickname;document.getElementById("reader-nickname").readOnly=true;}}})();
form.addEventListener("submit",async event=>{
 event.preventDefault();
 const status=document.getElementById("reader-submit-status"),button=form.querySelector('button[type="submit"]');
 status.textContent="Gönderiniz iletiliyor…";button.disabled=true;
 try{
  const {data:{user}}=await db.auth.getUser();
  const values=new FormData(form);
  const payload={nickname:String(values.get("nickname")||"").trim(),title:String(values.get("title")||"").trim(),body:String(values.get("body")||"").trim(),category:categorySelect.value==="Diğer"?(customInput.value.trim()?("Diğer: "+customInput.value.trim()):"Diğer"):String(values.get("category")||"").trim()||null,contact_email:String(values.get("contact_email")||"").trim()||null,status:"pending",user_id:user?.id||null};
  const {error}=await db.from("reader_submissions").insert(payload);
  if(error)throw error;
  form.reset();status.textContent="Katkınız alındı. Editör incelemesinden sonra değerlendirilecek.";
 }catch(error){status.textContent="Gönderim yapılamadı: "+(error.message||"Lütfen daha sonra yeniden deneyin.");}
 finally{button.disabled=false;}
});
