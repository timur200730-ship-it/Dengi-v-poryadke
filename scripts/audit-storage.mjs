import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const htmlFiles = fs.readdirSync(root).filter(name => name.endsWith('.html')).sort();
const discovered = new Map();
const unresolved = [];

function add(key, file, expression) {
  if (!discovered.has(key)) discovered.set(key, []);
  discovered.get(key).push({ file, expression });
}

for (const file of htmlFiles) {
  const source = fs.readFileSync(path.join(root, file), 'utf8');
  const constants = new Map();
  for (const match of source.matchAll(/const\s+(PAGE_KEY|STORAGE_KEY|TEXT_KEY)\s*=\s*(['"])([^'"]+)\2\s*;/g)) {
    constants.set(match[1], match[3]);
  }

  const hasDynamicSavedHtmlKey = /localStorage\.(?:getItem|setItem|removeItem)\(\s*['"]saved_html_['"]\s*\+\s*PAGE_KEY/.test(source);
  for (const match of source.matchAll(/localStorage\.(?:getItem|setItem|removeItem)\(\s*(['"])([^'"]+)\1/g)) {
    if (match[2] === 'saved_html_' && hasDynamicSavedHtmlKey) continue;
    add(match[2], file, match[0]);
  }

  for (const match of source.matchAll(/localStorage\.(?:getItem|setItem|removeItem)\(\s*(PAGE_KEY|STORAGE_KEY|TEXT_KEY)\s*\)/g)) {
    const key = constants.get(match[1]);
    if (key) add(key, file, match[1]);
    else unresolved.push({ file, expression: match[1] });
  }

  if (/localStorage\.(?:getItem|setItem|removeItem)\(\s*\x60module\$\{i\}_completed\x60/.test(source)) {
    for (let i = 1; i <= 5; i++) add('module' + i + '_completed', file, 'module\${i}_completed');
  }

  if (/localStorage\.(?:getItem|setItem|removeItem)\(\s*['"]saved_html_['"]\s*\+\s*PAGE_KEY/.test(source)) {
    add('saved_html_' + file, file, "'saved_html_' + PAGE_KEY");
  }

  for (const match of source.matchAll(/localStorage\.(?:getItem|setItem|removeItem)\(\s*([A-Za-z_$][\w$]*)\s*\)/g)) {
    if (!['PAGE_KEY', 'STORAGE_KEY', 'TEXT_KEY'].includes(match[1])) {
      const key = constants.get(match[1]);
      if (key) add(key, file, match[1]);
      else unresolved.push({ file, expression: match[1] });
    }
  }
}

const profile = fs.readFileSync(path.join(root, 'profile.html'), 'utf8');
const resetBlock = profile.match(/const\s+RESET_KEYS\s*=\s*Object\.freeze\(\[([\s\S]*?)\]\);/);
if (!resetBlock) {
  console.error('FAIL: RESET_KEYS block not found in profile.html');
  process.exit(1);
}
const resetKeys = new Set([...resetBlock[1].matchAll(/['"]([^'"]+)['"]/g)].map(match => match[1]));
const discoveredKeys = new Set(discovered.keys());
const missing = [...discoveredKeys].filter(key => !resetKeys.has(key)).sort();
const stale = [...resetKeys].filter(key => !discoveredKeys.has(key)).sort();

console.log('Scanned ' + htmlFiles.length + ' HTML files.');
console.log('Discovered ' + discoveredKeys.size + ' unique localStorage keys.');
console.log('RESET_KEYS contains ' + resetKeys.size + ' entries.');
console.log('Discovered keys:');
for (const key of [...discoveredKeys].sort()) console.log('  - ' + key);
if (missing.length) {
  console.error('FAIL: keys used by the app but missing from RESET_KEYS:');
  for (const key of missing) console.error('  - ' + key);
}
if (stale.length) {
  console.warn('WARN: RESET_KEYS entries not detected in current storage calls (review before removal):');
  for (const key of stale) console.warn('  - ' + key);
}
if (unresolved.length) {
  console.warn('WARN: dynamic localStorage expressions need manual review:');
  for (const item of unresolved) console.warn('  - ' + item.file + ': ' + item.expression);
}
if (missing.length) process.exit(1);
console.log('OK: reset whitelist covers every statically discovered application key.');
