import fs from 'fs';

const data = JSON.parse(fs.readFileSync('scripts/extracted-tokens.json', 'utf8'));

console.log('--- ALL UNIQUE BG TOKENS ---');
for (const b of data.bgs) {
  console.log(b);
}

console.log('\n--- ALL UNIQUE TEXT TOKENS ---');
for (const t of data.texts) {
  console.log(t);
}

console.log('\n--- ALL UNIQUE BORDER TOKENS ---');
for (const b of data.borders) {
  console.log(b);
}

console.log('\n--- ALL UNIQUE GRADIENT TOKENS ---');
for (const g of data.gradients) {
  console.log(g);
}
