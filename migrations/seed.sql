-- Seed Konten Awal PAUD Sinar Kasih (Idempoten)

-- Dibuat otomatis oleh scripts/seed-konten.mjs

-- MODE: TIMPA (ON CONFLICT DO UPDATE)



INSERT INTO konten (id, tipe, data, urutan, tampilkan, dibuat_pada, diubah_pada, diubah_oleh)
VALUES ('profilSekolah', 'profilSekolah', '{"namaResmi":"PAUD SINAR KASIH","namaSekolah":"PAUD Sinar Kasih","naungan":"GMIT","tautanNaungan":"https://sinodegmit.or.id/","npsn":"69888219","tautanDapodik":"https://dapo.kemendikdasmen.go.id/sekolah?npsn=69888219","akreditasi":"B","tahunAkreditasi":"2025","tautanAkreditasi":"","tahunBerdiri":"2006","moto":"Melayani dengan Kasih, Meneladani Kristus","ayat":{"rujukan":"Markus 10:45","teks":"Karena Anak Manusia juga datang bukan untuk dilayani, melainkan untuk melayani dan untuk memberikan nyawa-Nya menjadi tebusan bagi banyak orang."},"sejarah":["KB Sinar Kasih merupakan lembaga pendidikan anak usia dini berstatus swasta yang berlokasi di Kecamatan Kota Raja, Kota Kupang, Nusa Tenggara Timur, dan didirikan pada 1 Agustus 2006 berdasarkan SK Pendirian Nomor 06.","Pada tahun ajaran 2025/2026, KB Sinar Kasih bergabung di bawah naungan GMIT, khususnya Gereja Yarden Labat. Saat ini, KB Sinar Kasih dipimpin oleh Ibu Renier More Lenda, S.Pd., dengan harapan dapat berkontribusi dalam mendukung pendidikan dan perkembangan anak usia dini di wilayah Kota Kupang."],"sejarahPembuka":"KB Sinar Kasih merupakan lembaga pendidikan anak usia dini berstatus swasta yang berlokasi di Kecamatan Kota Raja, Kota Kupang, Nusa Tenggara Timur, dan didirikan pada 1 Agustus 2006 berdasarkan SK Pendirian Nomor 06.","sejarahLanjutan":"Pada tahun ajaran 2025/2026, KB Sinar Kasih bergabung di bawah naungan GMIT, khususnya Gereja Yarden Labat. Saat ini, KB Sinar Kasih dipimpin oleh Ibu Renier More Lenda, S.Pd., dengan harapan dapat berkontribusi dalam mendukung pendidikan dan perkembangan anak usia dini di wilayah Kota Kupang.","logo":{"sumber":"berkas","path":"/images/logo-paud.png"},"logoAlt":"Logo Resmi PAUD Sinar Kasih","kepalaSekolah":{"nama":"Renier More Lenda, S.Pd.","foto":{"sumber":"berkas","path":"/images/foto-sambutan-kepala.webp"}},"sambutan":{"status":"Sambutan Kepala Sekolah","nama":"Renier More Lenda, S.Pd.","foto":{"sumber":"berkas","path":"/images/foto-sambutan-kepala.webp"},"isi":"Selamat datang. Di PAUD Sinar Kasih, setiap anak kami sambut dengan hangat dan kami dampingi bertumbuh dengan langkahnya sendiri."},"fotoSekolah":null,"fotoSekolahAlt":"Gedung dan lingkungan belajar PAUD Sinar Kasih","deskripsiSingkat":"Pembelajaran sambil bermain di Kecamatan Kota Raja, Kota Kupang untuk membantu anak mengembangkan kemampuan berpikir, bersosialisasi, dan mandiri sejak dini."}', 1, 1, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP, 'seeder')
ON CONFLICT(id) DO UPDATE SET
  tipe = excluded.tipe,
  data = excluded.data,
  urutan = excluded.urutan,
  tampilkan = excluded.tampilkan,
  diubah_pada = CURRENT_TIMESTAMP;

