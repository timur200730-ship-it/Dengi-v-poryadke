import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { spawnSync } from 'node:child_process';

const root = process.cwd();
const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'dvp-inline-js-'));
const htmlFiles = fs.readdirSync(root).filter(name => name.endsWith('.html')).sort();
let checked = 0;
let failed = 0;

for (const file of htmlFiles) {
  const html = fs.readFileSync(path.join(root, file), 'utf8');
  const scriptTag = /<script\b([^>]*)>([\s\S]*?)<\/script\s*>/gi;
  let match;
  let index = 0;

  while ((match = scriptTag.exec(html)) !== null) {
    const attrs = match[1] || '';
    const code = match[2] || '';
    if (/\bsrc\s*=/i.test(attrs) || !code.trim()) continue;
    if (/\btype\s*=\s*["'](?:application\/json|application\/ld\+json|importmap)["']/i.test(attrs)) continue;

    const isModule = /\btype\s*=\s*["']module["']/i.test(attrs);
    const extension = isModule ? 'mjs' : 'js';
    const safeName = file.replace(/[^a-z0-9_-]/gi, '_');
    const tempFile = path.join(tempDir, safeName + '-' + index++ + '.' + extension);
    fs.writeFileSync(tempFile, code, 'utf8');
    const result = spawnSync(process.execPath, ['--check', tempFile], { encoding: 'utf8' });
    checked++;

    if (result.status !== 0) {
      failed++;
      console.error('FAIL ' + file + ' inline script #' + index + '\n' + (result.stderr || result.stdout));
    }
  }
}

for (const jsonFile of ['manifest.json', 'version.json']) {
  try {
    JSON.parse(fs.readFileSync(path.join(root, jsonFile), 'utf8'));
    console.log('OK JSON ' + jsonFile);
  } catch (error) {
    failed++;
    console.error('FAIL JSON ' + jsonFile + ': ' + error.message);
  }
}

fs.rmSync(tempDir, { recursive: true, force: true });
console.log('Checked ' + htmlFiles.length + ' HTML files and ' + checked + ' inline JavaScript blocks; failures: ' + failed + '.');
if (failed) process.exitCode = 1;
