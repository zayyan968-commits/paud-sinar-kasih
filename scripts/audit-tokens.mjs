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

const bgs = new Set();
const texts = new Set();
const borders = new Set();
const gradients = new Set();

for (const file of adminFiles) {
  const content = fs.readFileSync(file, 'utf8');
  const words = content.match(/[a-zA-Z0-9_\-\/\[\]\:\#\.\%]+/g) || [];
  for (const w of words) {
    if (w.startsWith('bg-') || w.includes(':bg-')) bgs.add(w);
    else if (w.startsWith('text-') || w.includes(':text-')) texts.add(w);
    else if (w.startsWith('border-') || w.includes(':border-')) borders.add(w);
    else if (w.startsWith('from-') || w.startsWith('via-') || w.startsWith('to-') || w.includes(':from-') || w.includes(':via-') || w.includes(':to-')) gradients.add(w);
  }
}

fs.writeFileSync('scripts/extracted-tokens.json', JSON.stringify({
  bgs: Array.from(bgs).sort(),
  texts: Array.from(texts).sort(),
  borders: Array.from(borders).sort(),
  gradients: Array.from(gradients).sort()
}, null, 2));

console.log('Saved to scripts/extracted-tokens.json');
