import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
const signupConfirmation=new URLSearchParams(location.hash.replace(/^#/, "")).get("type")==="signup";
const db=createClient("https://milxvgtcxyfeowhfhvej.supabase.co","sb_publishable_Jpb4QjvdRH5ZFLNGpFlZsA_iYDwH3eG");
const status=document.getElementById("member-status");const adminAccess=document.getElementById("member-admin-access");if(adminAccess){adminAccess.hidden=true;adminAccess.style.display="none";}let currentUser=null,currentProfile=null,currentRole="member",mySubmissionRows=[],myChangeRequests=[];
const esc=value=>String(value??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const statusLabel=value=>value==="approved"?"Onaylandı":value==="rejected"?"Reddedildi":"İletildi";
async function loadMyVisuals(){
 const box=document.getElementById("my-visual-submissions");
 const {data:rows,error}=await db.from("member_visual_submissions").select("*").eq("user_id",currentUser.id).order("created_at",{ascending:false});
 if(error){box.textContent="Görsel kayıtlarınız yüklenemedi: "+error.message;return;}
 const approvedAvatar=(rows||[]).find(x=>x.visual_type==="avatar"&&x.status==="approved");
 const preview=document.getElementById("member-avatar-preview");
 if(approvedAvatar){
  const {data}=await db.storage.from("member-visuals").createSignedUrl(approvedAvatar.image_path,3600);
  if(data?.signedUrl){preview.src=data.signedUrl;preview.hidden=false;}
 }
 box.replaceChildren();
 const gallery=(rows||[]).filter(x=>x.visual_type==="gallery");
 if(!gallery.length){box.textContent="Henüz fotoğraf paylaşımınız yok.";return;}
 const list=document.createElement("div");list.className="member-visual-list";
 for(const item of gallery){
  const card=document.createElement("article");card.className="member-visual-item";
  const {data}=await db.storage.from("member-visuals").createSignedUrl(item.image_path,3600);
  if(data?.signedUrl){const img=document.createElement("img");img.src=data.signedUrl;img.alt=item.caption||"Paylaştığınız fotoğraf";card.append(img);}
  const caption=document.createElement("p");caption.textContent=item.caption;card.append(caption);
  const state=document.createElement("p");state.textContent=statusLabel(item.status);card.append(state);
  if(item.status!=="approved"){
   const remove=document.createElement("button");remove.type="button";remove.textContent="Paylaşımı sil";remove.addEventListener("click",async()=>{
    if(!confirm("Bu görsel başvurusunu silmek istiyor musunuz?"))return;
    const {error:storageError}=await db.storage.from("member-visuals").remove([item.image_path]);
    if(storageError){status.textContent="Dosya silinemedi: "+storageError.message;return;}
    const {error:rowError}=await db.from("member_visual_submissions").delete().eq("id",item.id);
    if(rowError){status.textContent="Kayıt silinemedi: "+rowError.message;return;}
    await loadMyVisuals();
   });card.append(remove);
  }
  list.append(card);
 }
 box.append(list);
}
async function sendVisual(type,file,caption,statusNode,button){
 if(!currentUser||!currentProfile)throw new Error("Üye hesabı yüklenemedi. Sayfayı yenileyip tekrar deneyin.");
 if(!file)throw new Error("Lütfen bir fotoğraf seçin.");
 if(!["image/jpeg","image/png","image/webp"].includes(file.type))throw new Error("Yalnızca JPG, PNG veya WEBP dosyaları kabul edilir.");
 if(file.size>5*1024*1024)throw new Error("Fotoğraf boyutu 5 MB sınırını aşamaz.");
 const ext=file.type==="image/jpeg"?"jpg":file.type==="image/png"?"png":"webp";
 const path=currentUser.id+"/"+type+"/"+Date.now()+"-"+crypto.randomUUID()+"."+ext;
 button.disabled=true;statusNode.textContent="Fotoğraf yükleniyor…";
 try{
  const {error:uploadError}=await db.storage.from("member-visuals").upload(path,file,{contentType:file.type,upsert:false});
  if(uploadError)throw uploadError;
  const {error:insertError}=await db.from("member_visual_submissions").insert({
   user_id:currentUser.id,visual_type:type,image_path:path,display_name:currentProfile.nickname||"Üye",caption:caption||"",status:type==="avatar"?"approved":"pending"
  });
  if(insertError){await db.storage.from("member-visuals").remove([path]);throw insertError;}
  statusNode.textContent=type==="avatar"?"Profil fotoğrafınız kaydedildi ve yazılarınızda hemen görünür.":"Fotoğrafınız ve açıklaması yönetici onayına gönderildi.";
  await loadMyVisuals();
 }finally{button.disabled=false;}
}
function requestStateFor(submissionId){
 return myChangeRequests.find(x=>x.submission_id===submissionId&&x.status==="pending")
  ||myChangeRequests.find(x=>x.submission_id===submissionId)
  ||null;
}
function requestStateText(request){
 if(!request)return "";
 const type=request.request_type==="delete"?"Silme":"Düzenleme";
 const state=request.status==="approved"?"Onaylandı":request.status==="rejected"?"Reddedildi":"İletildi";
 return type+" talebi: "+state;
}
function renderMySubmissions(){
 const box=document.getElementById("my-submissions");
 if(!box)return;
 if(!mySubmissionRows.length){box.textContent="Henüz hesabınızla ilişkilendirilmiş bir gönderiniz yok.";return;}
 box.innerHTML=mySubmissionRows.map(x=>{
  const req=requestStateFor(x.id),pending=req?.status==="pending";
  return '<article class="member-submission"><button type="button" class="member-post-open" data-open-submission="'+x.id+'" style="border:0;background:transparent;color:#783d2e;text-align:left;padding:0;font:700 20px Georgia;cursor:pointer">'+esc(x.title)+'</button><p>'+esc(x.category||"Okur katkısı")+' • '+new Date(x.created_at).toLocaleDateString("tr-TR")+' • '+statusLabel(x.status)+'</p>'+(req?'<p class="member-status">'+esc(requestStateText(req))+'</p>':'')+(pending?'<p class="member-status">Yeni bir talep göndermek için önce mevcut talebin sonuçlanmasını bekleyin.</p>':'')+'</article>';
 }).join("");
}
let activeSubmission=null;
function openMemberSubmission(id){
 const item=mySubmissionRows.find(x=>Number(x.id)===Number(id));if(!item)return;
 activeSubmission=item;
 const dialog=document.getElementById("member-post-dialog"),req=requestStateFor(item.id),pending=req?.status==="pending";
 document.getElementById("member-post-title").textContent=item.title;
 document.getElementById("member-post-meta").textContent=(item.category||"Okur katkısı")+" • "+new Date(item.created_at).toLocaleDateString("tr-TR")+" • "+statusLabel(item.status);
 document.getElementById("member-post-full").textContent=item.body||"";
 document.getElementById("member-post-request-state").textContent=req?requestStateText(req):"";
 document.getElementById("member-post-actions").hidden=item.status!=="approved"||pending;
 document.getElementById("member-post-edit").hidden=true;
 document.getElementById("member-post-full").hidden=false;
 dialog.showModal();
}
document.getElementById("my-submissions").addEventListener("click",e=>{
 const button=e.target.closest("[data-open-submission]");if(button)openMemberSubmission(button.dataset.openSubmission);
});
document.getElementById("member-post-close").addEventListener("click",()=>document.getElementById("member-post-dialog").close());
document.getElementById("member-post-edit-button").addEventListener("click",()=>{
 if(!activeSubmission)return;
 if(!confirm("Düzenleme ekranını açmak istediğinizden emin misiniz? Yayımlanmış yazınız, yönetici onaylamadan değişmeyecek."))return;
 document.getElementById("member-post-edit-title").value=activeSubmission.title||"";
 document.getElementById("member-post-edit-category").value=activeSubmission.category||"";
 document.getElementById("member-post-edit-body").value=activeSubmission.body||"";
 document.getElementById("member-post-full").hidden=true;
 document.getElementById("member-post-edit").hidden=false;
 document.getElementById("member-post-actions").hidden=true;
 document.getElementById("member-post-edit-count").textContent=(activeSubmission.body||"").length.toLocaleString("tr-TR")+" karakter";
});
document.getElementById("member-post-edit-body").addEventListener("input",e=>{
 document.getElementById("member-post-edit-count").textContent=e.target.value.length.toLocaleString("tr-TR")+" karakter";
});
document.getElementById("member-post-cancel-edit").addEventListener("click",()=>{
 document.getElementById("member-post-edit").hidden=true;
 document.getElementById("member-post-full").hidden=false;
 document.getElementById("member-post-actions").hidden=false;
});
document.getElementById("member-post-save-edit").addEventListener("click",async()=>{
 if(!activeSubmission||!currentUser)return;
 const title=document.getElementById("member-post-edit-title").value.trim();
 const category=document.getElementById("member-post-edit-category").value.trim();
 const body=document.getElementById("member-post-edit-body").value.trim();
 const out=document.getElementById("member-post-request-state"),button=document.getElementById("member-post-save-edit");
 if(title.length<3||title.length>160||body.length<20){out.textContent="Başlık 3–160, yazı en az 20 karakter olmalı.";return;}
 if(!confirm("Düzenleme talebinizi yönetici onayına göndermek istediğinizden emin misiniz? Onay verilene kadar gazetede mevcut yazınız yayımlanmaya devam edecek."))return;
 button.disabled=true;button.textContent="Gönderiliyor…";
 try{
  const {data,error}=await db.from("reader_submission_change_requests").insert({submission_id:activeSubmission.id,user_id:currentUser.id,request_type:"edit",proposed_title:title,proposed_body:body,proposed_category:category||null,status:"pending"}).select("*").single();
  if(error)throw error;
  myChangeRequests.unshift(data);out.textContent="Düzenleme talebi iletildi. Yönetici onaylayana kadar eski yazınız gazetede kalacak.";
  document.getElementById("member-post-edit").hidden=true;document.getElementById("member-post-full").hidden=false;
  document.getElementById("member-post-actions").hidden=true;renderMySubmissions();
 }catch(err){out.textContent="Düzenleme talebi gönderilemedi: "+(err?.message||"Beklenmeyen hata");}
 finally{button.disabled=false;button.textContent="Düzenleme talebini gönder";}
});
document.getElementById("member-post-delete-button").addEventListener("click",async()=>{
 if(!activeSubmission||!currentUser)return;
 if(!confirm("Bu yazıyı silmek istediğinizden emin misiniz? Silme talebiniz yönetici onayına gönderilecek; onay verilene kadar yazınız gazetede kalacak."))return;
 const button=document.getElementById("member-post-delete-button"),out=document.getElementById("member-post-request-state");
 button.disabled=true;button.textContent="Gönderiliyor…";
 try{
  const {data,error}=await db.from("reader_submission_change_requests").insert({submission_id:activeSubmission.id,user_id:currentUser.id,request_type:"delete",status:"pending"}).select("*").single();
  if(error)throw error;
  myChangeRequests.unshift(data);out.textContent="Silme talebi iletildi. Yönetici onaylayana kadar yazınız gazetede kalacak.";
  document.getElementById("member-post-actions").hidden=true;renderMySubmissions();
 }catch(err){out.textContent="Silme talebi gönderilemedi: "+(err?.message||"Beklenmeyen hata");}
 finally{button.disabled=false;button.textContent="Silme talebi gönder";}
});
async function load(){
 if(new URLSearchParams(location.search).get("after_confirmation")==="login"||signupConfirmation){await db.auth.signOut();location.replace("auth.html?confirmed=1");return;}
 const {data:{user},error}=await db.auth.getUser();
 if(error||!user){status.textContent="Üye panelini görmek için giriş yapmalısınız.";setTimeout(()=>location.replace("auth.html"),900);return;}
 document.getElementById("member-email").textContent=user.email||"";currentUser=user;
 let {data:profile}=await db.from("member_profiles").select("*").eq("user_id",user.id).maybeSingle();
 if(!profile){
  const nickname=(user.user_metadata?.nickname||user.email?.split("@")[0]||"Okur").slice(0,40);
  const created=await db.from("member_profiles").insert({user_id:user.id,email:user.email,nickname}).select().single();
  if(created.error){status.textContent="Üye profili oluşturulamadı: "+created.error.message;return;}
  profile=created.data;
 }
 currentProfile=profile;
 const nicknameInput=document.getElementById("member-nickname"),nicknameSave=document.getElementById("save-nickname");nicknameInput.value=profile?.nickname||"";nicknameInput.disabled=true;nicknameSave.disabled=true;nicknameSave.textContent="Kaydet";
 const {data:roles,error:rolesError}=await db.from("user_roles").select("role").eq("user_id",user.id);
 if(rolesError){status.textContent="Yetki bilgisi okunamadı: "+rolesError.message;return;}
 currentRole=(roles||[]).find(x=>["admin","editor","viewer"].includes(x.role))?.role||"member";
 const roleLabels={member:"Okur hesabı",admin:"Yönetici",editor:"Editör",viewer:"Görüntüleyici"};
 document.getElementById("member-role").textContent="Üyelik: "+roleLabels[currentRole];
 if(["admin","editor","viewer"].includes(currentRole)&&adminAccess){
  adminAccess.hidden=false;adminAccess.style.display="block";
  const adminButton=document.getElementById("member-admin-button");if(adminButton){adminButton.hidden=false;adminButton.style.display="inline-block";}
  document.getElementById("member-admin-role-label").textContent="Yönetim paneli yetkiniz: "+roleLabels[currentRole]+". Yetkili olduğunuz alanlara buradan erişebilirsiniz.";
 }else if(adminAccess){adminAccess.hidden=true;adminAccess.style.display="none";const adminButton=document.getElementById("member-admin-button");if(adminButton){adminButton.hidden=true;adminButton.style.display="none";}}
 const {data:rows,error:rowsError}=await db.from("reader_submissions").select("*").eq("user_id",user.id).order("created_at",{ascending:false});
 const box=document.getElementById("my-submissions");
 if(rowsError){box.textContent="Gönderiler yüklenemedi: "+rowsError.message;return;}
 mySubmissionRows=rows||[];
 const {data:changeRows,error:changeError}=await db.from("reader_submission_change_requests").select("*").eq("user_id",user.id).order("created_at",{ascending:false});
 myChangeRequests=changeError?[]:(changeRows||[]);
 if(changeError)console.warn("Yazı değişiklik talepleri okunamadı:",changeError.message);
 renderMySubmissions();
 await loadMyVisuals();
 status.textContent="Hoş geldiniz. Üye hesabınız açık.";
}
document.getElementById("edit-nickname").addEventListener("click",e=>{
 e.preventDefault();
 const input=document.getElementById("member-nickname"),button=document.getElementById("save-nickname");
 input.disabled=false;button.disabled=false;button.textContent="Kaydet";input.focus();
});
document.getElementById("save-nickname").addEventListener("click",async()=>{
 if(!currentUser)return;const input=document.getElementById("member-nickname"),button=document.getElementById("save-nickname"),nickname=input.value.trim(),out=document.getElementById("nickname-status");
 if(nickname.length<2||nickname.length>40){out.textContent="Rumuz 2–40 karakter olmalı.";return;}
 button.disabled=true;button.textContent="Kaydediliyor…";
 try{
  const {data,error}=await db.from("member_profiles").update({nickname,updated_at:new Date().toISOString()}).eq("user_id",currentUser.id).select("user_id,nickname").maybeSingle();
  if(error)throw error;if(!data)throw new Error("Profil kaydı güncellenmedi; rumuz değişmedi.");
  currentProfile={...currentProfile,nickname:data.nickname};input.disabled=true;button.textContent="Kaydedildi";
  out.textContent="Rumuz kaydedildi. Gazetede yayımlanmış tüm okur yazılarınızın yazarı hemen güncellendi.";
 }catch(err){button.disabled=false;button.textContent="Kaydet";out.textContent="Kaydedilemedi: "+(err?.message||"Beklenmeyen hata");}
});
document.getElementById("member-avatar-form").addEventListener("submit",async e=>{
 e.preventDefault();const form=e.currentTarget,button=form.querySelector("button"),file=document.getElementById("member-avatar-file").files[0],out=document.getElementById("member-avatar-status");
 try{await sendVisual("avatar",file,"",out,button);form.reset();}catch(err){out.textContent="Profil fotoğrafı gönderilemedi: "+(err.message||"Bir hata oluştu.");}
});
const galleryCaptionInput=document.getElementById("member-gallery-caption"),galleryCaptionCount=document.getElementById("member-gallery-caption-count");
function updateGalleryCaptionCount(){if(galleryCaptionCount&&galleryCaptionInput)galleryCaptionCount.textContent=galleryCaptionInput.value.length+" / 280 karakter";}
galleryCaptionInput?.addEventListener("input",updateGalleryCaptionCount);updateGalleryCaptionCount();
document.getElementById("member-gallery-form").addEventListener("submit",async e=>{
 e.preventDefault();const form=e.currentTarget,button=form.querySelector("button"),file=document.getElementById("member-gallery-file").files[0],caption=document.getElementById("member-gallery-caption").value.trim(),out=document.getElementById("member-gallery-status");
 if(caption.length<3||caption.length>280){out.textContent="Fotoğraf açıklaması 3–280 karakter arasında olmalı.";return;}
 try{await sendVisual("gallery",file,caption,out,button);form.reset();}catch(err){out.textContent="Fotoğraf gönderilemedi: "+(err.message||"Bir hata oluştu.");}
});

document.getElementById("close-member-account").addEventListener("click",async()=>{
 const button=document.getElementById("close-member-account"),out=document.getElementById("close-account-status");
 if(!currentUser){out.textContent="Hesap bilgileri yüklenemedi. Sayfayı yenileyin.";return;}
 if(currentRole!=="member"){out.textContent="Yönetim yetkisi bulunan hesap bu ekrandan kapatılamaz. Önce ana yöneticiden yetkinizin kaldırılmasını isteyin.";return;}
 if(!confirm("Hesabınız, yazar rumuzunuz, gazeteye gönderdiğiniz tüm yazılar ve fotoğraf paylaşımlarınız kalıcı olarak silinecek. Bu işlem geri alınamaz. Devam etmek istiyor musunuz?"))return;
 const phrase=prompt('Onaylamak için KAPAT yazın:');
 if(phrase!=="KAPAT"){out.textContent="Hesap kapatma işlemi iptal edildi.";return;}
 button.disabled=true;button.textContent="Hesap kapatılıyor…";out.textContent="Hesap ve katkılarınız güvenli biçimde siliniyor…";
 try{
  const {data,error}=await db.functions.invoke("member-account-delete",{body:{}});
  if(error)throw new Error(data?.error||error.message||"Hesap kapatılamadı.");
  if(!data?.success)throw new Error(data?.error||"Hesap kapatma işlemi doğrulanamadı.");
  out.textContent=data.storage_warning||"Hesabınız kapatıldı. Gazeteye katkılarınız silindi.";
  try{await db.auth.signOut();}catch{}
  location.replace("index.html?hesap-kapatildi=1");
 }catch(err){out.textContent="Hesap kapatılamadı: "+(err?.message||"Beklenmeyen hata");button.disabled=false;button.textContent="Hesabımı kalıcı olarak kapat";}
});

document.getElementById("member-logout").addEventListener("click",async()=>{await db.auth.signOut();location.replace("index.html");});
load();
