# 🏊 Aqua Spartan Swimming Club — Aplikasi Manajemen Atlet & Pembayaran SPP (v2.0)

Aplikasi resmi manajemen klub renang modern untuk pengelolaan data murid/atlet, pencatatan pembayaran SPP bulanan, presensi sesi latihan kolam renang, pembuatan kuitansi pembayaran resmi, kartu anggota digital atlet dengan QR Code verifikasi, serta otomasi pesan WhatsApp.

---

## 🚀 Cara Menjalankan Aplikasi

Aplikasi ini dapat langsung dibuka dengan sangat mudah tanpa perlu instalasi rumit:

1. **Cara Paling Praktis (Mode Aplikasi Desktop):**
   - Cukup **klik dua kali (double click)** file `Buka_Aplikasi.bat`.
   - Aplikasi akan otomatis terbuka dalam jendela mandiri (*App Mode*) tanpa bilah alamat atau tab browser, tampak seperti aplikasi desktop profesional.
2. **Cara Alternatif:**
   - Klik kanan pada `index.html` lalu pilih **Open with Google Chrome / Microsoft Edge**.
   - Atau melalui terminal jalankan: `npm start`.

---

## ✨ Fitur & Peningkatan Baru Dibandingkan Referensi Sebelumnya

### 1. 📊 Executive Dashboard & Ringkasan Metrik
- **Metrik Utama Real-Time:** Total murid aktif, pemasukan bulan berjalan, jumlah murid yang sudah lunas, dan total murid yang menunggak.
- **Tingkat Kelunasan (Collection Rate):** Bar persentase target pendapatan vs realisasi iuran per bulan.
- **Tabel Cepat Status SPP:** Memantau siapa saja yang belum bayar dengan tombol 1-klik **"Bayar Sekarang"** dan **"Kirim Tagihan WA"**.
- **Navigasi Periode Cepat:** Tombol ganti bulan sebelumnya / bulan berikutnya serta pemilih bulan (*month picker*).

### 2. 🏊 Manajemen Data Murid / Atlet
- Data lengkap: ID Murid (contoh: `AS-001`), Nama Lengkap, Usia & Tanggal Lahir (kalkulasi otomatis), Jenis Kelamin, Orang Tua / Wali, No. WhatsApp, Paket Latihan, Jadwal Latihan, Tarif SPP, Status (Aktif / Cuti / Nonaktif), dan Catatan Khusus/Medis.
- **Pencarian & Filter Cepat:** Cari berdasarkan nama/ID, filter per paket renang, dan filter status aktif.
- **Aksi Cepat:**
  - 🪪 Buka & Unduh Kartu Anggota Digital
  - 💳 Langsung catat pembayaran SPP
  - 📲 Chat WhatsApp orang tua murid
  - ✏️ Edit & 🗑️ Hapus data murid

### 3. 💳 Pembayaran SPP & Invoicing
- Formulir pembayaran cerdas dengan pencarian murid yang otomatis mengisi tarif iuran bulanan.
- Pilihan bulan iuran, tanggal bayar, nominal, dan metode pembayaran (Tunai, Transfer BCA, Mandiri, BRI, QRIS).
- Riwayat transaksi tersusun rapi dengan filter bulan dan metode bayar.
- Tombol cetak kuitansi dan kirim bukti pembayaran via WhatsApp.

### 4. 📅 Modul Presensi & Kehadiran Latihan (Fitur Baru)
- Catat kehadiran murid per tanggal dan sesi latihan (Pagi / Sore / Malam).
- Tombol status kehadiran 1-klik: **Hadir (Hijau)**, **Izin (Kuning)**, **Sakit (Biru)**, dan **Alpa (Merah)**.
- Tombol instan: **"✓ Tandai Semua Hadir"**.
- Rekap statistik kehadiran langsung terlihat di atas kartu presensi.

