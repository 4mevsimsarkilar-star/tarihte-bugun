import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
const supabase = createClient("https://milxvgtcxyfeowhfhvej.supabase.co","sb_publishable_Jpb4QjvdRH5ZFLNGpFlZsA_iYDwH3eG");
const form = document.querySelector("#admin-login-form");
const message = document.querySelector("#message");
form.addEventListener("submit", async (event) => {
  event.preventDefault();
  message.textContent = "Giriş kontrol ediliyor…";
  const { data, error } = await supabase.auth.signInWithPassword({
    email: document.querySelector("#email").value.trim(),
    password: document.querySelector("#password").value
  });
  if (error) { message.textContent = error.message; return; }
  const { data: roles, error: roleError } = await supabase.from("user_roles").select("role").eq("user_id", data.user.id);
  if (roleError || !roles?.some(item => item.role === "admin")) {
    await supabase.auth.signOut();
    message.textContent = "Bu hesapta yönetici yetkisi bulunamadı.";
    return;
  }
  message.textContent = "Yetki doğrulandı. Panel açılıyor…";
  window.location.replace("admin.html?v=14&panel=1");
});