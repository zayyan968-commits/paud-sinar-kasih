# Website Profil Sekolah — PAUD Sinar Kasih

Website profil resmi untuk **PAUD Sinar Kasih** (Kota Kupang, Nusa Tenggara Timur).  
Proyek ini dibangun sebagai media informasi publik untuk calon orang tua dan masyarakat umum menggunakan arsitektur **Static Site (Astro + Tailwind CSS)** yang ringan, cepat, ramah perangkat seluler (*mobile-first*), dan tanpa dependensi server atau database.

---

## 📌 Status Data Proyek & Pelacakan Metadata

Tampilan website dibuat **bersih tanpa penanda/badge dummy di tampilan halaman**. Seluruh data yang belum lengkap ditampilkan sebagai *"Sedang dilengkapi"* pada tabel/daftar atau keadaan kosong yang bersih (Guru & Galeri).

Pelacakan data dilakukan di tingkat metadata pada setiap file JSON di `src/data/` (`_status`: `"sebagian" | "asli"` dan `_catatan`).

Untuk memeriksa status kesiapan seluruh data dan kesiapan rilis secara otomatis kapan saja, jalankan:
```bash
npm run cek-dummy
```

* **✅ DATA DARI SEKOLAH YANG SUDAH DITERAPKAN**:
  - Nama Satuan Pendidikan: **PAUD Sinar Kasih** (di bawah naungan **GMIT**).
  - Kepala Sekolah: **Renier More Lenda, S.Pd.**
  - NPSN: **69888219** | Akreditasi: **B (Tahun 2025)** | Tahun Berdiri: **2006**.
  - Moto: **"Melayani dengan Kasih, Meneladani Kristus"** (Ayat pendamping: **Markus 10:45**).
  - Sejarah singkat lembaga & 3 keunggulan kurikulum.
  - Alamat sekolah: **Jalan Cermelek RT007/RW002, Kel. Bakunase, Kec. Kota Raja, Kota Kupang, Nusa Tenggara Timur (85215)**.
  - Titik lokasi: [Google Maps PAUD Sinar Kasih](https://maps.app.goo.gl/41GcyVgwdxLuJuq67).
  - Email sekolah: **kbsinarkasih683@gmail.com**.
  - Nomor WhatsApp resmi (tampilan): **0813-3854-7525**.
  - Program kelompok belajar: **KB Sinar Kasih** (Usia 3 - 6 tahun, Senin - Jumat pukul 08.00 - 11.00 WITA), 6 kegiatan rutin, dan 2 kegiatan tahunan.
  - Fasilitas sekolah: 5 fasilitas (Ruang kelas: 2 ruang, Arena bermain luar ruang, APE, Pojok baca, Toilet anak).

* **⏳ DATA YANG MENYUSUL / SEDANG DILENGKAPI**:
  - Profil guru & staf pendidik (kunci `daftarGuru` dikosongkan menunggu data resmi).
  - Dokumentasi foto asli kegiatan & fasilitas (menunggu pengumpulan foto asli dan izin wali murid).
  - Konfirmasi persetujuan resmi sambutan kepala sekolah.
  - Peninjauan draf kebijakan privasi oleh pihak sekolah.

---

## 📱 Pengaturan Tujuan Sementara (WhatsApp)

Untuk keperluan pengujian alur pendaftaran dan konsultasi sebelum website diluncurkan resmi, tersedia fitur **Tujuan Sementara** WhatsApp:

* **Fungsi**: Seluruh tombol dan tautan `wa.me` di website (hero, footer, halaman kontak, tombol mengambang, serta panel konfirmasi pendaftaran) dapat diarahkan sementara ke nomor penguji/pengembang agar pesan pengujian tidak langsung masuk ke nomor kepala sekolah.
* **Tampilan di Website**: Nomor yang ditampilkan kepada pengunjung situs **selalu nomor resmi kepala sekolah (`0813-3854-7525`)**.
* **Cara Mengatur**:
  Setel variabel `WHATSAPP_TUJUAN_SEMENTARA` (format internasional `62...`) di file `.env` lokal Anda:
  ```env
  WHATSAPP_TUJUAN_SEMENTARA=62xxxxxxxxxxx
  ```
  File `.env` diabaikan oleh Git (*git-ignored*) sehingga nomor tujuan sementara tidak akan pernah tersimpan di repositori Git.
* **PENTING Sebelum Rilis**:
  Variabel ini **wajib dikosongkan atau dihapus** sebelum peluncuran resmi. Ketika variabel ini tidak ada atau kosong, semua tautan otomatis mengarah ke nomor resmi kepala sekolah (`6281338547525`).

---

## ✅ Checklist Rilis Resmi

Sebelum situs dipublikasikan secara resmi ke publik dan diindeks oleh mesin pencari, selesaikan butir-butir checklist berikut:

1. [ ] **Hapus Tujuan Sementara WhatsApp**: Kosongkan atau hapus `WHATSAPP_TUJUAN_SEMENTARA` di file `.env` lokal dan pengaturan hosting agar semua tautan mengarah langsung ke kepala sekolah (`6281338547525`).
2. [ ] **Samakan Email Penerima**: Pastikan variabel `EMAIL_PENERIMA` di dashboard hosting (Cloudflare Pages) telah diganti ke email resmi sekolah (`kbsinarkasih683@gmail.com`). Variabel ini digunakan bersama oleh formulir Pendaftaran (`/api/daftar`) dan formulir Kontak (`/api/kontak`).
3. [ ] **Persetujuan Sambutan Kepala Sekolah**: Konfirmasikan teks sambutan kepada Ibu Renier More Lenda, S.Pd.
4. [ ] **Peninjauan Kebijakan Privasi**: Pastikan draf kebijakan privasi telah dibaca dan disetujui oleh manajemen sekolah.
5. [ ] **Lengkapi Data Guru & Foto Dokumentasi**: Isi daftar pendidik di `dummy-guru.json` dan tambahkan foto asli di `dummy-galeri.json` setelah memperoleh izin dari orang tua murid.
6. [ ] **Cabut Proteksi Noindex**:
   - Di `src/layouts/Layout.astro`: ubah `const MODE_PRATINJAU = true;` menjadi `false;`.
   - Di `public/_headers`: hapus baris `X-Robots-Tag: noindex, nofollow`.
   - Lakukan build ulang produksi (`npm run build`).

---

## 🚀 Cara Menjalankan Proyek Secara Lokal

### Prasyarat:
* **Node.js**: Versi 22 ke atas (didukung penuh di Windows).
* **npm**: Terinstal bersama Node.js.

### Langkah-langkah:
1. **Buka Direktori Proyek**:
   ```bash
   cd d:\paud-sinar-kasih
   ```

2. **Install Dependensi** (jika baru pertama kali):
   ```bash
   npm install
   ```

3. **Jalankan Development Server**:
   ```bash
   npm run dev
   ```

4. **Buka di Browser**:
   Akses `http://localhost:4321/` di peramban web Anda.

---

## 🚪 Pendaftaran Online & Endpoint Server (`/api/daftar`)

Fitur formulir pendaftaran murid online (`/daftar`), halaman kebijakan privasi (`/privasi`), dan pemrosesan pengiriman email melalui Resend REST API dikelola melalui modul serverless portable (Cloudflare Pages Function).

### 1. Cara Mengaktifkan & Menonaktifkan (Dual-Stage Configuration)
> [!IMPORTANT]
> **`PENDAFTARAN_AKTIF` dibaca di DUA tempat berbeda**:
> 1. **Saat Build Statis (Astro SSG)**: Menentukan apakah halaman statis `/daftar` dan `/privasi` serta tautan navigasi digenerate ke folder `dist/`.
> 2. **Saat Runtime Serverless (Cloudflare Pages Functions)**: Menentukan apakah endpoint `POST /api/daftar` melayani permintaan data atau membalas dengan status `404 Not Found`.

* **Mengaktifkan**:
  Setel `PENDAFTARAN_AKTIF=true` di file `.env` / `.dev.vars` dan di dashboard hosting. Bangun ulang situs (`npm run build`).
* **Menonaktifkan**:
  Setel `PENDAFTARAN_AKTIF=false`. Bangun ulang situs (`npm run build`). Halaman pendaftaran tidak akan ada di `dist/` dan endpoint membalas 404.

---

### 2. Daftar Variabel Lingkungan & Fungsinya

| Variabel | Tahap Pembacaan | Sifat | Deskripsi & Nilai Bawaan |
| :--- | :--- | :--- | :--- |
| `PENDAFTARAN_AKTIF` | Build & Runtime | Wajib | `"true"` untuk mengaktifkan pendaftaran dan halaman privasi. `"false"` untuk menonaktifkan. |
| `WHATSAPP_TUJUAN_SEMENTARA` | Build Only | Opsional | Format `62...`. Jika diisi, seluruh tombol wa.me mengarah ke nomor ini. Jika kosong, mengarah ke kepala sekolah. |
| `EMAIL_PENERIMA` | Runtime Only | Wajib | Alamat email tujuan sekolah yang menerima data pendaftaran anak dan pesan kontak masuk. |
| `EMAIL_PENGIRIM` | Runtime Only | Opsional | Alamat pengirim email. Nilai bawaan jika kosong: `onboarding@resend.dev`. |
| `EMAIL_API_KEY` | Runtime Only | Rahasia | Kunci otentikasi Resend API (`re_...`). Jangan pernah menuliskan kunci ini di kode atau Git! |
| `EMAIL_API_URL` | Runtime Only | Opsional | URL endpoint REST API Resend (hanya disetel saat pengujian lokal dengan mock server). |

---

### 3. Pengujian Otomatis Runtime Cloudflare
Pengujian endpoint serverless berjalan secara otomatis pada emulator Cloudflare Pages (`npx wrangler pages dev dist`) menggunakan mock server lokal:
* **Uji Pendaftaran (`/api/daftar`)**:
  ```bash
  npm run uji-pendaftaran
  ```
  Menguji 41 kasus (metode, tipe media, batas ukuran, validasi data, honeypot, timing check, penanganan galat Resend, dan zero PII di log).
* **Uji Kontak (`/api/kontak`)**:
  ```bash
  npm run uji-kontak
  ```
  Menguji minimal 25 kasus (proteksi Origin produksi/LAN/asing/kosong, metode POST, ukuran badan, validasi data pengirim, honeypot, timing check, subjek netral, penanganan galat Resend, dan zero PII di log).

---

## 📬 Formulir Kontak & Kuota Email Bersama (`/api/kontak`)

Fitur formulir pesan pada halaman kontak (`/kontak`) mengirimkan pesan orang tua secara langsung ke email sekolah via endpoint `POST /api/kontak` menggunakan layanan Resend REST API.

### Kuota Email Bersama & Opsi Pembatasan Laju (Rate Limiting)
* **Kuota Bersama (*Shared Quota*)**: Paket gratis Resend menyediakan kuota 100 email/hari (3.000 email/bulan) yang dipakai bersama oleh endpoint formulir pendaftaran (`/api/daftar`) dan formulir kontak (`/api/kontak`).
* **Opsi Pembatasan Laju Gratis dari Hosting (Mitigasi Jaringan)**:
  Untuk mencegah penghabisan kuota akibat pengiriman berulang atau bot spam di masa mendatang, Cloudflare menyediakan fitur pembatasan laju gratis (*Free Rate Limiting Rules*) pada Cloudflare Dashboard:
  - **Lokasi**: *Security* -> *WAF* -> *Rate limiting rules* -> *Create rule*.
  - **Aturan Rekomendasi**:
    - *Field*: `URI Path` starts with `/api/`
    - *Rate*: 5 requests per 1 minute per IP address
    - *Action*: *Block* (durasi pemblokiran 10 menit)
  - *(Catatan: Aturan ini merupakan opsi konfigurasi eksternal di tingkat jaringan/dashboard Cloudflare dan sengaja tidak dipasang di kode aplikasi).*

---

## 📁 Struktur Folder Proyek

```text
paud-sinar-kasih/
├── public/
│   ├── _headers                  <-- Header HTTP Cloudflare (X-Robots-Tag: noindex)
│   ├── favicon.svg               <-- Ikon logo website
│   └── placeholders/             <-- Ilustrasi SVG netral
├── src/
│   ├── components/               <-- Komponen Tampilan Reusable
│   │   ├── common/
│   │   │   ├── FloatingWhatsApp.astro <-- Tombol mengambang WhatsApp
│   │   │   └── SectionHeading.astro   <-- Judul seksi konsisten
│   │   └── layout/
│   │       ├── Navbar.astro       <-- Navigasi responsif
│   │       └── Footer.astro       <-- Footer profil & kontak resmi
│   ├── data/                     <-- PUSAT DATA SEKOLAH (JSON)
│   │   ├── dummy-sekolah.json    <-- Identitas resmi, NPSN, moto, sejarah, fasilitas
│   │   ├── dummy-visi-misi.json  <-- Visi dan 5 butir misi resmi
│   │   ├── dummy-program.json    <-- Kelompok belajar KB Sinar Kasih & kegiatan
│   │   ├── dummy-guru.json       <-- Status profil guru (sedang dilengkapi)
│   │   ├── dummy-galeri.json     <-- Status galeri foto (akan segera ditambahkan)
│   │   ├── dummy-kontak.json     <-- Alamat resmi Kupang, WA kepala sekolah, email
│   │   └── dummy-pendaftaran.json <-- Label formulir pendaftaran & kebijakan privasi
│   ├── layouts/
│   │   └── Layout.astro          <-- Template induk pembungkus halaman (SEO, font, noindex)
│   ├── pages/                    <-- Routing Halaman Website
│   │   ├── index.astro           <-- Beranda (Hero, Sambutan, Keunggulan, CTA)
│   │   ├── profil.astro          <-- Profil Sekolah, Moto, Sejarah, Lembar Data
│   │   ├── visi-misi.astro       <-- Visi & Misi
│   │   ├── program.astro         <-- Program Belajar KB Sinar Kasih & Kegiatan
│   │   ├── guru.astro            <-- Guru & Tenaga Kependidikan
│   │   ├── galeri.astro          <-- Galeri Aktivitas & Fasilitas
│   │   ├── kontak.astro          <-- Kontak, Peta Google Maps, & Form Pesan
│   │   ├── daftar/               <-- Halaman Formulir Pendaftaran Murid
│   │   └── privasi/              <-- Halaman Kebijakan Privasi
│   ├── styles/
│   │   └── global.css            <-- Konfigurasi Tailwind CSS v4 & Typography (min 15px)
│   └── utils/
│       ├── whatsapp.ts           <-- Utilitas tunggal pembentuk tautan WhatsApp
│       ├── pendaftaran.ts        <-- Helper status gerbang pendaftaran
│       ├── validasi-pendaftaran.ts <-- Aturan validasi input pendaftaran
│       └── handler-daftar.ts     <-- Handler endpoint API pengiriman email
├── scripts/
│   ├── cek-dummy.mjs             <-- Audit kesiapan data & status rilis
│   ├── uji-pendaftaran.mjs       <-- Uji otomatis 41 kasus pendaftaran di emulator
│   └── deploy-demo.ps1           <-- Skrip build & deploy ke Cloudflare Pages
├── astro.config.mjs              <-- Konfigurasi build Astro
└── package.json                  <-- Dependensi & script proyek
```

---

## 🔒 Keamanan & Kebersihan Kode
* **Tanpa Kredensial Sensitif di Git**: Tidak ada API key, token rahasia, maupun nomor pribadi yang tertulis di kode sumber yang dilacak Git.
* **Noindex Aktif Selama Pratinjau**: Situs terlindungi dari perayapan mesin pencari melalui meta tag dan header Cloudflare `public/_headers`.
* **Zero Client Vulnerability**: Form kontak umum beroperasi secara murni pada sisi klien melalui antarmuka `mailto:`.

---

© PAUD Sinar Kasih (Kota Kupang, NTT).
