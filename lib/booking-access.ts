import crypto from "crypto";

const DEFAULT_TTL_MS = 30 * 60 * 1000;

function getSecret(): string {
  return process.env.NEXTAUTH_SECRET || "boeingbus-dev-secret";
}

function sign(payload: string): string {
  return crypto
    .createHmac("sha256", getSecret())
    .update(payload)
    .digest("base64url");
}

/**
 * Token akses jangka pendek untuk booking tertentu.
 * Dipakai agar polling status dan check-in tidak perlu captcha berulang.
 */
export function createBookingAccessToken(
  bookingCode: string,
  ttlMs = DEFAULT_TTL_MS
): string {
  const normalizedCode = bookingCode.trim().toUpperCase();
  const expiresAt = Date.now() + ttlMs;
  const payload = `${normalizedCode}.${expiresAt}`;
  return Buffer.from(`${payload}.${sign(payload)}`, "utf8").toString("base64url");
}

export function verifyBookingAccessToken(
  token: string | null | undefined,
  bookingCode: string
): boolean {
  if (!token) return false;

  const expectedCode = bookingCode.trim().toUpperCase();

  try {
    const raw = Buffer.from(token, "base64url").toString("utf8");
    const parts = raw.split(".");
    if (parts.length !== 3) return false;

    const [code, expiresAtRaw, signature] = parts;
    if (code !== expectedCode) return false;

    const expiresAt = Number(expiresAtRaw);
    if (!Number.isFinite(expiresAt) || Date.now() > expiresAt) return false;

    const expectedSignature = sign(`${code}.${expiresAtRaw}`);
    const actual = Buffer.from(signature);
    const expected = Buffer.from(expectedSignature);

    if (actual.length !== expected.length) return false;
    return crypto.timingSafeEqual(actual, expected);
  } catch {
    return false;
  }
}