INSERT INTO konten (id, tipe, data, urutan, tampilkan, dibuat_pada, diubah_pada, diubah_oleh)
VALUES ('kontak', 'kontak', '{"whatsapp":"0813-3854-7525","whatsappLink":"https://wa.me/6281338547525?text=Halo%20PAUD%20Sinar%20Kasih,%20saya%20ingin%20bertanya%20informasi%20sekolah.","email":"kbsinarkasih683@gmail.com","telepon":"","alamat":{"jalan":"Jalan Cermelek RT007/RW002","kelurahan":"Bakunase","kecamatan":"Kota Raja","kota":"Kota Kupang","provinsi":"Nusa Tenggara Timur","kodePos":"85215"},"tautanPeta":"https://maps.app.goo.gl/41GcyVgwdxLuJuq67","embedPeta":"https://maps.google.com/maps?q=PAUD+Sinar+Kasih,+Jalan+Cermelek+RT007%2FRW002,+Bakunase,+Kota+Raja,+Kupang&t=&z=16&ie=UTF8&iwloc=&output=embed","jamLayanan":[],"sosialMedia":[]}', 1, 1, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP, 'seeder')
ON CONFLICT(id) DO UPDATE SET
  tipe = excluded.tipe,
  data = excluded.data,
  urutan = excluded.urutan,
  tampilkan = excluded.tampilkan,
  diubah_pada = CURRENT_TIMESTAMP;

INSERT INTO konten (id, tipe, data, urutan, tampilkan, dibuat_pada, diubah_pada, diubah_oleh)
VALUES ('visiMisi', 'visiMisi', '{"visi":"Mewujudkan generasi yang beriman, berkarakter, cerdas dan harmonis, kreatif berbasis digital abad 21 serta Cinta Budaya Nusantara","misi":["Mengembangkan nilai-nilai keagamaan melalui pembiasaan dalam kehidupan sehari-hari.","Membangun sikap sosial dan budaya yang berkarakter berlandaskan Pancasila.","Mewujudkan sikap cinta lingkungan dan menjaga kebersihan serta hidup bersih dan sehat.","Mengembangkan pendekatan pembelajaran yang cerdas, kreatif dan harmonis berlandaskan kekeluargaan.","Meningkatkan kreatifitas dan sikap mandiri melalui literasi dan numerasi sesuai minat dan bakat berlandaskan digitalisasi."],"tujuan":[]}', 1, 1, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP, 'seeder')
ON CONFLICT(id) DO UPDATE SET
  tipe = excluded.tipe,
  data = excluded.data,
  urutan = excluded.urutan,
  tampilkan = excluded.tampilkan,
  diubah_pada = CURRENT_TIMESTAMP;

INSERT INTO konten (id, tipe, data, urutan, tampilkan, dibuat_pada, diubah_pada, diubah_oleh)
VALUES ('programBelajar', 'programBelajar', '{"kelompok":[{"id":"kb-sinar-kasih","nama":"KB Sinar Kasih","rentangUsia":"3 - 6 Tahun","jadwal":"Senin - Jumat, 08.00 - 11.00 WITA","fokus":[]}]}', 1, 1, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP, 'seeder')
ON CONFLICT(id) DO UPDATE SET
  tipe = excluded.tipe,
  data = excluded.data,
  urutan = excluded.urutan,
  tampilkan = excluded.tampilkan,
  diubah_pada = CURRENT_TIMESTAMP;

INSERT INTO konten (id, tipe, data, urutan, tampilkan, dibuat_pada, diubah_pada, diubah_oleh)
VALUES ('prog-keg-belajar-sambil-bermain', 'programKegiatan', '{"id":"belajar-sambil-bermain","nama":"Belajar Tematik Sambil Bermain","jenis":"rutin","urutan":1,"frekuensi":"Setiap Hari Sekolah","deskripsi":"Aktivitas tematik di kelas yang menggabungkan bercerita, menggambar, mengenal huruf & angka, serta bernyanyi secara ceria sesuai tahap usia anak."}', 1, 1, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP, 'seeder')
ON CONFLICT(id) DO UPDATE SET
  tipe = excluded.tipe,
  data = excluded.data,
  urutan = excluded.urutan,
  tampilkan = excluded.tampilkan,
  diubah_pada = CURRENT_TIMESTAMP;

INSERT INTO konten (id, tipe, data, urutan, tampilkan, dibuat_pada, diubah_pada, diubah_oleh)
VALUES ('prog-keg-senam-ceria', 'programKegiatan', '{"id":"senam-ceria","nama":"Senam Ceria & Gerak Irama","jenis":"rutin","urutan":2,"frekuensi":"Setiap Pagi","deskripsi":"Latihan olah gerak tubuh di halaman sekolah sebelum memulai belajar untuk melatih kelenturan, kesegaran fisik, dan kebersamaan anak."}', 2, 1, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP, 'seeder')
ON CONFLICT(id) DO UPDATE SET
  tipe = excluded.tipe,
  data = excluded.data,
  urutan = excluded.urutan,
  tampilkan = excluded.tampilkan,
  diubah_pada = CURRENT_TIMESTAMP;

