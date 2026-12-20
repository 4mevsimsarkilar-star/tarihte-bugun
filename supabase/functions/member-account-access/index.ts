import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const ANON = Deno.env.get("SUPABASE_ANON_KEY")!;

const GITHUB_ORIGIN = "https://4mevsimsarkilar-star.github.io";
const CUSTOM_ORIGINS = new Set([
  "https://tarihtebugun.online",
  "https://www.tarihtebugun.online",
]);
const ALLOWED_ORIGINS = new Set([GITHUB_ORIGIN, ...CUSTOM_ORIGINS]);

const admin = createClient(URL, SERVICE, {
  auth: { persistSession: false, autoRefreshToken: false },
});
const publicAuth = createClient(URL, ANON, {
  auth: { persistSession: false, autoRefreshToken: false },
});

function corsHeaders(origin: string | null) {
  const allowedOrigin =
    origin && ALLOWED_ORIGINS.has(origin) ? origin : GITHUB_ORIGIN;
  return {
    "Access-Control-Allow-Origin": allowedOrigin,
    "Access-Control-Allow-Headers":
      "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Max-Age": "86400",
    "Content-Type": "application/json",
    "Vary": "Origin",
  };
}

const escapeLike = (s: string) => s.replace(/[\\%_]/g, "\\$&");

function maskEmail(email: string) {
  const [local, domain] = email.split("@");
  const p = domain.split(".");
  const l =
    local.length <= 2
      ? local[0] + "*"
      : local.slice(0, 2) +
        "*".repeat(Math.min(6, local.length - 3)) +
        local.slice(-1);
  const d =
    p[0].length <= 2
      ? p[0][0] + "*"
      : p[0][0] + "*".repeat(Math.min(6, p[0].length - 1));
  return l + "@" + d + (p.length > 1 ? "." + p.slice(1).join(".") : "");
}

async function findAccount(nickname: string) {
  const clean = nickname.trim();
  if (clean.length < 2 || clean.length > 40) return null;
  const { data, error } = await admin
    .from("member_profiles")
    .select("user_id,nickname,email")
    .ilike("nickname", escapeLike(clean))
    .limit(2);
  if (error || !data || data.length !== 1) return null;
  const { data: u, error: e } = await admin.auth.admin.getUserById(
    data[0].user_id,
  );
  if (e || !u.user?.email) return null;
  return {
    profile: data[0],
    email: u.user.email,
    confirmed: !!u.user.email_confirmed_at,
  };
}

function recoveryRedirect(origin: string | null) {
  if (origin === GITHUB_ORIGIN) {
    return GITHUB_ORIGIN +
      "/tarihte-bugun/auth.html?mode=recovery";
  }
  const base = origin && CUSTOM_ORIGINS.has(origin)
    ? origin
    : "https://tarihtebugun.online";
  return base + "/auth.html?mode=recovery";
}

Deno.serve(async (req: Request) => {
  const origin = req.headers.get("origin");
  if (origin && !ALLOWED_ORIGINS.has(origin)) {
    return new Response(JSON.stringify({ error: "Origin not allowed" }), {
      status: 403,
      headers: {
        "Content-Type": "application/json",
        "Vary": "Origin",
      },
    });
  }

  const cors = corsHeaders(origin);
  const reply = (status: number, body: Record<string, unknown>) =>
    new Response(JSON.stringify(body), { status, headers: cors });

  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: cors });
  }
  if (req.method !== "POST") {
    return reply(405, { error: "Method not allowed" });
  }

  try {
    const b = await req.json();
    const action = String(b.action || "");
    const nickname = String(b.nickname || "");

    if (action === "nickname_check") {
      const account = await findAccount(nickname);
      return reply(200, { available: !account });
    }

    const account = await findAccount(nickname);

    if (action === "lookup") {
      if (!account) {
        return reply(200, {
          found: false,
          message: "Rumuz bulunamadı. Bilgilerinizi kontrol edin.",
        });
      }
      return reply(200, {
        found: true,
        maskedEmail: maskEmail(account.email),
      });
    }

    if (action === "login") {
      if (!account || !account.confirmed) {
        return reply(401, {
          error: "Rumuz veya şifre hatalı ya da e-posta doğrulanmamış.",
        });
      }
      const password = String(b.password || "");
      if (!password || password.length > 256) {
        return reply(400, { error: "Rumuz veya şifre hatalı." });
      }
      const { data, error } = await publicAuth.auth.signInWithPassword({
        email: account.email,
        password,
      });
      if (error || !data.session) {
        return reply(401, { error: "Rumuz veya şifre hatalı." });
      }
      return reply(200, {
        session: data.session,
        user: { id: data.user.id, email: data.user.email },
      });
    }

    if (action === "recover") {
      const supplied = String(b.email || "").trim().toLowerCase();
      if (
        !account ||
        supplied !== account.email.toLowerCase() ||
        !account.confirmed
      ) {
        return reply(400, {
          error: "Rumuz veya e-posta bilgileri eşleşmedi.",
        });
      }
      const { error } = await publicAuth.auth.resetPasswordForEmail(
        account.email,
        { redirectTo: recoveryRedirect(origin) },
      );
      if (error) {
        return reply(400, {
          error:
            "Şifre yenileme e-postası gönderilemedi. Biraz sonra tekrar deneyin.",
        });
      }
      return reply(200, {
        message:
          "Şifre yenileme bağlantısı kayıtlı e-posta adresinize gönderildi.",
      });
    }

    return reply(400, { error: "Geçersiz işlem." });
  } catch {
    return reply(400, {
      error: "İstek işlenemedi. Bilgilerinizi kontrol edip tekrar deneyin.",
    });
  }
});
