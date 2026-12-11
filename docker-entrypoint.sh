#!/usr/bin/env sh
set -eu

# 1. Buat /app/.dev.vars otomatis dari Environment Variables container
# Nilai bawaan memenuhi panjang minimum isAuthConfigured() (ADMIN_RAHASIA >= 24, SESI_KUNCI >= 32)
PENDAFTARAN_AKTIF_VAL="${PENDAFTARAN_AKTIF:-true}"
ADMIN_RAHASIA_VAL="${ADMIN_RAHASIA:-paud-sinar-kasih-admin-rahasia-default-2026}"
SESI_KUNCI_VAL="${SESI_KUNCI:-paud-sinar-kasih-sesi-kunci-hmac-sha256-default-2026-server-kampus}"
EMAIL_PENERIMA_VAL="${EMAIL_PENERIMA:-kbsinarkasih683@gmail.com}"
EMAIL_PENGIRIM_VAL="${EMAIL_PENGIRIM:-onboarding@resend.dev}"
EMAIL_API_KEY_VAL="${EMAIL_API_KEY:-}"
WHATSAPP_TUJUAN_SEMENTARA_VAL="${WHATSAPP_TUJUAN_SEMENTARA:-}"

cat > /app/.dev.vars <<EOF
PENDAFTARAN_AKTIF=${PENDAFTARAN_AKTIF_VAL}
ADMIN_RAHASIA=${ADMIN_RAHASIA_VAL}
SESI_KUNCI=${SESI_KUNCI_VAL}
EMAIL_PENERIMA=${EMAIL_PENERIMA_VAL}
EMAIL_PENGIRIM=${EMAIL_PENGIRIM_VAL}
EMAIL_API_KEY=${EMAIL_API_KEY_VAL}
RESEND_API_KEY=${EMAIL_API_KEY_VAL}
WHATSAPP_TUJUAN_SEMENTARA=${WHATSAPP_TUJUAN_SEMENTARA_VAL}
EOF

# 2. Pastikan direktori penyimpanan persisten D1 tersedia
mkdir -p /app/.wrangler/state

# 3. Jalankan seluruh migrasi D1 & seed secara berurutan (idempoten)
echo "[entrypoint] Menjalankan migrasi dan seed database Cloudflare D1 lokal..."
for sql_file in \
  migrations/0001_skema_awal.sql \
  migrations/0002_admin_auth.sql \
  migrations/0003_pendaftar_pengaturan.sql \
  migrations/0004_akun_dan_log.sql \
  migrations/0005_arsip_terhapus.sql \
  migrations/seed.sql
do
  if [ -f "/app/${sql_file}" ]; then
    echo "[entrypoint] Menerapkan ${sql_file}..."
    npx wrangler d1 execute DB --local --persist-to /app/.wrangler/state --file "/app/${sql_file}"
  fi
done

# 4. Pastikan seluruh ID koleksi konten sudah berbentuk UID kriptografis 20-hex
echo "[entrypoint] Memverifikasi migrasi UID konten..."
node /app/scripts/migrasi-uid-konten.mjs || true

# 5. Jalankan server Astro SSR + Cloudflare Workers runtime
echo "[entrypoint] Menjalankan PAUD Sinar Kasih di 0.0.0.0:${PORT:-8787}..."
exec npx wrangler dev \
  --config dist/server/wrangler.json \
  --persist-to /app/.wrangler/state \
  --ip 0.0.0.0 \
  --port "${PORT:-8787}" \
  --env-file /app/.dev.vars
