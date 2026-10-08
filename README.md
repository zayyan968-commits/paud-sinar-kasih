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

## 🚪 Pengaturan Gerbang Pendaftaran Murid (`PENDAFTARAN_AKTIF`)

Fitur formulir pendaftaran murid online (`/daftar`) dan halaman kebijakan privasi (`/privasi`) dikendalikan oleh variabel lingkungan `PENDAFTARAN_AKTIF`.

### Cara Mengaktifkan:
1. Buat atau perbarui file `.env` di root proyek:
   ```env
   PENDAFTARAN_AKTIF=true
   ```
2. Saat aktif:
   - Halaman `/daftar` dan `/privasi` otomatis tersedia di hasil build (`dist/`).
   - Tautan pendaftaran muncul pada satu blok ajakan di halaman Kontak (`/kontak`) dan menu footer.
   - Seluruh halaman tetap berstatus `noindex` selama mode pratinjau.

### Cara Menonaktifkan:
1. Ubah nilai di file `.env` menjadi:
   ```env
   PENDAFTARAN_AKTIF=false
   ```
   *(atau hapus baris tersebut / kosongkan, bawaan sistem adalah `false`)*.
2. Saat nonaktif:
   - Halaman `/daftar` dan `/privasi` **TIDAK ADA** di folder hasil build (`dist/`).
   - Tautan pendaftaran di halaman Kontak dan menu footer disembunyikan secara otomatis.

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