INSERT INTO konten (id, tipe, data, urutan, tampilkan, dibuat_pada, diubah_pada, diubah_oleh)
VALUES ('prog-keg-ekstrakurikuler', 'programKegiatan', '{"id":"ekstrakurikuler","nama":"Ekstrakurikuler Minat & Bakat","jenis":"rutin","urutan":3,"frekuensi":"Kegiatan Mingguan","deskripsi":"Pengembangan bakat seni tari gerak irama, kreasi mewarnai, serta motorik menyenangkan seperti cooking class mini."}', 3, 1, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP, 'seeder')
ON CONFLICT(id) DO UPDATE SET
  tipe = excluded.tipe,
  data = excluded.data,
  urutan = excluded.urutan,
  tampilkan = excluded.tampilkan,
  diubah_pada = CURRENT_TIMESTAMP;

INSERT INTO konten (id, tipe, data, urutan, tampilkan, dibuat_pada, diubah_pada, diubah_oleh)
VALUES ('prog-keg-pemeriksaan-kuku', 'programKegiatan', '{"id":"pemeriksaan-kuku","nama":"Pemeriksaan Kebersihan Diri & Kesehatan","jenis":"rutin","urutan":4,"frekuensi":"Setiap Minggu","deskripsi":"Pembiasaan hidup bersih dan sehat melalui pemeriksaan rutin kuku tangan, kerapian diri, cuci tangan pakai sabun, serta edukasi kesehatan gigi berkala."}', 4, 1, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP, 'seeder')
ON CONFLICT(id) DO UPDATE SET
  tipe = excluded.tipe,
  data = excluded.data,
  urutan = excluded.urutan,
  tampilkan = excluded.tampilkan,
  diubah_pada = CURRENT_TIMESTAMP;

INSERT INTO konten (id, tipe, data, urutan, tampilkan, dibuat_pada, diubah_pada, diubah_oleh)
VALUES ('prog-keg-lagu-daerah', 'programKegiatan', '{"id":"lagu-daerah","nama":"Pengenalan Lagu Daerah & Kebangsaan","jenis":"rutin","urutan":5,"frekuensi":"Berkala","deskripsi":"Bernyanyi lagu anak, lagu daerah NTT, dan lagu wajib nasional untuk menumbuhkan rasa percaya diri serta kecintaan pada tanah air sejak dini."}', 5, 1, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP, 'seeder')
ON CONFLICT(id) DO UPDATE SET
  tipe = excluded.tipe,
  data = excluded.data,
  urutan = excluded.urutan,
  tampilkan = excluded.tampilkan,
  diubah_pada = CURRENT_TIMESTAMP;

INSERT INTO konten (id, tipe, data, urutan, tampilkan, dibuat_pada, diubah_pada, diubah_oleh)
VALUES ('prog-keg-upacara-bendera', 'programKegiatan', '{"id":"upacara-bendera","nama":"Upacara Bendera Sederhana","jenis":"rutin","urutan":6,"frekuensi":"Setiap Senin Pagi","deskripsi":"Latihan berbaris tertib dan penghormatan bendera secara sederhana untuk melatih sikap disiplin, kesabaran, dan rasa cinta tanah air."}', 6, 1, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP, 'seeder')
ON CONFLICT(id) DO UPDATE SET
  tipe = excluded.tipe,
  data = excluded.data,
  urutan = excluded.urutan,
  tampilkan = excluded.tampilkan,
  diubah_pada = CURRENT_TIMESTAMP;

INSERT INTO konten (id, tipe, data, urutan, tampilkan, dibuat_pada, diubah_pada, diubah_oleh)
VALUES ('prog-keg-cfd', 'programKegiatan', '{"id":"cfd","nama":"Jalan Sehat & Senam CFD Bersama Orang Tua","jenis":"rutin","urutan":7,"frekuensi":"1x per Bulan","deskripsi":"Olahraga jalan santai dan senam ceria di arena Car Free Day Kupang bersama ayah, ibu, dan guru untuk mempererat kehangatan keluarga besar sekolah."}', 7, 1, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP, 'seeder')
ON CONFLICT(id) DO UPDATE SET
  tipe = excluded.tipe,
  data = excluded.data,
  urutan = excluded.urutan,
  tampilkan = excluded.tampilkan,
  diubah_pada = CURRENT_TIMESTAMP;

