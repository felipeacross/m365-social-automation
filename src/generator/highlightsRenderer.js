import fs from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';
import { BRAND, MEDIA_DIR } from '../config.js';

const OUT_DIR = path.join(MEDIA_DIR, 'destaques');

function escapeXml(str = '') {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function wrapLines(text = '', maxChars = 30, maxLines = 4) {
  const words = String(text).replace(/\s+/g, ' ').trim().split(' ');
  const lines = [];
  let current = '';
  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (candidate.length <= maxChars) {
      current = candidate;
    } else {
      if (lines.length === maxLines - 1) break;
      if (current) lines.push(current);
      current = word;
    }
  }
  if (current && lines.length < maxLines) lines.push(current);
  return lines;
}

function tspans(lines, x, y, lh) {
  return lines.map((l, i) => `<tspan x="${x}" y="${y + i * lh}">${escapeXml(l)}</tspan>`).join('');
}

const HIGHLIGHTS = [
  {
    key: 'quem-somos',
    coverLabel: 'QUEM SOMOS',
    iconSvg: `
      <rect x="440" y="340" width="200" height="220" rx="22" fill="none" stroke="#FFFFFF" stroke-width="20"/>
      <path d="M490 420 H590 M490 475 H590 M490 530 H550" stroke="#38BDF8" stroke-width="18" stroke-linecap="round"/>
      <circle cx="620" cy="360" r="46" fill="#38BDF8"/>
      <path d="M600 360 L615 375 L644 344" fill="none" stroke="#0A192F" stroke-width="14" stroke-linecap="round" stroke-linejoin="round"/>`,
    badge: 'PARCEIRO AUTORIZADO MICROSOFT',
    title: 'Quem é a M365 Empresas?',
    subtitle: 'Especialistas em licenciamento corporativo, segurança em nuvem e produtividade para PMEs e grandes empresas no Brasil.',
    bullets: [
      'Licenciamento oficial NCE, Perpétuo, Educacional e ONGs',
      'Faturamento nacional em Reais (Boleto Bancário + Nota Fiscal)',
      'Suporte consultivo para economizar e blindar seu ambiente',
    ],
    footerCta: 'Siga @m365empresas • microsoft365empresas.com.br',
  },
  {
    key: 'planos-m365',
    coverLabel: 'PLANOS M365',
    iconSvg: `
      <rect x="405" y="330" width="120" height="120" rx="20" fill="#FFFFFF"/>
      <rect x="555" y="330" width="120" height="120" rx="20" fill="#38BDF8"/>
      <rect x="405" y="480" width="120" height="120" rx="20" fill="#38BDF8" fill-opacity="0.75"/>
      <rect x="555" y="480" width="120" height="120" rx="20" fill="#FFFFFF" fill-opacity="0.85"/>`,
    badge: 'GUIA RÁPIDO DE PLANOS',
    title: 'Basic, Standard ou Premium: qual escolher?',
    subtitle: 'Escolha o plano exato para cada cargo e pare de pagar caro em licenças erradas.',
    bullets: [
      'Business Basic: e-mail Exchange, Teams e Office na Web (equipe de campo)',
      'Business Standard: tudo do Basic + Excel, Word e Outlook instalados no PC',
      'Business Premium: inclui Intune, Defender e segurança avançada LGPD',
    ],
    footerCta: 'Compare todos os planos em microsoft365empresas.com.br',
  },
  {
    key: 'seguranca',
    coverLabel: 'SEGURANÇA',
    iconSvg: `
      <path d="M540 315 L675 370 V475 C675 565 615 630 540 660 C465 630 405 565 405 475 V370 Z" fill="none" stroke="#FFFFFF" stroke-width="22" stroke-linejoin="round"/>
      <path d="M485 485 L525 525 L605 440" fill="none" stroke="#38BDF8" stroke-width="22" stroke-linecap="round" stroke-linejoin="round"/>`,
    badge: 'BLINDAGEM CORPORATIVA',
    title: 'Sua nuvem está realmente protegida?',
    subtitle: 'Os 4 pilares de segurança que evitam invasões, sequestro de dados e multas LGPD.',
    bullets: [
      'MFA obrigatório + bloqueio de acessos suspeitos (Entra ID)',
      'Backup independente da nuvem (OneDrive não é backup eterno)',
      'Criptografia BitLocker + limpeza remota de notebooks (Intune)',
    ],
    footerCta: 'Peça um diagnóstico em microsoft365empresas.com.br',
  },
  {
    key: 'fale-conosco',
    coverLabel: 'CONTATO',
    iconSvg: `
      <rect x="395" y="345" width="290" height="205" rx="34" fill="none" stroke="#FFFFFF" stroke-width="22"/>
      <path d="M475 550 L440 615 L535 550" fill="#FFFFFF"/>
      <circle cx="485" cy="448" r="16" fill="#38BDF8"/>
      <circle cx="540" cy="448" r="16" fill="#38BDF8"/>
      <circle cx="595" cy="448" r="16" fill="#38BDF8"/>`,
    badge: 'ATENDIMENTO CORPORATIVO',
    title: 'Fale com um especialista Microsoft 365',
    subtitle: 'Cotação rápida de licenças, renovação NCE, migração de e-mails e suporte dedicado.',
    bullets: [
      'Site e catálogo completo: microsoft365empresas.com.br',
      'Telefone / WhatsApp comercial: (31) 3568-5408',
      'E-mail: contato@microsoft365empresas.com.br',
    ],
    footerCta: 'Toque no link da bio ou chame no Direct!',
  },
];

