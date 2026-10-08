# Website Profil Sekolah — PAUD Sinar Kasih

Website profil resmi untuk **PAUD Sinar Kasih** (Kota Kupang, Nusa Tenggara Timur).  
Proyek ini dibangun sebagai media informasi publik untuk calon orang tua dan masyarakat umum menggunakan arsitektur **Static Site (Astro + Tailwind CSS)** yang ringan, cepat, ramah perangkat seluler (*mobile-first*), dan tanpa dependensi server atau database.

---

## 📌 Status Data Proyek & Pelacakan Metadata

Tampilan website dibuat **bersih dan siap pakai tanpa penanda/badge dummy di dalam kartu maupun halaman konten**. Satu-satunya penanda pratinjau adalah **banner amber "PREVIEW" di bagian paling atas navbar**.

Pelacakan data dummy dilakukan di tingkat metadata pada setiap file JSON di `src/data/` (`_status`: `"dummy" | "sebagian" | "asli"` dan `_catatan`).

Untuk memeriksa status kesiapan seluruh data secara otomatis kapan saja, jalankan:
```bash
npm run cek-dummy
```

* **✅ DATA YANG SUDAH ASLI (TIDAK PERLU DIGANTI)**:
  - Alamat sekolah: **Jalan Cermelek RT007/RW002, Kel. Bakunase, Kec. Kota Raja, Kota Kupang, Nusa Tenggara Timur**.
  - Tautan peta resmi: [Google Maps PAUD Sinar Kasih](https://maps.app.goo.gl/41GcyVgwdxLuJuq67).
  - Email resmi sekolah: **akunk397@gmail.com**.
  - Nomor WhatsApp resmi: **0813-5301-7575** ([Chat Langsung](https://wa.me/6281353017575)).

* **⚠️ DATA LAINNYA: MASIH DUMMY (MENUNGGU WAWANCARA RESMI)**:
  - Profil guru & staf (nama fiktif, kualifikasi).
  - Program kelompok belajar & jam operasional.
  - Visi & misi serta tujuan pembelajaran.
  - Foto dokumentasi kegiatan & fasilitas (menggunakan ilustrasi SVG netral ber-aspect ratio tetap).
  - Nomor telepon kabel/kantor fixed-line & akun media sosial.

---

## 🚀 Cara Menjalankan Proyek Secara Lokal

### Prasyarat:
* **Node.js**: Versi 18 ke atas (direkomendasikan Node.js LTS).
* **npm**: Terinstal bersama Node.js.

### Langkah-langkah:
1. **Clone / Buka Direktori Proyek**:
   ```bash
   cd d:\paud-sinar-kasih
   ```

2. **Install Dependensi** (jika baru pertama kali atau setelah clone):
   ```bash
   npm install
   ```

3. **Jalankan Development Server**:
   ```bash
   npm run dev
   ```
   *Atau jalankan di latar belakang sesuai instruksi server:*
   ```bash
   npx astro dev --background
   ```

4. **Buka di Browser**:
   Akses `http://localhost:4321/` di peramban web Anda.

### Cara Cepat Otomatis (Windows):
Cukup klik dua kali file `start-server.bat` di root proyek. Skrip akan otomatis memeriksa dependensi, menyalakan server di port 4321, dan membuka peramban setelah server siap.
---

## 🚪 Pendaftaran Online & Endpoint Server (`/api/daftar`)

Fitur formulir pendaftaran murid online (`/daftar`), halaman kebijakan privasi (`/privasi`), dan pemrosesan pengiriman email melalui Resend REST API dikelola melalui modul serverless portable (Cloudflare Pages Function) dan variabel lingkungan.

### 1. Cara Mengaktifkan & Menonaktifkan (Dual-Stage Configuration)
> [!IMPORTANT]
> **`PENDAFTARAN_AKTIF` dibaca di DUA tempat berbeda**:
> 1. **Saat Build Statis (Astro SSG)**: Menentukan apakah halaman statis `/daftar` dan `/privasi` serta tautan navigasi digenerate ke folder `dist/`.
> 2. **Saat Runtime Serverless (Cloudflare Pages Functions)**: Menentukan apakah endpoint `POST /api/daftar` melayani permintaan data atau membalas dengan status `404 Not Found`.
>
> **Konsekuensi Deploy**: Saat melakukan deploy di Cloudflare Pages, variabel `PENDAFTARAN_AKTIF` harus diatur pada pengaturan Environment Variables. Mengubah status fitur ini (mengaktifkan atau menonaktifkan) **selalu membutuhkan build ulang (redeploy) situs**, karena halaman statis dan fungsi server bergantung pada nilai ini.

* **Mengaktifkan**:
  Setel `PENDAFTARAN_AKTIF=true` di file `.dev.vars` (saat pengujian emulator lokal) dan di dashboard hosting. Bangun ulang situs (`npm run build`).
* **Menonaktifkan**:
  Setel `PENDAFTARAN_AKTIF=false` (atau kosongkan). Bangun ulang situs (`npm run build`). Halaman pendaftaran tidak akan ada di `dist/` dan endpoint `/api/daftar` membalas 404.

---

### 2. Daftar Variabel Lingkungan & Fungsinya

| Variabel | Tahap Pembacaan | Sifat | Deskripsi & Nilai Bawaan |
| :--- | :--- | :--- | :--- |
| `PENDAFTARAN_AKTIF` | Build & Runtime | Wajib | `"true"` untuk mengaktifkan halaman `/daftar`, `/privasi`, dan endpoint `/api/daftar`. `"false"` untuk menonaktifkan. |
| `MODE_DEMO` | Build Only | Opsional | `"true"` untuk menyematkan peringatan versi uji coba/demo pada halaman dan panel sukses `/daftar`. Bawaan: `"false"`. |
| `EMAIL_PENERIMA` | Runtime Only | Wajib | Alamat email tujuan sekolah yang akan menerima data pendaftaran anak. **Penting:** Pada akun gratis Resend tanpa custom domain, nilai ini **wajib** sama dengan email pemilik akun Resend. |
| `EMAIL_PENGIRIM` | Runtime Only | Opsional | Alamat pengirim email. Nilai bawaan jika kosong: `onboarding@resend.dev`. |
| `EMAIL_API_KEY` | Runtime Only | Rahasia | Kunci otentikasi Resend API (`re_...`). Jangan pernah menuliskan kunci ini di kode atau Git! |
| `EMAIL_API_URL` | Runtime Only | Opsional | URL endpoint REST API Resend. Bawaan: `https://api.resend.com/emails`. Hanya disetel saat pengujian lokal dengan mock server. |

---

### 3. Cara Mengatur di Layanan Hosting (Cloudflare Pages)
1. Buka dashboard Cloudflare Pages: **Workers & Pages** -> Pilih proyek web Anda.
2. Masuk ke tab **Settings** -> **Environment variables**.
3. Tambahkan variabel lingkungan untuk environment **Production** dan **Preview**:
   - `PENDAFTARAN_AKTIF` = `true`
   - `EMAIL_PENERIMA` = `email_pemilik_resend@example.com`
   - `EMAIL_PENGIRIM` = `onboarding@resend.dev`
   - `EMAIL_API_KEY` = `re_xxxxxxxxxxxx` (enkripsi sebagai *Secret*)
4. Simpan perubahan dan lakukan *Retry deployment* / build ulang situs. Rahasia tidak akan pernah bocor ke Git atau pengunjung publik.

---

### 4. Batasan Paket Gratis Resend & Keterbatasan Tanpa Domain Kustom
* **Batas Kuota Gratis**:
  3.000 email per bulan dan 100 email per hari (dapat diverifikasi di halaman resmi [resend.com/pricing](https://resend.com/pricing)).
* **Keterbatasan Tanpa Domain (Mode `onboarding@resend.dev`)**:
  1. **Hanya 1 Penerima**: Resend menolak (status `403 Forbidden`) pengiriman ke alamat mana pun selain email yang dipakai saat mendaftar akun Resend.
  2. **Risiko Masuk Folder Spam**: Pengiriman dari domain bersama (`resend.dev`) memiliki reputasi umum yang berisiko masuk folder spam/junk penerima.
* **Solusi Saat Sekolah Memiliki Domain Sendiri**:
  Daftarkan domain sekolah (contoh: `paudsinarkasih.sch.id`) di menu **Domains** dashboard Resend, tambahkan DNS record (DKIM, SPF, MX) di penyedia domain, lalu ubah `EMAIL_PENGIRIM` menjadi (misal) `pendaftaran@paudsinarkasih.sch.id` dan `EMAIL_PENERIMA` ke alamat email staf sekolah mana pun.

---

### 5. Cara Mengganti Email Penerima
Cukup ubah variabel `EMAIL_PENERIMA` di file lokal `.dev.vars` (saat pengembangan) atau di menu **Environment variables** dashboard hosting Anda. Kode endpoint server secara otomatis membaca variabel tersebut dan **menjamin** bahwa input formulir dari pengunjung tidak pernah bisa memanipulasi penerima email.

---

### 6. Pengujian Otomatis Runtime Cloudflare (`npm run uji-pendaftaran`)
Tersedia skrip pengujian terintegrasi di `scripts/uji-pendaftaran.mjs` yang menjalankan emulator resmi Cloudflare (`npx wrangler pages dev dist`) secara otomatis dan menyalakan mock server Resend lokal (di port 4050):
```bash
npm run uji-pendaftaran
```
Skrip ini menguji 41 kasus secara menyeluruh tanpa membocorkan rahasia:
1. **Aturan Protokol & Keamanan**: HTTP 405 (GET/PUT/DELETE), 415 (Content-Type selain JSON), 413 (> 8 KB), 403 (Origin asing).
2. **Validasi Sisi Server**: 15 kasus validasi (nama anak, tanggal lahir, jenjang terdaftar, nama orang tua, normalisasi WhatsApp 62, email, catatan, checkbox persetujuan).
3. **Anti-Spam & Timing**: Honeypot `situs_web` dan verifikasi rentang waktu pengiriman (< 3 detik atau > 24 jam) mengembalikan `200 { ok: true }` tanpa memanggil server email.
4. **Mock Provider Failure (502)**: Simulasi Resend 403, 429, 500, dan timeout (~10 detik).
5. **Waktu WITA & Privasi (Zero PII)**: Format waktu pengiriman WITA (Asia/Makassar) diverifikasi, dan log emulator dipastikan bersih dari PII atau API key.
6. **Gerbang Nonaktif (404) & Konfigurasi Hilang (500)**: Pengujian saat `PENDAFTARAN_AKTIF=false` dan pengujian saat kunci belum diisi.
7. **Pengujian Nyata ke Resend**: Jika file `.dev.vars` lokal sudah memuat API key asli, skrip otomatis menguji satu kali pengiriman nyata ke email penerima terdaftar.

---

### 7. Pemecahan Masalah Kode Galat (Troubleshooting)

| Kode Galat | Status HTTP | Penyebab & Cara Menangani |
| :--- | :--- | :--- |
| `VALIDASI` | `422 Unprocessable` | Data formulir tidak memenuhi aturan validasi. Periksa teks kesalahan di bawah tiap kolom atau pada kotak ringkasan galat. |
| `GAGAL_KIRIM` | `502 Bad Gateway` | Server Resend menolak atau gagal mengirim email. Cek log server: jika tertulis `resend_403`, artinya penerima bukan email pemilik akun Resend (pada mode tanpa domain). Jika `resend_429`, kuota harian/menit terlampaui. Jika `resend_timeout`, koneksi ke Resend memakan waktu > 10 detik. |
| `KONFIGURASI` | `500 Server Error` | Variabel `EMAIL_API_KEY` atau `EMAIL_PENERIMA` belum diisi di server/hosting. |
| `ORIGIN_DITOLAK` | `403 Forbidden` | Permintaan dikirim dari domain luar / serangan CSRF. Pastikan permintaan berasal dari alamat website yang sama. |
| `METODE_DITOLAK` | `405 Not Allowed` | Permintaan bukan menggunakan metode `POST`. Header `Allow: POST` dikembalikan. |
| `TIPE_MEDIA_DITOLAK`| `415 Unsupported` | Header `Content-Type` bukan `application/json` atau form data. |
| `BADAN_TERLALU_BESAR`| `413 Payload Too Large`| Ukuran badan request melebihi 8 KB (8192 byte). |
| `TIDAK_DITEMUKAN` | `404 Not Found` | Gerbang `PENDAFTARAN_AKTIF` disetel `false` atau tidak aktif. |

---

## 📁 Struktur Folder Proyek

```text
paud-sinar-kasih/
├── public/
│   ├── favicon.svg               <-- Ikon logo website
│   └── placeholders/             <-- Gambar SVG placeholder dummy ultra-ringan
│       ├── placeholder-foto-sekolah.svg
│       ├── placeholder-kepala-sekolah.svg
│       ├── placeholder-foto-guru.svg
│       ├── placeholder-kegiatan.svg
│       └── placeholder-fasilitas.svg
├── src/
│   ├── components/               <-- Komponen Tampilan Reusable
│   │   ├── cards/
│   │   │   ├── GuruCard.astro     <-- Kartu profil guru & staf
│   │   │   ├── ProgramCard.astro  <-- Kartu jenjang kelompok belajar
│   │   │   └── GaleriCard.astro   <-- Kartu foto dokumentasi
│   │   ├── common/
│   │   │   ├── SectionHeading.astro <-- Judul & subjudul seksi konsisten
│   │   │   └── GaleriGrid.astro     <-- Grid galeri foto adaptif
│   │   └── layout/
│   │       ├── Navbar.astro       <-- Navigasi responsif + banner preview
│   │       └── Footer.astro       <-- Footer profil, sosmed, & WhatsApp
│   ├── data/                     <-- PUSAT DATA DUMMY (CUKUP EDIT DI SINI)
│   │   ├── dummy-sekolah.json    <-- Profil umum, legalitas, sambutan, fasilitas
│   │   ├── dummy-visi-misi.json  <-- Visi, misi, & tujuan pembelajaran
│   │   ├── dummy-program.json    <-- Kelompok belajar & aktivitas tematik
│   │   ├── dummy-guru.json       <-- Daftar guru, jabatan, pendidikan
│   │   ├── dummy-galeri.json     <-- Foto dokumentasi & kategori
│   │   └── dummy-kontak.json     <-- Alamat Kupang, telepon, WA, jam buka
│   ├── layouts/
│   │   └── Layout.astro          <-- Template induk pembungkus halaman (SEO, font)
│   ├── pages/                    <-- Routing Halaman Website
│   │   ├── index.astro           <-- Beranda (Hero, Sambutan, Highlight, CTA)
│   │   ├── profil.astro          <-- Profil Sekolah, Sejarah, Legalitas, Fasilitas
│   │   ├── visi-misi.astro       <-- Visi, Misi & Tujuan Belajar
│   │   ├── program.astro         <-- Program Kelompok Belajar & Unggulan
│   │   ├── guru.astro            <-- Guru & Tenaga Pendidik
│   │   ├── galeri.astro          <-- Galeri Foto Kegiatan & Fasilitas
│   │   └── kontak.astro          <-- Alamat, Peta Maps, Kontak, & Form Pesan
│   └── styles/
│       └── global.css            <-- Konfigurasi Tailwind CSS v4 & Font
├── scripts/
│   └── cek-dummy.mjs             <-- Script audit status kesiapan data asli
├── astro.config.mjs              <-- Konfigurasi build Astro
├── package.json                  <-- Dependensi & script proyek
```

---

## 📝 Panduan Mengganti Data Dummy ke Data Asli (Hasil Wawancara)

Ketika Anda telah selesai melakukan wawancara resmi dengan pihak PAUD Sinar Kasih, Anda **TIDAK PERLU mengedit kode layout atau komponen `.astro`**.  
Cukup buka dan perbarui file data JSON di folder `src/data/`:

| File Data | Bagian yang Perlu Diganti | Keterangan Data Asli |
| :--- | :--- | :--- |
| **`src/data/dummy-sekolah.json`** | `npsn`<br>`akreditasi`<br>`tahunBerdiri`<br>`slogan`<br>`deskripsiSingkat`<br>`sambutanKepalaSekolah`<br>`keunggulan`<br>`fasilitas` | Masukkan nomor NPSN asli, akreditasi resmi, nama asli Kepala Sekolah beserta kutipan sambutannya, poin keunggulan sekolah, dan daftar fasilitas yang ada di lokasi. |
| **`src/data/dummy-visi-misi.json`** | `visi`<br>`misi`<br>`tujuan` | Salin teks Visi, butir-butir Misi, dan Tujuan Pembelajaran sesuai dokumen KTSP / Kurikulum resmi sekolah. |
| **`src/data/dummy-program.json`** | `kelompokBelajar`<br>`kegiatanUnggulan` | Sesuaikan nama kelompok kelas (misal: KB, TK-A, TK-B), rentang usia penerimaan, jadwal jam masuk/pulang (WITA), dan kegiatan ekstrakurikuler/pembiasaan asli. |
| **`src/data/dummy-guru.json`** | `daftarGuru` | Ganti nama guru fiktif dengan nama lengkap beserta gelar pendidik, jabatan/wali kelas yang diampu, riwayat pendidikan terakhir, dan lama pengalaman mengajar. |
| **`src/data/dummy-galeri.json`** | `foto` | Perbarui judul foto, kategori, dan deskripsi momen kegiatan siswa. |
| **`src/data/dummy-kontak.json`** | `kontak.telepon`<br>`jamOperasional`<br>`sosialMedia`<br><br>*(Catatan: Bagian `alamat`, `peta`, `email`, dan `whatsapp` **SUDAH ASLI**, tidak perlu diganti)* | Masukkan nomor telepon kabel kantor sekolah (jika ada), jam buka layanan operasional sekolah (WITA), dan tautan akun medsos sekolah resmi. |

### Mengganti Foto Placeholder dengan Foto Asli:
1. Siapkan foto asli sekolah, guru, dan kegiatan (direkomendasikan dalam format `.webp` atau `.jpg` yang sudah dikompresi agar ukuran di bawah 200 KB per foto).
2. Simpan foto-foto tersebut di dalam folder `public/images/`.
3. Buka file data JSON terkait (misal `dummy-guru.json` atau `dummy-galeri.json`), lalu ubah nilai atribut `"foto"` atau `"gambar"` dari:
   ```json
   "foto": "/placeholders/placeholder-foto-guru.svg"
   ```
   menjadi:
   ```json
   "foto": "/images/foto-guru-bu-maria.webp"
   ```

### Memperbarui Metadata Status & Menghapus Banner Preview:
1. Setelah memperbarui suatu file data dengan data asli, ubah kolom metadata pada file JSON tersebut:
   ```json
   "_status": "asli",
   "_catatan": "Data telah diverifikasi dari hasil wawancara resmi pihak sekolah."
   ```
2. Jalankan audit status dengan:
   ```bash
   npm run cek-dummy
   ```
3. Ketika seluruh file (6 dari 6) telah berstatus `"asli"`, lakukan **langkah wajib rilis** di bawah.

### ⛔ Langkah WAJIB Sebelum Rilis (Saat Data Sudah Asli)
Selama pratinjau, situs sengaja **disembunyikan dari mesin pencari** dan diberi banner PREVIEW. Kedua penanda ini **harus dicabut bersamaan** saat rilis, jika tidak, situs tidak akan muncul di Google:

1. **Cabut `noindex`**: buka [src/layouts/Layout.astro](file:///d:/paud-sinar-kasih/src/layouts/Layout.astro) dan ubah konstanta:
   ```ts
   const MODE_PRATINJAU = true;   // ← ubah menjadi false
   ```
   Konstanta ini mengendalikan tag `<meta name="robots" content="noindex, nofollow">` di semua halaman.
2. **Hapus banner PREVIEW**: buka [src/components/layout/Navbar.astro](file:///d:/paud-sinar-kasih/src/components/layout/Navbar.astro) dan hapus blok banner penanda pratinjau di bagian atas:
   ```html
   <!-- Top Banner Penanda Pratinjau (Tidak Menempel saat Scroll) -->
   <div class="bg-amber-500 text-white text-small py-1.5 px-4 text-center font-medium tracking-wide">
     ...
   </div>
   ```
3. Jalankan `npm run build`, lalu pastikan tag `noindex` sudah tidak ada:
   ```bash
   npx astro build && findstr /s /m "noindex" dist\*.html
   ```
   Perintah `findstr` di atas **tidak boleh** menampilkan file apa pun.

---

## 🌐 Cara Build & Deploy Gratis

Karena website ini berjenis **Pure Static Site (HTML & CSS murni)** tanpa database, website ini dapat di-hosting secara gratis selamanya dengan performa maksimal di platform modern seperti Vercel, Netlify, atau GitHub Pages.

### 1. Build Produksi Lokal
Untuk menguji hasil kompilasi statis sebelum di-upload:
```bash
npm run build
```
Hasil build akan tersimpan di dalam folder `dist/` (berukuran sangat ringan, hanya ~190 KB untuk seluruh halaman).

Untuk melihat pratinjau hasil build secara lokal:
```bash
npm run preview
```

---

## 🚀 Panduan Deploy Demo (Cloudflare Pages)

Untuk meluncurkan versi demo publik ke Cloudflare Pages secara aman tanpa membocorkan rahasia atau data palsu, gunakan langkah-langkah berikut:

### 1. Karakteristik & Pemisahan Lingkungan (Build vs. Runtime)
> [!IMPORTANT]
> **Pahami pembacaan variabel lingkungan:**
> * **Dibaca saat Build Statis (`npm run build`)**:
>   - `PENDAFTARAN_AKTIF=true` (menentukan halaman `/daftar` dan `/privasi` digenerate ke HTML).
>   - `MODE_DEMO=true` (menyematkan peringatan *"Versi demo: formulir ini hanya untuk uji coba..."* di atas formulir dan panel sukses).
> * **Dibaca saat Runtime Fungsi Server (`Cloudflare Pages Functions`)**:
>   - `PENDAFTARAN_AKTIF` (menentukan apakah endpoint `POST /api/daftar` melayani request atau membalas 404).
>   - `EMAIL_PENERIMA`, `EMAIL_PENGIRIM`, `EMAIL_API_KEY` (kredensial otentikasi Resend untuk pengiriman email notifikasi).

### 2. Menjalankan Skrip Otomasi Deploy Demo
Tersedia skrip PowerShell mandiri tanpa dependensi tambahan di `scripts/deploy-demo.ps1`. Skrip ini:
1. Memeriksa kebersihan status Git (memperingatkan jika ada file yang belum di-commit).
2. Menyetel `PENDAFTARAN_AKTIF=true` dan `MODE_DEMO=true` khusus selama proses build Astro, lalu mengembalikan nilai aslinya.
3. Memindai seluruh folder `dist/` sebelum diunggah: jika ada pola API key Resend (`re_...`), file `.env`/`.dev.vars`, atau kata `simulasi`, proses langsung dibatalkan demi keamanan tanpa menampilkan atau menyimpan kunci rahasia.
4. Meminta konfirmasi interaktif sebelum mengeksekusi `npx wrangler pages deploy dist`.

**Cara Menjalankan (di PowerShell):**
```powershell
# Jalankan dengan nama proyek bawaan (paud-sinar-kasih):
.\scripts\deploy-demo.ps1

# Atau tentukan nama proyek Cloudflare Pages spesifik:
.\scripts\deploy-demo.ps1 -ProjectName "paud-sinar-kasih-demo"
```

### 3. Cara Mengisi Kredensial / Rahasia di Cloudflare Pages
Kunci API Resend dan alamat email penerima **TIDAK PERNAH** dimasukkan ke kode sumber Git. Masukkan melalui dashboard Cloudflare Pages:
1. Buka dashboard Cloudflare: [dash.cloudflare.com](https://dash.cloudflare.com).
2. Masuk ke menu **Compute (Workers) & Pages** -> Pilih nama proyek Anda (misal `paud-sinar-kasih`).
3. Buka tab **Settings** -> **Environment variables**.
4. Tambahkan variabel lingkungan berikut untuk environment **Production** dan **Preview**:
   * `PENDAFTARAN_AKTIF` = `true`
   * `EMAIL_PENERIMA` = `akunk397@gmail.com` *(wajib email pemilik akun Resend pada paket gratis tanpa domain)*
   * `EMAIL_PENGIRIM` = `onboarding@resend.dev`
   * `EMAIL_API_KEY` = `re_xxxxxxxxxxxx` *(pilih tipe **Secret / Encrypt** agar nilainya terenkripsi)*
5. Simpan pengaturan.

### 4. Cara Mematikan Versi Demo
Jika masa uji coba demo telah selesai, ada 2 cara untuk mematikannya:
* **Cara A (Menonaktifkan Pendaftaran)**:
  Deploy ulang situs dengan `PENDAFTARAN_AKTIF=false` dan hapus variabel di dashboard Cloudflare. Halaman pendaftaran akan hilang dan endpoint membalas status 404.
* **Cara B (Menghapus Proyek Penuh)**:
  Buka dashboard Cloudflare Pages -> Proyek Anda -> **Settings** -> Gulir ke paling bawah (**Manage Project**) -> Klik **Delete Project**. Seluruh situs demo dan fungsinya akan langsung dinonaktifkan dari internet.

---

### 2. Panduan Deploy ke Vercel (Sangat Direkomendasikan / Paling Mudah)
1. Buat repository baru di GitHub (misal: `paud-sinar-kasih`) lalu push kode proyek ini ke GitHub:
   ```bash
   git init
   git add .
   git commit -m "feat: rilis website profil paud sinar kasih versi demo dummy"
   git branch -M main
   git remote add origin https://github.com/USERNAME/paud-sinar-kasih.git
   git push -u origin main
   ```
2. Buka [vercel.com](https://vercel.com) dan login menggunakan akun GitHub Anda.
3. Klik tombol **"Add New..."** -> **"Project"**.
4. Pilih repository `paud-sinar-kasih` dari daftar, lalu klik **"Import"**.
5. Vercel akan otomatis mendeteksi framework sebagai **Astro** (Build Command: `astro build`, Output Directory: `dist`).
6. Klik tombol **"Deploy"**.
7. Dalam ~30 detik, website Anda sudah aktif online di internet dengan domain gratis (contoh: `paud-sinar-kasih.vercel.app`).

---

### 3. Panduan Deploy ke Netlify
1. Buka [netlify.com](https://netlify.com) dan login dengan akun GitHub.
2. Klik **"Add new site"** -> **"Import an existing project"**.
3. Pilih penyedia Git (GitHub) dan pilih repositori `paud-sinar-kasih`.
4. Konfigurasi build otomatis terisi:
   - **Build command**: `npm run build`
   - **Publish directory**: `dist`
5. Klik **"Deploy site"**.

---

## 🔒 Keamanan & Kebersihan Kode
* **Tanpa Kredensial Sensitif**: Tidak ada API key, token rahasia, maupun password yang tertulis di kode sumber.
* **Tanpa Backend / Database**: Aman dari celah injeksi database (SQLi, NoSQLi) maupun kebocoran data pengguna.
* **Zero Client Vulnerability**: Form kontak beroperasi secara murni pada sisi klien melalui antarmuka statis / protokol `mailto:`.

---

© Proyek Magang Mahasiswa Ilmu Komputer — PAUD Sinar Kasih (Kota Kupang, NTT).
