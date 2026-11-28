# Schedule Auto Generation di Windows dan cPanel

Dokumen ini menjelaskan cara menjalankan pembuatan jadwal otomatis di luar proses Next.js.

## Ringkasan

- Di dalam proses Next.js, `node-cron` berjalan dari `instrumentation.ts`.
- Untuk Windows dan cPanel, gunakan runner standalone:

```bash
npm run schedule:auto
```

Runner memanggil `runAutoScheduleGeneration()` satu kali, mencetak hasil, lalu keluar.

Setelah berhasil membuat jadwal target, jadwal sumber otomatis diubah menjadi
`autoGenerate=false`. Jadwal target tetap `autoGenerate=true` dan menjadi sumber
untuk generasi berikutnya.

## Environment

Untuk memakai cron eksternal, matikan scheduler in-process:

```env
SCHEDULE_AUTO_CRON_ENABLED="false"
```

Jika masih `true`, `node-cron` dan catch-up startup tetap berjalan sehingga jadwal bisa dibuat dua kali.

## Testing di Windows

Dari root proyek:

```powershell
npm run schedule:auto
```

Output contoh:

```text
[schedule-auto] Selesai: { targetDate: '2026-11-17', created: 1, skipped: 0, failed: 0 }
```

Jalankan ulang untuk memastikan idempotensi. Jadwal yang sudah ada akan masuk ke `skipped`.

### Windows Task Scheduler

Action:

```text
Program/script:
cmd.exe

Add arguments:
/c "cd /d E:\ProjectFiles\Software\boeingbus && npm run schedule:auto >> storage\logs\schedule-auto.log 2>&1"
```

Alternatif jika memakai PowerShell, panggil `npm.cmd` agar tidak terblokir execution policy:

```powershell
powershell.exe -NoProfile -Command "Set-Location 'E:\ProjectFiles\Software\boeingbus'; & npm.cmd run schedule:auto >> 'storage\logs\schedule-auto.log' 2>&1"
```

Trigger:

- Daily.
- Pukul `00:00` jika timezone Windows adalah WITA.
- Pukul `16:00` jika timezone Windows adalah UTC.
- Pukul `17:00` jika timezone Windows adalah WIB.
- Aktifkan opsi menjalankan task yang terlewat.

PC harus menyala pada waktu jadwal. Log ditulis ke `storage/logs/schedule-auto.log`.

## cPanel Shared Hosting

Aktifkan `SCHEDULE_AUTO_CRON_ENABLED="false"` di `.env`.

Tambahkan Cron Job:

```cron
0 0 * * * /bin/bash -lc 'cd /home/USER/boeingbus && source /home/USER/nodevenv/boeingbus/20/bin/activate && npm run schedule:auto' >> /home/USER/logs/boeingbus-schedule-auto.log 2>&1
```

Sesuaikan:

- `/home/USER/boeingbus`: lokasi aplikasi.
- `/home/USER/nodevenv/boeingbus/20/bin/activate`: virtualenv Node dari cPanel.
- `20`: versi Node yang dipakai.
- `/home/USER/logs`: pastikan direktori log ada.

Timezone trigger mengikuti timezone server cPanel:

| Timezone server | Jam cron |
| :--- | :--- |
| WITA (UTC+8) | `0 0 * * *` |
| UTC | `0 16 * * *` |
| WIB (UTC+7) | `0 17 * * *` |

Script tetap menghitung tanggal berdasarkan WITA. Yang perlu disamakan adalah waktu trigger agar berjalan tepat pukul 00:00 WITA.

## Verifikasi

1. Jalankan manual `npm run schedule:auto`.
2. Pastikan output `failed: 0`.
3. Cek jadwal target dan snapshot kursi di database.
4. Jalankan ulang dan pastikan `skipped` bertambah.
5. Cek log Task Scheduler atau log cron cPanel.
6. Pastikan tidak ada proses `node-cron` yang aktif bersamaan.
