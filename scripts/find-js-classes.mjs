import fs from 'fs';

const adminFiles = [
  'src/layouts/AdminLayout.astro',
  'src/pages/admin/database.astro',
  'src/pages/admin/faq.astro',
  'src/pages/admin/index.astro',
  'src/pages/admin/kepala-sekolah.astro',
  'src/pages/admin/log-aktivitas.astro',
  'src/pages/admin/pendaftar/index.astro',
  'src/pages/admin/pendaftar/[id].astro',
  'src/pages/admin/pengaturan/index.astro',
  'src/pages/admin/pengguna.astro',
  'src/pages/admin/profil-akun.astro',
  'src/pages/admin/[tipe]/index.astro',
  'src/pages/admin/[tipe]/[id].astro'
];

for (const f of adminFiles) {
  const content = fs.readFileSync(f, 'utf8');
  const lines = content.split('\n');
  const hits = [];
  lines.forEach((line, idx) => {
    if (line.includes('classList') || line.includes('className') || line.includes('innerHTML')) {
      hits.push(`${idx + 1}: ${line.trim()}`);
    }
  });
  if (hits.length > 0) {
    console.log(`\n=== ${f} (${hits.length}) ===`);
    hits.slice(0, 20).forEach(h => console.log('  ', h));
  }
}
