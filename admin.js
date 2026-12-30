const startupStatus=document.querySelector("#admin-status");
if(startupStatus)startupStatus.textContent="Yönetim bağlantısı hazırlanıyor…";
let supabaseLibrary;
try{
 try{supabaseLibrary=await import("https://esm.sh/@supabase/supabase-js@2");}
 catch(primaryError){
  console.warn("Supabase ana modül CDN'i yüklenemedi; yedek CDN deneniyor.",primaryError);
  supabaseLibrary=await import("https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm");
 }
 if(!supabaseLibrary||typeof supabaseLibrary.createClient!=="function")throw new Error("Supabase createClient fonksiyonu bulunamadı.");
}catch(loadError){
 console.error("Supabase bağlantı kitaplığı yüklenemedi.",loadError);
 if(startupStatus)startupStatus.textContent="Yönetim paneli başlatılamadı: Supabase bağlantısı kurulamadı. Ayrıntı: "+(loadError?.message||"Bilinmeyen hata");
 throw loadError;
}
const supabase=supabaseLibrary.createClient("https://milxvgtcxyfeowhfhvej.supabase.co","sb_publishable_Jpb4QjvdRH5ZFLNGpFlZsA_iYDwH3eG");
const withTimeout=(promise,label,ms=12000)=>Promise.race([
 promise,
 new Promise((_,reject)=>setTimeout(()=>reject(new Error(label+" zaman aşımına uğradı. Sayfayı yenileyip tekrar deneyin.")),ms))
]);
const $=s=>document.querySelector(s), statusEl=$("#admin-status"), content=$("#admin-content"), workspace=$("#admin-workspace"), logout=$("#logout");
const PRIMARY_ADMIN_ID="9ab70a88-9d8b-401b-a11a-fea65357ce43";
const PANEL_ROLES=["admin","editor","viewer"];
const PANEL_ROLE_LABELS={member:"Üye",admin:"Yönetici",editor:"Editör",viewer:"Görüntüleyici"};
const state={tab:"issues",selectedIssueId:null,issues:[],events:[],sources:[],people:[],submissions:[],submissionChanges:[],profiles:[],visuals:[],userRoles:[],eventSourceLinks:[],automationRuns:[],archiveItems:[],editorialContent:[],dailyContent:[],dailyDateFilter:"",user:null,role:"member",isPrimaryAdmin:false,nickname:"Yetkili"};
const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));

function attachAdminSearches(){
 workspace.querySelectorAll(".admin-list").forEach(list=>{
  if(list.dataset.searchReady==="1")return;
  list.dataset.searchReady="1";
  const wrap=document.createElement("div");wrap.className="admin-search";
  const input=document.createElement("input");input.type="search";input.placeholder="Bu bölümde ara…";input.setAttribute("aria-label","Bu bölümde kayıt ara");
  const hint=document.createElement("small");hint.className="admin-search-hint";hint.textContent="Başlık, kurum, tarih veya içerikte ara";
  wrap.append(input,hint);list.parentNode.insertBefore(wrap,list);
  const empty=document.createElement("div");empty.className="admin-empty admin-search-empty";empty.textContent="Aramanızla eşleşen kayıt bulunamadı.";empty.hidden=true;list.insertAdjacentElement("afterend",empty);
  input.addEventListener("input",()=>{
   const q=input.value.trim().toLocaleLowerCase("tr-TR").split(/\s+/).filter(Boolean);
   let shown=0;
   Array.from(list.children).forEach(card=>{
    const match=!q.length||q.every(term=>(card.textContent||"").toLocaleLowerCase("tr-TR").includes(term));
    card.hidden=!match;if(match)shown++;
    if(q.length&&match)card.querySelectorAll("details").forEach(detail=>{detail.open=true;});
   });
   empty.hidden=shown>0||!q.length;
   hint.textContent=q.length?shown+" kayıt gösteriliyor":"Başlık, kurum, tarih veya içerikte ara";
  });
 });
}
const adminSearchObserver=new MutationObserver(()=>attachAdminSearches());
adminSearchObserver.observe(workspace,{childList:true,subtree:true});
const dateTR=v=>v?new Date(v+"T12:00:00").toLocaleDateString("tr-TR"): "Tarih yok";
const eventYear=x=>{const m=String(x.body||"").match(/(?:MÖ\s*)?(\d{1,4})\s*yılında/i);return m?(String(x.body).match(/MÖ\s*\d{1,4}\s*yılında/i)?.[0]||m[1]):"Yıl ayrıca belirtilmemiş";};
function say(msg,error=false){statusEl.textContent=msg;statusEl.style.borderLeftColor=error?"#a33225":"#783d2e";}
let presenceHeartbeat=null,presenceRefresh=null;
async function sendPresence(){
 if(!state.user)return;
 const {error}=await supabase.from("admin_panel_presence").upsert({user_id:state.user.id,nickname:state.nickname||"Yetkili",role:state.role,last_seen:new Date().toISOString()},{onConflict:"user_id"});
 if(error)console.warn("Panel kullanım durumu güncellenemedi:",error.message);
}
async function refreshLivePresence(){
 if(!state.isPrimaryAdmin)return;
 const box=$("#admin-live-presence");if(!box)return;
 const cutoff=new Date(Date.now()-90000).toISOString();
 const {data,error}=await supabase.from("admin_panel_presence").select("user_id,nickname,role,last_seen").gte("last_seen",cutoff).order("last_seen",{ascending:false});
 if(error){box.textContent="Anlık kullanım bilgisi alınamadı.";return;}
 const rows=data||[];
 box.innerHTML='<strong>Şu anda panelde ('+rows.length+')</strong>'+(rows.length?'<div class="admin-live-list">'+rows.map(x=>'<div><b>'+esc(x.nickname||"Rumuz yok")+'</b><span>'+esc(PANEL_ROLE_LABELS[x.role]||x.role)+'</span><small>'+new Date(x.last_seen).toLocaleTimeString("tr-TR")+'</small></div>').join("")+'</div>':'<p>Şu anda sizden başka panel kullanan yok.</p>');
}
function startPresence(){
 if(presenceHeartbeat)clearInterval(presenceHeartbeat);
 if(presenceRefresh)clearInterval(presenceRefresh);
 sendPresence();presenceHeartbeat=setInterval(sendPresence,20000);
 if(state.isPrimaryAdmin){refreshLivePresence();presenceRefresh=setInterval(refreshLivePresence,10000);}
}
async function stopPresence(){
 if(presenceHeartbeat)clearInterval(presenceHeartbeat);
 if(presenceRefresh)clearInterval(presenceRefresh);
 if(state.user)await supabase.from("admin_panel_presence").delete().eq("user_id",state.user.id);
}
async function guard(){
 try{
  say("Oturum doğrulanıyor…");
  const authResult=await withTimeout(supabase.auth.getUser(),"Oturum kontrolü");
  const user=authResult?.data?.user,error=authResult?.error;
  if(error||!user){
   say("Yönetici oturumu bulunamadı. Yönetici giriş sayfasına yönlendiriliyorsunuz.",true);
   setTimeout(()=>location.replace("admin-login.html"),900);
   return;
  }
  say("Yönetici yetkisi kontrol ediliyor…");
  const roleResult=await withTimeout(supabase.from("user_roles").select("role").eq("user_id",user.id),"Yönetici yetkisi kontrolü");
  if(roleResult.error){say("Yönetici yetkisi okunamadı: "+roleResult.error.message,true);return;}
  const assignedRole=roleResult.data?.find(x=>PANEL_ROLES.includes(x.role))?.role;
  if(!assignedRole){say("Bu hesapta yönetim paneli yetkisi yok. Erişim reddedildi.",true);return;}
  state.user=user;state.role=assignedRole;state.isPrimaryAdmin=user.id===PRIMARY_ADMIN_ID;
  const ownProfile=await supabase.from("member_profiles").select("nickname").eq("user_id",user.id).maybeSingle();
  state.nickname=ownProfile.data?.nickname||user.user_metadata?.nickname||user.email?.split("@")[0]||"Yetkili";
  const identity=$("#admin-identity");if(identity){identity.hidden=false;identity.textContent="Kullanan: "+state.nickname;}const liveBox=$("#admin-live-presence");if(liveBox)liveBox.hidden=!state.isPrimaryAdmin;
  applyRoleTabs();
  say(PANEL_ROLE_LABELS[assignedRole]+" yetkisi doğrulandı: "+state.nickname);
  content.hidden=false;logout.hidden=false;
  await withTimeout(refresh(),"Yönetim verileri yükleme",20000);
  startPresence();
 }catch(error){
  console.error("Yönetim paneli başlatılamadı:",error);
  say("Yönetim paneli açılamadı: "+(error?.message||"Beklenmeyen bağlantı hatası"),true);
 }
}
async function refresh(){
 const canReadMemberRecords=state.role==="admin",canReadContributions=state.role==="admin";
 const jobs=await Promise.all([
  supabase.from("issues").select("*").order("issue_date",{ascending:false}),
  supabase.from("historical_events").select("*").order("event_date",{ascending:false}).limit(500),
  supabase.from("sources").select("*").order("created_at",{ascending:false}).limit(1000),
  supabase.from("historical_people").select("*").order("event_date",{ascending:false}).limit(500),
  canReadContributions?supabase.from("reader_submissions").select("*").order("created_at",{ascending:false}):Promise.resolve({data:[],error:null}),
  canReadContributions?supabase.from("reader_submission_change_requests").select("*").order("created_at",{ascending:false}):Promise.resolve({data:[],error:null}),
  canReadMemberRecords?supabase.from("member_profiles").select("*").order("created_at",{ascending:false}):Promise.resolve({data:[],error:null}),
  canReadContributions?supabase.from("member_visual_submissions").select("*").order("created_at",{ascending:false}):Promise.resolve({data:[],error:null}),
  supabase.from("event_sources").select("*"),
  state.role==="editor"?Promise.resolve({data:[],error:null}):supabase.from("automation_runs").select("*").order("started_at",{ascending:false}).limit(10),
  supabase.from("archive_items").select("*").order("created_at",{ascending:false}),
  supabase.from("newspaper_content").select("*").order("updated_at",{ascending:false}),
  supabase.from("daily_content").select("*").order("content_date",{ascending:false}).order("sort_order",{ascending:true}),
  state.isPrimaryAdmin?supabase.from("user_roles").select("user_id,role,granted_by"):Promise.resolve({data:[],error:null})
 ]);
 const keys=["issues","events","sources","people","submissions","submissionChanges","profiles","visuals","eventSourceLinks","automationRuns","archiveItems","editorialContent","dailyContent","userRoles"];
 const errors=[];
 for(let i=0;i<jobs.length;i++){
  if(jobs[i].error){errors.push(keys[i]+": "+jobs[i].error.message);continue;}
  state[keys[i]]=jobs[i].data||[];
 }
 if(!state.issues.some(x=>String(x.id)===String(state.selectedIssueId)))state.selectedIssueId=state.issues[0]?.id??null;
 render();
 if(errors.length)say("Bazı yönetim verileri yenilenemedi; diğer bölümler güncellendi. "+errors.join(" • "),true);
}

