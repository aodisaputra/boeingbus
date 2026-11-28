/**
 * lib/totp.ts
 * ─────────────────────────────────────────────────────────────────────────────
 * Implementasi TOTP (RFC 6238) murni menggunakan Node.js built-in `crypto`.
 * Tidak memerlukan library eksternal (otplib, speakeasy, dll).
 *
 * Algoritma:
 *  1. Hitung time-step: floor(unixTime / 30)
 *  2. HMAC-SHA1 dari time-step (8-byte big-endian) menggunakan secret (base32)
 *  3. Dynamic truncation → kode 6 digit
 *
 * Kompatibel dengan Google Authenticator, Microsoft Authenticator, Authy, dll.
 */

import { createHmac, randomBytes } from "crypto";

// ── Konstanta ─────────────────────────────────────────────────────────────────
const APP_NAME = "BoeingBus";
const STEP_SECONDS = 30;  // satu window = 30 detik
const DIGITS = 6;
const WINDOW = 1;         // toleransi ±1 step (±30 detik) untuk clock skew

// Alphabet base32 standar (RFC 4648)
const BASE32_ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";

// ── Replay-attack prevention ───────────────────────────────────────────────────
// Map<`${userId}:${token}`, expiryTimestamp>
// Entry dihapus otomatis setelah 90 detik (3 × 30-detik step).
const usedTokens = new Map<string, number>();

function pruneExpiredTokens(): void {
  const now = Date.now();
  for (const [key, expiry] of usedTokens) {
    if (now > expiry) usedTokens.delete(key);
  }
}

// ── Encoder / Decoder Base32 ──────────────────────────────────────────────────

/**
 * Encode bytes ke base32 string.
 */
function base32Encode(buf: Buffer): string {
  let bits = 0;
  let value = 0;
  let output = "";

  for (let i = 0; i < buf.length; i++) {
    value = (value << 8) | buf[i];
    bits += 8;
    while (bits >= 5) {
      output += BASE32_ALPHABET[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }

  if (bits > 0) {
    output += BASE32_ALPHABET[(value << (5 - bits)) & 31];
  }

  return output;
}

/**
 * Decode base32 string ke Buffer.
 * Toleran terhadap huruf kecil dan karakter padding `=`.
 */
function base32Decode(base32: string): Buffer {
  const str = base32.toUpperCase().replace(/=+$/, "").replace(/\s/g, "");
  const bytes: number[] = [];
  let bits = 0;
  let value = 0;

  for (const char of str) {
    const idx = BASE32_ALPHABET.indexOf(char);
    if (idx === -1) continue; // abaikan karakter tidak valid

    value = (value << 5) | idx;
    bits += 5;

    if (bits >= 8) {
      bytes.push((value >>> (bits - 8)) & 0xff);
      bits -= 8;
    }
  }

  return Buffer.from(bytes);
}

// ── HOTP Core (RFC 4226) ──────────────────────────────────────────────────────

/**
 * Hitung satu kode HOTP untuk counter tertentu.
 * Ini adalah fondasi dari TOTP (TOTP = HOTP dengan counter = time-step).
 */
function generateHotp(secretBase32: string, counter: number): string {
  const key = base32Decode(secretBase32);

  // Encode counter sebagai 8-byte big-endian unsigned integer
  const counterBuf = Buffer.alloc(8);
  // JavaScript `number` aman hingga 2^53, counter TOTP jauh di bawah itu.
  const hi = Math.floor(counter / 0x100000000);
  const lo = counter >>> 0;
  counterBuf.writeUInt32BE(hi, 0);
  counterBuf.writeUInt32BE(lo, 4);

  // HMAC-SHA1
  const hmac = createHmac("sha1", key).update(counterBuf).digest();

  // Dynamic truncation (RFC 4226 §5.4)
  const offset = hmac[hmac.length - 1] & 0x0f;
  const code =
    ((hmac[offset] & 0x7f) << 24) |
    ((hmac[offset + 1] & 0xff) << 16) |
    ((hmac[offset + 2] & 0xff) << 8) |
    (hmac[offset + 3] & 0xff);

  // Ambil N digit terakhir
  return String(code % Math.pow(10, DIGITS)).padStart(DIGITS, "0");
}

// ── Public API ────────────────────────────────────────────────────────────────

/**
 * Generate secret TOTP baru (20 byte = 160 bit, di-encode base32).
 * Simpan nilai ini di database untuk tiap user.
 */
export function generateTotpSecret(): string {
  return base32Encode(randomBytes(20));
}

/**
 * Bangun `otpauth://totp/...` URI yang bisa di-scan Google/Microsoft Authenticator.
 */
export function buildTotpUri(secret: string, username: string): string {
  const label = encodeURIComponent(`${APP_NAME}:${username}`);
  const issuer = encodeURIComponent(APP_NAME);
  return `otpauth://totp/${label}?secret=${secret}&issuer=${issuer}&algorithm=SHA1&digits=${DIGITS}&period=${STEP_SECONDS}`;
}

/**
 * Verifikasi token TOTP 6-digit.
 *
 * Mengembalikan `true` HANYA jika:
 *  1. Format token valid (6 digit angka).
 *  2. Token belum pernah digunakan untuk userId ini (cegah replay).
 *  3. Token cocok secara kriptografis dengan secret dalam window ±1 step.
 *
 * Ini adalah fungsi SINKRON — tidak ada async/Promise.
 */
export function verifyTotpToken(
  secret: string,
  token: string,
  userId: string
): boolean {
  // 1. Validasi format dasar
  if (!/^\d{6}$/.test(token)) return false;

  // 2. Cek replay cache (hapus entry expired dulu)
  pruneExpiredTokens();
  const cacheKey = `${userId}:${token}`;
  if (usedTokens.has(cacheKey)) return false;

  // 3. Hitung time-step saat ini
  const currentStep = Math.floor(Date.now() / 1000 / STEP_SECONDS);

  // 4. Cek token dalam window ±WINDOW step
  let isValid = false;
  for (let delta = -WINDOW; delta <= WINDOW; delta++) {
    const expected = generateHotp(secret, currentStep + delta);
    if (expected === token) {
      isValid = true;
      break;
    }
  }

  // 5. Jika valid, catat sebagai sudah digunakan (90 detik TTL)
  if (isValid) {
    usedTokens.set(cacheKey, Date.now() + 90_000);
  }

  return isValid;
}
