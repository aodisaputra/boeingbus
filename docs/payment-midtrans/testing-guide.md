# Panduan Pengujian & Simulasi QRIS Midtrans Sandbox

Dokumen ini adalah panduan praktis bagi pengembang (developer) maupun AI Agent untuk menguji dan mensimulasikan transaksi pembayaran QRIS menggunakan **Midtrans Sandbox Simulator**.

---

## 🔑 Konfigurasi Environment Variable

Tambahkan variabel berikut ke dalam file `.env` di root proyek:

```env
# Konfigurasi Midtrans Sandbox
MIDTRANS_SERVER_KEY="SB-Mid-server-xxxxxxxxxxxxxxxxxxxxxxxx"
MIDTRANS_SIGNATURE_SECRET_KEY="SB-Mid-server-xxxxxxxxxxxxxxxxxxxxxxxx"
MIDTRANS_CLIENT_KEY="SB-Mid-client-xxxxxxxxxxxxxxxxxxxxxxxx"
MIDTRANS_MERCHANT_ID="Gxxxxxxxxxx"
NEXT_PUBLIC_MIDTRANS_CLIENT_KEY="SB-Mid-client-xxxxxxxxxxxxxxxxxxxxxxxx"
MIDTRANS_IS_PRODUCTION="false"
```

> [!NOTE]
> Kredensial di atas diperoleh secara gratis dengan mendaftar di portal [Midtrans Sandbox Dashboard](https://dashboard.sandbox.midtrans.com/).
>
> Sejak 28 Oktober 2026, **Server Key** untuk API dan **Signature Secret Key** untuk webhook adalah key yang berbeda. Server Key harus memiliki permission Core API; Signature Secret Key hanya dipakai untuk verifikasi `signature_key`.

---

## 🌐 Menghubungkan Webhook ke Lingkungan Lokal (Tunneling)

Karena Midtrans Sandbox perlu mengirimkan HTTP POST notifikasi ke server aplikasi lokal Anda (`http://localhost:3000`), Anda memerlukan URL publik menggunakan tunnel seperti **ngrok** atau **localtunnel**:

### 1. Jalankan Tunneling:
```bash
npx ngrok http 3000
```
Output akan memberikan URL HTTPS publik, misalnya:
`https://a1b2-c3d4.ngrok-free.app`

### 2. Atur URL Webhook di Dashboard Midtrans:
1. Masuk ke **Midtrans Sandbox Dashboard** > **Settings** > **Configuration**.
2. Pada kolom **Payment Notification URL**, masukkan:
   `https://a1b2-c3d4.ngrok-free.app/api/payments/midtrans-webhook`
3. Simpan perubahan (*Save*).

---

## 📱 Menggunakan Simulator QRIS Midtrans

Midtrans menyediakan simulator resmi untuk menguji pembayaran QRIS tanpa memerlukan uang nyata:

- **URL Simulator**: [https://simulator.sandbox.midtrans.com/qris/index](https://simulator.sandbox.midtrans.com/qris/index)

### Langkah Simulasi Pembayaran Berhasil:
1. Lakukan pemesanan tiket pada aplikasi BoeingBus di rute `/jadwal/[id]`.
2. Salin kode `qr_string` atau scan gambar QR Code yang muncul di layar pemesanan.
3. Buka halaman **QRIS Simulator** di atas, lalu tempelkan (*paste*) nilai `qr_string`.
4. Klik tombol **"Pay"**.
5. Amati terminal Next.js dan ngrok: Notifikasi webhook akan masuk ke `/api/payments/midtrans-webhook`.
6. Halaman pemesanan di antarmuka pengguna akan otomatis terupdate menjadi **PAID** dan menampilkan e-ticket.

---

## 🧪 Skenario Pengujian yang Wajib Diverifikasi

| Kasus Uji | Tindakan | Hasil yang Diharapkan |
| :--- | :--- | :--- |
| **1. Pembayaran Berhasil** | Bayar via simulator dengan nominal penuh | Booking `PENDING` → `PAID`; kursi **tidak** berkurang lagi karena sudah dikunci di `CONFIRMED` |
| **2. Pembayaran Kadaluarsa** | Biarkan booking melewati `expiredAt` tanpa bayar | `PENDING` → `EXPIRED`; kursi dikembalikan |
| **3. Webhook Ganda (Idempotensi)** | Kirim webhook berulang dengan payload sama | Response `200`; kursi dan tiket tidak terduplikasi |
| **4. Kursi Habis Saat Bayar** | Dua pengguna memesan kursi terakhir bersamaan | Transaksi kedua ditolak; status `CANCELLED` / refund bila dana sudah masuk |
| **5. Check-In Pasca Bayar** | Check-in via kode booking | Status `CHECKED_IN` |
| **6. Verifikasi Staf** | Staf memverifikasi tiket | Status `BOARDING`, `verifiedAt` terisi |
| **7. Midtrans Dinonaktifkan** | Set `NEXT_PUBLIC_ENABLE_MIDTRANS_QRIS=false` | Opsi Midtrans hilang; booking manual tetap berfungsi |
| **8. Booking Manual** | Buat booking manual → operator konfirmasi | `WAITING` → `CONFIRMED`/`PENDING`; kursi berkurang satu kali |
| **9. WAITING Kedaluwarsa** | Biarkan `WAITING` melewati 24 jam | Data booking dihapus permanen |
| **10. Refund Berhasil** | Refund booking Midtrans `PAID` | `REFUND_PROCESSING` → `REFUNDED`; kursi kembali, tiket batal |
| **11. Refund Gagal** | Simulasikan refund API gagal | `REFUND_FAILED`; kursi tetap terkunci; retry tersedia |
| **12. Export CSV** | Pilih tanggal keberangkatan, preview, unduh | Hanya booking `PAID`; CSV rapi di Excel |
