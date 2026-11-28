const TURNSTILE_VERIFY_URL =
  "https://challenges.cloudflare.com/turnstile/v0/siteverify";

export function isTurnstileEnabled(): boolean {
  if (process.env.TURNSTILE_ENABLED === "false") return false;
  return Boolean(process.env.TURNSTILE_SECRET_KEY);
}

/**
 * Verifikasi token Cloudflare Turnstile di sisi server.
 *
 * - `TURNSTILE_ENABLED=false` → captcha dilewati.
 * - Development tanpa secret key → dilewati dengan warning.
 * - Production tanpa secret key → gagal tertutup (fail-closed).
 */
export async function verifyTurnstileToken(
  token?: string | null,
  remoteIp?: string
): Promise<{ success: boolean; message?: string }> {
  if (process.env.TURNSTILE_ENABLED === "false") {
    return { success: true };
  }

  const secret = process.env.TURNSTILE_SECRET_KEY;
  if (!secret) {
    if (process.env.NODE_ENV === "production") {
      console.error(
        "[Turnstile] TURNSTILE_SECRET_KEY belum dikonfigurasi. Permintaan ditolak."
      );
      return { success: false, message: "Konfigurasi captcha belum lengkap." };
    }

    console.warn(
      "[Turnstile] Secret key belum dikonfigurasi. Captcha dilewati di development."
    );
    return { success: true };
  }

  if (!token?.trim()) {
    return { success: false, message: "Silakan selesaikan verifikasi captcha." };
  }

  try {
    const body = new URLSearchParams({
      secret,
      response: token.trim(),
    });
    if (remoteIp) body.set("remoteip", remoteIp);

    const res = await fetch(TURNSTILE_VERIFY_URL, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body,
      cache: "no-store",
    });

    const data = (await res.json()) as {
      success?: boolean;
      "error-codes"?: string[];
    };

    if (!res.ok || !data.success) {
      return {
        success: false,
        message: "Verifikasi captcha gagal. Silakan coba lagi.",
      };
    }

    return { success: true };
  } catch (error) {
    console.error("[Turnstile] Gagal menghubungi server verifikasi:", error);
    return {
      success: false,
      message: "Tidak dapat memverifikasi captcha saat ini. Coba lagi.",
    };
  }
}

export function getRequestIp(req: Request): string | undefined {
  const forwarded = req.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0]?.trim();
  return req.headers.get("x-real-ip") || undefined;
}