### 5. 📄 Kuitansi Pembayaran Resmi (Ultra HD & Print Ready)
- Desain kuitansi resmi berstandar klub dengan logo, watermark transparan, rincian pembayaran, kalimat terbilang rupiah, stempel digital LUNAS, dan tanda tangan kasir/petugas.
- **QR Code Keaslian:** Kode QR scannable untuk memverifikasi data transaksi tanpa koneksi internet (*100% offline*).
- **Download Gambar HD:** 1-klik unduh kuitansi beresolusi tinggi (format PNG) siap kirim ke orang tua murid.
- **Cetak Langsung (Print):** Desain rapi khusus printer cetak / PDF.

### 6. 🪪 Kartu Anggota Digital Atlet (Official Member Card)
- Desain kartu anggota premium bernuansa akuatik modern dengan gradasi deep navy, aksen wave cyan, dan badge atletik.
- Menampilkan foto/logo, ID atlet, Nama Lengkap, Kategori/Paket, Jadwal Latihan, dan kontak darurat.
- Dilengkapi QR Code verifikasi atlet.
- Dapat diunduh sebagai gambar HD PNG dengan 1-klik.

### 7. 📲 Otomasi Pesan WhatsApp (WhatsApp Engine)
- **Kirim Pengingat Tagihan SPP:** Teks otomatis yang ramah dan formal, mencantumkan nama murid, periode tagihan, jumlah iuran, dan nomor rekening bank resmi klub (BCA, Mandiri, BRI, QRIS).
- **Kirim Bukti Pembayaran (Kuitansi WA):** Teks konfirmasi pelunasan instan setelah kasir mencatat pembayaran.
- **Chat Langsung:** Hubungi orang tua murid tanpa perlu menyimpan kontak terlebih dahulu.

### 8. 📈 Laporan Keuangan & Pusat Export
- **Grafik Tren Pendapatan 6 Bulan Terakhir:** Visualisasi pendapatan bulanan berbasis HTML5 Canvas.
- **Rincian Pendapatan per Paket:** Mengetahui paket les mana yang paling diminati dan menyumbang iuran terbesar.
- **Export ke Excel (CSV):**
  - Download Rekap SPP Bulanan
  - Download Riwayat Transaksi Pembayaran
  - Download Master Data Murid

### 9. ⚙️ Pengaturan Klub & Keamanan Data (Backup / Restore)
- Kustomisasi profil klub: Nama Klub, Alamat, WhatsApp Admin, dan Nama Petugas.
- Pengaturan nomor rekening bank resmi dan info QRIS.
- Kustomisasi tarif dan nama paket les renang.
- Fitur ganti logo klub kustom serta reset ke logo bawaan.
- **Backup & Restore JSON:** Cadangkan seluruh data aplikasi ke file `.json` di komputer Anda, dan pulihkan kapan saja dengan aman.
- **Penyimpanan Ganda:** Sinkronisasi otomatis ke `localStorage` dan `IndexedDB` sehingga data tidak hilang saat browser ditutup.

---

## 📁 Struktur Berkas

```
Project pembayaran/
├── assets/
│   └── logo.png              # Logo resmi Aqua Spartan
├── css/
│   └── app.css               # Desain antarmuka responsif & tema akuatik
├── js/
│   ├── app.js                # Core state, local storage, utilitas format
│   ├── qrcode.js             # Generator QR Code offline (zero dependency)
│   ├── students.js           # Manajemen data murid & atlet
│   ├── payments.js           # Transaksi & status iuran SPP
│   ├── attendance.js         # Presensi kehadiran sesi latihan
│   ├── reports.js            # Grafik tren & export CSV Excel
│   ├── receipt-card.js       # Generator Kuitansi & Kartu Anggota HD Canvas
│   ├── whatsapp.js           # Template pesan WhatsApp otomatis
│   └── settings.js           # Pengaturan klub, rekening & backup data
├── index.html                # Halaman utama aplikasi terpadu
├── Buka_Aplikasi.bat         # Launcher Windows App Mode
├── package.json              # Konfigurasi npm
└── README.md                 # Dokumentasi panduan lengkap
```
