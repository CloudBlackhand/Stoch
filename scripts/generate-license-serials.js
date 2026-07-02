#!/usr/bin/env node
/**
 * Gera 20 seriais aleatórios (formato MS-XXXX-XXXX-XXXX) e os respetivos hashes SHA-256.
 *
 * - Escreve lista em claro em scripts/license-serials-PRIVATE.txt (não commitar — ver .gitignore na raiz).
 * - Imprime o bloco para colar em app/license/allowed-serial-hashes.js
 *
 * Uso: node scripts/generate-license-serials.js
 *      npm run gen:license-serials
 */
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const COUNT = 20;
const PRIVATE_OUT = path.join(__dirname, 'license-serials-PRIVATE.txt');

function randomSerial() {
  const hex = crypto.randomBytes(6).toString('hex').toUpperCase();
  return `MS-${hex.slice(0, 4)}-${hex.slice(4, 8)}-${hex.slice(8, 12)}`;
}

function normalizeForHash(serial) {
  return String(serial)
    .trim()
    .toUpperCase()
    .replace(/\s+/g, '');
}

const serials = [];
for (let i = 0; i < COUNT; i += 1) {
  serials.push(randomSerial());
}

const hashes = serials.map((s) =>
  crypto.createHash('sha256').update(normalizeForHash(s), 'utf8').digest('hex')
);

const privateLines = [
  'GUARDAR EM LOCAL PRIVADO — não commitar este ficheiro em repositório público.',
  'Índice\\tSerial',
  ...serials.map((s, i) => `${i + 1}\t${s}`),
  '',
];
fs.writeFileSync(PRIVATE_OUT, privateLines.join('\n'), 'utf8');

console.log('');
console.log('Ficheiro privado (local):', PRIVATE_OUT);
console.log('');
console.log('--- Copiar para app/license/allowed-serial-hashes.js (substituir ALLOWED_SERIAL_HASHES) ---');
console.log('');
console.log('  ALLOWED_SERIAL_HASHES: new Set([');
hashes.forEach((h) => console.log(`    '${h}',`));
console.log('  ]),');
console.log('');
console.log('--- Fim ---');
console.log('');
