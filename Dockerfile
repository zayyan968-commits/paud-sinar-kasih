FROM node:22-slim

WORKDIR /app

# Pasang ca-certificates agar permintaan HTTPS keluar (misal Resend API) berjalan normal
RUN apt-get update \
  && apt-get install -y --no-install-recommends ca-certificates \
  && rm -rf /var/lib/apt/lists/*

# Salin manifest dependensi dan instal secara deterministik
COPY package*.json ./
RUN npm ci

# Salin seluruh kode proyek dan bangun bundle SSR Astro + Cloudflare Workers
COPY . .
RUN npm run build

# Pastikan skrip entrypoint berformat baris LF dan memiliki izin eksekusi
RUN sed -i 's/\r$//' /app/docker-entrypoint.sh \
  && chmod +x /app/docker-entrypoint.sh \
  && mkdir -p /app/.wrangler/state

ENV PORT=8787
EXPOSE 8787

ENTRYPOINT ["/app/docker-entrypoint.sh"]
