import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
const SUPABASE_URL = "https://milxvgtcxyfeowhfhvej.supabase.co";
const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_Jpb4QjvdRH5ZFLNGpFlZsA_iYDwH3eG";
const supabase = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);
const form = document.querySelector("#auth-form");
const message = document.querySelector("#message");
const signedIn = document.querySelector("#signed-in");
const emailInput = document.querySelector("#email");
const passwordInput = document.querySelector("#password");
const params = new URLSearchParams(window.location.search);
const destination = params.get("next") === "admin" ? "admin.html" : "index.html";
const say = (text) => { message.textContent = text; };
async function showSession() {
  const { data: { session } } = await supabase.auth.getSession();
  if (session?.user) {
    signedIn.textContent = session.user.email + " hesabıyla giriş yaptınız.";
    const { data: roles } = await supabase.from("user_roles").select("role").eq("user_id", session.user.id);
    if (roles?.some(x => x.role === "admin")) signedIn.innerHTML += ' Yönetim paneli: <a href="admin.html">Aç</a>';
  }
}
form.addEventListener("submit", async (event) => {
  event.preventDefault();
  const { data, error } = await supabase.auth.signInWithPassword({ email: emailInput.value.trim(), password: passwordInput.value });
  if (error) return say(error.message);
  say("Giriş başarılı. Hesabınız açılıyor…");
  const userId = data.user?.id;
  let target = destination;
  if (userId) {
    const { data: roles } = await supabase.from("user_roles").select("role").eq("user_id", userId);
    if (roles?.some(item => item.role === "admin")) target = "admin.html";
  }
  window.location.replace(target);
});
document.querySelector("#signup").addEventListener("click", async () => {
  const { data, error } = await supabase.auth.signUp({
    email: emailInput.value.trim(),
    password: passwordInput.value,
    options: { emailRedirectTo: window.location.origin + window.location.pathname.replace(/[^/]*$/, "index.html") }
  });
  if (error) return say(error.message);
  say(data.session ? "Üyeliğiniz oluşturuldu. Hoş geldiniz!" : "Kayıt alındı. E-posta adresinize gelen doğrulama bağlantısına tıklayın.");
  await showSession();
});
supabase.auth.onAuthStateChange(() => showSession());
showSession();