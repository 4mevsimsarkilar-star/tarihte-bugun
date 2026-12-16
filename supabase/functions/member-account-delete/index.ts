import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const URL = Deno.env.get("SUPABASE_URL")!;
const ANON = Deno.env.get("SUPABASE_ANON_KEY")!;
const SERVICE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const SITE_ORIGIN = "https://4mevsimsarkilar-star.github.io";
const cors = {
  "Access-Control-Allow-Origin": SITE_ORIGIN,
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Content-Type": "application/json",
  "Vary": "Origin",
};
const reply = (status: number, body: Record<string, unknown>) =>
  new Response(JSON.stringify(body), { status, headers: cors });

const admin = createClient(URL, SERVICE, {
  auth: { persistSession: false, autoRefreshToken: false },
});

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return reply(405, { error: "Method not allowed" });
  const origin = req.headers.get("origin");
  if (origin && origin !== SITE_ORIGIN) return reply(403, { error: "Origin not allowed" });

  try {
    const authorization = req.headers.get("Authorization") || "";
    if (!authorization.startsWith("Bearer ")) return reply(401, { error: "Giriş yapmanız gerekiyor." });
    const callerClient = createClient(URL, ANON, {
      global: { headers: { Authorization: authorization } },
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data: callerData, error: callerError } = await callerClient.auth.getUser();
    const caller = callerData?.user;
    if (callerError || !caller) return reply(401, { error: "Oturum doğrulanamadı. Yeniden giriş yapın." });

    const body = await req.json().catch(() => ({}));
    const requestedId = typeof body.target_user_id === "string" ? body.target_user_id : "";
    const targetId = requestedId || caller.id;
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(targetId)) {
      return reply(400, { error: "Üye hesabı kimliği geçersiz." });
    }

    const { data: callerRoles, error: callerRoleError } = await admin
      .from("user_roles").select("role").eq("user_id", caller.id);
    if (callerRoleError) return reply(500, { error: "Yönetici yetkisi kontrol edilemedi." });
    const isAdmin = (callerRoles || []).some((row) => row.role === "admin");
    if (targetId !== caller.id && !isAdmin) return reply(403, { error: "Başka bir üyenin hesabını silme yetkiniz yok." });

    const { data: targetRoles, error: targetRoleError } = await admin
      .from("user_roles").select("role").eq("user_id", targetId);
    if (targetRoleError) return reply(500, { error: "Hedef hesabın yetkileri kontrol edilemedi." });
    if ((targetRoles || []).some((row) => row.role === "admin")) {
      return reply(403, { error: "Yönetici hesapları bu işlemle silinemez." });
    }

    const { data: profile, error: profileError } = await admin
      .from("member_profiles").select("user_id").eq("user_id", targetId).maybeSingle();
    if (profileError) return reply(500, { error: "Üye kimliği kontrol edilemedi." });
    if (!profile) return reply(404, { error: "Üye hesabı bulunamadı veya daha önce kapatılmış." });

    const { data: visuals, error: visualsError } = await admin
      .from("member_visual_submissions").select("image_path").eq("user_id", targetId);
    if (visualsError) return reply(500, { error: "Üye fotoğrafları listelenemedi; hesap silinmedi." });

    const { error: deleteError } = await admin.auth.admin.deleteUser(targetId);
    if (deleteError) return reply(500, { error: "Hesap silinemedi: " + deleteError.message });

    const paths = (visuals || []).map((row) => row.image_path).filter(Boolean);
    let storageWarning = "";
    if (paths.length) {
      const { error: storageError } = await admin.storage.from("member-visuals").remove(paths);
      if (storageError) storageWarning = "Hesap ve katkılar silindi; özel fotoğraf dosyalarının temizlenmesi tamamlanamadı.";
    }

    return reply(200, {
      success: true,
      deleted_submissions: true,
      deleted_visual_records: true,
      storage_warning: storageWarning || undefined,
    });
  } catch (error) {
    return reply(500, { error: error instanceof Error ? error.message : "Hesap silme işlemi tamamlanamadı." });
  }
});
