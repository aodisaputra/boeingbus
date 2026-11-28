# Autentikasi & Hak Akses Berbasis Peran (RBAC)

Dokumen ini menjelaskan implementasi autentikasi, otorisasi, dan Role-Based Access Control (RBAC) pada sistem **BoeingBus**.

---

## 🔐 Sistem Autentikasi (NextAuth.js)

Autentikasi diimplementasikan menggunakan **NextAuth.js v4** dengan strategi **JSON Web Token (JWT)** di `lib/auth.ts`.

### Alur Kerja Login:
1. Pengguna menyelesaikan captcha Cloudflare Turnstile dan memasukkan `username` + `password` pada halaman `/masuk`.
2. Provider `CredentialsProvider` memverifikasi token captcha terlebih dahulu.
3. Provider melakukan pencarian akun pengguna di database berdasarkan field `name`.
4. Verifikasi kata sandi dilakukan secara aman menggunakan algoritma `bcrypt.compare`.
5. Jika valid, sesi JWT dibuat dengan menyertakan payload:
   ```typescript
   {
     id: string;      // UUID pengguna
     name: string;    // Nama pengguna
     role: RoleCode;  // ADM | OPT | STAFF
   }
   ```
6. Token disimpan di cookie HTTP-only yang aman dan dapat diakses baik dari Client Component (`useSession()`) maupun Server Component/Route Handler (`getServerSession(authOptions)`).

### Captcha & 2FA
- Captcha diverifikasi di `authorize()` sebelum pengecekan password.
- Jika 2FA aktif, UI meminta kode OTP dan **token captcha baru** karena token Turnstile bersifat single-use.
- Error khusus: `TURNSTILE_REQUIRED`, `TURNSTILE_INVALID`, `TOTP_REQUIRED`, `TOTP_INVALID`.
- Detail: [captcha-turnstile.md](./captcha-turnstile.md).

---

## 👥 Matriks Hak Akses (RBAC Matrix)

Sistem membedakan akses ke modul dan endpoint berdasarkan 4 tingkatan pengguna:

| Modul / Fitur | Publik (Penumpang) | Staff (`STAFF`) | Operator (`OPT`) | Administrator (`ADM`) |
| :--- | :---: | :---: | :---: | :---: |
| **Pencarian Rute & Jadwal** | ✅ Ya | ✅ Ya | ✅ Ya | ✅ Ya |
| **Reservasi Tiket & Bayar QRIS** | ✅ Ya | ✅ Ya | ✅ Ya | ✅ Ya |
| **Check-in Mandiri** | ✅ Ya | ✅ Ya | ✅ Ya | ✅ Ya |
| **Akses Dashboard Admin** | ❌ Tidak | ❌ Tidak | ✅ Shared modul operasional | ✅ Penuh (Seluruh Sistem) |
| **Kelola Master Bus & Rute** | ❌ Tidak | ❌ Tidak | ✅ Shared semua data | ✅ Seluruh Data |
| **Kelola Jadwal (Schedule)** | ❌ Tidak | ❌ Tidak | ✅ Jadwal Sendiri | ✅ Seluruh Data |
| **Ubah Status Booking Manual** | ❌ Tidak | ❌ Tidak | ✅ Shared semua booking | ✅ Ya |
| **Verifikasi Boarding di Terminal**| ❌ Tidak | ✅ Ya (`/tiket/verifikasi`, hanya jadwal yang ditugaskan) | ❌ Tidak | ❌ Tidak |
| **Activity Log** | ❌ Tidak | ❌ Tidak | ✅ Ya | ✅ Ya |
| **Settings & 2FA** | ❌ Tidak | ❌ Tidak | ✅ Ya (`/dasbor/pengaturan`) | ✅ Ya (`/dasbor/pengaturan`) |
| **Kelola User & Role Akun** | ❌ Tidak | ❌ Tidak | ❌ Tidak | ✅ Ya |
| **Export Laporan Booking (CSV)** | ❌ Tidak | ❌ Tidak | ✅ Shared semua data | ✅ Seluruh Data |
| **Ubah Profil/Password/Nomor HP Sendiri** | ❌ Tidak | ❌ Tidak | ✅ Ya (`/dasbor/pengaturan`) | ✅ Ya (`/dasbor/pengaturan`) |
| **Akses Users & Roles** | ❌ Tidak | ❌ Tidak | ❌ Tidak | ✅ Ya |
| **Data Bus/Schedule/Facility/City/Booking** | ❌ Tidak | ❌ Tidak | ✅ Shared semua data | ✅ Semua |

### Catatan Multi Operator
- Data Bus, Schedules, Facilities, Cities, dan Bookings bersifat **shared**.
- OPT dapat melihat dan mengelola data seluruh operator.
- OPT tidak memiliki akses ke Users dan Roles.
- Username login tetap `User.name`; `User.fullName` hanya nama tampilan.

