// @ts-check
import { defineConfig } from 'astro/config';
import tailwindcss from '@tailwindcss/vite';

function devApiPlugin() {
  return {
    name: 'dev-api-daftar-middleware',
    /** @param {import('vite').ViteDevServer} server */
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        if (req.url && (req.url === '/api/daftar' || req.url.startsWith('/api/daftar?'))) {
          try {
            const { handleDaftarRequest } = await import('./src/utils/handler-daftar.ts');

            // Kumpulkan body buffer
            /** @type {Buffer[]} */
            const chunks = [];
            for await (const chunk of req) {
              chunks.push(typeof chunk === 'string' ? Buffer.from(chunk) : chunk);
            }
            const bodyBuffer = Buffer.concat(chunks);
            const protocol = req.headers['x-forwarded-proto'] || 'http';
            const host = req.headers.host || 'localhost:4321';
            const fullUrl = `${protocol}://${host}${req.url}`;

            // Bangun Web Request standar
            const webReq = new Request(fullUrl, {
              method: req.method,
              // @ts-ignore
              headers: req.headers,
              body:
                req.method !== 'GET' && req.method !== 'HEAD' && bodyBuffer.length > 0
                  ? bodyBuffer
                  : undefined,
            });

            // Muat variabel lokal dari .env dan .dev.vars jika ada
            const devEnv = { ...process.env };
            try {
              const fs = await import('node:fs');
              const path = await import('node:path');
              for (const envFile of ['.env', '.dev.vars']) {
                const envPath = path.resolve(envFile);
                if (fs.existsSync(envPath)) {
                  const content = fs.readFileSync(envPath, 'utf8');
                  content.split('\n').forEach((line) => {
                    const trimmed = line.trim();
                    if (trimmed && !trimmed.startsWith('#')) {
                      const eqIdx = trimmed.indexOf('=');
                      if (eqIdx > 0) {
                        const k = trimmed.slice(0, eqIdx).trim();
                        const v = trimmed.slice(eqIdx + 1).trim();
                        devEnv[k] = v;
                      }
                    }
                  });
                }
              }
            } catch (_) {}

            const webRes = await handleDaftarRequest(webReq, devEnv);
            res.statusCode = webRes.status;
            webRes.headers.forEach((val, key) => {
              res.setHeader(key, val);
            });
            const text = await webRes.text();
            res.end(text);
          } catch (e) {
            next(e);
          }
        } else {
          next();
        }
      });
    },
  };
}

// https://astro.build/config
export default defineConfig({
  vite: {
    plugins: [tailwindcss(), devApiPlugin()],
  },
});