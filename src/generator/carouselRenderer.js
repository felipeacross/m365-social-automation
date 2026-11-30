import fs from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';
import { BRAND, MEDIA_DIR } from '../config.js';

const WIDTH = 1080;
const HEIGHT = 1350;

function escapeXml(str = '') {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function wrapLines(text = '', maxChars = 28, maxLines = 5) {
  const words = String(text).replace(/\s+/g, ' ').trim().split(' ');
  const lines = [];
  let current = '';
  let truncated = false;

  for (let i = 0; i < words.length; i++) {
    const word = words[i];
    const candidate = current ? `${current} ${word}` : word;
    if (candidate.length <= maxChars) {
      current = candidate;
    } else {
      if (lines.length === maxLines - 1) {
        truncated = true;
        break;
      }
      if (current) lines.push(current);
      current = word;
    }
  }

  if (current && lines.length < maxLines) {
    lines.push(current);
  }
  if (truncated && lines.length > 0) {
    lines[lines.length - 1] = lines[lines.length - 1].replace(/[.,;:\s]+$/, '') + '…';
  }
  return lines;
}

function renderTspans(lines, x, startY, lineHeight) {
  return lines
    .map((line, i) => `<tspan x="${x}" y="${startY + i * lineHeight}">${escapeXml(line)}</tspan>`)
    .join('');
}

function buildCoverSvg({ category, title, subtitle, tone, totalSlides }) {
  const isAlert = tone === 'alerta';
  const badgeBg = isAlert ? BRAND.colors.alert : BRAND.colors.amber;
  const badgeText = isAlert ? '#FFFFFF' : '#18181B';
  const titleLines = wrapLines(title, 24, 5);
  const subLines = wrapLines(subtitle, 46, 3);
  const subStartY = 390 + titleLines.length * 86 + 34;

  return `
<svg width="${WIDTH}" height="${HEIGHT}" viewBox="0 0 ${WIDTH} ${HEIGHT}" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="bgGrad" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#0A192F"/>
      <stop offset="55%" stop-color="#093A8E"/>
      <stop offset="100%" stop-color="${BRAND.colors.primary}"/>
    </linearGradient>
    <radialGradient id="glow" cx="85%" cy="15%" r="55%">
      <stop offset="0%" stop-color="#38BDF8" stop-opacity="0.32"/>
      <stop offset="100%" stop-color="#0A64E0" stop-opacity="0"/>
    </radialGradient>
  </defs>

  <rect width="${WIDTH}" height="${HEIGHT}" fill="url(#bgGrad)"/>
  <rect width="${WIDTH}" height="${HEIGHT}" fill="url(#glow)"/>

  <!-- Decorative subtle grid accents -->
  <circle cx="960" cy="180" r="220" fill="none" stroke="#FFFFFF" stroke-opacity="0.08" stroke-width="2"/>
  <circle cx="960" cy="180" r="140" fill="none" stroke="#FFFFFF" stroke-opacity="0.10" stroke-width="2"/>

  <!-- Top bar -->
  <rect x="80" y="76" width="380" height="52" rx="26" fill="${badgeBg}"/>
  <text x="270" y="110" text-anchor="middle" font-family="Segoe UI, DejaVu Sans, Arial, sans-serif" font-size="23" font-weight="700" fill="${badgeText}">${escapeXml(category.toUpperCase())}</text>

  <text x="1000" y="110" text-anchor="end" font-family="Segoe UI, DejaVu Sans, Arial, sans-serif" font-size="26" font-weight="700" fill="#FFFFFF" fill-opacity="0.8">01 / 0${totalSlides}</text>

  <!-- Accent vertical bar -->
  <rect x="80" y="290" width="96" height="10" rx="5" fill="#38BDF8"/>

  <!-- Main Headline -->
  <text font-family="Segoe UI, DejaVu Sans, Arial, sans-serif" font-size="68" font-weight="800" fill="#FFFFFF">
    ${renderTspans(titleLines, 80, 390, 86)}
  </text>

  <!-- Subtitle -->
  <text font-family="Segoe UI, DejaVu Sans, Arial, sans-serif" font-size="34" font-weight="400" fill="#E2E8F0">
    ${renderTspans(subLines, 80, subStartY, 48)}
  </text>

  <!-- Bottom CTA pill -->
  <rect x="80" y="1120" width="920" height="2" fill="#FFFFFF" fill-opacity="0.18"/>
  <text x="80" y="1192" font-family="Segoe UI, DejaVu Sans, Arial, sans-serif" font-size="30" font-weight="700" fill="#FFFFFF">${escapeXml(BRAND.shortName)}</text>
  <text x="80" y="1232" font-family="Segoe UI, DejaVu Sans, Arial, sans-serif" font-size="22" font-weight="400" fill="#CBD5E1">${escapeXml(BRAND.partnerLabel)}</text>

  <rect x="740" y="1162" width="260" height="68" rx="34" fill="#FFFFFF"/>
  <text x="870" y="1206" text-anchor="middle" font-family="Segoe UI, DejaVu Sans, Arial, sans-serif" font-size="26" font-weight="800" fill="${BRAND.colors.primary}">DESLIZE →</text>
</svg>`;
}

function buildContentSlideSvg({ slideNumber, totalSlides, category, heading, body, takeaway }) {
  const headLines = wrapLines(heading, 28, 3);
  const bodyLines = wrapLines(body, 40, 7);
  const takeLines = takeaway ? wrapLines(takeaway, 42, 2) : [];

  const bodyStartY = 310 + headLines.length * 64 + 34;

  return `
<svg width="${WIDTH}" height="${HEIGHT}" viewBox="0 0 ${WIDTH} ${HEIGHT}" xmlns="http://www.w3.org/2000/svg">
  <rect width="${WIDTH}" height="${HEIGHT}" fill="${BRAND.colors.surface}"/>

  <!-- Top accent stripe -->
  <rect x="0" y="0" width="${WIDTH}" height="14" fill="${BRAND.colors.primary}"/>

  <!-- Header -->
  <text x="80" y="106" font-family="Segoe UI, DejaVu Sans, Arial, sans-serif" font-size="24" font-weight="700" fill="${BRAND.colors.primary}">${escapeXml(category.toUpperCase())}</text>
  <rect x="890" y="70" width="110" height="48" rx="24" fill="${BRAND.colors.ink}"/>
  <text x="945" y="103" text-anchor="middle" font-family="Segoe UI, DejaVu Sans, Arial, sans-serif" font-size="24" font-weight="700" fill="#FFFFFF">0${slideNumber} / 0${totalSlides}</text>

  <!-- Main card -->
  <rect x="64" y="160" width="952" height="940" rx="36" fill="#FFFFFF" stroke="${BRAND.colors.border}" stroke-width="3"/>

  <!-- Step badge inside card -->
  <rect x="116" y="210" width="76" height="52" rx="14" fill="#EFF6FF"/>
  <text x="154" y="246" text-anchor="middle" font-family="Segoe UI, DejaVu Sans, Arial, sans-serif" font-size="28" font-weight="800" fill="${BRAND.colors.primary}">0${slideNumber - 1}</text>

  <!-- Heading -->
  <text font-family="Segoe UI, DejaVu Sans, Arial, sans-serif" font-size="50" font-weight="800" fill="${BRAND.colors.ink}">
    ${renderTspans(headLines, 116, 326, 64)}
  </text>

  <!-- Divider -->
  <rect x="116" y="${bodyStartY - 24}" width="110" height="6" rx="3" fill="${BRAND.colors.primary}"/>

  <!-- Body text -->
  <text font-family="Segoe UI, DejaVu Sans, Arial, sans-serif" font-size="35" font-weight="400" fill="${BRAND.colors.muted}">
    ${renderTspans(bodyLines, 116, bodyStartY + 34, 52)}
  </text>

  ${takeLines.length ? `
  <!-- Highlight Box -->
  <rect x="116" y="920" width="848" height="132" rx="22" fill="#EFF6FF" stroke="#BFDBFE" stroke-width="2"/>
  <text font-family="Segoe UI, DejaVu Sans, Arial, sans-serif" font-size="28" font-weight="700" fill="${BRAND.colors.primaryDark}">
    ${renderTspans(takeLines, 148, 976, 40)}
  </text>
  ` : ''}

  <!-- Footer -->
  <text x="80" y="1192" font-family="Segoe UI, DejaVu Sans, Arial, sans-serif" font-size="28" font-weight="700" fill="${BRAND.colors.ink}">${escapeXml(BRAND.handle)}</text>
  <text x="80" y="1230" font-family="Segoe UI, DejaVu Sans, Arial, sans-serif" font-size="22" font-weight="400" fill="${BRAND.colors.muted}">microsoft365empresas.com.br</text>
  <text x="1000" y="1205" text-anchor="end" font-family="Segoe UI, DejaVu Sans, Arial, sans-serif" font-size="26" font-weight="700" fill="${BRAND.colors.primary}">Próximo →</text>
</svg>`;
}

function buildCtaSlideSvg({ totalSlides, ctaQuestion, shortTitle }) {
  const qLines = wrapLines(ctaQuestion, 26, 3);
  const tLines = wrapLines(shortTitle, 46, 2);

  return `
<svg width="${WIDTH}" height="${HEIGHT}" viewBox="0 0 ${WIDTH} ${HEIGHT}" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="ctaGrad" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="${BRAND.colors.primary}"/>
      <stop offset="100%" stop-color="#0A192F"/>
    </linearGradient>
  </defs>
  <rect width="${WIDTH}" height="${HEIGHT}" fill="url(#ctaGrad)"/>

  <text x="1000" y="110" text-anchor="end" font-family="Segoe UI, DejaVu Sans, Arial, sans-serif" font-size="26" font-weight="700" fill="#FFFFFF" fill-opacity="0.8">0${totalSlides} / 0${totalSlides}</text>

  <rect x="80" y="210" width="320" height="52" rx="26" fill="#FFFFFF" fill-opacity="0.16"/>
  <text x="240" y="244" text-anchor="middle" font-family="Segoe UI, DejaVu Sans, Arial, sans-serif" font-size="22" font-weight="700" fill="#FFFFFF">GUIA COMPLETO NO SITE</text>

  <text font-family="Segoe UI, DejaVu Sans, Arial, sans-serif" font-size="56" font-weight="800" fill="#FFFFFF">
    ${renderTspans(qLines, 80, 360, 74)}
  </text>

  <!-- Action box -->
  <rect x="80" y="640" width="920" height="310" rx="32" fill="#FFFFFF"/>
  <text x="130" y="718" font-family="Segoe UI, DejaVu Sans, Arial, sans-serif" font-size="30" font-weight="800" fill="${BRAND.colors.ink}">Quer ler o artigo completo?</text>
  <text font-family="Segoe UI, DejaVu Sans, Arial, sans-serif" font-size="28" font-weight="400" fill="${BRAND.colors.muted}">
    ${renderTspans(tLines, 130, 772, 40)}
  </text>
  <rect x="130" y="846" width="820" height="68" rx="18" fill="${BRAND.colors.primary}"/>
  <text x="540" y="891" text-anchor="middle" font-family="Segoe UI, DejaVu Sans, Arial, sans-serif" font-size="28" font-weight="800" fill="#FFFFFF">microsoft365empresas.com.br/blog</text>

  <!-- Engagement strip -->
  <text x="540" y="1065" text-anchor="middle" font-family="Segoe UI, DejaVu Sans, Arial, sans-serif" font-size="30" font-weight="700" fill="#E2E8F0">Salve este post • Envie para sua TI • Siga ${escapeXml(BRAND.handle)}</text>

  <text x="540" y="1210" text-anchor="middle" font-family="Segoe UI, DejaVu Sans, Arial, sans-serif" font-size="24" font-weight="500" fill="#94A3B8">${escapeXml(BRAND.partnerLabel)}</text>
</svg>`;
}

export async function renderCarouselForPost(post) {
  const outDir = path.join(MEDIA_DIR, post.slug);
  await fs.mkdir(outDir, { recursive: true });

  const slides = post.slides;
  const totalSlides = slides.length;
  const generatedFiles = [];

  for (let i = 0; i < totalSlides; i++) {
    const slide = slides[i];
    let svg;
    if (i === 0) {
      svg = buildCoverSvg({
        category: post.category,
        title: slide.heading,
        subtitle: slide.body,
        tone: post.tone,
        totalSlides,
      });
    } else if (i === totalSlides - 1) {
      svg = buildCtaSlideSvg({
        totalSlides,
        ctaQuestion: slide.heading,
        shortTitle: post.title,
      });
    } else {
      svg = buildContentSlideSvg({
        slideNumber: i + 1,
        totalSlides,
        category: post.category,
        heading: slide.heading,
        body: slide.body,
        takeaway: slide.takeaway || '',
      });
    }

    const fileName = `slide-${String(i + 1).padStart(2, '0')}.jpg`;
    const filePath = path.join(outDir, fileName);

    // JPEG 92% is universally supported by Instagram, Facebook, LinkedIn AND TikTok Photo API
    await sharp(Buffer.from(svg))
      .jpeg({ quality: 92, mozjpeg: true })
      .toFile(filePath);

    generatedFiles.push({
      fileName,
      localPath: filePath,
      relativePath: `media/${post.slug}/${fileName}`,
      publicUrl: BRAND.publicMediaBaseUrl
        ? `${BRAND.publicMediaBaseUrl}/${post.slug}/${fileName}`
        : null,
    });
  }

  return generatedFiles;
}