function buildCoverSvg(item) {
  return `
<svg width="1080" height="1080" viewBox="0 0 1080 1080" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#0A192F"/>
      <stop offset="55%" stop-color="#093A8E"/>
      <stop offset="100%" stop-color="${BRAND.colors.primary}"/>
    </linearGradient>
  </defs>
  <rect width="1080" height="1080" fill="url(#bg)"/>
  <circle cx="540" cy="540" r="450" fill="none" stroke="#FFFFFF" stroke-opacity="0.16" stroke-width="8"/>
  ${item.iconSvg}
  <text x="540" y="760" text-anchor="middle" font-family="Segoe UI, DejaVu Sans, Arial, sans-serif" font-size="56" font-weight="800" fill="#FFFFFF" letter-spacing="4">${escapeXml(item.coverLabel)}</text>
</svg>`;
}

function buildStorySvg(item) {
  const titleLines = wrapLines(item.title, 20, 3);
  const subLines = wrapLines(item.subtitle, 44, 3);
  const subY = 390 + titleLines.length * 88 + 30;

  const cardsSvg = item.bullets
    .map((b, i) => {
      const y = 840 + i * 245;
      const lines = wrapLines(b, 36, 3);
      return `
      <rect x="72" y="${y}" width="936" height="205" rx="28" fill="#FFFFFF" fill-opacity="0.96"/>
      <rect x="112" y="${y + 42}" width="64" height="52" rx="14" fill="#EFF6FF"/>
      <text x="144" y="${y + 78}" text-anchor="middle" font-family="Segoe UI, DejaVu Sans, Arial, sans-serif" font-size="28" font-weight="800" fill="${BRAND.colors.primary}">0${i + 1}</text>
      <text font-family="Segoe UI, DejaVu Sans, Arial, sans-serif" font-size="34" font-weight="600" fill="${BRAND.colors.ink}">
        ${tspans(lines, 204, y + 74, 48)}
      </text>`;
    })
    .join('');

  return `
<svg width="1080" height="1920" viewBox="0 0 1080 1920" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="sbg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#0A192F"/>
      <stop offset="50%" stop-color="#093A8E"/>
      <stop offset="100%" stop-color="${BRAND.colors.primary}"/>
    </linearGradient>
    <radialGradient id="sglow" cx="85%" cy="12%" r="50%">
      <stop offset="0%" stop-color="#38BDF8" stop-opacity="0.34"/>
      <stop offset="100%" stop-color="#0A64E0" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect width="1080" height="1920" fill="url(#sbg)"/>
  <rect width="1080" height="1920" fill="url(#sglow)"/>

  <!-- Safe top zone below Instagram username bar -->
  <rect x="72" y="215" width="520" height="56" rx="28" fill="#38BDF8" fill-opacity="0.22" stroke="#38BDF8" stroke-opacity="0.5" stroke-width="2"/>
  <text x="332" y="252" text-anchor="middle" font-family="Segoe UI, DejaVu Sans, Arial, sans-serif" font-size="23" font-weight="700" fill="#FFFFFF">${escapeXml(item.badge)}</text>

  <text font-family="Segoe UI, DejaVu Sans, Arial, sans-serif" font-size="72" font-weight="800" fill="#FFFFFF">
    ${tspans(titleLines, 72, 390, 88)}
  </text>

  <text font-family="Segoe UI, DejaVu Sans, Arial, sans-serif" font-size="36" font-weight="400" fill="#E2E8F0">
    ${tspans(subLines, 72, subY, 50)}
  </text>

  ${cardsSvg}

  <!-- Bottom CTA (above Instagram reply bar) -->
  <rect x="72" y="1635" width="936" height="96" rx="48" fill="#FFFFFF"/>
  <text x="540" y="1694" text-anchor="middle" font-family="Segoe UI, DejaVu Sans, Arial, sans-serif" font-size="30" font-weight="800" fill="${BRAND.colors.primary}">${escapeXml(item.footerCta)}</text>
  <text x="540" y="1786" text-anchor="middle" font-family="Segoe UI, DejaVu Sans, Arial, sans-serif" font-size="24" font-weight="500" fill="#CBD5E1">${escapeXml(BRAND.shortName)} • ${escapeXml(BRAND.partnerLabel)}</text>
</svg>`;
}

export async function renderHighlights() {
  await fs.mkdir(OUT_DIR, { recursive: true });
  const results = [];

  for (const item of HIGHLIGHTS) {
    const coverFile = `capa-${item.key}.jpg`;
    const storyFile = `story-${item.key}.jpg`;

    await sharp(Buffer.from(buildCoverSvg(item)))
      .jpeg({ quality: 92, mozjpeg: true })
      .toFile(path.join(OUT_DIR, coverFile));

    await sharp(Buffer.from(buildStorySvg(item)))
      .jpeg({ quality: 92, mozjpeg: true })
      .toFile(path.join(OUT_DIR, storyFile));

    results.push({
      key: item.key,
      label: item.coverLabel,
      coverPath: path.join(OUT_DIR, coverFile),
      storyPath: path.join(OUT_DIR, storyFile),
      coverUrl: BRAND.publicMediaBaseUrl ? `${BRAND.publicMediaBaseUrl}/destaques/${coverFile}` : null,
      storyUrl: BRAND.publicMediaBaseUrl ? `${BRAND.publicMediaBaseUrl}/destaques/${storyFile}` : null,
    });
  }

  return results;
}

const isDirectRun = process.argv[1] && import.meta.url.endsWith(process.argv[1].replace(/\\/g, '/').split('/').pop());
if (isDirectRun) {
  const out = await renderHighlights();
  console.log(`✅ Geradas 4 capas de Destaques + 4 Stories verticais em ${OUT_DIR}:`);
  out.forEach((o) => console.log(`  - ${o.label}: ${o.coverFile || o.coverPath} | ${o.storyUrl}`));
}
