import assert from 'node:assert/strict';
import { webcrypto } from 'node:crypto';

const iterations = 310000;
const encoder = new TextEncoder();
const decoder = new TextDecoder();

async function deriveKey(password, salt) {
  const material = await webcrypto.subtle.importKey('raw', encoder.encode(password), 'PBKDF2', false, ['deriveKey']);
  return webcrypto.subtle.deriveKey(
    { name: 'PBKDF2', salt, iterations, hash: 'SHA-256' },
    material,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

const original = {
  format: 'dvp-local-backup',
  version: 1,
  app: 'Деньги в порядке',
  data: {
    dvp_user_name: 'Тестовый пользователь',
    balance_module: JSON.stringify({ income: 100000, expenses: [25000, 15000] }),
    module1_completed: 'true'
  }
};

const password = 'test-passphrase-2026';
const salt = webcrypto.getRandomValues(new Uint8Array(16));
const iv = webcrypto.getRandomValues(new Uint8Array(12));
const key = await deriveKey(password, salt);
const encrypted = await webcrypto.subtle.encrypt(
  { name: 'AES-GCM', iv },
  key,
  encoder.encode(JSON.stringify(original))
);

const decrypted = await webcrypto.subtle.decrypt(
  { name: 'AES-GCM', iv },
  await deriveKey(password, salt),
  encrypted
);
assert.deepEqual(JSON.parse(decoder.decode(decrypted)), original);

await assert.rejects(
  webcrypto.subtle.decrypt(
    { name: 'AES-GCM', iv },
    await deriveKey('wrong-password', salt),
    encrypted
  ),
  'Wrong password must not decrypt the backup'
);

console.log('OK: AES-256-GCM backup round-trip and wrong-password rejection.');
