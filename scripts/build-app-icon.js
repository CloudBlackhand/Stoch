/**
 * Gera build/icon.ico e app/assets/icon.png a partir de um SVG (envelope / carta).
 * Requer: npm install (sharp, png-to-ico em devDependencies).
 */
const fs = require('fs');
const path = require('path');

const sharp = require('sharp');
const pngToIco = require('png-to-ico');

const ROOT = path.join(__dirname, '..');
const BUILD_DIR = path.join(ROOT, 'build');
const ASSETS_DIR = path.join(ROOT, 'app', 'assets');

// Ícone simples: envelope sobre fundo alinhado à UI (#0f172a)
const ENVELOPE_SVG = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
  <rect width="512" height="512" fill="#0f172a"/>
  <rect x="88" y="152" width="336" height="256" rx="20" fill="#1e293b" stroke="#64748b" stroke-width="10"/>
  <path d="M88 168 L256 292 L424 168" fill="none" stroke="#e2e8f0" stroke-width="12" stroke-linejoin="round" stroke-linecap="round"/>
  <rect x="200" y="248" width="112" height="72" rx="8" fill="#334155" stroke="#94a3b8" stroke-width="6"/>
</svg>`;

async function main() {
  fs.mkdirSync(BUILD_DIR, { recursive: true });
  fs.mkdirSync(ASSETS_DIR, { recursive: true });

  const svgBuf = Buffer.from(ENVELOPE_SVG, 'utf8');
  const sizes = [16, 32, 48, 256];
  const pngBuffers = await Promise.all(
    sizes.map((s) => sharp(svgBuf).resize(s, s).png().toBuffer())
  );

  const icoBuffer = await pngToIco(pngBuffers);
  fs.writeFileSync(path.join(BUILD_DIR, 'icon.ico'), icoBuffer);

  const png256 = await sharp(svgBuf).resize(256, 256).png().toBuffer();
  fs.writeFileSync(path.join(ASSETS_DIR, 'icon.png'), png256);

  console.log('OK: build/icon.ico e app/assets/icon.png');
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
