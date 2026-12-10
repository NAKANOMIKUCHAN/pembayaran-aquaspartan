# Panduan Aktivasi Keamanan Maksimal (WAJIB DILAKUKAN DI FIREBASE CONSOLE)

Aplikasi web ini kini sudah menggunakan **Firebase Authentication** (`Email & Password`), pemisahan hak akses server (**Admin vs Pelatih**), sanitasi XSS/CSV, server lokal yang diperketat, dan **Backend Proxy** untuk token WA Gateway.

Agar sistem pertahanan di server aktif 100% (memblokir akses langsung `curl` / DevTools / user Linux ke database), lakukan langkah berikut di **Firebase Console** Anda:

---

## 1. Aktifkan Firebase Authentication (Email/Password)
1. Buka [Firebase Console](https://console.firebase.google.com/) dan pilih project **`pembayaran-aquaspartan`**.
2. Masuk ke menu **Build → Authentication → Sign-in method**.
3. Aktifkan provider **Email/Password** (*Enable*).
4. Di tab **Authentication → Settings → User actions**, bila opsi tersedia, **matikan (uncheck) "Enable create (sign-up)"** agar orang luar tidak bisa mendaftarkan akun sembarangan lewat REST API.
   *(Catatan: Kalaupun dibiarkan aktif, `database.rules.json` tetap menolak UID apa pun yang tidak terdaftar di node `aquaSpartanSecurity/admins` atau `aquaSpartanSecurity/coaches`.)*

---

## 2. Buat Akun Admin Baru & Ganti Password Lama
> **Penting:** Hash password lama pernah ada di kode frontend/GitHub. Segera buat email & **password baru yang panjang dan acak** (minimal 12 karakter kombinasi huruf besar, kecil, angka, simbol) untuk setiap Admin!

1. Di **Authentication → Users → Add user**, tambahkan akun Admin (misalnya email untuk Ghoits, Kak Sambas, Teh Sari, Teh Linda).
2. Salin **User UID** masing-masing Admin dari tabel Users.
3. Buka **Realtime Database → Data**, lalu buat/isi node `aquaSpartanSecurity/admins/{UID}` untuk tiap Admin:
   ```json
   {
     "aquaSpartanSecurity": {
       "admins": {
         "TEMPEL_UID_ADMIN_1": {
           "uid": "TEMPEL_UID_ADMIN_1",
           "email": "ghoits@aquaspartan.club",
           "displayName": "Ghoits",
           "role": "Admin 1",
           "active": true
         }
       }
     }
   }
   ```
   *(Catatan keamanan: Node `aquaSpartanSecurity/admins` dikunci `.write: false` pada Rules, sehingga **tidak ada siapa pun dari web** yang bisa mengangkat dirinya menjadi Admin—hanya pemilik Firebase Console yang bisa menambah/menghapus Admin.)*

---

## 3. Publikasikan Database Rules (`database.rules.json`)
1. Buka **Realtime Database → Rules** di Firebase Console.
2. Salin seluruh isi file [`database.rules.json`](./database.rules.json) lalu tempelkan ke editor Rules.
3. Klik **Publish**.

### Apa yang dijamin oleh Rules ini?
- **Orang luar (`auth == null`) atau akun liar (`signUp` lewat API):** **0% akses** — semua baca/tulis ditolak server Firebase (`Permission denied`).
- **Pelatih (`aquaSpartanSecurity/coaches/{uid}` dengan `active: true`):**
  - **HANYA** bisa membaca nama klub (`clubPublic`), daftar murid tersanitasi tanpa nomor HP/orang tua/nominal (`coachRoster`), dan sesi absensi (`attendance`).
  - **TIDAK BISA** membaca `students` (No. WA wali & tarif), `payments` (keuangan), `settings` (rekening bank), `coachNotifications`, maupun `waGatewayConfig`.
  - **TIDAK BISA** menghapus absensi lama atau memalsukan log login pelatih lain (`coachUid === auth.uid`).
- **Admin (`aquaSpartanSecurity/admins/{uid}` dengan `active: true`):** akses penuh pengelolaan data dan bisa langsung membuat atau mencabut akses akun Pelatih dari tab **Monitor Pelatih**.

---

## 4. Buat Akun Pelatih
Setelah Admin pertama login ke aplikasi web:
- Buka tab **Monitor Pelatih → Kelola Akun Login Pelatih (Firebase Auth)**.
- Tambahkan Nama, No. WA, Email, dan Password awal untuk masing-masing pelatih, **atau** buat user di Firebase Console → Authentication lalu tempel UID-nya di panel tersebut.
- Jika pelatih izin/cuti sementara, klik **Nonaktifkan** — akses database pelatih tersebut langsung terblokir di server Firebase secara real-time.
- Jika pelatih sudah keluar/berhenti, klik **Hapus Akun** — akun dihapus dari daftar pelatih dan seluruh akses login/database pelatih tersebut langsung dicabut otomatis (termasuk sesi yang sedang aktif di perangkat pelatih). *(Catatan: entri email di Firebase Console → Authentication tetap terblokir total oleh Database Rules; Anda hanya perlu menghapusnya di Firebase Console jika suatu saat ingin mendaftarkan ulang email yang persis sama.)*

---

## 5. Amankan Token WA Gateway via Backend Proxy (Opsional jika pakai Kirim Otomatis)
Token API (seperti Fonnte) **tidak lagi disimpan** di browser maupun di Firebase.
- **Opsi A (Cloudflare Worker — gratis & online 24 jam):**
  1. Deploy [`wa-proxy/cloudflare-worker.js`](./wa-proxy/cloudflare-worker.js) ke Cloudflare Workers.
  2. Set Secret/Environment Variable di Cloudflare:
     - `WA_API_TOKEN`: Token Fonnte **baru** (rotate token lama Anda!)
     - `FIREBASE_WEB_API_KEY`: API Key Firebase (`AIzaSy...`)
     - `FIREBASE_DB_URL`: `https://pembayaran-aquaspartan-default-rtdb.asia-southeast1.firebasedatabase.app`
     - `ALLOWED_ORIGINS`: `https://nakanomikuchan.github.io,http://localhost:8080,http://127.0.0.1:8080`
  3. Tempel URL Worker (`https://...workers.dev`) ke tab **Pengaturan → Kirim WA Otomatis (Backend Proxy Aman)**.
- **Opsi B (Server Node.js Lokal/VPS):**
  1. Salin `wa-proxy/.env.example` menjadi `wa-proxy/.env` dan isi variabelnya.
  2. Jalankan `node wa-proxy/node-proxy.js`.

---

## 6. Web & Domain Filtering (CSP Allowlist, Anti-SSRF & Filter Email)
Aplikasi kini dilengkapi lapisan **Web & Domain Filtering** di sisi web, server lokal, dan WA Proxy:
- **CSP Domain Allowlist Ketat** ([index.html](./index.html) & [server.js](./server.js)): koneksi keluar (`connect-src`) dibatasi hanya ke domain Firebase resmi, layanan geocoding/IP resmi, `*.workers.dev`, dan `localhost`/`127.0.0.1` (tidak lagi mengizinkan `https:` bebas). Jika Anda menghosting `wa-proxy` di domain VPS kustom selain `*.workers.dev`, tambahkan domain HTTPS tersebut ke `connect-src` di `index.html` dan `server.js`.
- **Filter URL, Proxy & Anti-SSRF** ([js/web-filter.js](./js/web-filter.js)): memblokir URL dengan kredensial (`user:pass@`), shortener (`bit.ly`, `tinyurl.com`, dll.), IP privat/metadata (`169.254.169.254`, `10.x`, `192.168.x`, `172.16-31.x`), serta tautan Google non-`/maps` (`google.com/url?...`).
- **Filter Domain Email**: pendaftaran akun Pelatih menolak domain email sementara (*disposable email* seperti `yopmail.com`, `mailinator.com`, dll.), punycode (`xn--`), IP literal, dan domain internal (`.local`, `.internal`, `.test`).
- **Proteksi DNS Rebinding & Ekstensi Server** ([server.js](./server.js)): memvalidasi header `Host` dan membatasi ekstensi file yang dapat diakses di `css/`, `js/`, `assets/`.

---

## 7. Amankan Repositori GitHub
- Jika repo ini masih **Public** di GitHub, ubah menjadi **Private** di GitHub → Settings → Danger Zone → Change repository visibility (jika tidak memakai GitHub Pages gratis yang mewajibkan repo public), **atau** buat repo baru yang bersih jika ingin menghapus riwayat commit lama yang sempat berisi hash password terdahulu.
- Untuk menjalankan aplikasi di Windows secara lokal, gunakan [`Buka_Aplikasi.bat`](./Buka_Aplikasi.bat) (otomatis memakai `http://127.0.0.1:8080` agar Firebase Auth berjalan di origin HTTP yang aman).
