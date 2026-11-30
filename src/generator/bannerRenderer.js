import fs from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';
import { MEDIA_DIR } from '../config.js';

const svg = `
<svg width="1128" height="191" viewBox="0 0 1128 191" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#0A192F"/>
      <stop offset="55%" stop-color="#093A8E"/>
      <stop offset="100%" stop-color="#0A64E0"/>
    </linearGradient>
    <radialGradient id="glow" cx="88%" cy="25%" r="45%">
      <stop offset="0%" stop-color="#38BDF8" stop-opacity="0.35"/>
      <stop offset="100%" stop-color="#0A64E0" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect width="1128" height="191" fill="url(#bg)"/>
  <rect width="1128" height="191" fill="url(#glow)"/>
  <circle cx="1040" cy="95" r="130" fill="none" stroke="#FFFFFF" stroke-opacity="0.10" stroke-width="2"/>
  <circle cx="1040" cy="95" r="85" fill="none" stroke="#FFFFFF" stroke-opacity="0.14" stroke-width="2"/>
  <rect x="210" y="34" width="68" height="6" rx="3" fill="#38BDF8"/>
  <text x="210" y="88" font-family="Segoe UI, DejaVu Sans, Arial, sans-serif" font-size="44" font-weight="800" fill="#FFFFFF">M365 Empresas</text>
  <text x="210" y="126" font-family="Segoe UI, DejaVu Sans, Arial, sans-serif" font-size="20" font-weight="400" fill="#E2E8F0">Licenciamento Corporativo, Segurança em Nuvem, Copilot, Teams &amp; NCE</text>
  <text x="210" y="158" font-family="Segoe UI, DejaVu Sans, Arial, sans-serif" font-size="16" font-weight="600" fill="#93C5FD">Parceiro Autorizado Microsoft  •  microsoft365empresas.com.br</text>
</svg>`;

await fs.mkdir(MEDIA_DIR, { recursive: true });
const outPath = path.join(MEDIA_DIR, 'banner-linkedin-m365.png');
const buf = await sharp(Buffer.from(svg)).png().toBuffer();
await fs.writeFile(outPath, buf);

const uploadDir = process.argv[2];
if (uploadDir) {
  await fs.mkdir(uploadDir, { recursive: true });
  await fs.writeFile(path.join(uploadDir, 'banner-linkedin-m365.png'), buf);
  await fs.copyFile(path.join(MEDIA_DIR, 'logo-m365-oficial.png'), path.join(uploadDir, 'logo-m365-oficial.png'));
}
console.log(`LinkedIn banner + logo staged: ${outPath} (${buf.length} bytes)`);