INSERT INTO konten (id, tipe, data, urutan, tampilkan, dibuat_pada, diubah_pada, diubah_oleh)
VALUES ('prog-keg-outing', 'programKegiatan', '{"id":"outing","nama":"Outing & Field School Edukatif","jenis":"tahunan","urutan":8,"frekuensi":"Agenda Tahunan","deskripsi":"Kunjungan edukasi luar kelas mengenal rumah-rumah ibadah lintas agama serta pengenalan aneka profesi untuk menumbuhkan rasa toleransi dan wawasan anak."}', 8, 1, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP, 'seeder')
ON CONFLICT(id) DO UPDATE SET
  tipe = excluded.tipe,
  data = excluded.data,
  urutan = excluded.urutan,
  tampilkan = excluded.tampilkan,
  diubah_pada = CURRENT_TIMESTAMP;

INSERT INTO konten (id, tipe, data, urutan, tampilkan, dibuat_pada, diubah_pada, diubah_oleh)
VALUES ('prog-keg-pentas-seni', 'programKegiatan', '{"id":"pentas-seni","nama":"Pentas Seni & Perayaan Hari Besar","jenis":"tahunan","urutan":9,"frekuensi":"Agenda Tahunan","deskripsi":"Panggung apresiasi ekspresi dan kreativitas seni anak saat perayaan HUT Kemerdekaan RI, Natal bersama keluarga, dan momen penutupan tahun ajaran."}', 9, 1, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP, 'seeder')
ON CONFLICT(id) DO UPDATE SET
  tipe = excluded.tipe,
  data = excluded.data,
  urutan = excluded.urutan,
  tampilkan = excluded.tampilkan,
  diubah_pada = CURRENT_TIMESTAMP;

INSERT INTO konten (id, tipe, data, urutan, tampilkan, dibuat_pada, diubah_pada, diubah_oleh)
VALUES ('keunggulan-1', 'keunggulan', '{"id":1,"judul":"English Fun Learning","deskripsi":"Mengenalkan Bahasa Inggris sejak dini melalui lagu, permainan, dan aktivitas menyenangkan agar anak lebih percaya diri.","urutan":1}', 1, 1, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP, 'seeder')
ON CONFLICT(id) DO UPDATE SET
  tipe = excluded.tipe,
  data = excluded.data,
  urutan = excluded.urutan,
  tampilkan = excluded.tampilkan,
  diubah_pada = CURRENT_TIMESTAMP;

INSERT INTO konten (id, tipe, data, urutan, tampilkan, dibuat_pada, diubah_pada, diubah_oleh)
VALUES ('keunggulan-2', 'keunggulan', '{"id":2,"judul":"Creative Extracurricular Activities","deskripsi":"Menyediakan kegiatan ekstrakurikuler yang menarik untuk mengembangkan bakat, kreativitas, dan keterampilan anak.","urutan":2}', 2, 1, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP, 'seeder')
ON CONFLICT(id) DO UPDATE SET
  tipe = excluded.tipe,
  data = excluded.data,
  urutan = excluded.urutan,
  tampilkan = excluded.tampilkan,
  diubah_pada = CURRENT_TIMESTAMP;

INSERT INTO konten (id, tipe, data, urutan, tampilkan, dibuat_pada, diubah_pada, diubah_oleh)
VALUES ('keunggulan-3', 'keunggulan', '{"id":3,"judul":"Learning Through Play","deskripsi":"Pembelajaran sambil bermain untuk membantu anak mengembangkan kemampuan berpikir, bersosialisasi, dan mandiri sejak dini.","urutan":3}', 3, 1, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP, 'seeder')
ON CONFLICT(id) DO UPDATE SET
  tipe = excluded.tipe,
  data = excluded.data,
  urutan = excluded.urutan,
  tampilkan = excluded.tampilkan,
  diubah_pada = CURRENT_TIMESTAMP;

INSERT INTO konten (id, tipe, data, urutan, tampilkan, dibuat_pada, diubah_pada, diubah_oleh)
VALUES ('guru-1', 'guru', '{"id":1,"nama":"Renier More Lenda, S.Pd.","jabatan":"Kepala Sekolah","pendidikan":"S1 Pendidikan","foto":{"sumber":"berkas","path":"/images/guru/renier-more-lenda.webp"},"sosialMedia":[],"urutan":1,"tampilkan":true}', 1, 1, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP, 'seeder')
ON CONFLICT(id) DO UPDATE SET
  tipe = excluded.tipe,
  data = excluded.data,
  urutan = excluded.urutan,
  tampilkan = excluded.tampilkan,
  diubah_pada = CURRENT_TIMESTAMP;

