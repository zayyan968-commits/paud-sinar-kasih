## Development

When starting the dev server, use background mode:

```
astro dev --background
```

Manage the background server with `astro dev stop`, `astro dev status`, and `astro dev logs`.

## Documentation

Full documentation: https://docs.astro.build

Consult these guides before working on related tasks:

- [Adding pages, dynamic routes, or middleware](https://docs.astro.build/en/guides/routing/)
- [Working with Astro components](https://docs.astro.build/en/basics/astro-components/)
- [Using React, Vue, Svelte, or other framework components](https://docs.astro.build/en/guides/framework-components/)
- [Adding or managing content](https://docs.astro.build/en/guides/content-collections/)
- [Adding styles or using Tailwind](https://docs.astro.build/en/guides/styling/)
- [Supporting multiple languages](https://docs.astro.build/en/guides/internationalization/)

## Fitur Keamanan Admin: Ambil Alih Akun (Impersonasi)

- **Akses**: Khusus Superadmin dari `/admin/pengguna`.
- **API**: `POST /api/admin/impersonasi` (`aksi: "mulai"` & `aksi: "akhir"`).
- **Masa Berlaku**: 60 menit (`DURASI_SESI_IMPERSONASI_DETIK = 3600`).
- **Jejak Audit**: Otomatis disematkan via `recordActivity` dan `requestCache` dengan akhiran `[diambil alih oleh <username>]`.
- **Proteksi Mutasi Kredensial**: Mutasi profil akun target diblokir (HTTP 403).
- **Pengujian Otomatis**: `npm run uji-impersonasi` (40 kasus uji).
