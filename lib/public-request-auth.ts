import { verifyBookingAccessToken } from "@/lib/booking-access";
import { verifyTurnstileToken, getRequestIp } from "@/lib/turnstile";

/**
 * Mengizinkan aksi publik jika:
 * - accessToken valid untuk bookingCode yang bersangkutan, ATAU
 * - captcha Turnstile valid.
 */
export async function authorizePublicAction({
  req,
  bookingCode,
  turnstileToken,
  accessToken,
}: {
  req: Request;
  bookingCode?: string | null;
  turnstileToken?: string | null;
  accessToken?: string | null;
}): Promise<{ success: boolean; message?: string; viaAccessToken: boolean }> {
  if (bookingCode && verifyBookingAccessToken(accessToken, bookingCode)) {
    return { success: true, viaAccessToken: true };
  }

  const captcha = await verifyTurnstileToken(
    turnstileToken,
    getRequestIp(req)
  );

  return {
    success: captcha.success,
    message: captcha.message,
    viaAccessToken: false,
  };
}