INSERT INTO konten (id, tipe, data, urutan, tampilkan, dibuat_pada, diubah_pada, diubah_oleh)
VALUES ('guru-2', 'guru', '{"id":2,"nama":"Meilida Wulan Sari Naat, S.Pd.","jabatan":"Pengajar","pendidikan":"S1 Pendidikan","foto":{"sumber":"berkas","path":"/images/guru/meilida-wulan-sari-naat.webp"},"sosialMedia":[],"urutan":2,"tampilkan":true}', 2, 1, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP, 'seeder')
ON CONFLICT(id) DO UPDATE SET
  tipe = excluded.tipe,
  data = excluded.data,
  urutan = excluded.urutan,
  tampilkan = excluded.tampilkan,
  diubah_pada = CURRENT_TIMESTAMP;

INSERT INTO konten (id, tipe, data, urutan, tampilkan, dibuat_pada, diubah_pada, diubah_oleh)
VALUES ('guru-3', 'guru', '{"id":3,"nama":"Neli Salom Udju Wadu","jabatan":"Pengajar","pendidikan":"","foto":{"sumber":"berkas","path":"/images/guru/neli-salom-udju-wadu.webp"},"sosialMedia":[],"urutan":3,"tampilkan":true}', 3, 1, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP, 'seeder')
ON CONFLICT(id) DO UPDATE SET
  tipe = excluded.tipe,
  data = excluded.data,
  urutan = excluded.urutan,
  tampilkan = excluded.tampilkan,
  diubah_pada = CURRENT_TIMESTAMP;

INSERT INTO konten (id, tipe, data, urutan, tampilkan, dibuat_pada, diubah_pada, diubah_oleh)
VALUES ('guru-4', 'guru', '{"id":4,"nama":"Ester Melani Taneo, S.Pd.","jabatan":"Pengajar","pendidikan":"S1 Pendidikan","foto":{"sumber":"berkas","path":"/images/guru/ester-melani-taneo.webp"},"sosialMedia":[],"urutan":4,"tampilkan":true}', 4, 1, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP, 'seeder')
ON CONFLICT(id) DO UPDATE SET
  tipe = excluded.tipe,
  data = excluded.data,
  urutan = excluded.urutan,
  tampilkan = excluded.tampilkan,
  diubah_pada = CURRENT_TIMESTAMP;

INSERT INTO konten (id, tipe, data, urutan, tampilkan, dibuat_pada, diubah_pada, diubah_oleh)
VALUES ('kegiatan-kunjungan-rumah-ibadah', 'kegiatan', '{"slug":"kunjungan-rumah-ibadah","judul":"Kunjungan Edukasi ke Rumah-Rumah Ibadah Lintas Agama","kategoriProgram":"Outing","ringkasan":"Kunjungan luar kelas untuk mengenal berbagai rumah ibadah, menanamkan sikap toleransi, serta menghormati keragaman sejak usia dini.","deskripsi":"Mengenalkan keberagaman agama serta menanamkan nilai toleransi, kerukunan, dan sikap saling menghormati sejak usia dini melalui kunjungan langsung ke berbagai tempat ibadah.","foto":[{"gambar":{"sumber":"berkas","path":"/images/galeri/kunjungan-rumah-ibadah-masjid.jpg"},"keterangan":"Pengenalan lingkungan rumah ibadah Masjid bersama guru dan peserta didik.","alt":"Peserta didik dan guru PAUD Sinar Kasih berfoto bersama di depan Masjid"},{"gambar":{"sumber":"berkas","path":"/images/galeri/kunjungan-rumah-ibadah-vihara.jpg"},"keterangan":"Anak-anak duduk tertib mendengarkan pengenalan tempat ibadah di dalam Vihara.","alt":"Anak-anak PAUD Sinar Kasih mendengarkan penjelasan di dalam Vihara"},{"gambar":{"sumber":"berkas","path":"/images/galeri/kunjungan-gereja-katolik.jpg"},"keterangan":"Kunjungan kasih dan pengenalan tata krama di rumah ibadah Gereja Katolik.","alt":"Foto bersama peserta didik dan guru di dalam Gereja Katolik"},{"gambar":{"sumber":"berkas","path":"/images/galeri/kunjungan-tempat-ibadah-konghucu.jpg"},"keterangan":"Mengenal budaya dan tempat ibadah umat Konghucu secara langsung.","alt":"Kunjungan edukasi peserta didik PAUD Sinar Kasih ke tempat ibadah Konghucu"}],"tampilkan":true}', 1, 1, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP, 'seeder')
ON CONFLICT(id) DO UPDATE SET
  tipe = excluded.tipe,
  data = excluded.data,
  urutan = excluded.urutan,
  tampilkan = excluded.tampilkan,
  diubah_pada = CURRENT_TIMESTAMP;

