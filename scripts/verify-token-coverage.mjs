import fs from 'fs';

const tokensData = JSON.parse(fs.readFileSync('scripts/extracted-tokens.json', 'utf8'));
const cssContent = fs.readFileSync('src/styles/admin-dark.css', 'utf8');

// Parse selectors from admin-dark.css
const cssRules = [];
const ruleRegex = /html\.dark\s+([^{]+)\{([^}]+)\}/g;
let match;
while ((match = ruleRegex.exec(cssContent)) !== null) {
  const selectorGroup = match[1];
  const props = match[2];
  const selectors = selectorGroup.split(',').map(s => s.trim());
  cssRules.push({ selectors, props });
}

console.log(`Parsed ${cssRules.length} dark mode rules from admin-dark.css`);

// Helper to test if a class token in an HTML element would be matched by a selector
function matchesSelector(token, selector) {
  // Direct class match like `.bg-white` or `.bg-amber-50\/80`
  const cleanSel = selector.replace(/:not\([^)]+\)/g, ''); // ignore :not for base check
  const isHoverSel = cleanSel.includes(':hover');
  const isFocusSel = cleanSel.includes(':focus');
  const isActiveSel = cleanSel.includes(':active');

  const isTokenHover = token.startsWith('hover:');
  const isTokenFocus = token.startsWith('focus:');
  const isTokenActive = token.startsWith('active:');
  const isTokenGroupHover = token.startsWith('group-hover:');

  // Attribute selector pattern like `[class*="bg-amber-50"]`
  const attrMatches = cleanSel.match(/\[class\*="([^"]+)"\]/g);
  if (attrMatches) {
    for (const am of attrMatches) {
      const val = am.match(/\[class\*="([^"]+)"\]/)[1];
      if (token.includes(val)) {
        // Check if excluded by :not
        const notMatches = selector.match(/:not\(\[class\*="([^"]+)"\]\)/g);
        let excluded = false;
        if (notMatches) {
          for (const nm of notMatches) {
            const notVal = nm.match(/:not\(\[class\*="([^"]+)"\]\)/)[1];
            if (token.includes(notVal)) {
              excluded = true;
              break;
            }
          }
        }
        if (!excluded) {
          if (isHoverSel && !isTokenHover) return false;
          if (!isHoverSel && isTokenHover) return false;
          return true;
        }
      }
    }
  }

  // Exact class pattern
  const classMatches = cleanSel.match(/\.([a-zA-Z0-9_\-\\\/\[\]\#\:\.\%]+)/g);
  if (classMatches) {
    for (const cm of classMatches) {
      const className = cm.slice(1).replace(/\\/g, '');
      if (token === className) return true;
    }
  }

  return false;
}

function isCovered(token) {
  for (const rule of cssRules) {
    for (const sel of rule.selectors) {
      if (matchesSelector(token, sel)) return true;
    }
  }
  return false;
}

// 1. Audit Light Backgrounds
const lightBgs = tokensData.bgs.filter(b => {
  // Exclude dark/vibrant classes that should NOT be modified
  if (b.startsWith('dark:')) return false;
  if (b.startsWith('file:')) return false;
  if (b === 'bg-amber-500' || b === 'bg-amber-600' || b === 'hover:bg-amber-600' || b === 'hover:bg-amber-700') return false;
  if (b === 'bg-emerald-500' || b === 'bg-emerald-600' || b === 'bg-emerald-700' || b === 'bg-emerald-400' || b === 'hover:bg-emerald-500' || b === 'hover:bg-emerald-800') return false;
  if (b === 'bg-red-500' || b === 'bg-red-600' || b === 'hover:bg-red-700') return false;
  if (b === 'bg-purple-500' || b === 'bg-purple-600' || b === 'bg-purple-400' || b === 'hover:bg-purple-700') return false;
  if (b === 'bg-blue-500' || b === 'bg-blue-600' || b === 'hover:bg-blue-700') return false;
  if (b === 'bg-indigo-600' || b === 'hover:bg-indigo-600') return false;
  if (b === 'bg-[#0F172A]' || b === 'hover:bg-slate-800') return false;
  if (b.startsWith('bg-gradient-')) return false;
  return true;
});

// 2. Audit Dark Texts
const darkTexts = tokensData.texts.filter(t => {
  if (t.startsWith('dark:')) return false;
  if (t.startsWith('file:')) return false;
  if (t.startsWith('sm:')) return false;
  if (t.startsWith('text-[') && !t.includes('#')) return false; // size
  if (['text-2xl', 'text-3xl', 'text-xl', 'text-lg', 'text-sm', 'text-xs', 'text-base', 'text-copy', 'text-small', 'text-subtitle', 'text-section-title', 'text-center', 'text-left', 'text-right', 'text-align:'].includes(t)) return false;
  if (['text-white', 'text-amber-200', 'text-amber-300', 'text-emerald-200', 'text-emerald-300', 'text-emerald-400', 'text-purple-200', 'text-purple-300', 'text-purple-400', 'text-slate-200', 'text-slate-300', 'text-amber-500', 'text-blue-500', 'text-emerald-600', 'text-purple-600', 'text-red-500', 'text-red-600'].includes(t)) return false;
  return true;
});

// 3. Audit Light Borders
const lightBorders = tokensData.borders.filter(b => {
  if (b.startsWith('dark:')) return false;
  if (b.startsWith('file:')) return false;
  if (b.startsWith('focus:')) return false;
  if (['border-2', 'border-b', 'border-r', 'border-t', 'border-collapse', 'border-transparent', 'last:border-b-0', 'sm:border-t-0', 'border-radius:'].includes(b)) return false;
  if (['border-amber-500', 'border-emerald-500', 'border-red-500', 'border-white/10', 'border-white/15', 'border-white/20'].includes(b)) return false;
  return true;
});

console.log(`\n=== CHECKING LIGHT BACKGROUNDS (${lightBgs.length} items) ===`);
const unhandledBgs = [];
for (const b of lightBgs) {
  const covered = isCovered(b);
  if (!covered) unhandledBgs.push(b);
  console.log(` ${covered ? '✓' : '✗'} ${b}`);
}

console.log(`\n=== CHECKING DARK TEXTS (${darkTexts.length} items) ===`);
const unhandledTexts = [];
for (const t of darkTexts) {
  const covered = isCovered(t);
  if (!covered) unhandledTexts.push(t);
  console.log(` ${covered ? '✓' : '✗'} ${t}`);
}

console.log(`\n=== CHECKING LIGHT BORDERS (${lightBorders.length} items) ===`);
const unhandledBorders = [];
for (const b of lightBorders) {
  const covered = isCovered(b);
  if (!covered) unhandledBorders.push(b);
  console.log(` ${covered ? '✓' : '✗'} ${b}`);
}

console.log('\n========================================');
console.log(`Unhandled Backgrounds: ${unhandledBgs.length}`);
if (unhandledBgs.length) console.log(unhandledBgs);
console.log(`Unhandled Texts: ${unhandledTexts.length}`);
if (unhandledTexts.length) console.log(unhandledTexts);
console.log(`Unhandled Borders: ${unhandledBorders.length}`);
if (unhandledBorders.length) console.log(unhandledBorders);
console.log('========================================');

if (unhandledBgs.length === 0 && unhandledTexts.length === 0 && unhandledBorders.length === 0) {
  console.log('🎉 100% COVERAGE! All light backgrounds, dark texts, and borders are covered!');
}