function archiveNextDate(){const today=new Intl.DateTimeFormat("en-CA",{timeZone:"Europe/Istanbul",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date());const d=new Date(today+"T12:00:00");d.setDate(d.getDate()+1);return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0");}
const archiveView={kind:"events",status:"published",search:"",from:"",to:"",targetDate:archiveNextDate(),page:0,size:40,rows:[],total:0,request:0};
function renderContentArchive(){
 workspace.innerHTML='<section class="admin-panel"><h2>Kalıcı İçerik Arşivi</h2><p class="admin-note">Yayın günü seçtiğinde haber ve kişi kayıtları aynı gün/ay arşivinden; fotoğraf ve Günün Köşeleri ise o tarihten sonraki hazır içeriklerden gösterilir. Gelecek Yayın Havuzu ise yeni ve benzersiz içerikleri kullanım geçmişiyle yönetir; eski günlük kayıtların kopyası değildir. Tarihî Haberler bölümündeki kayıtların tamamı canlı değildir: yalnızca Yayında durumundaki ve pasife alınmamış kayıtlar gazetede görünür. Diğerleri kaynak/kanıt incelemesi bekleyen arşiv adaylarıdır. Arşiv Yönetimi ilk açılışta yarının yayın tarihini, ziyaretçi sayfası ise bugünün tarihini gösterir; karşılaştırırken aynı tarihi seçin.</p><form id="archive-filter-form" class="archive-filters"><label>Arşiv türü<select id="archive-kind"><option value="events">Tarihî Haberler</option><option value="photos">Fotoğraf Arşivi</option><option value="corners">Günün Köşeleri</option><option value="future">Gelecek Yayın Havuzu</option><option value="special">Özel Günler</option><option value="people">Tarihin İnsanları</option><option value="sources">Kaynak Arşivi</option><option value="witness">O Günün Tanığı</option></select></label><label>Durum<select id="archive-status"></select></label><label>Başlık / ad ara<input id="archive-search" type="search" placeholder="Başlık veya kişi adı…"></label><label>Gelecek yayın tarihi<input id="archive-target-date" type="date"></label><label>Arşiv başlangıcı<input id="archive-from" type="date"></label><label>Arşiv bitişi<input id="archive-to" type="date"></label><button type="submit">Ara</button></form><p id="archive-summary" class="admin-note">Arşiv yükleniyor…</p><div id="archive-results" class="archive-results"></div><div id="archive-pages" class="archive-pagination"></div><div id="archive-editor"></div></section>';
 const kind=$("#archive-kind"),status=$("#archive-status"),search=$("#archive-search"),targetDate=$("#archive-target-date"),from=$("#archive-from"),to=$("#archive-to");
 kind.value=archiveView.kind;status.innerHTML=archiveStatusOptions(archiveView.kind);status.value=archiveView.status;search.value=archiveView.search;targetDate.value=archiveView.targetDate;from.value=archiveView.from;to.value=archiveView.to;
 kind.addEventListener("change",()=>{archiveView.kind=kind.value;archiveView.status=kind.value==="future"?"ready":["witness","sources","people"].includes(kind.value)?"all":"published";archiveView.page=0;status.innerHTML=archiveStatusOptions(kind.value);status.value=archiveView.status;archiveCreateHost.innerHTML="";if(archiveView.kind==="events"){archiveToolbar.innerHTML='<p class="admin-note">Yeni tarihî haber eklemek ve günlük sayıya bağlamak için Günlük Gazete Yönetimi bölümünü kullanın. Burada mevcut haberleri arşivden yönetebilirsiniz.</p>';}else{archiveToolbar.innerHTML='<button type="button" data-archive-new>Bu başlığa yeni kayıt ekle</button>';}loadArchivePage();});
 status.addEventListener("change",()=>{archiveView.status=status.value;archiveView.page=0;loadArchivePage();});
 targetDate.addEventListener("change",()=>{archiveView.targetDate=targetDate.value;archiveView.page=0;loadArchivePage();});
 $("#archive-filter-form").addEventListener("submit",e=>{e.preventDefault();archiveView.search=search.value.trim();archiveView.targetDate=targetDate.value;archiveView.from=from.value;archiveView.to=to.value;archiveView.status=status.value;archiveView.page=0;loadArchivePage();});
 const archiveToolbar=document.createElement("div");
 archiveToolbar.className="archive-toolbar";
 archiveToolbar.style.margin="12px 0";
 if(archiveView.kind==="events"){
  archiveToolbar.innerHTML='<p class="admin-note">Yeni tarihî haber eklemek ve günlük sayıya bağlamak için Günlük Gazete Yönetimi bölümünü kullanın. Burada mevcut haberleri arşivden yönetebilirsiniz.</p>';
 }else{
  archiveToolbar.innerHTML='<button type="button" data-archive-new>Bu başlığa yeni kayıt ekle</button>';
 }
 const archiveCreateHost=document.createElement("div");
 archiveCreateHost.id="archive-create-host";
 const archiveSummaryAnchor=$("#archive-summary");
 archiveSummaryAnchor?.parentNode.insertBefore(archiveToolbar,archiveSummaryAnchor);
 archiveToolbar.insertAdjacentElement("afterend",archiveCreateHost);
 loadArchivePage();
}
function archiveStatusOptions(kind){
 const opts=kind==="events"?[["all","Tüm haberler"],["published","Canlı akışta yayımlanan"],["unpublished","Yayın bekleyen (kaynak/kanıt incelemesi)"],["hidden","Pasife alınan"]]
 :kind==="people"?[["all","Tüm kişiler"],["pending","İncelenmemiş"],["verified","Doğrulandı"],["rejected","Reddedildi"]]
  :kind==="witness"?[["all","Tüm belgeler"]]
 :kind==="sources"?[["all","Tüm kaynaklar"]]
 :kind==="future"?[["all","Tüm kayıtlar"],["ready","Yayına hazır"],["draft","Taslak"],["published","Daha önce yayımlandı"],["archived","Arşivlendi"]]:[["all","Tüm kayıtlar"],["published","Yayında"],["draft","Taslak"],["archived","Arşivlendi"]];
 return opts.map(x=>'<option value="'+x[0]+'">'+x[1]+'</option>').join("");
}
function archiveCreateForm(kind){
 const date=archiveView.targetDate||archiveNextDate();
 let recordKind="",heading="",fields="",note="";
 if(kind==="photos"){
  recordKind="dailyContent";heading="Günün Fotoğrafına yeni kayıt";
  fields='<input type="hidden" name="section_key" value="photo"><label>Yayın tarihi<input name="content_date" type="date" required value="'+date+'"></label><label>Fotoğraf başlığı<input name="title" required maxlength="240"></label><label>Kısa açıklama<textarea name="body" maxlength="12000"></textarea></label><label>Fotoğraf adresi<input name="media_url" type="url" required placeholder="https://…"></label><label>Kaynak / eser sayfası<input name="source_url" type="url" placeholder="https://…"></label><label>Ek bilgi ve fotoğraf kredisi<textarea name="extra_text" maxlength="4000"></textarea></label><label>Yayın durumu<select name="status"><option value="draft">Taslak</option><option value="published">Yayında</option><option value="archived">Arşivlendi</option></select></label><input type="hidden" name="sort_order" value="0">';
  note="Fotoğrafın kaynak ve kullanım hakkı bilgilerini ekleyin.";
 }else if(kind==="corners"){
  recordKind="dailyContent";heading="Günün Köşelerine yeni kayıt";
  const options=Object.entries(dailySectionLabels).filter(([key])=>key!=="photo").map(([key,label])=>'<option value="'+key+'">'+esc(label)+'</option>').join("");
  fields='<label>Günün köşesi<select name="section_key">'+options+'</select></label><label>Yayın tarihi<input name="content_date" type="date" required value="'+date+'"></label><label>Başlık<input name="title" maxlength="240"></label><label>İçerik<textarea name="body" maxlength="12000"></textarea></label><label>Ek bilgi<textarea name="extra_text" maxlength="4000"></textarea></label><label>Kaynak bağlantısı<input name="source_url" type="url" placeholder="https://…"></label><label>Yayın durumu<select name="status"><option value="draft">Taslak</option><option value="published">Yayında</option><option value="archived">Arşivlendi</option></select></label><input type="hidden" name="sort_order" value="0">';
  note="Söz, şiir, bilmece, fıkra, atasözü, kelime, tarif ve diğer günlük köşeler burada birlikte yönetilir.";
 }else if(kind==="special"){
  recordKind="dailyContent";heading="Takvime yeni özel gün ekle";
  fields='<input type="hidden" name="section_key" value="special_day"><label>Özel gün tarihi<input name="content_date" type="date" required value="'+date+'"></label><label>Özel gün adı<input name="title" required maxlength="240"></label><label>Gün türü<input name="body" maxlength="160" placeholder="Millî bayram, dinî gün, önemli gün…"></label><label>Açıklama<textarea name="extra_text" maxlength="2000"></textarea></label><label>Kaynak bağlantısı<input name="source_url" type="url" placeholder="https://…"></label><label>Takvim durumu<select name="status"><option value="published">Takvimde göster</option><option value="draft">Taslak</option><option value="archived">Takvimden kaldır</option></select></label><input type="hidden" name="sort_order" value="0">';
  note="Arşivlenen özel gün takvimde gösterilmez.";
 }else if(kind==="people"){
  recordKind="people";heading="Tarihin İnsanlarına yeni kişi ekle";
  fields='<label>Gazete tarihi<input name="event_date" type="date" required value="'+date+'"></label><label>Kişinin adı<input name="person_name" required maxlength="220"></label><label>Kayıt türü<select name="record_type"><option value="born">Bugün doğan</option><option value="died">Bugün vefat eden</option></select></label><label>Kısa açıklama<textarea name="description" maxlength="3000"></textarea></label><label>Kaynak<select name="source_id">'+sourceOptions()+'</select></label><label>Doğrulama durumu<select name="verification_status"><option value="pending">İnceleme bekliyor</option><option value="verified">Doğrulandı</option><option value="rejected">Reddedildi</option></select></label>';
  note="Ziyaretçi sayfasında yalnızca doğrulanmış kişi kayıtları gösterilir.";
 }else if(kind==="sources"){
  recordKind="sources";heading="Kaynak arşivine yeni kayıt ekle";
  fields='<label>Kurum / arşiv adı<input name="institution" required maxlength="180"></label><label>Belge veya sayfa başlığı<input name="source_title" maxlength="220"></label><label>Özgün kaynak bağlantısı<input name="source_url" type="url" required placeholder="https://…"></label><label>Arşiv / katalog numarası<input name="archive_identifier"></label><label>Editör notu<textarea name="notes"></textarea></label>';
  note="Bu kayıt olaylara ve kişilere kaynak olarak bağlanabilir.";
  }else if(kind==="future"){
   recordKind="dailyArchive";heading="Gelecek yayın havuzuna yeni içerik";
   const options=Object.entries(dailySectionLabels).filter(([key])=>key!=="photo").map(([key,label])=>'<option value="'+key+'">'+esc(label)+'</option>').join("");
   fields='<label>İçerik türü<select name="section_key">'+options+'</select></label><label>Başlık<input name="title" required maxlength="240"></label><label>İçerik<textarea name="body" required maxlength="12000"></textarea></label><label>Ek bilgi<textarea name="extra_text" maxlength="4000"></textarea></label><label>Kaynak bağlantısı<input name="source_url" type="url" placeholder="https://…"></label><label>Medya adresi<input name="media_url" type="url" placeholder="https://…"></label><label>Lisans bilgisi<input name="license" placeholder="Public Domain / CC BY…"></label><label>Atıf<textarea name="attribution" placeholder="Eser sahibi • Fotoğrafçı • Kurum"></textarea></label><label>Durum<select name="status"><option value="ready">Yayına hazır</option><option value="draft">Taslak</option><option value="archived">Arşivlendi</option></select></label>';
   note="Aynı türdeki eski yayınlarla karşılaştırılır. İçerik yayımlandıkça kullanım geçmişi otomatik tutulur. Fotoğraflar ayrı lisans kontrolü yapılan fotoğraf otomasyonunda yönetilir.";
 }else if(kind==="witness"){
  recordKind="archiveItems";heading="O Günün Tanığına yeni belge ekle";
  fields='<label>Bağlı günlük sayı<select name="issue_id">'+issueOptions()+'</select></label><label>Belge / görsel başlığı<input name="title" required maxlength="240"></label><label>Görsel adresi<input name="media_url" type="url" placeholder="https://…"></label><label>Özgün arşiv / eser sayfası<input name="origin_url" type="url" placeholder="https://…"></label><label>Lisans bilgisi<input name="license" placeholder="Public Domain / CC BY…"></label><label>Eser sahibi / atıf<input name="attribution" placeholder="Fotoğrafçı • Arşiv"></label>';
  note="Yalnızca kullanım hakkı ve kaynak sayfası kontrol edilmiş belgeleri ekleyin.";
 }else{
  return "";
 }
 return '<section class="admin-panel" style="margin:12px 0"><h3>'+heading+'</h3><form id="archive-create-form" class="admin-form" data-kind="'+recordKind+'"><input type="hidden" name="id">'+fields+'<p class="admin-note">'+note+'</p><div class="actions"><button type="submit">Kaydı oluştur</button><button type="button" class="light" data-archive-create-cancel>Vazgeç</button></div></form></section>';
}

async function loadArchivePage(){
 const request=++archiveView.request,kind=archiveView.kind,term=archiveView.search.replace(/[%_]/g,"");
 const summary=$("#archive-summary"),results=$("#archive-results"),pages=$("#archive-pages");
 if(results)results.innerHTML='<div class="admin-empty">Kayıtlar getiriliyor…</div>';
 try{
  let q,table,dateCol;
  if(kind==="events"){
   table="historical_events";dateCol="event_date";
   q=supabase.from(table).select("id,event_date,event_month_day,country_scope,headline,body,category,is_published,is_suppressed,source_count,verification_status",{count:"exact"});
   if(archiveView.status==="published")q=q.eq("is_published",true).eq("is_suppressed",false);
   if(archiveView.status==="unpublished")q=q.eq("is_published",false).eq("is_suppressed",false);
   if(archiveView.status==="hidden")q=q.eq("is_suppressed",true);
   if(term)q=q.ilike("headline","%"+term+"%");
   if(archiveView.targetDate)q=q.eq("event_month_day",archiveView.targetDate.slice(5));
  }else if(["photos","corners","special"].includes(kind)){
   table="daily_content";dateCol="content_date";
   q=supabase.from(table).select("id,content_date,section_key,title,body,extra_text,source_url,media_url,status,is_suppressed,sort_order",{count:"exact"});
   if(kind==="photos")q=q.eq("section_key","photo");
   if(kind==="corners")q=q.neq("section_key","photo").neq("section_key","special_day");
   if(kind==="special")q=q.eq("section_key","special_day");
   if(archiveView.status!=="all")q=q.eq("status",archiveView.status);if(archiveView.status==="published")q=q.eq("is_suppressed",false);
   if(term)q=q.ilike("title","%"+term+"%");
  }else if(kind==="future"){
   table="daily_archive";dateCol="created_at";
   q=supabase.from(table).select("id,section_key,title,body,extra_text,source_url,media_url,license,attribution,status,usage_count,used_at,last_published_at,published_on_date,quality_note,created_at",{count:"exact"});
   if(archiveView.status!=="all")q=q.eq("status",archiveView.status);
   if(term)q=q.or("title.ilike.%"+term+"%,body.ilike.%"+term+"%,section_key.ilike.%"+term+"%");
  }else if(kind==="people"){
   table="historical_people";dateCol="event_date";
   q=supabase.from(table).select("id,event_date,event_month_day,person_name,record_type,description,verification_status",{count:"exact"});
   if(archiveView.status!=="all")q=q.eq("verification_status",archiveView.status);
   if(term)q=q.ilike("person_name","%"+term+"%");
   if(archiveView.targetDate)q=q.eq("event_month_day",archiveView.targetDate.slice(5));
  }else if(kind==="sources"){
   table="sources";dateCol=null;
   q=supabase.from(table).select("id,institution,source_title,source_url,archive_identifier,notes,created_at",{count:"exact"});
   if(term)q=q.ilike("institution","%"+term+"%");
  }else{
   table="archive_items";dateCol=null;
   q=supabase.from(table).select("id,title,media_url,origin_url,license,attribution,created_at",{count:"exact"});
   if(term)q=q.ilike("title","%"+term+"%");
  }
  if(["photos","corners","special"].includes(kind)){
   const startDate=archiveView.from||archiveView.targetDate;
   if(startDate)q=q.gte("content_date",startDate);
   if(archiveView.to)q=q.lte("content_date",archiveView.to);
  }else if(kind==="witness"){
   if(archiveView.from)q=q.gte("created_at",archiveView.from+"T00:00:00");
   if(archiveView.to)q=q.lte("created_at",archiveView.to+"T23:59:59");
  }
  q=dateCol?q.order(dateCol,{ascending:false}).order("id",{ascending:false}):q.order("created_at",{ascending:false});
  const start=archiveView.page*archiveView.size;
  const {data,error,count}=await q.range(start,start+archiveView.size-1);
  if(error)throw error;if(request!==archiveView.request)return;
  archiveView.rows=data||[];archiveView.total=count||0;
  if(summary)summary.textContent=archiveView.total.toLocaleString("tr-TR")+" kayıt"+(archiveView.targetDate&&kind!=="future"?" • yayın günü: "+dateTR(archiveView.targetDate):"")+" • "+(archiveView.total?start+1:0)+"–"+Math.min(start+archiveView.size,archiveView.total)+" gösteriliyor";
  if(results)results.innerHTML=archiveView.rows.length?archiveView.rows.map(renderArchiveCard).join(""):'<div class="admin-empty">Bu aramada kayıt bulunamadı.</div>';
  const totalPages=Math.max(1,Math.ceil(archiveView.total/archiveView.size));
  if(pages)pages.innerHTML='<button type="button" class="light" data-archive-page="'+Math.max(0,archiveView.page-1)+'" '+(archiveView.page===0?"disabled":"")+'>Önceki</button><span>Sayfa '+(archiveView.page+1)+' / '+totalPages+'</span><button type="button" class="light" data-archive-page="'+Math.min(totalPages-1,archiveView.page+1)+'" '+(archiveView.page>=totalPages-1?"disabled":"")+'>Sonraki</button>';
 }catch(error){if(request===archiveView.request){if(summary)summary.textContent="Arşiv yüklenemedi: "+(error.message||"Bağlantı hatası");if(results)results.innerHTML='<div class="admin-empty">Arşiv kayıtları alınamadı.</div>';}}
}


function archiveSafeLink(value,label){
 const url=String(value||"").trim();return /^https?:\/\//i.test(url)?'<a href="'+esc(url)+'" target="_blank" rel="noopener">'+label+' ↗</a>':"";
}
function renderArchiveCard(row){
 const kind=archiveView.kind;let title="",meta="",body="",media="",links="",buttons="";
 if(kind==="events"){
  title=row.headline||"Başlıksız haber";
  const publicationLabel=row.is_suppressed?"Pasife alınmış":row.is_published?"Canlı akışta yayımlanıyor":Number(row.source_count||0)>0?"Yayın bekliyor • "+Number(row.source_count||0)+" kayıtlı kaynak bağlantısı":"Yayın bekliyor • kaynak bağlantısı yok";
  meta=dateTR(row.event_date)+" • "+(archiveView.targetDate?"Yayın günü: "+dateTR(archiveView.targetDate)+" • ":"")+(row.country_scope==="turkiye"?"Türkiye":"Dünya")+" • "+(row.source_count||0)+" kayıtlı bağlantı • "+publicationLabel;
  body=(row.body||"").slice(0,280);buttons='<button data-archive-edit="'+row.id+'">Düzenle</button><button class="secondary" data-archive-toggle="'+row.id+'">'+(row.is_published?"Yayından kaldır":"Yayımla")+'</button>';
 }else if(["photos","corners","special"].includes(kind)){
  const sectionLabel=dailySectionLabels[row.section_key]||row.section_key;const genericTitles=new Set(["Günün Erkek İsimleri","Günün Kız İsimleri","Günün Fıkrası","Günün Sözü"]);const usesBodyTitle=genericTitles.has(row.title);const uniqueText=String(row.body||row.title||"Başlıksız").replace(/\\s+/g," ").trim();title=sectionLabel+" • "+(usesBodyTitle?uniqueText.slice(0,115):(row.title||"Başlıksız"));meta=dateTR(row.content_date)+" • "+dailyStatusLabel(row.status)+(row.is_suppressed?" • Yayından çıkarıldı":"");body=usesBodyTitle?"":(row.body||"").slice(0,240);
  if(row.media_url&&/^https?:\/\//i.test(row.media_url))media='<img class="archive-thumb" src="'+esc(row.media_url)+'" alt="" loading="lazy">';
  links=archiveSafeLink(row.source_url,"Kaynağı aç");buttons='<button data-archive-edit="'+row.id+'">Düzenle</button><button class="secondary" data-archive-toggle="'+row.id+'">'+(row.status==="published"?"Arşivle":"Yayımla")+'</button>';
  }else if(kind==="future"){
   title=(dailySectionLabels[row.section_key]||row.section_key)+" • "+(row.title||"Başlıksız");
   meta=(row.status==="ready"?"Yayına hazır":row.status==="published"?"Daha önce yayımlandı":row.status==="archived"?"Arşivlendi":"Taslak")+" • "+Number(row.usage_count||0)+" kez kullanıldı"+(row.last_published_at?" • Son yayın: "+new Date(row.last_published_at).toLocaleDateString("tr-TR"):"");
   body=row.body||"";
   if(row.media_url&&/^https?:\/\//i.test(row.media_url))media='<img class="archive-thumb" src="'+esc(row.media_url)+'" alt="" loading="lazy">';
   links=archiveSafeLink(row.source_url,"Kaynağı / eseri aç");
   buttons='<button data-archive-edit="'+row.id+'">Düzenle</button><button class="secondary" data-archive-toggle="'+row.id+'">'+(row.status==="ready"?"Arşivle":"Yayına hazır yap")+'</button>';
 }else if(kind==="people"){
  title=row.person_name||"İsimsiz kişi";meta=dateTR(row.event_date)+" • "+(archiveView.targetDate?"Yayın günü: "+dateTR(archiveView.targetDate)+" • ":"")+(row.record_type==="born"?"Doğan":"Vefat eden")+" • "+(row.verification_status||"pending");body=row.description||"";buttons='<button data-archive-edit="'+row.id+'">Düzenle</button>';
 }else if(kind==="sources"){
  title=row.institution||"Kaynak kurumu";meta=row.source_title||"Başlık belirtilmemiş";body=[row.archive_identifier,row.notes].filter(Boolean).join(" • ");links=archiveSafeLink(row.source_url,"Kaynağı aç");buttons='<button data-archive-edit="'+row.id+'">Düzenle</button>';
 }else{
  title=row.title||"Başlıksız belge";meta=(row.license||"Lisans belirtilmemiş")+" • "+(row.attribution||"Atıf belirtilmemiş");
  if(row.media_url&&/^https?:\/\//i.test(row.media_url))media='<img class="archive-thumb" src="'+esc(row.media_url)+'" alt="" loading="lazy">';
  links=archiveSafeLink(row.origin_url,"Arşiv kaynağını aç");buttons='<button data-archive-edit="'+row.id+'">Düzenle</button>';
 }
 const deleteKind=kind==="events"?"events":kind==="people"?"people":kind==="sources"?"sources":kind==="witness"?"archiveItems":"dailyContent";
 buttons+='<button type="button" class="danger" data-archive-delete="'+row.id+'" data-delete-kind="'+deleteKind+'">Sil</button>';
 return '<article class="admin-card archive-record">'+media+'<div class="archive-record-main"><h3>'+esc(title)+'</h3><p>'+esc(meta)+'</p>'+(body?'<p>'+esc(body)+'</p>':"")+(links?'<p>'+links+'</p>':"")+'<div class="actions">'+buttons+'</div></div></article>';
}


function openArchiveEditor(id){
 const row=archiveView.rows.find(x=>String(x.id)===String(id));if(!row)return;
 const kind=archiveView.kind;let fields="",heading="";
 if(kind==="events"){
  heading="Tarihî haberi düzenle";
  fields='<label>Başlık<input name="headline" required maxlength="220" value="'+esc(row.headline)+'"></label><label>Olayın anlatımı<textarea name="body" required minlength="20">'+esc(row.body||"")+'</textarea></label><label>Bölüm<select name="country_scope"><option value="turkiye" '+(row.country_scope==="turkiye"?"selected":"")+'>Türkiye’de Bugün</option><option value="world" '+(row.country_scope==="world"?"selected":"")+'>Dünyada Bugün</option></select></label><label>Kategori<input name="category" value="'+esc(row.category||"")+'"></label><label class="checkline"><input type="checkbox" name="is_published" '+(row.is_published?"checked":"")+'> Yayımla</label><label class="checkline"><input type="checkbox" name="is_suppressed" '+(row.is_suppressed?"checked":"")+'> Arşivde pasife al</label>';
 }else if(["photos","corners","special"].includes(kind)){
  heading="Günlük içeriği düzenle";
  fields='<label>Yayın tarihi<input type="date" name="content_date" required value="'+esc(row.content_date)+'"></label><label>Başlık<input name="title" maxlength="240" value="'+esc(row.title||"")+'"></label><label>İçerik<textarea name="body" maxlength="12000">'+esc(row.body||"")+'</textarea></label><label>Ek bilgi<textarea name="extra_text" maxlength="4000">'+esc(row.extra_text||"")+'</textarea></label><label>Kaynak bağlantısı<input type="url" name="source_url" value="'+esc(row.source_url||"")+'"></label><label>Fotoğraf / medya adresi<input type="url" name="media_url" value="'+esc(row.media_url||"")+'"></label><label>Yayın durumu<select name="status"><option value="published" '+(row.status==="published"?"selected":"")+'>Yayında</option><option value="draft" '+(row.status==="draft"?"selected":"")+'>Taslak</option><option value="archived" '+(row.status==="archived"?"selected":"")+'>Arşivlendi</option></select></label><input type="hidden" name="sort_order" value="'+Number(row.sort_order||0)+'">';
  }else if(kind==="future"){
   heading="Gelecek yayın havuzu kaydını düzenle";
   const options=Object.entries(dailySectionLabels).filter(([key])=>key!=="photo").map(([key,label])=>'<option value="'+key+'" '+(row.section_key===key?"selected":"")+'>'+esc(label)+'</option>').join("");
   fields='<label>İçerik türü<select name="section_key">'+options+'</select></label><label>Başlık<input name="title" required maxlength="240" value="'+esc(row.title||"")+'"></label><label>İçerik<textarea name="body" required maxlength="12000">'+esc(row.body||"")+'</textarea></label><label>Ek bilgi<textarea name="extra_text" maxlength="4000">'+esc(row.extra_text||"")+'</textarea></label><label>Kaynak bağlantısı<input type="url" name="source_url" value="'+esc(row.source_url||"")+'"></label><label>Medya adresi<input type="url" name="media_url" value="'+esc(row.media_url||"")+'"></label><label>Lisans<input name="license" value="'+esc(row.license||"")+'"></label><label>Atıf<textarea name="attribution">'+esc(row.attribution||"")+'</textarea></label><label>Havuz durumu<select name="status"><option value="ready" '+(row.status==="ready"?"selected":"")+'>Yayına hazır</option><option value="draft" '+(row.status==="draft"?"selected":"")+'>Taslak</option><option value="published" '+(row.status==="published"?"selected":"")+'>Daha önce yayımlandı</option><option value="archived" '+(row.status==="archived"?"selected":"")+'>Arşivlendi</option></select></label><p class="admin-note">Kullanım sayısı ve yayın geçmişi sistem tarafından tutulur.</p>';
 }else if(kind==="sources"){
  heading="Kaynak kaydını düzenle";
  fields='<label>Kurum / arşiv adı<input name="institution" required maxlength="180" value="'+esc(row.institution||"")+'"></label><label>Belge veya sayfa başlığı<input name="source_title" maxlength="220" value="'+esc(row.source_title||"")+'"></label><label>Kaynak bağlantısı<input type="url" name="source_url" required value="'+esc(row.source_url||"")+'"></label><label>Arşiv / katalog numarası<input name="archive_identifier" value="'+esc(row.archive_identifier||"")+'"></label><label>Editör notu<textarea name="notes">'+esc(row.notes||"")+'</textarea></label>';
 }else if(kind==="people"){
  heading="Kişi kaydını düzenle";
  fields='<label>Adı<input name="person_name" required maxlength="220" value="'+esc(row.person_name)+'"></label><label>Açıklama<textarea name="description" maxlength="3000">'+esc(row.description||"")+'</textarea></label><label>Kayıt türü<select name="record_type"><option value="born" '+(row.record_type==="born"?"selected":"")+'>Doğan</option><option value="died" '+(row.record_type==="died"?"selected":"")+'>Vefat eden</option></select></label><label>Doğrulama<select name="verification_status"><option value="pending" '+(row.verification_status==="pending"?"selected":"")+'>İncelenmemiş</option><option value="verified" '+(row.verification_status==="verified"?"selected":"")+'>Doğrulandı</option><option value="rejected" '+(row.verification_status==="rejected"?"selected":"")+'>Reddedildi</option></select></label>';
 }else{
  heading="Tanık belgesini düzenle";
  fields='<label>Başlık<input name="title" required maxlength="240" value="'+esc(row.title||"")+'"></label><label>Görsel adresi<input type="url" name="media_url" value="'+esc(row.media_url||"")+'"></label><label>Kaynak sayfası<input type="url" name="origin_url" value="'+esc(row.origin_url||"")+'"></label><label>Lisans<input name="license" value="'+esc(row.license||"")+'"></label><label>Atıf<input name="attribution" value="'+esc(row.attribution||"")+'"></label>';
 }
 const host=$("#archive-editor");if(!host)return;
 host.innerHTML='<div class="archive-edit-overlay"><section class="archive-edit-panel"><div class="archive-manager-head"><h2>'+heading+'</h2><button type="button" class="secondary" data-archive-close>✕</button></div><form id="archive-edit-form" data-kind="'+kind+'" data-id="'+row.id+'">'+fields+'<div class="actions"><button type="submit">Kaydet</button><button type="button" class="light" data-archive-close>Vazgeç</button></div></form></section></div>';
}
async function saveFutureArchiveCreate(form){
  const el=form.elements,v=n=>el[n]?.value??null;
  const payload={section_key:v("section_key"),title:v("title")?.trim(),body:v("body")?.trim(),extra_text:v("extra_text")?.trim()||null,source_url:v("source_url")?.trim()||null,media_url:v("media_url")?.trim()||null,license:v("license")?.trim()||null,attribution:v("attribution")?.trim()||null,status:v("status")||"ready"};
  if(!payload.title||!payload.body)throw new Error("Başlık ve içerik boş bırakılamaz.");
  const {data,error}=await supabase.from("daily_archive").insert(payload).select("id").single();
  if(error)throw error;
  await audit("future_archive_create","daily_archive",data.id,{section_key:payload.section_key,status:payload.status});
  $("#archive-create-host").innerHTML="";
  say("İçerik Gelecek Yayın Havuzu'na eklendi; benzersiz içerik kontrolü veritabanında yapıldı.");
  await loadArchivePage();
 }
async function saveArchiveEditor(form){
 const kind=form.dataset.kind,id=Number(form.dataset.id),el=form.elements;
 const v=n=>el[n]?.value??null,b=n=>!!el[n]?.checked;
 let table,payload={};
 if(kind==="events"){table="historical_events";payload={headline:v("headline").trim(),body:v("body").trim(),country_scope:v("country_scope"),category:v("category")?.trim()||null,is_published:b("is_published"),is_suppressed:b("is_suppressed")};}
 else if(["photos","corners","special"].includes(kind)){table="daily_content";payload={content_date:v("content_date"),title:v("title")?.trim()||null,body:v("body")?.trim()||null,extra_text:v("extra_text")?.trim()||null,source_url:v("source_url")?.trim()||null,media_url:v("media_url")?.trim()||null,status:v("status"),updated_at:new Date().toISOString()};}
 else if(kind==="people"){table="historical_people";payload={person_name:v("person_name").trim(),description:v("description")?.trim()||null,record_type:v("record_type"),verification_status:v("verification_status")};}
   else if(kind==="future"){table="daily_archive";payload={section_key:v("section_key"),title:v("title").trim(),body:v("body").trim(),extra_text:v("extra_text")?.trim()||null,source_url:v("source_url")?.trim()||null,media_url:v("media_url")?.trim()||null,license:v("license")?.trim()||null,attribution:v("attribution")?.trim()||null,status:v("status"),updated_at:new Date().toISOString()};}
  else if(kind==="sources"){table="sources";payload={institution:v("institution").trim(),source_title:v("source_title")?.trim()||null,source_url:v("source_url").trim(),archive_identifier:v("archive_identifier")?.trim()||null,notes:v("notes")?.trim()||null};}
 else{table="archive_items";payload={title:v("title").trim(),media_url:v("media_url")?.trim()||null,origin_url:v("origin_url")?.trim()||null,license:v("license")?.trim()||null,attribution:v("attribution")?.trim()||null};}
 const {data,error}=await supabase.from(table).update(payload).eq("id",id).select("id").maybeSingle();
 if(error)throw error;if(!data)throw new Error("Kayıt güncellenemedi; erişim izni bulunamadı.");
 await audit("archive_update",table,id,{archive_manager:true});
 $("#archive-editor").innerHTML="";say("Arşiv kaydı güncellendi.");await loadArchivePage();
}
async function toggleArchiveRecord(id){
 const row=archiveView.rows.find(x=>String(x.id)===String(id));if(!row)return;
 let table,payload;
 if(archiveView.kind==="events"){table="historical_events";payload={is_published:!row.is_published};}
 else if(["photos","corners","special"].includes(archiveView.kind)){table="daily_content";payload={status:row.status==="published"?"archived":"published",updated_at:new Date().toISOString()};}
 else if(archiveView.kind==="future"){table="daily_archive";payload={status:row.status==="ready"?"archived":"ready",updated_at:new Date().toISOString()};}
 else return;
 const {data,error}=await supabase.from(table).update(payload).eq("id",Number(id)).select("id").maybeSingle();
 if(error)throw error;if(!data)throw new Error("Yayın durumu değiştirilemedi.");
 await audit("archive_status_change",table,Number(id),payload);say("Yayın durumu değiştirildi.");await loadArchivePage();
}

function tabs(){document.querySelectorAll("[data-tab]").forEach(b=>b.classList.toggle("active",b.dataset.tab===state.tab));}
function applyRoleTabs(){
 const editorTabs=new Set(["issues","contentArchive","editorial","slice"]);
 const viewerTabs=new Set(["issues","contentArchive","editorial","automation","promotion","slice"]);
 document.querySelectorAll("[data-tab]").forEach(button=>{const key=button.dataset.tab;button.hidden=state.role==="editor"?!editorTabs.has(key):state.role==="viewer"?!viewerTabs.has(key):false;});
 const analyticsLink=document.querySelector(".admin-analytics-link");if(analyticsLink)analyticsLink.hidden=state.role==="editor";
}
function applyRoleView(){if(state.role!=="viewer")return;workspace.classList.add("role-viewer");workspace.querySelectorAll("input,select,textarea,button").forEach(control=>{control.disabled=true;});}
function render(){
 tabs();
 if(state.tab==="issues"||state.tab==="events")renderDailyGazette();if(state.tab==="contentArchive")renderContentArchive();if(state.tab==="submissions")renderSubmissions();if(state.tab==="submissionChanges")renderSubmissionChanges();if(state.tab==="visuals")renderVisuals();if(state.tab==="members")renderMembers();if(state.tab==="automation")renderAutomation();if(state.tab==="promotion")renderPromotion();if(state.tab==="editorial")renderEditorial();if(state.tab==="slice")renderSlice();
 applyRoleView();
}
function issueOptions(selected=""){return '<option value="">Sayıya bağlama (isteğe bağlı)</option>'+state.issues.map(x=>'<option value="'+x.id+'" '+(String(selected)===String(x.id)?"selected":"")+'>'+esc(dateTR(x.issue_date))+' — '+esc(x.title)+'</option>').join("");}
function sourceOptions(selected=""){return '<option value="">Kaynak seç (isteğe bağlı)</option>'+state.sources.map(x=>'<option value="'+x.id+'" '+(String(selected)===String(x.id)?"selected":"")+'>'+esc(x.institution)+(x.source_title?" — "+esc(x.source_title):"")+'</option>').join("");}
function shell(title,form,list){workspace.innerHTML='<div class="admin-grid"><section class="admin-panel"><h2>'+title+'</h2>'+form+'</section><section class="admin-panel"><h2>Kayıtlar</h2><div class="admin-list">'+(list||'<div class="admin-empty">Henüz kayıt yok.</div>')+'</div></section></div>';}
function fillIssueForm(id){
 const row=state.issues.find(x=>String(x.id)===String(id));if(!row)return;
 const form=$("#issue-form");if(!form)return;
 form.reset();form.elements.id.value=row.id;form.elements.issue_date.value=row.issue_date;form.elements.title.value=row.title||"Tarihte Bugün";
 form.scrollIntoView({behavior:"smooth",block:"start"});
}
function renderDailyGazette(){
 const selected=state.issues.find(x=>String(x.id)===String(state.selectedIssueId))||state.issues[0]||null;
 if(selected)state.selectedIssueId=selected.id;
 const today=new Intl.DateTimeFormat("en-CA",{timeZone:"Europe/Istanbul",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date());
 const issueDate=selected?.issue_date||today;
 const issueEvents=selected?state.events.filter(x=>!x.is_suppressed&&(String(x.issue_id)===String(selected.id)||x.event_date===selected.issue_date)):[];
 const publishedCount=issueEvents.filter(x=>x.is_published).length;
 const issueForm='<form class="admin-form" id="issue-form" data-kind="issues"><input type="hidden" name="id"><label>Yeni günün tarihi</label><input name="issue_date" type="date" required value=""><label>Sayı başlığı</label><input name="title" value="'+esc(selected?.title||"Tarihte Bugün")+'" required maxlength="160"><button type="submit">Günü kaydet / oluştur</button><p class="admin-note">Her tarih için tek günlük sayı bulunur. Tarih oluşturulduğunda o güne ait tarihî olaylar aşağıda listelenir.</p></form>';
 const issueList=state.issues.map(x=>{
  const rows=state.events.filter(e=>String(e.issue_id)===String(x.id)||e.event_date===x.issue_date);
  const visibleRows=rows.filter(e=>!e.is_suppressed);
  const count=visibleRows.length,ready=visibleRows.filter(e=>e.is_published).length;
  const archiveCount=state.archiveItems.filter(item=>String(item.issue_id)===String(x.id)).length;
  const editorialCount=state.editorialContent.filter(item=>String(item.issue_id)===String(x.id)).length;
  const cornersCount=(state.dailyContent||[]).filter(item=>String(item.issue_id)===String(x.id)&&item.section_key!=="special_day"&&item.status==="published"&&!item.is_suppressed).length;
  const empty=rows.length===0&&archiveCount===0&&editorialCount===0&&cornersCount===0;
  const removal=empty
   ?'<button type="button" class="danger" data-delete-issue="'+x.id+'">Günü sil</button>'
   :'<button type="button" class="danger" disabled title="Önce bağlı haber ve arşiv içeriklerini kaldırın">İçerik var • Silinemez</button>';
  return '<article class="admin-card"><h3>'+esc(x.title||"Tarihte Bugün")+'</h3><p>'+dateTR(x.issue_date)+' • '+(x.status==="published"?"Yayında":x.status==="archived"?"Arşivlendi":"Taslak")+' • '+count+' haber • '+ready+' yayında • '+cornersCount+' gazete köşesi'+(empty?" • Boş gün":"")+'</p><div class="actions"><button type="button" data-select-issue="'+x.id+'">'+(String(x.id)===String(selected?.id)?"Seçili sayı":"Sayıyı görüntüle")+'</button><button type="button" class="light" data-edit-issue="'+x.id+'">Tarihi düzenle</button><button type="button" class="secondary" data-toggle-issue="'+x.id+'" data-status="'+(x.status==="published"?"draft":"published")+'">'+(x.status==="published"?"Sayının yayınını kaldır":"Sayıyı yayımla")+'</button>'+removal+'</div></article>';
 }).join("");
 const eventForm='<form class="admin-form" id="record-form" data-kind="events"><input type="hidden" name="id"><input type="hidden" name="issue_id" value="'+esc(selected?.id||"")+'"><label>Gazete tarihi</label><input name="event_date" type="date" required value="'+esc(issueDate)+'"><label>Haber başlığı</label><input name="headline" required maxlength="220"><label>Haberin anlatımı</label><textarea name="body" required minlength="20"></textarea><label>Bölüm</label><select name="country_scope"><option value="turkiye">Türkiye’de Bugün</option><option value="world">Dünyada Bugün</option></select><label>Kategori</label><input name="category" placeholder="Bilim, kültür, siyaset…"><label>Kaynaklar (birden fazla seçebilirsiniz)</label><select name="source_id" multiple size="5">'+sourceOptions()+'</select><input type="hidden" name="verification_status" value="pending"><label class="checkline"><input type="checkbox" name="is_published"> Kaynak bağlantılarını ekleyip istediğinizde yayımlayın</label><button type="submit">Haberi kaydet</button><button type="button" class="light" id="reset-form">Yeni haber</button><p class="admin-note">Haberin altındaki kaynak bağlantıları okuyucunun incelemesi içindir. Yayın kararı yöneticiye aittir.</p></form>';
 const eventList=issueEvents.map(x=>{
  const linked=state.eventSourceLinks.filter(link=>String(link.event_id)===String(x.id)).map(link=>state.sources.find(src=>String(src.id)===String(link.source_id))).filter(Boolean);
  const sourceHtml=linked.length?'<p><strong>Kaynaklar:</strong> '+linked.map(src=>'<a href="'+esc(src.source_url)+'" target="_blank" rel="noopener">'+esc(src.institution)+(src.source_title?" — "+esc(src.source_title):"")+' ↗</a>').join(' · ')+'</p>':'<p class="admin-note">Kaynak bağlantısı eklenmemiş.</p>';
  const status=linked.length?"Kaynak bağlantısı var":"Kaynak bağlantısı yok";
  const evidenceMeta=(Number(x.quality_score||0)>0?Number(x.quality_score||0)+"/100 • "+Number(x.independent_source_count||0)+" bağımsız kaynak":"Kalite puanı henüz hesaplanmadı")+" • "+Number(x.source_count||linked.length)+" kaynak bağlantısı";
  return '<article class="admin-card"><h3>'+esc(x.headline)+'</h3><p>'+dateTR(x.event_date)+' • '+(x.country_scope==="turkiye"?"Türkiye":"Dünya")+' • '+status+' • '+esc(evidenceMeta)+' • '+(x.is_published?"Yayında":"Yayında değil")+'</p><details><summary>Haberi görüntüle</summary><p style="white-space:pre-wrap">'+esc(x.body||"")+'</p>'+sourceHtml+'</details><div class="actions"><button type="button" data-edit="events" data-id="'+x.id+'">Düzenle</button><button type="button" class="secondary" data-toggle-event="'+x.id+'" data-published="'+(!x.is_published)+'">'+(x.is_published?"Yayından kaldır":"Yayımla")+'</button><button type="button" class="danger" data-delete="events" data-id="'+x.id+'">Veri tabanından sil</button></div></article>';
 }).join("");
 workspace.innerHTML='<div class="admin-grid"><section class="admin-panel"><h2>Günlük Gazete Yönetimi</h2><p class="admin-note">Tarih oluşturun, sayıyı seçin ve o güne ait haberleri tek ekranda yönetin.</p>'+issueForm+'<h3>Oluşturulan günler</h3><div class="admin-list">'+(issueList||'<div class="admin-empty">Henüz günlük sayı yok.</div>')+'</div></section><section class="admin-panel"><h2>'+dateTR(issueDate)+' • Günün gazetesi</h2><p class="admin-note">'+issueEvents.length+' haber • '+publishedCount+' yayında.  Her haber ayrı ayrı düzenlenebilir, yayımlanabilir veya veri tabanından kalıcı silinebilir.</p><div class="admin-list">'+(eventList||'<div class="admin-empty">Bu tarihte henüz haber yok. Aşağıdaki formdan haber ekleyebilirsiniz.</div>')+'</div><h3>Bu güne haber ekle / düzenle</h3>'+eventForm+'</section></div>';
 const issueFormEl=workspace.querySelector("#issue-form");
 issueFormEl?.addEventListener("submit",async e=>{e.preventDefault();e.stopPropagation();const b=issueFormEl.querySelector('button[type="submit"]');if(b){b.disabled=true;b.textContent="Kaydediliyor…";}try{await saveRecord(issueFormEl);}catch(err){say("Günlük sayı kaydedilemedi: "+(err?.message||"Beklenmeyen hata"),true);}finally{if(b&&b.isConnected){b.disabled=false;b.textContent="Günü kaydet / oluştur";}}});
 const eventFormEl=workspace.querySelector("#record-form");
 if(eventFormEl){eventFormEl.elements.issue_id.value=selected?.id||"";eventFormEl.elements.event_date.value=issueDate;}
}
function renderEvents(){
 const form='<form class="admin-form" id="record-form" data-kind="events"><input type="hidden" name="id"><label>Gazete tarihi (olayın yıl dönümü)</label><input name="event_date" type="date" required><label>Başlık</label><input name="headline" required maxlength="220"><label>Olayın anlatımı</label><textarea name="body" required minlength="20"></textarea><label>Bölüm</label><select name="country_scope"><option value="turkiye">Türkiye’de Bugün</option><option value="world">Dünyada Bugün</option></select><label>Kategori</label><input name="category" placeholder="Bilim, kültür, siyaset…"><label>Kaynaklar (birden fazla seçebilirsiniz)</label><select name="source_id" multiple size="6">'+sourceOptions()+'</select><input type="hidden" name="verification_status" value="pending"><label class="checkline"><input type="checkbox" name="is_published"> Kaynak bağlantılarını ekleyip istediğinizde yayımlayın</label><button type="submit">Olayı kaydet</button><button type="button" class="light" id="reset-form">Yeni kayıt</button><p class="admin-note">Kaynak bağlantıları haberin altında gösterilir. Yayın için doğrulama statüsü aranmaz.</p></form>';
 const list=state.events.map(x=>{const linked=state.eventSourceLinks.filter(link=>link.event_id===x.id).map(link=>state.sources.find(src=>src.id===link.source_id)).filter(Boolean);const sourceHtml=linked.length?'<p><strong>Kaynak araştırması:</strong> '+linked.map(src=>'<a href="'+esc(src.source_url)+'" target="_blank" rel="noopener">'+esc(src.institution)+' ↗</a>').join(' · ')+'</p>':'<p class="admin-note">Henüz kaynak bağlantısı yok.</p>';return '<article class="admin-card"><h3>'+esc(x.headline)+'</h3><p>'+'Olay yılı: '+esc(eventYear(x))+' • Gazete tarihi: '+dateTR(x.event_date)+' • '+(x.country_scope==="turkiye"?"Türkiye":"Dünya")+' • '+(linked.length?"Kaynak bağlantısı var":"Kaynak bağlantısı yok")+' • '+(x.is_published?"Yayında":"Yayında değil")+'</p>'+sourceHtml+'<div class="actions"><button data-edit="events" data-id="'+x.id+'">Düzenle</button><button class="secondary" data-toggle-event="'+x.id+'" data-published="'+(!x.is_published)+'">'+(x.is_published?"Yayından kaldır":"Yayımla")+'</button><button class="danger" data-delete="events" data-id="'+x.id+'">Sil</button></div></article>';}).join("");
 shell("Tarihî olay ekle / düzenle",form,list);
}
function renderSources(){
 const form='<form class="admin-form" id="record-form" data-kind="sources"><input type="hidden" name="id"><label>Kurum / arşiv adı</label><input name="institution" required maxlength="180"><label>Belge veya sayfa başlığı</label><input name="source_title" maxlength="220"><label>Özgün kaynak bağlantısı</label><input name="source_url" type="url" required placeholder="https://…"><label>Arşiv / katalog numarası</label><input name="archive_identifier"><label>Editör notu</label><textarea name="notes"></textarea><button type="submit">Kaynağı kaydet</button><button type="button" class="light" id="reset-form">Yeni kayıt</button></form>';
 const groups=new Map();
 state.sources.forEach(x=>{const key=String(x.institution||"Diğer kaynaklar").trim();if(!groups.has(key))groups.set(key,[]);groups.get(key).push(x);});
 const list=[...groups.entries()].sort((a,b)=>a[0].localeCompare(b[0],"tr")).map(([institution,items])=>'<article class="admin-card"><h3>'+esc(institution)+' <small>('+items.length+' kayıt)</small></h3><details><summary>Bu kuruma ait kaynak kayıtlarını göster</summary>'+items.map(x=>{
  const linkedEvents=state.eventSourceLinks.filter(link=>String(link.source_id)===String(x.id)).map(link=>state.events.find(event=>String(event.id)===String(link.event_id))).filter(Boolean);
  const related=linkedEvents.length?'<p><strong>Bağlı haberler:</strong> '+linkedEvents.map(event=>esc(event.headline)).join(' · ')+'</p>':'';
  const researchOnly=/arama bağlantısı|katalog araması|sorgu formu/i.test(String(x.source_title||"")+" "+String(x.notes||""));
  return '<div class="admin-card"><p><strong>'+esc(x.source_title||"Başlık belirtilmedi")+'</strong></p><p><a href="'+esc(x.source_url)+'" target="_blank" rel="noopener">Kaynağı aç ↗</a></p><p>'+esc(x.archive_identifier||"Arşiv numarası yok")+(researchOnly?' • Araştırma bağlantısı':' • Kaydedilmiş kaynak kaydı')+'</p>'+related+'<div class="actions"><button data-edit="sources" data-id="'+x.id+'">Düzenle</button><button class="danger" data-delete="sources" data-id="'+x.id+'">Sil</button></div></div>';
 }).join("")+'</details></article>').join("");
 shell("Kaynak kaydı ekle / düzenle • Otomatik eklenen kaynaklar ve haber bağlantıları",form,list);
}

function renderPeople(){
 const form='<form class="admin-form" id="record-form" data-kind="people"><input type="hidden" name="id"><label>Gazete tarihi</label><input name="event_date" type="date" required><label>Kişinin adı</label><input name="person_name" required maxlength="220"><label>Kayıt türü</label><select name="record_type"><option value="born">Bugün doğan</option><option value="died">Bugün vefat eden</option></select><label>Kısa açıklama</label><textarea name="description" maxlength="3000"></textarea><label>Kaynak</label><select name="source_id">'+sourceOptions()+'</select><label>Doğrulama durumu</label><select name="verification_status"><option value="pending">İnceleme bekliyor</option><option value="verified">Doğrulandı</option><option value="rejected">Reddedildi</option></select><button type="submit">Kişi kaydını kaydet</button><button type="button" class="light" id="reset-form">Yeni kayıt</button><p class="admin-note">Ziyaretçi sayfasında yalnızca doğrulanmış kişi kayıtları görünür.</p></form>';
 const list=state.people.map(x=>'<article class="admin-card"><h3>'+esc(x.person_name)+'</h3><p>'+dateTR(x.event_date)+' • '+(x.record_type==="born"?"Dünyaya merhaba dedi":"Ardında iz bıraktı")+' • '+(x.verification_status==="verified"?"Doğrulandı":x.verification_status==="rejected"?"Reddedildi":"İnceleniyor")+'</p><p>'+esc(x.description||"Açıklama eklenmemiş")+'</p><div class="actions"><button data-edit="people" data-id="'+x.id+'">Düzenle</button><button class="danger" data-delete="people" data-id="'+x.id+'">Sil</button></div></article>').join("");
 shell("Tarihe İz Bırakanlar • Doğanlar ve vefat edenler",form,list);
}

function renderSubmissions(){
 const draw=()=>{
  const origin=$("#submission-origin-filter")?.value||"all",status=$("#submission-status-filter")?.value||"all";
  const rows=state.submissions.filter(x=>(origin==="all"||(origin==="member"&&!!x.user_id)||(origin==="guest"&&!x.user_id))&&(status==="all"||x.status===status));
  const list=rows.map(x=>{const member=!!x.user_id;const profile=state.profiles.find(p=>p.user_id===x.user_id);return '<article class="admin-card"><h3>'+esc(x.title)+'</h3><p><strong>'+(member?"ÜYE KATKISI":"MİSAFİR OKUR")+'</strong> • '+esc(profile?.nickname||x.nickname)+' • '+new Date(x.created_at).toLocaleString("tr-TR")+' • '+esc(x.category||"Genel")+'</p><p>'+esc(x.body)+'</p><p>İletişim: '+esc(x.contact_email||"Belirtilmedi")+' • Durum: '+(x.status==="pending"?"Bekliyor":x.status==="approved"?"Onaylandı":"Reddedildi")+'</p><div class="actions">'+(x.status==="approved"?'<button type="button" disabled>Onaylandı</button>':'<button data-submission="'+x.id+'" data-status="approved">Onayla</button>')+(x.status==="rejected"?'<button class="secondary" data-submission="'+x.id+'" data-status="approved">Yeniden onayla</button>':'<button class="secondary" data-submission="'+x.id+'" data-status="rejected">Reddet</button>')+'<button class="danger" data-delete="submissions" data-id="'+x.id+'">Sil</button></div></article>';}).join("");
  const holder=workspace.querySelector(".submission-filter-results");if(holder)holder.innerHTML=list||'<div class="admin-empty">Bu filtrede kayıt yok.</div>';
 };
 workspace.innerHTML='<section class="admin-panel"><h2>Okur katkıları ve başvuruları</h2><p class="admin-note">Üye katkıları hesap kimliğiyle, misafir katkıları rumuzla ayrılır. Onaylananlar gazetede görünür.</p><p><strong>Üye:</strong> '+state.submissions.filter(x=>!!x.user_id).length+' • <strong>Misafir:</strong> '+state.submissions.filter(x=>!x.user_id).length+'</p><div style="display:flex;gap:10px;flex-wrap:wrap;margin:12px 0"><label>Gönderen <select id="submission-origin-filter"><option value="all">Tüm gönderenler</option><option value="member">Yalnız üyeler</option><option value="guest">Yalnız misafirler</option></select></label><label>Durum <select id="submission-status-filter"><option value="all">Tüm durumlar</option><option value="pending">İncelemede</option><option value="approved">Onaylandı</option><option value="rejected">Reddedildi</option></select></label></div><div class="admin-list submission-filter-results"></div></section>';
 $("#submission-origin-filter").addEventListener("change",draw);$("#submission-status-filter").addEventListener("change",draw);draw();
}

async function renderSubmissionChanges(){
 const rows=state.submissionChanges||[];
 const cards=rows.map(x=>{
  const original=state.submissions.find(s=>Number(s.id)===Number(x.submission_id));
  const profile=state.profiles.find(p=>p.user_id===x.user_id);
  const kind=x.request_type==="edit"?"DÜZENLEME TALEBİ":"SİLME TALEBİ";
  const stateLabel=x.status==="pending"?"İletildi":x.status==="approved"?"Onaylandı":"Reddedildi";
  const proposed=x.request_type==="edit"
   ?'<h4>Önerilen yeni başlık</h4><p>'+esc(x.proposed_title)+'</p><h4>Önerilen yeni kategori</h4><p>'+esc(x.proposed_category||"Belirtilmedi")+'</p><h4>Önerilen yeni metin</h4><div class="admin-note" style="white-space:pre-wrap;max-height:340px;overflow:auto">'+esc(x.proposed_body||"")+'</div>'
   :'<p>Üye, yayımlanmış yazısının silinmesini talep ediyor.</p>';
  const old=original?'<h4>Mevcut yayımlanmış yazı</h4><p><strong>'+esc(original.title)+'</strong></p><div class="admin-note" style="white-space:pre-wrap;max-height:220px;overflow:auto">'+esc(original.body)+'</div>':'<p>İlgili yazı artık mevcut değil.</p>';
  const actions=x.status==="pending"
   ?'<div class="actions"><button data-submission-change="'+x.id+'" data-status="approved">Talebi onayla</button><button class="secondary" data-submission-change="'+x.id+'" data-status="rejected">Talebi reddet</button></div>'
   :'<p>İnceleme sonucu: '+stateLabel+(x.reviewed_at?" • "+new Date(x.reviewed_at).toLocaleString("tr-TR"):"")+'</p>';
  return '<article class="admin-card"><h3>'+kind+' • '+esc(profile?.nickname||"Üye")+'</h3><p>'+new Date(x.created_at).toLocaleString("tr-TR")+' • Durum: <strong>'+stateLabel+'</strong></p>'+old+proposed+actions+'</article>';
 }).join("");
 workspace.innerHTML='<section class="admin-panel"><h2>Yazı düzenleme ve silme talepleri</h2><p class="admin-note">Onay bekleyen talepler yayımlanmış yazıyı değiştirmez. Düzenleme onaylanırsa yeni metin mevcut yazının yerini alır; silme onaylanırsa yazı kaldırılır. Reddedilen taleplerde mevcut yazı korunur.</p><div class="admin-list">'+(cards||'<div class="admin-empty">Henüz düzenleme veya silme talebi yok.</div>')+'</div></section>';
}

function renderVisuals(){
 const rows=state.visuals||[];
 Promise.all(rows.map(async x=>{
  const {data}=await supabase.storage.from("member-visuals").createSignedUrl(x.image_path,3600);
  const profile=state.profiles.find(p=>p.user_id===x.user_id);
  const title=x.visual_type==="avatar"?"Profil fotoğrafı":"Üye fotoğraf paylaşımı";
  const status=x.status==="approved"?"Yayında":x.status==="rejected"?"Reddedildi":"Onay bekliyor";
  return '<article class="admin-card"><h3>'+title+'</h3>'+(data?.signedUrl?'<img src="'+esc(data.signedUrl)+'" alt="" style="display:block;width:min(100%,360px);max-height:280px;object-fit:contain;background:#e5d8bd;margin:8px 0">':'<p>Görsel önizlemesi açılamadı.</p>')+'<p><strong>'+esc(x.display_name||profile?.nickname||"Üye")+'</strong> • '+esc(profile?.email||"")+'</p><p>'+esc(x.caption||"Profil fotoğrafı")+'</p><p>'+new Date(x.created_at).toLocaleString("tr-TR")+' • '+status+'</p><div class="actions">'+(x.status!=="approved"?'<button data-visual-review="'+x.id+'" data-status="approved">Onayla ve yayımla</button>':'')+(x.status!=="rejected"?'<button class="secondary" data-visual-review="'+x.id+'" data-status="rejected">Reddet / yayından kaldır</button>':'<button data-visual-review="'+x.id+'" data-status="approved">Yeniden onayla</button>')+'<button class="danger" data-visual-delete="'+x.id+'">Sil</button></div></article>';
 })).then(items=>{const cards=items.join("");
 workspace.innerHTML='<section class="admin-panel"><h2>Üye görsel paylaşımları • Yönetici onayı</h2><p class="admin-note">Profil fotoğrafları ve üye fotoğraf paylaşımları, onaylanana kadar ziyaretçilere gösterilmez. Onaylanan fotoğraflar Mürekkebin İzinde bölümünün altında yayımlanır.</p><p><strong>Bekleyen:</strong> '+rows.filter(x=>x.status==="pending").length+' • <strong>Yayında:</strong> '+rows.filter(x=>x.status==="approved").length+' • <strong>Reddedilen:</strong> '+rows.filter(x=>x.status==="rejected").length+'</p><div class="admin-list">'+(cards||'<div class="admin-empty">Henüz üye görsel başvurusu yok.</div>')+'</div></section>';
 }).catch(err=>say("Görsel listesi yüklenemedi: "+(err?.message||"Beklenmeyen hata"),true));
}
function renderMembers(){
 const counts=new Map();state.submissions.forEach(s=>{if(s.user_id)counts.set(s.user_id,(counts.get(s.user_id)||0)+1);});
 const visualCounts=new Map();state.visuals.forEach(v=>visualCounts.set(v.user_id,(visualCounts.get(v.user_id)||0)+1));
 const cards=state.profiles.map(p=>{
  const roleRow=state.userRoles.find(x=>x.user_id===p.user_id&&PANEL_ROLES.includes(x.role));
  const assigned=roleRow?.role||"member",roleLabel=PANEL_ROLE_LABELS[assigned]||"Üye";
  const roleControl=state.isPrimaryAdmin&&p.user_id!==PRIMARY_ADMIN_ID
   ?'<label>Yönetim paneli yetkisi</label><select data-role-choice="'+p.user_id+'"><option value="member" '+(assigned==="member"?"selected":"")+'>Üye • erişim yok</option><option value="admin" '+(assigned==="admin"?"selected":"")+'>Yönetici • tam erişim</option><option value="editor" '+(assigned==="editor"?"selected":"")+'>Editör • içerik düzenleme</option><option value="viewer" '+(assigned==="viewer"?"selected":"")+'>Görüntüleyici • sadece okuma</option></select><button type="button" data-save-role="'+p.user_id+'">Yetkiyi kaydet</button>'
   :'<p>Panel yetkisi: '+(p.user_id===PRIMARY_ADMIN_ID?"Ana yönetici • korunuyor":state.role==="admin"?"Yetki yönetimi ana yöneticiye ait":roleLabel)+'</p>';
  return '<article class="admin-card"><h3>'+esc(p.nickname)+'</h3><p><strong>ÜYE</strong> • '+esc(p.email||"E-posta yok")+'</p><p>Gönderi sayısı: '+(counts.get(p.user_id)||0)+' • Fotoğraf kaydı: '+(visualCounts.get(p.user_id)||0)+' • Üyelik: '+new Date(p.created_at).toLocaleDateString("tr-TR")+'</p><label>Yazar rumuzu</label><input data-profile-nickname="'+p.user_id+'" maxlength="40" value="'+esc(p.nickname)+'" disabled style="width:100%;padding:9px;background:#fffaf0;border:1px solid #b5a17a"><div class="actions"><a href="#" data-edit-profile="'+p.user_id+'" style="display:inline-block;padding:7px 10px;background:#78694f;color:#fff4df;text-decoration:none;font-size:12px">Düzenle</a><button type="button" data-save-profile="'+p.user_id+'" disabled>Kaydet</button><button type="button" class="danger" data-delete-member="'+p.user_id+'">Sil</button></div>'+roleControl+'</article>';
 }).join("");
 const roleCounts={member:0,admin:0,editor:0,viewer:0};
 state.profiles.forEach(p=>{const role=state.userRoles.find(x=>x.user_id===p.user_id&&PANEL_ROLES.includes(x.role))?.role||"member";roleCounts[role]=(roleCounts[role]||0)+1;});
 const roleSummary=state.isPrimaryAdmin?'<section class="admin-role-counts">'+[['member','Üye'],['admin','Yönetici'],['editor','Editör'],['viewer','Görüntüleyici']].map(([key,label])=>'<div><strong>'+roleCounts[key]+'</strong><span>'+label+'</span></div>').join("")+'</section>':'';
 const teamRows=state.isPrimaryAdmin?state.userRoles.filter(x=>PANEL_ROLES.includes(x.role)).map(x=>{const profile=state.profiles.find(p=>p.user_id===x.user_id);return {role:x.role,profile,user_id:x.user_id};}).sort((a,b)=>PANEL_ROLES.indexOf(a.role)-PANEL_ROLES.indexOf(b.role)):[];
 const teamPanel=state.isPrimaryAdmin?'<section class="admin-panel" style="margin-bottom:22px"><h2>Yönetim ekibi • Ana yönetici görünümü</h2><p class="admin-note">Yönetim paneline erişim yetkisi bulunan hesaplar. Bu listeyi yalnızca ana yönetici görebilir.</p><p><strong>Yetkili kişi sayısı:</strong> '+teamRows.length+'</p><div class="admin-list">'+(teamRows.map(x=>'<article class="admin-card"><h3>'+esc(x.profile?.nickname||"Rumuz belirtilmemiş")+'</h3><p>'+esc(x.profile?.email||"E-posta bilgisi yok")+'</p><p><strong>'+esc(PANEL_ROLE_LABELS[x.role])+'</strong> • Hesap: '+esc(x.user_id===PRIMARY_ADMIN_ID?"Ana yönetici":"Yetkili üye")+'</p></article>').join("")||'<div class="admin-empty">Yetkili hesap bulunamadı.</div>')+'</div></section>':'';
 workspace.innerHTML=roleSummary+teamPanel+'<section class="admin-panel"><h2>Üye hesapları ve yazar kimlikleri</h2><p class="admin-note">Üye gönderileri kullanıcı kimliğiyle birbirine bağlanır. Rumuz değişse bile eski yazılar aynı üyeye bağlı kalır. Üye olmayanlar Misafir Okur olarak ayrılır; aynı rumuzun aynı kişiye ait olduğu varsayılmaz.</p><p><strong>Üye hesabı:</strong> '+state.profiles.length+' • <strong>Misafir gönderisi:</strong> '+state.submissions.filter(s=>!s.user_id).length+'</p><p class="admin-note">Yönetici: tam yetki · Editör: içerik düzenleme · Görüntüleyici: salt okunur. Üye seçeneği yetkiyi kaldırır. Ana yönetici hesabının yetkisi değiştirilemez.</p><div class="admin-list">'+(cards||'<div class="admin-empty">Henüz üye profili yok.</div>')+'</div></section>';
}


const dailySectionLabels={daily_word:"Güzel Türkçemiz",girl_names:"Kız isimleri",boy_names:"Erkek isimleri",quote:"Günün Sözü",poem:"Şiir",recipe:"Yemek Tarifi",joke:"Fıkra",riddle:"Bilmece",fact:"Tarihten İlginç Bilgiler",proverb:"Atasözü",discover:"Bugün Keşfedelim",music:"Günün Müzik Eseri",photo:"Günün Fotoğrafı"};
function dailyStatusLabel(status){return status==="published"?"Yayında":status==="archived"?"Arşivlendi":"Taslak";}
function renderDailyContent(){
 const opts=Object.entries(dailySectionLabels).map(([key,label])=>'<option value="'+key+'">'+label+'</option>').join("");
 const form='<form class="admin-form" id="record-form" data-kind="dailyContent"><input type="hidden" name="id"><label>Yönetilecek bölüm</label><select name="section_key">'+opts+'</select><label>Yayın tarihi</label><input name="content_date" type="date" required><label>Başlık / kelime / eser adı</label><input name="title" maxlength="240"><label>Ana içerik</label><textarea name="body" maxlength="12000"></textarea><label>Ek bilgi (şiir yazarı, bilmece cevabı, atasözü örneği, müzik hikâyesi veya fotoğraf kredisi)</label><textarea name="extra_text" maxlength="4000"></textarea><label>Kaynak bağlantısı</label><input name="source_url" type="url" placeholder="https://…"><label>Fotoğraf / medya adresi</label><input name="media_url" type="url" placeholder="https://…"><label>Sıralama</label><input name="sort_order" type="number" value="0"><label>Yayın durumu</label><select name="status"><option value="draft">Taslak</option><option value="published">Yayında</option><option value="archived">Arşivlendi</option></select><button type="submit">İçeriği kaydet</button><button type="button" class="light" id="reset-form">Yeni içerik</button><p class="admin-note">Kız ve erkek isimlerini ayrı ayrı yönetin; her ismi yeni satıra yazın. Bilmece bölümünde başlık soru, ana içerik cevap olarak kullanılır. Taslak içerik ziyaretçilere gösterilmez. Yeni kayıt, seçtiğiniz tarihe ayrı bir kayıt olarak eklenir; eski yayınların üzerine yazılmaz.</p></form>';
 const allRows=state.dailyContent.filter(x=>x.section_key!=="special_day");
 const rows=state.dailyDateFilter?allRows.filter(x=>x.content_date===state.dailyDateFilter):allRows;
 const grouped=new Map();
 rows.forEach(x=>{const key=x.content_date||"";if(!grouped.has(key))grouped.set(key,[]);grouped.get(key).push(x);});
 const groups=Array.from(grouped.entries()).sort((a,b)=>String(b[0]).localeCompare(String(a[0])));
 const list=groups.map(([date,items])=>{
  const cards=items.map(x=>'<article class="admin-card"><h3>'+esc(dailySectionLabels[x.section_key]||x.section_key)+' • '+esc(x.title||"Başlıksız")+'</h3><p>'+dailyStatusLabel(x.status)+'</p><p>'+esc((x.body||"").slice(0,240))+'</p><div class="actions"><button data-edit="dailyContent" data-id="'+x.id+'">Düzenle</button><button class="secondary" data-toggle-daily="'+x.id+'" data-status="'+(x.status==="published"?"draft":"published")+'">'+(x.status==="published"?"Yayından kaldır":"Yayımla")+'</button><button class="secondary" data-toggle-daily="'+x.id+'" data-status="'+(x.status==="archived"?"published":"archived")+'">'+(x.status==="archived"?"Arşivden çıkar":"Arşivle")+'</button><button class="danger" data-delete="dailyContent" data-id="'+x.id+'">Sil</button></div></article>').join("");
  return '<section class="admin-card"><h3>'+dateTR(date)+'</h3><p>'+items.length+' kayıt • '+items.filter(x=>x.status==="published").length+' yayında • '+items.filter(x=>x.status==="draft").length+' taslak • '+items.filter(x=>x.status==="archived").length+' arşivde</p><div class="admin-list">'+cards+'</div></section>';
 }).join("");
 const dateFilter='<div class="admin-form" style="margin-bottom:14px"><label for="daily-date-filter">Takvimden yayın tarihi seç</label><input id="daily-date-filter" type="date" value="'+esc(state.dailyDateFilter)+'" style="max-width:240px"><div class="actions"><button type="button" class="light" data-clear-daily-date="1">Tüm tarihleri göster</button></div><p class="admin-note">Takvimden bir gün seçtiğinde yalnızca o güne ait Günün Köşeleri yayınları görünür. Henüz kaydedilmemiş günlerde kayıt listesi boş kalır.</p></div>';
 shell("Günün Köşeleri • Tarihe göre yayın arşivi",dateFilter+form,list||(state.dailyDateFilter?'<div class="admin-empty">'+dateTR(state.dailyDateFilter)+' tarihinde kayıtlı Günün Köşeleri yayını bulunmuyor.</div>':'<div class="admin-empty">Henüz Günün Köşeleri kaydı bulunmuyor.</div>'));
 const dateInput=$("#daily-date-filter");
 dateInput?.addEventListener("change",()=>{state.dailyDateFilter=dateInput.value;renderDailyContent();});
}

function renderSpecialDays(){
 const form='<form class="admin-form" id="record-form" data-kind="dailyContent"><input type="hidden" name="id"><input type="hidden" name="section_key" value="special_day"><label>Özel gün tarihi</label><input name="content_date" type="date" required><label>Özel gün adı</label><input name="title" required maxlength="240"><label>Gün türü (millî bayram, dinî gün, önemli gün vb.)</label><input name="body" maxlength="160"><label>Açıklama (isteğe bağlı)</label><textarea name="extra_text" maxlength="2000"></textarea><label>Kaynak bağlantısı</label><input name="source_url" type="url" placeholder="https://…"><label>Takvim durumu</label><select name="status"><option value="published">Takvimde göster</option><option value="draft">Taslak</option><option value="archived">Takvimden kaldır / varsayılan günü gizle</option></select><button type="submit">Özel günü kaydet</button><button type="button" class="light" id="reset-form">Yeni özel gün</button><p class="admin-note">Arşivlendi seçeneği, aynı tarih ve adla sabit takvimde bulunan günü de gizler. Taslak kayıt takvimde görünmez.</p></form>';
 const rows=state.dailyContent.filter(x=>x.section_key==="special_day");
 const list=rows.map(x=>'<article class="admin-card"><h3>'+esc(x.title)+'</h3><p>'+dateTR(x.content_date)+' • '+esc(x.body||"Özel gün")+' • '+dailyStatusLabel(x.status)+'</p><p>'+esc(x.extra_text||"")+'</p><div class="actions"><button data-edit="dailyContent" data-id="'+x.id+'">Düzenle</button><button class="secondary" data-toggle-daily="'+x.id+'" data-status="'+(x.status==="published"?"archived":"published")+'">'+(x.status==="published"?"Takvimden kaldır":"Takvime ekle")+'</button><button class="danger" data-delete="dailyContent" data-id="'+x.id+'">Sil</button></div></article>').join("");
 shell("Özel Günler • Geri sayım takvimi",form,list);
}

function renderArchive(){
 const form='<form class="admin-form" id="record-form" data-kind="archiveItems"><input type="hidden" name="id"><label>Bağlı günlük sayı</label><select name="issue_id">'+issueOptions()+'</select><label>Belge / görsel başlığı</label><input name="title" required maxlength="240"><label>Görsel adresi</label><input name="media_url" type="url" placeholder="https://…"><label>Özgün arşiv / eser sayfası</label><input name="origin_url" type="url" placeholder="https://…"><label>Lisans bilgisi</label><input name="license" placeholder="Public Domain / CC BY…"><label>Eser sahibi / atıf</label><input name="attribution" placeholder="Fotoğrafçı • Arşiv"><button type="submit">Arşiv kaydını kaydet</button><button type="button" class="light" id="reset-form">Yeni kayıt</button><p class="admin-note">Yalnızca kullanım hakkı ve kaynak sayfası kontrol edilmiş görselleri ekleyin.</p></form>';
 const list=state.archiveItems.map(x=>{
  const issue=state.issues.find(item=>String(item.id)===String(x.issue_id));
  const publicationDate=issue?.issue_date?dateTR(issue.issue_date):"Sayıya yayın tarihi bağlanmamış";
  const publicationStatus=issue?.status==="published"?"Yayında":issue?.status==="archived"?"Arşivlenmiş":"Taslak / yayınlanmamış";
  return '<article class="admin-card"><h3>'+esc(x.title)+'</h3><p><strong>Gazete yayın tarihi:</strong> '+esc(publicationDate)+' • '+esc(publicationStatus)+'</p><p>'+esc(x.attribution||"Atıf belirtilmemiş")+' • '+esc(x.license||"Lisans belirtilmemiş")+'</p>'+(x.media_url?'<p><a href="'+esc(x.media_url)+'" target="_blank" rel="noopener">Görseli aç ↗</a></p>':'')+(x.origin_url?'<p><a href="'+esc(x.origin_url)+'" target="_blank" rel="noopener">Arşiv kaynağını aç ↗</a></p>':'')+'<div class="actions"><button data-edit="archiveItems" data-id="'+x.id+'">Düzenle</button><button class="danger" data-delete="archiveItems" data-id="'+x.id+'">Sil</button></div></article>';
 }).join("");
 shell("O Günün Tanığı • Arşiv belgeleri",form,list);
}
function renderEditorial(){
 const form='<form class="admin-form" id="record-form" data-kind="editorialContent"><input type="hidden" name="id"><label>Gazete bölümü</label><select name="section_key"><option value="today_headline">Bugünden Tek Manşet</option><option value="historical_slice">Zamanın İçinden Bir Kesit</option></select><label>Bağlı günlük sayı</label><select name="issue_id">'+issueOptions()+'</select><label>Başlık</label><input name="title" required maxlength="220"><label>İçerik</label><textarea name="body" required minlength="20" maxlength="12000"></textarea><label>Kaynak bağlantısı</label><input name="source_url" type="url" placeholder="https://…"><label>Yayın durumu</label><select name="status"><option value="draft">Taslak</option><option value="published">Yayında</option><option value="archived">Arşivlendi</option></select><button type="submit">İçeriği kaydet</button><button type="button" class="light" id="reset-form">Yeni içerik</button><p class="admin-note">Yayımlanan içerik ilgili gazete alanında görünür. Kaynak bağlantısı editör kontrolü içindir.</p></form>';
 const label=x=>x.section_key==="today_headline"?"Bugünden Tek Manşet":"Zamanın İçinden Bir Kesit";
 const list=state.editorialContent.map(x=>'<article class="admin-card"><h3>'+esc(x.title)+'</h3><p>'+label(x)+' • '+(x.status==="published"?"Yayında":x.status==="archived"?"Arşivlendi":"Taslak")+'</p><p>'+esc((x.body||"").slice(0,220))+'</p><div class="actions"><button data-edit="editorialContent" data-id="'+x.id+'">Düzenle</button><button class="secondary" data-toggle-editorial="'+x.id+'" data-status="'+(x.status==="published"?"draft":"published")+'">'+(x.status==="published"?"Yayından kaldır":"Yayımla")+'</button><button class="danger" data-delete="editorialContent" data-id="'+x.id+'">Sil</button></div></article>').join("");
 shell("Gazete İçeriği • Manşet ve tarihî kesit",form,list);
}
function renderSlice(){
 const date=new Intl.DateTimeFormat("en-CA",{timeZone:"Europe/Istanbul",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date());
 const today=state.events.filter(x=>x.event_date===date&&!x.is_suppressed);
 const candidates=today.filter(x=>x.headline&&!/(bomb|patlama|saldır|katliam|cinayet|öldür|şehit|savaş|işgal|intihar|terör)/i.test(x.headline));
 const chosen=candidates[0]||today[0];
 const preview=chosen?`<article class="admin-card"><h3>${esc(chosen.headline)}</h3><p>${dateTR(chosen.event_date)} • Kaynak bağlantıları yönetim panelinde incelenebilir</p><p>${esc((chosen.body||"").slice(0,900))}</p></article>`:`<div class="admin-empty">Bugünün tarihi için otomatik bulunan olay kaydı henüz yok. Otomasyon yeni kayıt bulduğunda bu alan kendiliğinden güncellenecek.</div>`;
 workspace.innerHTML='<section class="admin-panel"><h2>Zamanın İçinden Bir Kesit • Otomatik yayın</h2><p class="admin-note">Bu kutu elle düzenlenmez. Günün tarihî olayları otomasyonla taranır; ana sayfada gösterilen kayıt aşağıda önizlenir. Yönetici müdahalesi gerekmez.</p><p><strong>Tarama tarihi:</strong> '+dateTR(date)+' • <strong>Bulunan kayıt:</strong> '+today.length+'</p><h3>Ana sayfada gösterilecek kesit</h3>'+preview+'</section>';
}
function renderAutomation(){
 const latest=state.automationRuns.map(x=>'<article class="admin-card"><h3>'+dateTR(x.run_date)+' • '+(x.status==="completed"?"Tamamlandı":x.status==="failed"?"Hata":"Çalışıyor")+'</h3><p>Bulunan olay: '+Number(x.events_found||0)+' • Eklenen yeni olay: '+Number(x.events_added||0)+' • Bulunan kişi: '+Number(x.people_found||0)+'</p><p>'+esc(x.message||"")+'</p><p>'+new Date(x.started_at).toLocaleString("tr-TR")+'</p></article>').join("");
 const form='<div class="admin-form"><label>Taranacak tarih</label><input id="automation-date" type="date"><button type="button" id="run-automation">Şimdi otomatik tara</button><p class="admin-note">Zamanlanmış görev her gün Türkiye saatiyle 00.01’de çalışır. Bu düğme aynı taramayı beklemeden başlatır. Otomatik bulunan olaylar taslak ve doğrulama bekleyen kayıt olarak eklenir; kendiliğinden yayımlanmaz.</p><p class="admin-note">Otomasyon günlük doğum ve vefat kayıtlarını da araştırır. Bulunan kayıtlar Tarihin İnsanları kategorisinde, Arşiv Yönetimi altında incelenir.</p><p class="admin-note">Kişi ve olay kayıtlarının kaynakları editör tarafından ayrıca incelenmelidir. Arama sonucu tek başına tarihî kanıt değildir.</p></div>';
 workspace.innerHTML='<div class="admin-grid"><section class="admin-panel"><h2>Otomatik gazete hazırlığı</h2>'+form+'</section><section class="admin-panel"><h2>Son taramalar</h2><div class="admin-list">'+(latest||'<div class="admin-empty">Henüz tarama kaydı yok.</div>')+'</div></section></div>';
}
function renderPromotion(){
  const date=new Intl.DateTimeFormat("en-CA",{timeZone:"Europe/Istanbul",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date());
  const label=dateTR(date);
  const events=state.events.filter(x=>x.event_date===date&&x.is_published&&!x.is_suppressed);
  const people=state.people.filter(x=>x.event_date===date&&x.verification_status==="verified");
  const born=people.filter(x=>x.record_type==="born").slice(0,5).map(x=>x.person_name);
  const died=people.filter(x=>x.record_type==="died").slice(0,5).map(x=>x.person_name);
  const fallbackEvents=(!events.length&&!people.length)?state.events.filter(x=>x.event_date<=date&&!x.is_suppressed).sort((a,b)=>b.event_date.localeCompare(a.event_date)): [];
  const fallbackDate=fallbackEvents[0]?.event_date||null;
  const fallbackItems=fallbackDate?fallbackEvents.filter(x=>x.event_date===fallbackDate).slice(0,3):[];
  let caption="📰 TARİHTE BUGÜN — Geçmiş, her gün yeniden konuşuyor!\n";
  if(events.length||people.length){
   caption+="\n"+label+" tarihinde tarihe iz bırakanlar ve yaşananlar:\n";
   events.slice(0,3).forEach(x=>{caption+="\n• "+x.headline+"\n";if(x.body)caption+=x.body.trim().slice(0,360)+(x.body.trim().length>360?"…":"")+"\n";});
   if(born.length)caption+="\n🎂 Bugün doğanlar: "+born.join(", ")+"\n";
   if(died.length)caption+="\n🕯️ Bugün aramızdan ayrılanlar: "+died.join(", ")+"\n";
  }else if(fallbackItems.length){
   caption+="\n"+(fallbackDate===date?"Bugünün otomatik taramasında bulunan tarihî kayıtlar:":"Arşivden tarihî kayıt • "+dateTR(fallbackDate))+"\n";
   fallbackItems.forEach(x=>{caption+="\n📜 "+x.headline+"\n";if(x.body)caption+=x.body.trim().slice(0,420)+(x.body.trim().length>420?"…":"")+"\n";});
   caption+="\nOtomatik taramayla bulunan kayıtlar. Bağımsız kaynak doğrulaması henüz tamamlanmadı.\n";
  }
  caption+="\nTarihi birlikte hatırlayalım.\n👉 https://4mevsimsarkilar-star.github.io/tarihte-bugun/\n#TarihteBugün #Tarih #TarihîOlaylar";
  const preview='<pre class="promotion-caption" id="promotion-caption" style="white-space:pre-wrap;overflow-wrap:anywhere;background:#fffaf0;border:1px solid #c3b18e;padding:14px;font:14px/1.65 \'Source Serif 4\';color:#29251f">'+esc(caption)+'</pre>';
  const actions='<div class="actions promotion-actions"><button type="button" data-social="copy">Metni kopyala</button><button type="button" data-social="facebook">Facebook</button><button type="button" data-social="x">X</button><button type="button" data-social="whatsapp">WhatsApp</button><button type="button" data-social="telegram">Telegram</button><button type="button" data-social="instagram" class="secondary">Instagram için kopyala</button><button type="button" data-social="nso">NSosyal / Diğer uygulamalar</button></div>';
  const verifiedCount=events.length+people.length;
  const status=verifiedCount?"Bugünün doğrulanmış kayıtları kullanılıyor.":fallbackItems.length?(fallbackDate===date?"Bugünün otomatik tarama kayıtları kullanılıyor; bağımsız doğrulama bekliyor.":"Arşivden "+dateTR(fallbackDate)+" tarihli otomatik kayıtlar kullanılıyor; bağımsız doğrulama bekliyor."):"Henüz paylaşılabilecek tarihî kayıt bulunamadı.";
  workspace.innerHTML='<section class="admin-panel"><h2>Günlük tanıtım içeriği</h2><p class="admin-note">Tüm platformlar aynı paylaşım metnini kullanır. Önce bugünün doğrulanmış kayıtları; yoksa bugünün otomatik tarama kayıtları, onlar da yoksa geçmiş tarihli otomatik arşiv kayıtları kullanılır. Doğrulanmamış kayıtlar açıkça belirtilir.</p><p><strong>'+label+'</strong> • Bugünün doğrulanmış kaydı: '+verifiedCount+' • Yedek kayıt: '+fallbackItems.length+'</p>'+preview+actions+'<p id="promotion-feedback" class="admin-status" aria-live="polite">'+status+'</p><p class="admin-note">Bu panel paylaşım metnini hazırlar; platform hesaplarına otomatik gönderim yapmaz.</p><button type="button" class="secondary" id="refresh-promotion">Metni yeniden oluştur</button></section>';
}
function resetForm(){const f=$("#record-form");if(f){f.reset();f.elements.id.value="";if(f.elements.title&&f.dataset.kind==="issues")f.elements.title.value="Tarihte Bugün";}}
function fillForm(kind,id){
 const row=state[kind].find(x=>String(x.id)===String(id));if(!row)return;
 const f=$("#record-form");if(!f)return;resetForm();
 Object.entries(row).forEach(([k,v])=>{const el=f.elements[k];if(!el)return;if(el.type==="checkbox")el.checked=!!v;else if(v!==null)el.value=v;});
 f.elements.id.value=row.id;
 if(kind==="events"&&f.elements.source_id){const ids=state.eventSourceLinks.filter(x=>String(x.event_id)===String(row.id)).map(x=>String(x.source_id));Array.from(f.elements.source_id.options).forEach(o=>{o.selected=ids.includes(o.value);});}
 f.scrollIntoView({behavior:"smooth",block:"start"});
}
async function audit(action,type,id,details={}){const {error}=await supabase.from("admin_audit_log").insert({action,target_type:type,target_id:id||null,details});if(error)console.warn("Audit kaydı eklenemedi:",error.message);}
async function saveRecord(form){
 const kind=form.dataset.kind,id=form.elements.id.value;
 let payload={};
 const fields={issues:["issue_date","title"],events:["event_date","issue_id","country_scope","headline","body","category","verification_status","is_published"],sources:["institution","source_title","source_url","archive_identifier","notes"],people:["event_date","person_name","record_type","description","source_id","verification_status"],archiveItems:["issue_id","title","media_url","origin_url","license","attribution"],editorialContent:["section_key","issue_id","title","body","source_url","status"],dailyContent:["content_date","section_key","title","body","extra_text","source_url","media_url","sort_order","status"]}[kind];
 for(const key of fields){const el=form.elements[key];if(!el)continue;let val=el.type==="checkbox"?el.checked:el.value.trim();if(val==="")val=null;payload[key]=val;}
 if(kind==="events"){
  payload.is_suppressed=false;
  
  const {data:issue,error:issueError}=await supabase.from("issues").select("id").eq("issue_date",payload.event_date).maybeSingle();
  if(issueError)throw issueError;
  if(issue)payload.issue_id=issue.id;
  else{const {data:newIssue,error:newIssueError}=await supabase.from("issues").insert({issue_date:payload.event_date,title:"Tarihte Bugün",status:"draft"}).select("id").single();if(newIssueError)throw newIssueError;payload.issue_id=newIssue.id;}
}
 if(kind==="people")payload.source_id=payload.source_id?Number(payload.source_id):null;
 if(kind==="archiveItems")payload.issue_id=payload.issue_id?Number(payload.issue_id):null;
 if(kind==="editorialContent"){payload.issue_id=payload.issue_id?Number(payload.issue_id):null;payload.published_at=payload.status==="published"?new Date().toISOString():null;}
 if(kind==="dailyContent"){payload.sort_order=Number(payload.sort_order||0);payload.updated_at=new Date().toISOString();}
 if(kind==="issues"&&payload.status==="published")payload.published_at=new Date().toISOString();
 if(kind==="issues"&&payload.status&&payload.status!=="published")payload.published_at=null;
 const tableName=kind==="events"?"historical_events":kind==="people"?"historical_people":kind==="archiveItems"?"archive_items":kind==="editorialContent"?"newspaper_content":kind==="dailyContent"?"daily_content":kind;
 let query=id?supabase.from(tableName).update(payload).eq("id",Number(id)):supabase.from(tableName).insert(payload);
 const {data,error}=await query.select().single();
 if(error){say("Kayıt hatası: "+error.message,true);return;}
 if(kind==="events"&&data){
  const sourceIds=Array.from(form.elements.source_id?.selectedOptions||[]).map(o=>Number(o.value)).filter(n=>Number.isFinite(n)&&n>0);
  const {error:clearError}=await supabase.from("event_sources").delete().eq("event_id",data.id);
  if(clearError)say("Olay kaydedildi fakat eski kaynak bağlantıları temizlenemedi: "+clearError.message,true);
  if(sourceIds.length){const {error:linkError}=await supabase.from("event_sources").insert(sourceIds.map(source_id=>({event_id:data.id,source_id})));if(linkError)say("Olay kaydedildi fakat kaynak bağlantıları kurulamadı: "+linkError.message,true);}
 }
 await audit(id?"update":"create",kind,data.id,{});
 if(kind==="issues")state.selectedIssueId=data.id;
 if(kind==="events"&&data.issue_id){state.selectedIssueId=data.issue_id;if(data.is_published){await supabase.from("issues").update({status:"published",published_at:new Date().toISOString()}).eq("id",data.issue_id);}else{const issue=state.issues.find(x=>Number(x.id)===Number(data.issue_id));if(issue){const {data:remaining,error:remainingError}=await supabase.from("historical_events").select("id").eq("is_published",true).eq("is_suppressed",false).or("issue_id.eq."+issue.id+",event_date.eq."+issue.issue_date);if(remainingError)throw remainingError;if(!remaining?.length)await supabase.from("issues").update({status:"draft",published_at:null}).eq("id",data.issue_id);}}}
 say("Kayıt başarıyla "+(id?"güncellendi.":"oluşturuldu."));await refresh();
}
async function removeRecord(kind,id){
 const numericId=Number(id),isEvent=kind==="events";
 if(isEvent){
  const row=state.events.find(x=>Number(x.id)===numericId)|| (archiveView.kind==="events"?archiveView.rows.find(x=>Number(x.id)===numericId):null);
  if(!row){say("Silinecek haber bulunamadı.",true);return;}
  if(!confirm("“"+row.headline+"” haberi veri tabanından ve gazete arşivinden kalıcı olarak silinecek. Bu işlem geri alınamaz. Devam edilsin mi?"))return;
  try{
   if(row.discovery_key){
    const {data:priorRemoval,error:lookupError}=await supabase.from("content_removals").select("id").eq("discovery_key",row.discovery_key).maybeSingle();
    if(lookupError)throw lookupError;
    if(!priorRemoval){const {error:removalError}=await supabase.from("content_removals").insert({event_id:numericId,issue_date:row.event_date,discovery_key:row.discovery_key,reason:"Yönetici tarafından kalıcı olarak silindi."});if(removalError)throw removalError;}
   }
   const {error:archiveError}=await supabase.from("archive_items").delete().eq("event_id",numericId);
   if(archiveError)throw archiveError;
   const {data,error}=await supabase.from("historical_events").delete().eq("id",numericId).select("id").maybeSingle();
   if(error)throw error;
   if(!data)throw new Error("Haber silinemedi; yönetici silme izni veya kayıt erişimi bulunamadı.");
   await audit("permanent_delete","historical_events",numericId,{event_date:row.event_date,headline:row.headline,discovery_key:row.discovery_key||null});
   const issue=state.issues.find(x=>Number(x.id)===Number(row.issue_id))||state.issues.find(x=>x.issue_date===row.event_date);
   if(issue){const {data:remaining,error:remainingError}=await supabase.from("historical_events").select("id").eq("is_published",true).eq("is_suppressed",false).or("issue_id.eq."+issue.id+",event_date.eq."+issue.issue_date);if(remainingError)throw remainingError;if(!remaining?.length)await supabase.from("issues").update({status:"draft",published_at:null}).eq("id",issue.id);}
   say("Haber veri tabanından ve gazete arşivinden kalıcı olarak silindi.");
   await refresh();
  }catch(err){say("Haber silinemedi: "+(err?.message||"Beklenmeyen hata"),true);}
  return;
 }
 if(!confirm("Bu kaydı kalıcı olarak silmek istediğinizden emin misiniz?"))return;
 const tableName=kind==="submissions"?"reader_submissions":kind==="events"?"historical_events":kind==="people"?"historical_people":kind==="archiveItems"?"archive_items":kind==="editorialContent"?"newspaper_content":kind==="dailyContent"?"daily_content":kind;
 const {data,error}=await supabase.from(tableName).delete().eq("id",numericId).select("id").maybeSingle();
 if(error){say("Silme işlemi başarısız: "+error.message,true);return;}
 if(!data){say("Silme işlemi tamamlanamadı: kayıt bulunamadı veya silme yetkisi yok.",true);return;}
 await audit("delete",kind,numericId,{table:tableName});
 say("Kayıt silindi.");await refresh();
}
workspace.addEventListener("submit",async e=>{if(state.role==="viewer"){e.preventDefault();say("Görüntüleyici yetkisi yalnızca inceleme ve görüntüleme içindir.",true);return;}if(e.target.id==="archive-edit-form"){e.preventDefault();try{await saveArchiveEditor(e.target);}catch(err){say("Arşiv kaydı güncellenemedi: "+(err?.message||"Beklenmeyen hata"),true);}return;}if(e.target.id==="archive-create-form"&&e.target.dataset.kind==="dailyArchive"){e.preventDefault();try{await saveFutureArchiveCreate(e.target);}catch(err){say("Gelecek yayın kaydı oluşturulamadı: "+(err?.message||"Beklenmeyen hata"),true);}return;}if(!["record-form","archive-create-form"].includes(e.target.id))return;e.preventDefault();try{await saveRecord(e.target);}catch(err){say("Haber kaydedilemedi: "+(err?.message||"Beklenmeyen hata"),true);}});
workspace.addEventListener("click",async e=>{
 const clearDailyDate=e.target.closest("[data-clear-daily-date]");if(clearDailyDate){state.dailyDateFilter="";renderDailyContent();return;}
 const b=e.target.closest("button, a[data-edit-profile]");if(!b)return;
 if(state.role==="viewer"){say("Görüntüleyici yetkisi yalnızca inceleme ve görüntüleme içindir.",true);return;}

 if(b.dataset.social){
  const node=$("#promotion-caption"),caption=node?.textContent||"",url="https://4mevsimsarkilar-star.github.io/tarihte-bugun/",encoded=encodeURIComponent(caption),encodedUrl=encodeURIComponent(url),feedback=$("#promotion-feedback");
  const copyText=async()=>{try{await navigator.clipboard.writeText(caption);if(feedback)feedback.textContent="Paylaşım metni kopyalandı. İlgili uygulamada yapıştırabilirsiniz.";}catch{if(feedback)feedback.textContent="Kopyalama engellendi. Metni seçip elle kopyalayın."; }};
  if(b.dataset.social==="copy"||b.dataset.social==="instagram"){await copyText();return;}
  if(b.dataset.social==="facebook"){window.open("https://www.facebook.com/","_blank");copyText().then(()=>{if(feedback)feedback.textContent="Facebook ana sayfası açıldı. Metin panoya kopyalandı; “Ne düşünüyorsun?” alanına Ctrl+V ile yapıştırıp paylaşabilirsiniz.";});return;}
  if(b.dataset.social==="x"){window.open("https://x.com/intent/post?text="+encoded,"_blank","noopener,noreferrer");return;}
  if(b.dataset.social==="whatsapp"){window.open("https://wa.me/?text="+encoded,"_blank","noopener,noreferrer");return;}
  if(b.dataset.social==="telegram"){window.open("https://t.me/share/url?url="+encodedUrl+"&text="+encoded,"_blank","noopener,noreferrer");return;}
  if(b.dataset.social==="nso"){
   if(navigator.share){try{await navigator.share({title:"Tarihte Bugün",text:caption,url});if(feedback)feedback.textContent="Cihazın paylaşım menüsü açıldı.";}catch{}}
   else await copyText();
   return;
  }
 }
 if(b.dataset.archivePage!==undefined){archiveView.page=Number(b.dataset.archivePage)||0;loadArchivePage();return;}if(b.dataset.archiveNew!==undefined){const host=$("#archive-create-host");if(host){if(host.innerHTML.trim()){host.innerHTML="";}else{host.innerHTML=archiveCreateForm(archiveView.kind);host.scrollIntoView({behavior:"smooth",block:"nearest"});}}return;}if(b.dataset.archiveCreateCancel!==undefined){$("#archive-create-host").innerHTML="";return;}if(b.dataset.archiveDelete){if(archiveView.kind==="future"){if(!confirm("Bu gelecek yayın havuzu kaydı kalıcı olarak silinsin mi?"))return;const id=Number(b.dataset.archiveDelete);const {error}=await supabase.from("daily_archive").delete().eq("id",id);if(error){say("Havuz kaydı silinemedi: "+error.message,true);return;}await audit("future_archive_delete","daily_archive",id);say("Gelecek yayın kaydı silindi.");await loadArchivePage();}else await removeRecord(b.dataset.deleteKind,b.dataset.archiveDelete);return;}if(b.dataset.archiveEdit){openArchiveEditor(b.dataset.archiveEdit);return;}if(b.dataset.archiveClose!==undefined){$("#archive-editor").innerHTML="";return;}if(b.dataset.archiveToggle){try{await toggleArchiveRecord(b.dataset.archiveToggle);}catch(err){say("Arşiv işlemi başarısız: "+(err?.message||"Beklenmeyen hata"),true);}return;}if(b.id==="refresh-promotion"){renderPromotion();return;}
 if(b.id==="run-automation"){
  b.disabled=true;b.textContent="Taranıyor…";
  try{
   const {data:{session}}=await supabase.auth.getSession();
   if(!session?.access_token)throw new Error("Yönetici oturumu bulunamadı.");
   const date=$("#automation-date")?.value||null;
   const response=await fetch("https://milxvgtcxyfeowhfhvej.supabase.co/functions/v1/tarihte-bugun-discovery",{
    method:"POST",
    headers:{"Content-Type":"application/json","apikey":"sb_publishable_Jpb4QjvdRH5ZFLNGpFlZsA_iYDwH3eG","Authorization":"Bearer "+session.access_token},
    body:JSON.stringify(date?{date}:{})
   });
   const result=await response.json();
   if(!response.ok)throw new Error(result.error||"Otomatik tarama başarısız.");
   say("Tarama tamamlandı: "+result.events_found+" olay bulundu, "+result.events_added+" yeni kayıt eklendi.");
   await refresh();
  }catch(err){say("Otomasyon hatası: "+err.message,true);}
  finally{b.disabled=false;b.textContent="Şimdi otomatik tara";}
  return;
 }
 if(b.id==="reset-form"){resetForm();return;}
 if(b.dataset.edit){fillForm(b.dataset.edit,b.dataset.id);return;}
 if(b.dataset.delete){await removeRecord(b.dataset.delete,b.dataset.id);return;}
 if(b.dataset.deleteIssue){
  const id=Number(b.dataset.deleteIssue),issue=state.issues.find(x=>Number(x.id)===id);
  if(!issue)return;
  if(!confirm(dateTR(issue.issue_date)+" tarihli boş günlük sayı kalıcı olarak silinecek. Gazete haberi, arşiv belgesi veya günlük köşe içeriği varsa sayı silinemez. Devam edilsin mi?"))return;
  b.disabled=true;b.textContent="Siliniyor…";
  try{
   const checks=await Promise.all([
    supabase.from("historical_events").select("id").or("issue_id.eq."+id+",event_date.eq."+issue.issue_date).limit(1),
    supabase.from("archive_items").select("id").eq("issue_id",id).limit(1),
    supabase.from("newspaper_content").select("id").eq("issue_id",id).limit(1),
    supabase.from("daily_content").select("id").eq("issue_id",id).limit(1)
   ]);
   const failed=checks.find(x=>x.error);if(failed)throw failed.error;
   if(checks.some(x=>(x.data||[]).length))throw new Error("Bu güne bağlı haber, arşiv veya gazete köşesi var. İçerikler korunması için gün silinmedi.");
   const {data,error}=await supabase.from("issues").delete().eq("id",id).select("id").maybeSingle();
   if(error)throw error;if(!data)throw new Error("Gün silinemedi; kayıt bulunamadı veya yönetici izni uygulanmadı.");
   await audit("delete_empty_issue","issues",id,{issue_date:issue.issue_date});
   if(String(state.selectedIssueId)===String(id))state.selectedIssueId=null;
   say(dateTR(issue.issue_date)+" tarihli boş günlük sayı silindi.");await refresh();
  }catch(err){say("Gün silinemedi: "+(err?.message||"Beklenmeyen hata"),true);b.disabled=false;b.textContent="Günü sil";}
  return;
 }
 if(b.dataset.selectIssue){state.selectedIssueId=Number(b.dataset.selectIssue);state.tab="issues";render();return;}
 if(b.dataset.editIssue){fillIssueForm(b.dataset.editIssue);return;}
 if(b.dataset.toggleIssue){
  const issue=state.issues.find(x=>Number(x.id)===Number(b.dataset.toggleIssue));if(!issue)return;
  const status=b.dataset.status,id=Number(issue.id),filter="issue_id.eq."+id+",event_date.eq."+issue.issue_date;
  b.disabled=true;
  try{
   if(status==="published"){
    const [{data:ready,error:readyError},{data:readyCorners,error:cornerError}]=await Promise.all([
     supabase.from("historical_events").select("id").eq("is_suppressed",false).or(filter),
     supabase.from("daily_content").select("id").eq("issue_id",id).eq("status","published").eq("is_suppressed",false).neq("section_key","special_day")
    ]);
    if(readyError)throw readyError;if(cornerError)throw cornerError;
    if(!ready?.length&&!readyCorners?.length)throw new Error("Bu sayıda yayımlanacak haber veya gazete köşesi bulunmuyor.");
    const {error:eventError}=await supabase.from("historical_events").update({is_published:true}).eq("is_suppressed",false).or(filter);
    if(eventError)throw eventError;
   }else{
    const {error:eventError}=await supabase.from("historical_events").update({is_published:false}).or(filter);
    if(eventError)throw eventError;
   }
   const {data,error}=await supabase.from("issues").update({status,published_at:status==="published"?new Date().toISOString():null}).eq("id",id).select("id,status").maybeSingle();
   if(error)throw error;if(!data)throw new Error("Günlük sayı durumu kaydedilemedi.");
   await audit("publication_change","issues",id,{status});
   say(status==="published"?"Günlük sayı ve haberleri yayımlandı.":"Günlük sayının ve haberlerinin yayını kaldırıldı.");
   await refresh();
  }catch(err){say("Günlük sayı yayımlanamadı: "+(err?.message||"Beklenmeyen hata"),true);b.disabled=false;}
  return;
 }
 if(b.dataset.toggleDaily){const status=b.dataset.status;const {error}=await supabase.from("daily_content").update({status,updated_at:new Date().toISOString()}).eq("id",Number(b.dataset.toggleDaily));if(error){say(error.message,true);return;}await audit("publication_change","daily_content",Number(b.dataset.toggleDaily),{status});await refresh();return;}
 if(b.dataset.toggleEvent){
  const row=state.events.find(x=>String(x.id)===String(b.dataset.toggleEvent));
  if(!row){say("Haber kaydı bulunamadı.",true);return;}
  const published=b.dataset.published==="true";b.disabled=true;
  try{
   const {data,error}=await supabase.from("historical_events").update({is_published:published}).eq("id",Number(b.dataset.toggleEvent)).select("id,is_published,issue_id").maybeSingle();
   if(error)throw error;if(!data)throw new Error("Haberin yayın durumu değiştirilemedi.");
   const issue=state.issues.find(x=>Number(x.id)===Number(data.issue_id))||state.issues.find(x=>x.issue_date===row.event_date);
   if(issue){
    if(published)await supabase.from("issues").update({status:"published",published_at:new Date().toISOString()}).eq("id",issue.id);
    else{
     const {data:remaining,error:remainingError}=await supabase.from("historical_events").select("id").eq("is_published",true).eq("is_suppressed",false).or("issue_id.eq."+issue.id+",event_date.eq."+issue.issue_date);
     if(remainingError)throw remainingError;
     if(!remaining?.length)await supabase.from("issues").update({status:"draft",published_at:null}).eq("id",issue.id);
    }
   }
   await audit("publication_change","historical_events",Number(b.dataset.toggleEvent),{is_published:published});
   say(published?"Haber yayımlandı.":"Haber yayından kaldırıldı.");await refresh();
  }catch(err){say("Haberin yayın durumu değiştirilemedi: "+(err?.message||"Beklenmeyen hata"),true);b.disabled=false;}
  return;
 }
 if(b.dataset.toggleEditorial){const {error}=await supabase.from("newspaper_content").update({status:b.dataset.status,published_at:b.dataset.status==="published"?new Date().toISOString():null}).eq("id",Number(b.dataset.toggleEditorial));if(error){say(error.message,true);return;}await audit("publication_change","newspaper_content",Number(b.dataset.toggleEditorial),{status:b.dataset.status});await refresh();return;}
 if(b.dataset.saveRole){
  if(!state.isPrimaryAdmin){say("Yetki değiştirme işlemi yalnızca ana yönetici tarafından yapılabilir.",true);return;}
  const id=b.dataset.saveRole,select=workspace.querySelector('[data-role-choice="'+id+'"]'),role=select?.value;
  if(!select||!["member","admin","editor","viewer"].includes(role)){say("Geçerli bir yetki seviyesi seçin.",true);return;}
  if(id===PRIMARY_ADMIN_ID){say("Ana yönetici hesabının yetkisi değiştirilemez.",true);return;}
  b.disabled=true;b.textContent="Kaydediliyor…";
  try{
   const existing=state.userRoles.find(x=>x.user_id===id&&["member","admin","editor","viewer"].includes(x.role));
   let saved=null;
   if(role==="member"){
    const result=await supabase.from("user_roles").delete().eq("user_id",id);
    if(result.error)throw result.error;
   }else if(existing){
    const result=await supabase.from("user_roles").update({role,granted_by:state.user.id}).eq("user_id",id).eq("role",existing.role).select("user_id,role,granted_by").maybeSingle();
    if(result.error)throw result.error;saved=result.data;
   }else{
    const result=await supabase.from("user_roles").insert({user_id:id,role,granted_by:state.user.id}).select("user_id,role,granted_by").single();
    if(result.error)throw result.error;saved=result.data;
   }
   if(role!=="member"&&!saved)throw new Error("Yetki kaydı güncellenmedi; ana yönetici izni veya kayıt erişimi kontrol edilmeli.");
   state.userRoles=state.userRoles.filter(x=>!(x.user_id===id&&["member","admin","editor","viewer"].includes(x.role)));
   if(saved)state.userRoles.push(saved);
   await audit("change_member_role","user_roles",null,{user_id:id,role});
   say((state.profiles.find(x=>x.user_id===id)?.nickname||"Üye")+" için yetki "+(PANEL_ROLE_LABELS[role]||role)+" olarak güncellendi.");renderMembers();
  }catch(err){say("Üye yetkisi kaydedilemedi: "+(err?.message||"Beklenmeyen hata"),true);b.disabled=false;b.textContent="Yetkiyi kaydet";}
  return;
 }
 if(b.dataset.deleteMember){
  e.preventDefault();
  const id=b.dataset.deleteMember,profile=state.profiles.find(p=>p.user_id===id);
  if(!profile)return;
  const postCount=state.submissions.filter(x=>x.user_id===id).length,photoCount=state.visuals.filter(x=>x.user_id===id).length;
  if(!confirm((profile.nickname||"Bu üye")+" hesabı kalıcı olarak silinecek. "+postCount+" okur katkısı ve "+photoCount+" fotoğraf kaydı da gazeteden kaldırılacak. Bu işlem geri alınamaz. Devam edilsin mi?"))return;
  b.disabled=true;b.textContent="Siliniyor…";
  try{
   const {data,error}=await supabase.functions.invoke("member-account-delete",{body:{target_user_id:id}});
   if(error)throw new Error(data?.error||error.message||"Üye hesabı silinemedi.");
   if(!data?.success)throw new Error(data?.error||"Silme işlemi doğrulanamadı.");
   await audit("delete_member_account","member_profiles",null,{user_id:id,nickname:profile.nickname,submissions:postCount,visuals:photoCount});
   say(data.storage_warning||"Üye hesabı, yazar kimliği ve katkıları silindi.");
   await refresh();
  }catch(err){say("Üye hesabı silinemedi: "+(err?.message||"Beklenmeyen hata"),true);b.disabled=false;b.textContent="Sil";}
  return;
 }
 if(b.dataset.editProfile){
  e.preventDefault();
  const id=b.dataset.editProfile,input=workspace.querySelector('[data-profile-nickname="'+id+'"]'),save=workspace.querySelector('[data-save-profile="'+id+'"]');
  if(input&&save){input.disabled=false;input.focus();save.disabled=false;save.textContent="Kaydet";b.textContent="Düzenleme açık";}
  return;
 }
 if(b.dataset.saveProfile){
  const id=b.dataset.saveProfile,input=workspace.querySelector('[data-profile-nickname="'+id+'"]'),nickname=input?.value.trim()||"";
  if(nickname.length<2||nickname.length>40){say("Rumuz 2–40 karakter olmalı.",true);return;}
  b.disabled=true;b.textContent="Kaydediliyor…";
  try{
   const {data,error}=await supabase.from("member_profiles").update({nickname,updated_at:new Date().toISOString()}).eq("user_id",id).select("user_id,nickname").maybeSingle();
   if(error)throw error;
   if(!data)throw new Error("Üye profili güncellenmedi. Yönetici yetkisi veya kayıt erişimi engellendi; rumuz değişmedi.");
   const profile=state.profiles.find(p=>p.user_id===id);if(profile)profile.nickname=data.nickname;
   const card=b.closest(".admin-card"),heading=card?.querySelector("h3");if(heading)heading.textContent=data.nickname;
   input.disabled=true;b.textContent="Kaydedildi";b.disabled=true;
   const edit=card?.querySelector('[data-edit-profile="'+id+'"]');if(edit)edit.textContent="Düzenle";
   say("Rumuz kaydedildi: "+data.nickname+". Üyenin yayımlanmış okur yazılarındaki yazar adı da güncellendi.");
  }catch(err){b.disabled=false;b.textContent="Kaydet";say("Rumuz kaydedilemedi: "+(err?.message||"Beklenmeyen hata"),true);}
  return;
 }
 if(b.dataset.visualReview){
  const id=Number(b.dataset.visualReview),status=b.dataset.status;
  const {data,error}=await supabase.from("member_visual_submissions").update({status,reviewed_at:new Date().toISOString()}).eq("id",id).select("id,status").maybeSingle();
  if(error||!data){say("Görsel durumu güncellenemedi: "+(error?.message||"Kayıt bulunamadı."),true);return;}
  await audit("review_member_visual","member_visual_submissions",id,{status});
  say(status==="approved"?"Görsel onaylandı ve yayımlanacak.":"Görsel reddedildi veya yayından kaldırıldı.");
  await refresh();return;
 }
 if(b.dataset.visualDelete){
  const id=Number(b.dataset.visualDelete),item=state.visuals.find(x=>x.id===id);
  if(!item)return;
  if(!confirm("Bu görsel başvurusunu ve yüklenen dosyayı kalıcı olarak silmek istiyor musunuz?"))return;
  const {error:storageError}=await supabase.storage.from("member-visuals").remove([item.image_path]);
  if(storageError){say("Görsel dosyası silinemedi: "+storageError.message,true);return;}
  const {error}=await supabase.from("member_visual_submissions").delete().eq("id",id);
  if(error){say("Görsel kaydı silinemedi: "+error.message,true);return;}
  await audit("delete_member_visual","member_visual_submissions",id,{visual_type:item.visual_type});
  say("Görsel ve dosyası silindi.");await refresh();return;
 }
 if(b.dataset.submissionChange){
  e.preventDefault();
  if(state.role!=="admin"){say("Bu talepleri yalnızca yönetici inceleyebilir.",true);return;}
  const id=Number(b.dataset.submissionChange),decision=b.dataset.status;
  if(!["approved","rejected"].includes(decision))return;
  if(!confirm(decision==="approved"?"Bu talebi onaylamak istiyor musunuz? Onay, yayımlanmış yazıyı güncelleyecek veya silecek.":"Bu talebi reddetmek istiyor musunuz? Mevcut yayımlanmış yazı korunacak."))return;
  b.disabled=true;b.textContent="İşleniyor…";
  try{
   const {data,error}=await supabase.from("reader_submission_change_requests").update({status:decision,reviewed_at:new Date().toISOString(),reviewed_by:state.user.id}).eq("id",id).eq("status","pending").select("id,status").maybeSingle();
   if(error)throw error;if(!data)throw new Error("Talep güncellenmedi; başka bir yönetici daha önce işlem yapmış olabilir.");
   await audit("review_submission_change_request","reader_submission_change_requests",id,{status:decision});
   say(decision==="approved"?"Talep onaylandı. Değişiklik veritabanında uygulandı.":"Talep reddedildi; eski yayımlanmış yazı korundu.");
   await refresh();
  }catch(err){say("Talep işlenemedi: "+(err?.message||"Beklenmeyen hata"),true);b.disabled=false;b.textContent=decision==="approved"?"Talebi onayla":"Talebi reddet";}
  return;
 }
 if(b.dataset.submission){e.preventDefault();b.disabled=true;const originalText=b.textContent;b.textContent="İşleniyor…";try{const id=Number(b.dataset.submission),status=b.dataset.status;const {data,error}=await supabase.from("reader_submissions").update({status}).eq("id",id).select("id,status").maybeSingle();if(error)throw error;if(!data)throw new Error("Başvuru güncellenemedi; kayıt bulunamadı veya yönetici izni uygulanmadı.");const local=state.submissions.find(x=>Number(x.id)===id);if(local)local.status=data.status;renderSubmissions();await audit("review_submission","reader_submissions",id,{status:data.status});say(data.status==="approved"?"Başvuru onaylandı. Gazete sayfası onaylı katkıyı gösterecek şekilde yenileniyor.":"Başvuru reddedildi.");await refresh();}catch(err){say("Başvuru işlemi başarısız: "+(err?.message||"Beklenmeyen hata"),true);}finally{b.disabled=false;b.textContent=originalText;}return;}
});
document.querySelectorAll("[data-tab]").forEach(b=>b.addEventListener("click",()=>{state.tab=b.dataset.tab;render();}));
logout.addEventListener("click",async()=>{await stopPresence();await supabase.auth.signOut();location.replace("index.html");});
guard().catch(error=>{console.error(error);say("Yönetim paneli başlatılamadı: "+(error?.message||"Beklenmeyen hata"),true);});