INSERT INTO konten (id, tipe, data, urutan, tampilkan, dibuat_pada, diubah_pada, diubah_oleh)
VALUES ('kegiatan-field-school-profesi', 'kegiatan', '{"slug":"field-school-profesi","judul":"Kegiatan Field School & Pengenalan Profesi","kategoriProgram":"Outing","ringkasan":"Pembelajaran luar kelas (field school) yang menyenangkan untuk mengenalkan beragam profesi dan cita-cita sejak dini.","deskripsi":"Pembelajaran luar kelas (field school) yang menyenangkan untuk memperluas wawasan anak terhadap lingkungan sekitar sekaligus mengenalkan beragam profesi dan cita-cita sejak dini.","foto":[{"gambar":{"sumber":"berkas","path":"/images/galeri/field-school-pengenalan-profesi-1.jpg"},"keterangan":"Peserta didik tampil percaya diri mengenakan kostum berbagai profesi dan busana adat.","alt":"Anak-anak PAUD Sinar Kasih mengenakan kostum astronot, TNI, Polwan, dan kebaya"},{"gambar":{"sumber":"berkas","path":"/images/galeri/field-school-pengenalan-profesi-2.jpg"},"keterangan":"Momen keceriaan peserta didik bersama pendamping dalam kegiatan field school.","alt":"Foto bersama anak-anak berkostum profesi dengan pendamping saat field school"}],"tampilkan":true}', 2, 1, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP, 'seeder')
ON CONFLICT(id) DO UPDATE SET
  tipe = excluded.tipe,
  data = excluded.data,
  urutan = excluded.urutan,
  tampilkan = excluded.tampilkan,
  diubah_pada = CURRENT_TIMESTAMP;

INSERT INTO konten (id, tipe, data, urutan, tampilkan, dibuat_pada, diubah_pada, diubah_oleh)
VALUES ('kegiatan-kesehatan-gigi', 'kegiatan', '{"slug":"kesehatan-gigi","judul":"Pemeriksaan & Edukasi Kesehatan Gigi","kategoriProgram":"","ringkasan":"Kunjungan edukatif ke UPTD Puskesmas Bakunase Kota Kupang untuk membiasakan pola hidup bersih dan sehat.","deskripsi":"Kunjungan edukatif ke UPTD Puskesmas Bakunase Kota Kupang untuk membiasakan pola hidup bersih dan sehat serta mengajarkan cara merawat kesehatan gigi dan mulut sejak dini.","lokasi":"UPTD Puskesmas Bakunase Kota Kupang","foto":[{"gambar":{"sumber":"berkas","path":"/images/galeri/edukasi-cara-menyikat-gigi.jpg"},"keterangan":"Anak-anak menyimak peragaan cara menyikat gigi yang benar bersama tenaga kesehatan.","alt":"Petugas kesehatan Puskesmas memperagakan cara menyikat gigi kepada murid PAUD"},{"gambar":{"sumber":"berkas","path":"/images/galeri/pemeriksaan-gigi-antre-puskesmas.jpg"},"keterangan":"Peserta didik duduk tertib menunggu giliran pemeriksaan kesehatan gigi di Puskesmas.","alt":"Anak-anak PAUD Sinar Kasih duduk tertib bersama guru di koridor Puskesmas"},{"gambar":{"sumber":"berkas","path":"/images/galeri/foto-bersama-puskesmas-bakunase.jpg"},"keterangan":"Foto bersama peserta didik, guru, dan petugas medis di UPTD Puskesmas Bakunase.","alt":"Foto bersama di depan UPTD Puskesmas Bakunase Kota Kupang"}],"tampilkan":true}', 3, 1, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP, 'seeder')
ON CONFLICT(id) DO UPDATE SET
  tipe = excluded.tipe,
  data = excluded.data,
  urutan = excluded.urutan,
  tampilkan = excluded.tampilkan,
  diubah_pada = CURRENT_TIMESTAMP;

