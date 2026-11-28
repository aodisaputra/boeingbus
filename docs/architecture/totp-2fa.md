# Autentikasi TOTP 2FA — Dokumentasi Teknis

Dokumen ini menjelaskan implementasi **Time-Based One-Time Password (TOTP)** sebagai lapisan autentikasi dua faktor (2FA) pada sistem **BoeingBus**.

---

## 📋 Ringkasan Fitur

| Aspek | Detail |
|---|---|
| **Implementasi** | Custom TOTP (RFC 6238) dengan Node.js `crypto` |
| **Algoritma** | HMAC-SHA1, 6 digit, window 30 detik |
| **Kompatibel** | Google Authenticator, Microsoft Authenticator, Authy |
| **Proteksi Replay** | In-memory used-token cache (TTL 90 detik) |
| **Toleransi clock skew** | ±1 step (±30 detik) |
| **Scope** | Hanya akun internal (ADM, OPT, STAFF) — bukan penumpang publik |

---

## 🔄 Alur Login dengan 2FA

```mermaid
sequenceDiagram
    participant C as LoginForm (Client)
    participant N as NextAuth /api/auth/...
    participant DB as Database

    C->>N: signIn({ username, password })
    N->>DB: findUnique({ name: username })
    DB-->>N: User + totpEnabled
    
    alt 2FA tidak aktif
        N-->>C: ✅ Session dibuat
    else 2FA aktif, token tidak disertakan
        N-->>C: ❌ error: "TOTP_REQUIRED"
        C->>C: Tampilkan OTP input step
        C->>N: signIn({ username, password, totpToken })
        N->>N: verifyTotpToken(secret, token, userId)
        alt Token valid & belum pernah digunakan
            N-->>C: ✅ Session dibuat
        else Token invalid atau sudah digunakan
            N-->>C: ❌ error: "TOTP_INVALID"
        end
    end
```

---

## 🗂️ File yang Diubah / Ditambahkan

### Baru
| File | Deskripsi |
|---|---|
| `lib/totp.ts` | Core TOTP utilities: `generateTotpSecret`, `buildTotpUri`, `verifyTotpToken` |
| `app/api/auth/2fa/setup/route.ts` | `POST` — Generate secret + QR code untuk setup |
| `app/api/auth/2fa/verify/route.ts` | `POST` — Konfirmasi OTP untuk mengaktifkan 2FA |
| `app/api/auth/2fa/disable/route.ts` | `POST` — Nonaktifkan 2FA dengan konfirmasi OTP |
| `app/api/auth/2fa/status/route.ts` | `GET` — Cek status 2FA aktif/nonaktif |
| `components/custom/TwoFactorSettings.tsx` | UI panel pengaturan 2FA di dashboard |
| `app/dasbor/keamanan/page.tsx` | Halaman `/dasbor/keamanan` |

### Dimodifikasi
| File | Perubahan |
|---|---|
| `prisma/schema.prisma` | Tambah `totpSecret String? @db.Text` dan `totpEnabled Boolean @default(false)` ke model `User` |
| `lib/auth.ts` | Intercept TOTP verification di `authorize()` sebelum session dibuat |
| `components/custom/LoginForm.tsx` | Alur dua-langkah: credentials → OTP step dengan animasi |
| `components/index.ts` | Export `TwoFactorSettings` |
| `data/data.ts` | Tambah item sidebar "Keamanan & 2FA" |

---

## 🔐 Detail Keamanan

### 1. Proteksi Replay Attack
Token TOTP yang telah berhasil diverifikasi disimpan dalam `Map<string, number>` in-memory:
```typescript
const usedTokens = new Map<`${userId}:${token}`, expiryTimestamp>();
```
- Entry otomatis dihapus setelah 90 detik (3 × window TOTP).
- Setiap request baru terhadap token yang sama langsung ditolak.
- **Catatan**: Cache bersifat in-memory. Untuk deployment multi-instance, ganti dengan Redis TTL store.

### 2. Validasi Server-Side Only
- Secret TOTP **tidak pernah dikirim ke client** setelah setup selesai.
- Semua verifikasi token terjadi di server dalam `lib/auth.ts` → `authorize()`.
- QR code dirender sebagai base64 data URL di server dan dikembalikan sekali saat setup.

### 3. Keamanan Session
- Session JWT hanya dibuat **setelah** semua verifikasi berhasil.
- Error `"TOTP_REQUIRED"` tidak membuat session — client hanya tahu bahwa 2FA diperlukan.
- Error `"TOTP_INVALID"` juga tidak membuat session.

### 4. Konfirmasi Sebelum Nonaktif
- Menonaktifkan 2FA memerlukan kode OTP saat ini sebagai konfirmasi.
- Secret dihapus dari database saat 2FA dinonaktifkan.

---

## 🧪 Cara Setup 2FA (User Flow)

1. Login ke dashboard (`/dasbor`).
2. Buka **Sidebar → Akun → Keamanan & 2FA**.
3. Klik **"Aktifkan"** → QR code dan secret key tampil.
4. Buka **Google Authenticator** → **+** → **Scan QR Code**.
5. Masukkan kode 6 digit yang muncul di aplikasi.
6. Klik **"Aktifkan 2FA"** → 2FA aktif dan session login langsung dibuat, lalu diarahkan ke `/dasbor`.

Setiap kali halaman setup disiapkan, secret baru dibuat dan QR sebelumnya tidak lagi valid.

### Login berikutnya dengan 2FA aktif:
1. Masukkan username + password → sistem mendeteksi 2FA aktif.
2. Halaman beralih ke step OTP secara otomatis (animasi smooth).
3. Buka aplikasi authenticator → masukkan kode 6 digit.
4. Klik **"Verifikasi & Masuk"** → session dibuat ✅.

---

## ⚠️ Catatan Produksi

> [!WARNING]
> **Used-token cache bersifat in-memory.** Jika aplikasi berjalan di beberapa instance (cluster/Kubernetes), pindahkan cache ke Redis menggunakan `ioredis` atau `@upstash/redis` agar proteksi replay tetap efektif lintas instance.

> [!NOTE]
> Secret TOTP disimpan terenkripsi menggunakan AES-256-GCM dengan key acak 32 byte dari environment variable `TOTP_ENCRYPTION_KEY`.


## TOTP Onboarding

User yang belum terverifikasi atau belum mengaktifkan TOTP wajib menyelesaikan
onboarding TOTP sebelum mendapatkan session login. Onboarding mencakup scan QR,
verifikasi kode TOTP, dan pembuatan password baru. Setelah aktivasi berhasil,
sistem membuat session otomatis dan langsung mengarahkan user ke `/dasbor`.
Email OTP tidak digunakan.
