import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
const supabase = createClient("https://milxvgtcxyfeowhfhvej.supabase.co","sb_publishable_Jpb4QjvdRH5ZFLNGpFlZsA_iYDwH3eG");
const status = document.querySelector("#admin-status");
const content = document.querySelector("#admin-content");
const logout = document.querySelector("#logout");
async function guard() {
  const { data: { user }, error } = await supabase.auth.getUser();
  if (error || !user) { status.textContent = "Bu sayfayı görmek için giriş yapmalısınız."; setTimeout(() => location.replace("auth.html?next=admin"), 900); return; }
  const { data: roles, error: roleError } = await supabase.from("user_roles").select("role").eq("user_id", user.id);
  if (roleError || !roles?.some(item => item.role === "admin")) { status.textContent = "Bu hesap yönetici yetkisine sahip değil. Yönetim alanına erişim reddedildi."; return; }
  status.textContent = "Yönetici yetkisi doğrulandı: " + user.email;
  content.hidden = false; logout.hidden = false;
}
logout.addEventListener("click", async () => { await supabase.auth.signOut(); location.replace("index.html"); });
supabase.auth.onAuthStateChange(() => guard());
guard();