INSERT INTO konten (id, tipe, data, urutan, tampilkan, dibuat_pada, diubah_pada, diubah_oleh)
VALUES ('kegiatan-olahraga-cfd', 'kegiatan', '{"slug":"olahraga-cfd","judul":"Kegiatan Olahraga & Senam Pagi Bersama (CFD)","kategoriProgram":"Kegiatan CFD sekali per bulan bersama orang tua","ringkasan":"Kegiatan olahraga dan jalan sehat di arena Car Free Day untuk melatih motorik kasar anak serta mempererat keakraban.","deskripsi":"Kegiatan olahraga dan jalan sehat di ruang terbuka saat Car Free Day (CFD) untuk melatih motorik kasar anak serta mempererat keakraban antara murid, guru, dan orang tua.","lokasi":"Area Car Free Day (Depan Gedung Sasando Kupang)","foto":[{"gambar":{"sumber":"berkas","path":"/images/galeri/senam-pagi-cfd.jpg"},"keterangan":"Antusiasme anak-anak mengikuti gerakan senam pagi ceria di ruang terbuka.","alt":"Anak-anak PAUD Sinar Kasih mengikuti senam pagi saat Car Free Day"},{"gambar":{"sumber":"berkas","path":"/images/galeri/kebersamaan-cfd-gedung-sasando.jpg"},"keterangan":"Kebersamaan keluarga besar PAUD Sinar Kasih di depan Gedung Sasando seusai olahraga pagi.","alt":"Foto bersama murid, guru, dan orang tua di depan Gedung Sasando Kupang"}],"tampilkan":true}', 4, 1, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP, 'seeder')
ON CONFLICT(id) DO UPDATE SET
  tipe = excluded.tipe,
  data = excluded.data,
  urutan = excluded.urutan,
  tampilkan = excluded.tampilkan,
  diubah_pada = CURRENT_TIMESTAMP;

INSERT INTO konten (id, tipe, data, urutan, tampilkan, dibuat_pada, diubah_pada, diubah_oleh)
VALUES ('kegiatan-cooking-class', 'kegiatan', '{"slug":"cooking-class","judul":"Kegiatan Cooking Class (Kelas Memasak Ceria)","kategoriProgram":"Belajar sambil bermain","ringkasan":"Praktik langsung menyiapkan makanan secara higienis untuk melatih motorik halus dan kemandirian peserta didik.","deskripsi":"Praktik langsung menyiapkan makanan secara higienis untuk melatih koordinasi motorik halus, kemandirian, rasa percaya diri, serta kreativitas peserta didik.","foto":[{"gambar":{"sumber":"berkas","path":"/images/galeri/kegiatan-cooking-class-anak.jpg"},"keterangan":"Keseruan anak-anak mengenakan sarung tangan plastik dan menunjukkan hasil kreasi makanan mereka.","alt":"Peserta didik PAUD Sinar Kasih mengikuti kegiatan cooking class"}],"tampilkan":true}', 5, 1, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP, 'seeder')
ON CONFLICT(id) DO UPDATE SET
  tipe = excluded.tipe,
  data = excluded.data,
  urutan = excluded.urutan,
  tampilkan = excluded.tampilkan,
  diubah_pada = CURRENT_TIMESTAMP;

INSERT INTO konten (id, tipe, data, urutan, tampilkan, dibuat_pada, diubah_pada, diubah_oleh)
VALUES ('kegiatan-perayaan-hari-besar', 'kegiatan', '{"slug":"perayaan-hari-besar","judul":"Perayaan Hari Besar Keagamaan & Kemerdekaan RI","kategoriProgram":"Pentas seni","ringkasan":"Penyelenggaraan perayaan hari besar dan pentas seni untuk memupuk rasa syukur, keberanian tampil, serta cinta tanah air.","deskripsi":"Penyelenggaraan perayaan hari besar keagamaan dan nasional untuk memupuk rasa syukur, keberanian tampil di depan umum, serta semangat cinta tanah air.","foto":[{"gambar":{"sumber":"berkas","path":"/images/galeri/ibadah-perayaan-natal-keluarga.jpg"},"keterangan":"Sukacita ibadah dan perayaan Natal bersama orang tua, guru, dan pelayan gereja.","alt":"Foto bersama perayaan Natal keluarga besar PAUD Sinar Kasih"},{"gambar":{"sumber":"berkas","path":"/images/galeri/pentas-seni-syukur-natal.jpg"},"keterangan":"Penampilan vokal grup dan kostum tematik peserta didik di atas panggung perayaan Natal dan Tahun Baru.","alt":"Pentas seni vokal grup anak-anak PAUD Sinar Kasih saat acara Natal"},{"gambar":{"sumber":"berkas","path":"/images/galeri/semarak-kemerdekaan-17-agustus.jpg"},"keterangan":"Semarak memperingati HUT Kemerdekaan Republik Indonesia tanggal 17 Agustus.","alt":"Keluarga besar PAUD Sinar Kasih merayakan HUT Kemerdekaan RI"}],"tampilkan":true}', 6, 1, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP, 'seeder')
ON CONFLICT(id) DO UPDATE SET
  tipe = excluded.tipe,
  data = excluded.data,
  urutan = excluded.urutan,
  tampilkan = excluded.tampilkan,
  diubah_pada = CURRENT_TIMESTAMP;

