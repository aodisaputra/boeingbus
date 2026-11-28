# Captcha Cloudflare Turnstile

Dokumen ini menjelaskan integrasi **Cloudflare Turnstile** sebagai lapisan perlindungan pada form publik BoeingBus.

---

## 🎯 Cakupan

Captcha diterapkan pada:

| Form / Aksi | Endpoint |
| :--- | :--- |
| Login (credentials + OTP 2FA) | `/api/auth/[...nextauth]` |
| Signup | `/api/auth/signup` |
| Pembuatan booking | `POST /api/bookings` |
| Self check-in | `POST /api/bookings/check-in`, `POST /api/tickets/check-in` |
| Pelacakan tiket / cek status | `POST /api/bookings/status` |

Pencarian jadwal/kota (`GET`) tidak memakai captcha agar tetap ringan.

---

## 🔑 Konfigurasi

```env
NEXT_PUBLIC_TURNSTILE_SITE_KEY=""
TURNSTILE_SECRET_KEY=""
TURNSTILE_ENABLED="true"
```

- Site Key dipakai widget di browser.
- Secret Key hanya dipakai server.
- `TURNSTILE_ENABLED=false` → captcha dilewati (khusus development/offline).
- Development tanpa secret key → captcha dilewati dengan warning.
- Production tanpa secret key → verifikasi **gagal tertutup** (fail-closed).

---

## 🧩 Komponen

### `components/custom/TurnstileWidget.tsx`

- Memuat script Turnstile resmi sekali.
- Render widget eksplisit.
- Menyediakan callback `onVerify` dan `onExpire`.
- Bisa di-reset melalui prop `resetKey`.
- Menampilkan pesan jika Site Key belum dikonfigurasi.

### `lib/turnstile.ts`

- `verifyTurnstileToken(token, remoteIp)` → verifikasi ke Cloudflare `siteverify`.
- `getRequestIp(req)` → mengambil IP dari header proxy.
- `isTurnstileEnabled()` → cek konfigurasi.

---

## 🎫 Access Token Booking

Captcha bersifat single-use, sedangkan polling status dan check-in dapat terjadi berulang. Karena itu, setelah captcha berhasil:

1. Server membuat **access token** HMAC-SHA256 berisi `bookingCode` + waktu kedaluwarsa.
2. Token berlaku **30 menit**.
3. Token dikirim pada response booking/status.
4. Request berikutnya dapat memakai `accessToken` tanpa captcha baru.

Implementasi: `lib/booking-access.ts`.

Endpoint yang menerima `accessToken`:
- `POST /api/bookings/status`
- `POST /api/bookings/check-in`
- `POST /api/tickets/check-in`

Jika token tidak ada/tidak valid, captcha tetap diwajibkan.

---

## 🔄 Alur Login dengan 2FA

1. User menyelesaikan captcha pada step credentials.
2. `authorize()` memverifikasi captcha sebelum mengecek password.
3. Jika 2FA aktif, server mengembalikan `TOTP_REQUIRED`.
4. UI pindah ke step OTP dan menampilkan widget captcha baru (token lama sudah terpakai).
5. `signIn()` kedua mengirim `totpToken` + `turnstileToken` baru.
6. Jika captcha gagal: `TURNSTILE_REQUIRED` / `TURNSTILE_INVALID`.

---

## 🛡️ Catatan Keamanan

- Secret key tidak boleh dikirim ke client.
- Token captcha tidak disimpan di database.
- Access token ditandatangani `NEXTAUTH_SECRET`; ganti secret jika ingin mencabut semua token.
- Untuk deployment multi-instance, access token tetap valid karena stateless.
- Captcha bukan pengganti rate limiting; pertimbangkan rate limit tambahan di production.
