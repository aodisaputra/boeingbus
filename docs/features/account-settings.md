# Pengaturan Akun & 2FA

Halaman pengaturan terpusat berada di **`/dasbor/pengaturan`** untuk role
`ADM` dan `OPT`.

`/settings` dan `/dasbor/keamanan` dipertahankan sebagai redirect.

## Fitur
- Ubah `fullName`, email, dan nomor HP/WhatsApp.
- Username dan role ditampilkan sebagai field disabled.
- Ganti password dengan konfirmasi password lama dan dialog konfirmasi.
- Aktifkan/nonaktifkan TOTP 2FA; nonaktifkan memakai dialog konfirmasi lalu OTP.
- Ajukan hapus akun melalui dialog konfirmasi.

## Aturan
- `User.name` adalah username login dan dapat diubah dari halaman ini.
- Username lama tidak dapat dipakai lagi setelah perubahan berhasil.
- Role tidak dapat diubah dari halaman ini.
- `User.fullName` dan email dapat diperbarui sesuai validasi.
- Password baru minimal 8 karakter, mengandung huruf dan angka, berbeda dari password lama, dan harus sama dengan konfirmasi.
- Password lama wajib benar.
- Nomor HP/WhatsApp divalidasi sebagai nomor Indonesia dan disimpan dalam format +62.
- `STAFF` tidak memiliki akses halaman settings; diarahkan ke verifikasi.

## API
- `PATCH /api/settings/profile`
- `POST /api/settings/password`
- Endpoint 2FA: `/api/auth/2fa/*`

## Account Card
Dashboard menampilkan account card di kanan atas:
- Nama/fullName.
- Role.
- Tombol Settings.
- Tombol Logout.

Logout tidak lagi berada di sidebar.
