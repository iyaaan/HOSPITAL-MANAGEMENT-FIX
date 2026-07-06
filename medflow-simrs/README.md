# MedFlow SIMRS (Prototipe Fungsional)

Website Sistem Informasi Manajemen Rumah Sakit — berjalan 100% di browser,
tanpa server/backend. Data pasien disimpan di `localStorage` browser.

## Struktur File
```
medflow-simrs/
├── index.html   # struktur halaman + routing hash (#/dashboard, #/patients, dst)
├── styles.css   # semua custom CSS (card, badge, tombol, dll)
└── app.js       # seluruh logic: data layer, router, dan semua tampilan
```

## Cara Menjalankan
1. Buka folder ini di VS Code.
2. Install extension **Live Server** (opsional tapi disarankan, agar path CDN
   & relative file termuat sempurna).
3. Klik kanan `index.html` → **Open with Live Server**.
   (Atau cukup double-click `index.html` untuk membuka langsung di browser.)

## Akun Demo
| Username | Password    | Peran         |
|----------|-------------|---------------|
| admin    | admin123    | Admin Sistem  |
| dokter   | dokter123   | Dokter        |
| perawat  | perawat123  | Perawat       |

## Fitur
- Landing page marketing
- Login berbasis peran (disimpan di localStorage)
- Dashboard eksekutif: KPI + grafik (Chart.js) dihitung otomatis dari data pasien
- Direktori Pasien: tambah / edit / hapus / cari / filter
- Rekam Medis Elektronik per pasien: ringkasan, tanda vital (bisa diupdate),
  riwayat kunjungan (bisa tambah catatan baru), obat & alergi
- Reset data ke kondisi awal demo (halaman Pengaturan)

## Catatan
Ini prototipe front-end saja (tanpa database/server sungguhan), cocok untuk
demo atau sebagai starting point pengembangan lanjut (misalnya dihubungkan
ke backend Node/Express + database PostgreSQL/MySQL).
