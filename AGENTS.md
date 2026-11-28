# AGENTS.md

Panduan singkat untuk developer dan AI Agent yang bekerja pada **BoeingBus**.

## Proyek

BoeingBus adalah aplikasi pemesanan tiket bus antarkota berbasis Next.js App Router, React, Prisma, MySQL/MariaDB, NextAuth, Cloudflare Turnstile, dan Midtrans QRIS.

Dokumentasi utama: `docs/README.md`.

## Perintah Utama

```bash
npm run dev
npm run build
```

Migrasi data status:

```bash
npm run migrate:status-v2
```

## Standar Verifikasi

Verifikasi rutin **cukup**:

1. `npm run build`
2. Smoke test pada fitur yang berubah.

**Jangan menjalankan linting atau typecheck terpisah kecuali diminta eksplisit.**

`next build` sudah menjalankan pemeriksaan TypeScript.

Jika build gagal karena artefak `.next` korup:

```bash
rm -rf .next
npm run build
```

Detail smoke test: `docs/development/verification.md`.

## Area Kritis

- State machine booking: `WAITING → CONFIRMED → PENDING → PAID → CHECKED_IN → BOARDING → COMPLETED`, plus `CANCELLED`, `EXPIRED`, `REFUND_*`.
- Kunci/pengembalian kursi menggunakan `seatsReserved`.
- Refund hanya untuk pembayaran Midtrans (`paymentProvider = "MIDTRANS"`).
- Captcha Turnstile pada form publik.
- Export CSV hanya booking `PAID`.

## Prinsip Perubahan

- Pertahankan alur pembayaran dan kursi yang sudah ada.
- Jangan menghapus data/auth/validasi tanpa instruksi eksplisit.
- Perbarui dokumentasi jika perilaku pengguna berubah.
- Jangan commit rahasia/kredensial.