INSERT INTO konten (id, tipe, data, urutan, tampilkan, dibuat_pada, diubah_pada, diubah_oleh)
VALUES ('fasilitas-1', 'fasilitas', '{"id":1,"nama":"Ruang kelas","keterangan":"2 ruang","isi":[],"foto":[{"gambar":{"sumber":"berkas","path":"/images/fasilitas/ruang-kelas-1.webp"},"keterangan":"Ruang kelas belajar dengan area karpet dan dekorasi tematik edukatif"},{"gambar":{"sumber":"berkas","path":"/images/fasilitas/ruang-kelas-2.webp"},"keterangan":"Ruang kelas belajar dengan papan tulis dan perlengkapan meja kursi anak"}],"urutan":1,"tampilkan":true}', 1, 1, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP, 'seeder')
ON CONFLICT(id) DO UPDATE SET
  tipe = excluded.tipe,
  data = excluded.data,
  urutan = excluded.urutan,
  tampilkan = excluded.tampilkan,
  diubah_pada = CURRENT_TIMESTAMP;

INSERT INTO konten (id, tipe, data, urutan, tampilkan, dibuat_pada, diubah_pada, diubah_oleh)
VALUES ('fasilitas-2', 'fasilitas', '{"id":2,"nama":"Arena bermain luar ruang","keterangan":"","isi":[],"foto":[{"gambar":{"sumber":"berkas","path":"/images/fasilitas/arena-bermain-luar.webp"},"keterangan":"Arena bermain luar ruang dengan perosotan, ayunan, dan wahana ketangkasan anak"}],"urutan":2,"tampilkan":true}', 2, 1, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP, 'seeder')
ON CONFLICT(id) DO UPDATE SET
  tipe = excluded.tipe,
  data = excluded.data,
  urutan = excluded.urutan,
  tampilkan = excluded.tampilkan,
  diubah_pada = CURRENT_TIMESTAMP;

INSERT INTO konten (id, tipe, data, urutan, tampilkan, dibuat_pada, diubah_pada, diubah_oleh)
VALUES ('fasilitas-3', 'fasilitas', '{"id":3,"nama":"Alat permainan edukatif (APE)","keterangan":"","isi":[],"foto":[],"urutan":3,"tampilkan":true}', 3, 1, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP, 'seeder')
ON CONFLICT(id) DO UPDATE SET
  tipe = excluded.tipe,
  data = excluded.data,
  urutan = excluded.urutan,
  tampilkan = excluded.tampilkan,
  diubah_pada = CURRENT_TIMESTAMP;

INSERT INTO konten (id, tipe, data, urutan, tampilkan, dibuat_pada, diubah_pada, diubah_oleh)
VALUES ('fasilitas-4', 'fasilitas', '{"id":4,"nama":"Pojok baca","keterangan":"","isi":[],"foto":[],"urutan":4,"tampilkan":true}', 4, 1, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP, 'seeder')
ON CONFLICT(id) DO UPDATE SET
  tipe = excluded.tipe,
  data = excluded.data,
  urutan = excluded.urutan,
  tampilkan = excluded.tampilkan,
  diubah_pada = CURRENT_TIMESTAMP;

INSERT INTO konten (id, tipe, data, urutan, tampilkan, dibuat_pada, diubah_pada, diubah_oleh)
VALUES ('fasilitas-5', 'fasilitas', '{"id":5,"nama":"Toilet anak","keterangan":"","isi":[],"foto":[],"urutan":5,"tampilkan":true}', 5, 1, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP, 'seeder')
ON CONFLICT(id) DO UPDATE SET
  tipe = excluded.tipe,
  data = excluded.data,
  urutan = excluded.urutan,
  tampilkan = excluded.tampilkan,
  diubah_pada = CURRENT_TIMESTAMP;