---

## 🛡️ Aturan Validasi Otorisasi di Sisi Server

### 1. Proteksi Endpoint Operator
Pada endpoint seperti `GET /api/bookings` dan `PUT /api/bookings/[id]`, sistem memeriksa identitas pemilik bus untuk mencegah kebocoran data antar operator:
```typescript
// Hanya menampilkan pesanan pada armada bus milik operator yang sedang login
const whereCondition = {
  schedule: {
    bus: {
    },
  },
};
```

### 2. Proteksi Endpoint Staf Lapangan
Pada endpoint verifikasi (`/api/bookings/verification`), server membatasi akses
khusus role `STAFF` dan memastikan staff ditugaskan pada `ScheduleStaff` untuk
jadwal booking tersebut.

```typescript
if (!session?.user?.id || session?.user?.role !== "STAFF") {
  return unauthorized();
}
const assignment = await prisma.scheduleStaff.findUnique({
  where: {
    scheduleId_staffId: {
      scheduleId: booking.scheduleId,
      staffId: session.user.id,
    },
  },
});
if (!assignment) return forbidden();
```
```typescript
if (!session?.user?.id || session?.user?.role !== "STAFF") {
  return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
}
```

### 3. Proteksi Rute Frontend dengan Proxy (`proxy.ts`)
Pada Next.js 16, fungsi middleware dipasang melalui `proxy.ts`. Untuk menjamin keamanan di tingkat *edge boundary* sebelum halaman atau komponen client sempat dirender:
- **Matcher**: Mengawasi rute `/dasbor` dan seluruh sub-ruternya (`/dasbor/:path*`).
- **Validasi Sesi**: Jika belum login (`token` kosong), pengguna langsung dialihkan ke `/masuk` beserta parameter `callbackUrl`.
- **Pengalihan Role STAFF**: Jika akun staf (`role === "STAFF"`) mencoba membuka dashboard operasional, middleware secara otomatis mengarahkannya ke `/tiket/verifikasi`.
- **Validasi Path Dashboard**: Daftar path dashboard yang valid disimpan di `data/routes.ts`. Path `/dasbor/*` yang tidak terdaftar akan dialihkan ke `/dasbor` untuk pengguna `ADM`/`OPT`.
- **Fallback Path Publik**: URL publik yang tidak cocok dengan route mana pun diarahkan ke `/` melalui `app/not-found.tsx`.
- **Fallback API**: Endpoint `/api/*` yang tidak terdaftar ditangani `app/api/[...notFound]/route.ts` dan tetap mengembalikan `404` JSON, bukan redirect.

### 4. Akses Publik Tanpa Akun (Zero-Barrier Booking)
Penumpang publik **tidak diwajibkan mendaftar akun login** untuk memesan tiket. Akses tiket pelanggan diamankan menggunakan **Kode Booking Unik** (`bookingCode`, misal `BB-592813`) yang hanya dimiliki oleh pembeli dan operator terkait.



## TOTP Onboarding & Reset

- Akun baru hanya dibuat Administrator melalui dashboard.
- Admin memasukkan nama user dan role (`OPT`/`STAFF`), password dibuat otomatis dan hanya ditampilkan sekali.
- Role `ADM` tidak dapat dibuat dari UI/API user management.
- User baru wajib login, mengaktifkan TOTP, dan membuat password baru.
- Setelah aktivasi TOTP berhasil, session login dibuat otomatis dan user langsung masuk `/dasbor`.
- TOTP setup token berlaku 24 jam, disimpan sebagai hash, dan sekali pakai.
- Login hanya memakai TOTP; Email OTP Resend tidak digunakan.
- Admin dapat mereset password dan TOTP user dari halaman Users.
- Reset password berlaku untuk akun terverifikasi maupun belum terverifikasi:
  password diganti dengan password default acak dan `mustChangePassword = true`.
  Sesi JWT lama tidak otomatis dicabut karena `sessionVersion` sudah dihapus.
- Reset TOTP akun terverifikasi hanya mengaktifkan ulang TOTP dengan konfirmasi
  password saat ini; password tidak diubah.
- Akun belum terverifikasi memakai alur TOTP + reset password saat aktivasi.
- Reset TOTP menghapus seluruh sesi aktivasi dan merotasi secret TOTP.
- Menonaktifkan TOTP menghapus secret dan seluruh activation token.
- Setup QR membuat secret baru setiap kali prepare.
- Setelah aktivasi berhasil, session login dibuat otomatis tanpa login ulang.
- Sesi lama tidak dapat dipakai karena `totpEnabled = false` divalidasi pada
  JWT callback.
