import fs from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';
import { MEDIA_DIR } from '../config.js';

const svg = `
<svg width="1080" height="1080" viewBox="0 0 1080 1080" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#0A192F"/>
      <stop offset="55%" stop-color="#093A8E"/>
      <stop offset="100%" stop-color="#0A64E0"/>
    </linearGradient>
    <radialGradient id="r" cx="78%" cy="22%" r="55%">
      <stop offset="0%" stop-color="#38BDF8" stop-opacity="0.38"/>
      <stop offset="100%" stop-color="#0A64E0" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect width="1080" height="1080" fill="url(#g)"/>
  <rect width="1080" height="1080" fill="url(#r)"/>
  <circle cx="540" cy="540" r="460" fill="none" stroke="#FFFFFF" stroke-opacity="0.14" stroke-width="6"/>
  <rect x="430" y="255" width="220" height="12" rx="6" fill="#38BDF8"/>
  <text x="540" y="520" text-anchor="middle" font-family="Segoe UI, DejaVu Sans, Arial, sans-serif" font-size="245" font-weight="900" fill="#FFFFFF" letter-spacing="-6">M365</text>
  <text x="540" y="635" text-anchor="middle" font-family="Segoe UI, DejaVu Sans, Arial, sans-serif" font-size="84" font-weight="700" fill="#E2E8F0" letter-spacing="14">EMPRESAS</text>
  <rect x="300" y="715" width="480" height="64" rx="32" fill="#FFFFFF" fill-opacity="0.16"/>
  <text x="540" y="758" text-anchor="middle" font-family="Segoe UI, DejaVu Sans, Arial, sans-serif" font-size="32" font-weight="700" fill="#FFFFFF" letter-spacing="4">POR IMPERIUM I.T.</text>
</svg>`;

await fs.mkdir(MEDIA_DIR, { recursive: true });
const outPath = path.join(MEDIA_DIR, 'avatar-m365.png');
const buf = await sharp(Buffer.from(svg)).png().toBuffer();
await fs.writeFile(outPath, buf);

const extraOut = process.argv[2];
if (extraOut) {
  await fs.mkdir(path.dirname(extraOut), { recursive: true });
  await fs.writeFile(extraOut, buf);
}
console.log(`Avatar gerado: ${outPath} (${buf.length} bytes)`);
