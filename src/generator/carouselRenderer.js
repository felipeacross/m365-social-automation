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

function renderProgressDots(currentIdx, total, activeColor, inactiveColor) {
  const gap = 26;
  const startX = 1000 - (total - 1) * gap;
  return Array.from({ length: total }, (_, i) => {
    const cx = startX + i * gap;
    const isActive = i === currentIdx;
    return isActive
      ? `<rect x="${cx - 14}" y="90" width="28" height="12" rx="6" fill="${activeColor}"/>`
      : `<circle cx="${cx}" cy="96" r="6" fill="${inactiveColor}"/>`;
  }).join('');
}

const THEMES = {
  // 1. Editorial Clean Light (Janeiro — M365 Empresas: Guias & Licenciamento)
  'editorial-light': {
    coverBg1: '#F8FAFC',
    coverBg2: '#EFF6FF',
    coverText: '#0F172A',
    coverSub: '#475569',
    accent: '#0A64E0',
    accentSoft: '#DBEAFE',
    badgeBg: '#0F172A',
    badgeText: '#FFFFFF',
    ctaBtnBg: '#0A64E0',
    ctaBtnText: '#FFFFFF',
    slideBg: '#FFFFFF',
    cardBg: '#F8FAFC',
    cardBorder: '#E2E8F0',
    slideText: '#0F172A',
    slideBody: '#334155',
    takeawayBg: '#0F172A',
    takeawayText: '#F8FAFC',
    dotInactive: '#CBD5E1',
    isDark: false,
    brandTitle: 'M365 Empresas',
    brandSub: 'Parceiro Autorizado Microsoft • microsoft365empresas.com.br',
    brandUrl: 'microsoft365empresas.com.br/blog',
    handle: BRAND.handle,
  },
  // 2. Cyber Dark Tech (Janeiro — M365 Empresas: Segurança, Alertas & Reels)
  'cyber-dark': {
    coverBg1: '#090D16',
    coverBg2: '#111C33',
    coverText: '#F8FAFC',
    coverSub: '#94A3B8',
    accent: '#06B6D4',
    accentSoft: '#164E63',
    badgeBg: '#EF4444',
    badgeText: '#FFFFFF',
    ctaBtnBg: '#06B6D4',
    ctaBtnText: '#090D16',
    slideBg: '#0B1120',
    cardBg: '#131C31',
    cardBorder: '#1E293B',
    slideText: '#F8FAFC',
    slideBody: '#CBD5E1',
    takeawayBg: '#0E7490',
    takeawayText: '#FFFFFF',
    dotInactive: '#334155',
    isDark: true,
    brandTitle: 'M365 Empresas',
    brandSub: 'Segurança & Nuvem Corporativa • microsoft365empresas.com.br',
    brandUrl: 'microsoft365empresas.com.br/blog',
    handle: BRAND.handle,
  },
  // 3. Emerald Modern (Janeiro — M365 Empresas: Produtividade, IA, Excel & Economia)
  'emerald-pro': {
    coverBg1: '#052E2B',
    coverBg2: '#0F766E',
    coverText: '#FFFFFF',
    coverSub: '#CCFBF1',
    accent: '#34D399',
    accentSoft: '#065F46',
    badgeBg: '#FBBF24',
    badgeText: '#0F172A',
    ctaBtnBg: '#FFFFFF',
    ctaBtnText: '#064E3B',
    slideBg: '#F0FDF9',
    cardBg: '#FFFFFF',
    cardBorder: '#CCFBF1',
    slideText: '#064E3B',
    slideBody: '#334155',
    takeawayBg: '#065F46',
    takeawayText: '#ECFDF5',
    dotInactive: '#99F6E4',
    isDark: false,
    brandTitle: 'M365 Empresas',
    brandSub: 'Produtividade, Copilot & Gestão • microsoft365empresas.com.br',
    brandUrl: 'microsoft365empresas.com.br/blog',
    handle: BRAND.handle,
  },
  // 4. Imperium Executive Obsidian & Gold (EXCLUSIVO LINKEDIN — Portfólio Amplo Imperium I.T.)
  'imperium-exec': {
    coverBg1: '#0A0F1C',
    coverBg2: '#172033',
    coverText: '#FFFFFF',
    coverSub: '#CBD5E1',
    accent: '#F59E0B',
    accentSoft: '#451A03',
    badgeBg: '#F59E0B',
    badgeText: '#0A0F1C',
    ctaBtnBg: '#F59E0B',
    ctaBtnText: '#0A0F1C',
    slideBg: '#0F172A',
    cardBg: '#1E293B',
    cardBorder: '#334155',
    slideText: '#F8FAFC',
    slideBody: '#E2E8F0',
    takeawayBg: '#F59E0B',
    takeawayText: '#0A0F1C',
    dotInactive: '#475569',
    isDark: true,
    brandTitle: 'IMPERIUM I.T.',
    brandSub: 'TI Gerenciada, Infraestrutura, Segurança & Cloud • imperiumit.com.br',
    brandUrl: 'imperiumit.com.br',
    handle: 'Imperium I.T.',
  },
};

function buildThemedCoverSvg(themeKey, { category, title, subtitle, totalSlides }) {
  const t = THEMES[themeKey] || THEMES['editorial-light'];
  const titleLines = wrapLines(title, 22, 5);
  const subLines = wrapLines(subtitle, 44, 3);
  const subStartY = 395 + titleLines.length * 86 + 32;

  return `
<svg width="${WIDTH}" height="${HEIGHT}" viewBox="0 0 ${WIDTH} ${HEIGHT}" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="${t.coverBg1}"/>
      <stop offset="100%" stop-color="${t.coverBg2}"/>
    </linearGradient>
  </defs>

  <rect width="${WIDTH}" height="${HEIGHT}" fill="url(#bg)"/>

  <!-- Modern left vertical accent bar (new 2027 editorial layout!) -->
  <rect x="0" y="0" width="22" height="${HEIGHT}" fill="${t.accent}"/>

  <!-- Subtle architectural geometric lines -->
  <rect x="760" y="-40" width="380" height="380" rx="56" transform="rotate(15 950 150)" fill="none" stroke="${t.accent}" stroke-opacity="0.18" stroke-width="3"/>
  <rect x="820" y="20" width="260" height="260" rx="40" transform="rotate(15 950 150)" fill="none" stroke="${t.accent}" stroke-opacity="0.12" stroke-width="2"/>

  <!-- Top category pill & progress dots -->
  <rect x="84" y="70" width="420" height="52" rx="12" fill="${t.badgeBg}"/>
  <text x="294" y="105" text-anchor="middle" font-family="Segoe UI, DejaVu Sans, Arial, sans-serif" font-size="22" font-weight="800" fill="${t.badgeText}" letter-spacing="1.5">${escapeXml(category.toUpperCase())}</text>

  ${renderProgressDots(0, totalSlides, t.accent, t.dotInactive)}

  <!-- Accent line above headline -->
  <rect x="84" y="285" width="120" height="8" rx="4" fill="${t.accent}"/>

  <!-- Main Headline -->
  <text font-family="Segoe UI, DejaVu Sans, Arial, sans-serif" font-size="68" font-weight="900" fill="${t.coverText}">
    ${renderTspans(titleLines, 84, 395, 86)}
  </text>

  <!-- Subtitle -->
  <text font-family="Segoe UI, DejaVu Sans, Arial, sans-serif" font-size="33" font-weight="400" fill="${t.coverSub}">
    ${renderTspans(subLines, 84, subStartY, 48)}
  </text>

  <!-- Bottom footer bar -->
  <rect x="84" y="1108" width="916" height="2" fill="${t.accent}" fill-opacity="0.35"/>
  <text x="84" y="1178" font-family="Segoe UI, DejaVu Sans, Arial, sans-serif" font-size="31" font-weight="900" fill="${t.coverText}">${escapeXml(t.brandTitle)}</text>
  <text x="84" y="1218" font-family="Segoe UI, DejaVu Sans, Arial, sans-serif" font-size="20" font-weight="500" fill="${t.coverSub}">${escapeXml(t.brandSub)}</text>

  <rect x="745" y="1152" width="255" height="66" rx="16" fill="${t.ctaBtnBg}"/>
  <text x="872" y="1194" text-anchor="middle" font-family="Segoe UI, DejaVu Sans, Arial, sans-serif" font-size="25" font-weight="800" fill="${t.ctaBtnText}">DESLIZE →</text>
</svg>`;
}

function buildThemedContentSvg(themeKey, { slideNumber, totalSlides, category, heading, body, takeaway }) {
  const t = THEMES[themeKey] || THEMES['editorial-light'];
  const headLines = wrapLines(heading, 26, 3);
  const bodyLines = wrapLines(body, 38, 6);
  const takeLines = takeaway ? wrapLines(takeaway, 42, 2) : [];
  const bodyStartY = 345 + headLines.length * 64 + 28;
  const numStr = `0${slideNumber - 1}`;

  return `
<svg width="${WIDTH}" height="${HEIGHT}" viewBox="0 0 ${WIDTH} ${HEIGHT}" xmlns="http://www.w3.org/2000/svg">
  <rect width="${WIDTH}" height="${HEIGHT}" fill="${t.slideBg}"/>
  <rect x="0" y="0" width="22" height="${HEIGHT}" fill="${t.accent}"/>

  <!-- Header -->
  <text x="84" y="104" font-family="Segoe UI, DejaVu Sans, Arial, sans-serif" font-size="23" font-weight="800" fill="${t.accent}" letter-spacing="1.5">${escapeXml(category.toUpperCase())}</text>
  ${renderProgressDots(slideNumber - 1, totalSlides, t.accent, t.dotInactive)}

  <!-- Main Card -->
  <rect x="74" y="160" width="932" height="940" rx="28" fill="${t.cardBg}" stroke="${t.cardBorder}" stroke-width="3"/>

  <!-- Oversized editorial watermark number (top-right inside card) -->
  <text x="955" y="315" text-anchor="end" font-family="Segoe UI, DejaVu Sans, Arial, sans-serif" font-size="180" font-weight="900" fill="${t.accent}" fill-opacity="0.14">${numStr}</text>

  <!-- Step pill -->
  <rect x="122" y="212" width="128" height="46" rx="10" fill="${t.accent}"/>
  <text x="186" y="244" text-anchor="middle" font-family="Segoe UI, DejaVu Sans, Arial, sans-serif" font-size="23" font-weight="800" fill="${t.isDark ? '#090D16' : '#FFFFFF'}">PONTO ${numStr}</text>

  <!-- Heading -->
  <text font-family="Segoe UI, DejaVu Sans, Arial, sans-serif" font-size="50" font-weight="800" fill="${t.slideText}">
    ${renderTspans(headLines, 122, 336, 64)}
  </text>

  <!-- Body -->
  <text font-family="Segoe UI, DejaVu Sans, Arial, sans-serif" font-size="34" font-weight="400" fill="${t.slideBody}">
    ${renderTspans(bodyLines, 122, bodyStartY + 24, 52)}
  </text>

  ${takeLines.length ? `
  <!-- High-contrast Takeaway Pill -->
  <rect x="122" y="920" width="836" height="132" rx="18" fill="${t.takeawayBg}"/>
  <text font-family="Segoe UI, DejaVu Sans, Arial, sans-serif" font-size="27" font-weight="700" fill="${t.takeawayText}">
    ${renderTspans(takeLines, 154, 976, 40)}
  </text>
  ` : ''}

  <!-- Footer -->
  <text x="84" y="1192" font-family="Segoe UI, DejaVu Sans, Arial, sans-serif" font-size="28" font-weight="800" fill="${t.slideText}">${escapeXml(t.handle)}</text>
  <text x="84" y="1230" font-family="Segoe UI, DejaVu Sans, Arial, sans-serif" font-size="21" font-weight="500" fill="${t.slideBody}">${escapeXml(t.brandUrl)}</text>
  <text x="1000" y="1205" text-anchor="end" font-family="Segoe UI, DejaVu Sans, Arial, sans-serif" font-size="25" font-weight="800" fill="${t.accent}">Próximo →</text>
</svg>`;
}

function buildThemedCtaSvg(themeKey, { totalSlides, ctaQuestion, shortTitle }) {
  const t = THEMES[themeKey] || THEMES['editorial-light'];
  const qLines = wrapLines(ctaQuestion, 24, 3);
  const tLines = wrapLines(shortTitle, 44, 2);

  return `
<svg width="${WIDTH}" height="${HEIGHT}" viewBox="0 0 ${WIDTH} ${HEIGHT}" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="ctabg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="${t.coverBg1}"/>
      <stop offset="100%" stop-color="${t.coverBg2}"/>
    </linearGradient>
  </defs>
  <rect width="${WIDTH}" height="${HEIGHT}" fill="url(#ctabg)"/>
  <rect x="0" y="0" width="22" height="${HEIGHT}" fill="${t.accent}"/>

  ${renderProgressDots(totalSlides - 1, totalSlides, t.accent, t.dotInactive)}

  <rect x="84" y="200" width="340" height="50" rx="12" fill="${t.badgeBg}"/>
  <text x="254" y="233" text-anchor="middle" font-family="Segoe UI, DejaVu Sans, Arial, sans-serif" font-size="21" font-weight="800" fill="${t.badgeText}" letter-spacing="1.5">${escapeXml(t.brandTitle.toUpperCase())}</text>

  <text font-family="Segoe UI, DejaVu Sans, Arial, sans-serif" font-size="56" font-weight="900" fill="${t.coverText}">
    ${renderTspans(qLines, 84, 345, 74)}
  </text>

  <!-- CTA Card -->
  <rect x="84" y="635" width="912" height="315" rx="24" fill="${t.isDark ? '#1E293B' : '#FFFFFF'}" stroke="${t.accent}" stroke-width="3"/>
  <text x="134" y="715" font-family="Segoe UI, DejaVu Sans, Arial, sans-serif" font-size="30" font-weight="800" fill="${t.isDark ? '#FFFFFF' : '#0F172A'}">${themeKey === 'imperium-exec' ? 'Quer estruturar a TI da sua empresa?' : 'Quer aprofundar este tema?'}</text>
  <text font-family="Segoe UI, DejaVu Sans, Arial, sans-serif" font-size="27" font-weight="400" fill="${t.isDark ? '#CBD5E1' : '#475569'}">
    ${renderTspans(tLines, 134, 768, 40)}
  </text>
  <rect x="134" y="844" width="812" height="68" rx="14" fill="${t.ctaBtnBg}"/>
  <text x="540" y="889" text-anchor="middle" font-family="Segoe UI, DejaVu Sans, Arial, sans-serif" font-size="28" font-weight="800" fill="${t.ctaBtnText}">${escapeXml(t.brandUrl)}</text>

  <text x="540" y="1065" text-anchor="middle" font-family="Segoe UI, DejaVu Sans, Arial, sans-serif" font-size="29" font-weight="700" fill="${t.coverText}">Salve este post • Envie para sua equipe • Siga ${escapeXml(t.handle)}</text>
  <text x="540" y="1210" text-anchor="middle" font-family="Segoe UI, DejaVu Sans, Arial, sans-serif" font-size="22" font-weight="500" fill="${t.coverSub}">${escapeXml(t.brandSub)}</text>
</svg>`;
}

export async function renderCarouselForPost(post, { theme = null, folderSlug = null } = {}) {
  const chosenTheme = theme || post.theme || 'editorial-light';
  const targetSlug = folderSlug || post.slug;
  const outDir = path.join(MEDIA_DIR, targetSlug);
  await fs.mkdir(outDir, { recursive: true });

  const slides = post.slides;
  const totalSlides = slides.length;
  const generatedFiles = [];

  for (let i = 0; i < totalSlides; i++) {
    const slide = slides[i];
    let svg;
    if (i === 0) {
      svg = buildThemedCoverSvg(chosenTheme, {
        category: post.category,
        title: slide.heading,
        subtitle: slide.body,
        totalSlides,
      });
    } else if (i === totalSlides - 1) {
      svg = buildThemedCtaSvg(chosenTheme, {
        totalSlides,
        ctaQuestion: slide.heading,
        shortTitle: post.title,
      });
    } else {
      svg = buildThemedContentSvg(chosenTheme, {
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

    await sharp(Buffer.from(svg))
      .jpeg({ quality: 92, mozjpeg: true })
      .toFile(filePath);

    generatedFiles.push({
      fileName,
      folderSlug: targetSlug,
      localPath: filePath,
      relativePath: `media/${targetSlug}/${fileName}`,
      publicUrl: BRAND.publicMediaBaseUrl
        ? `${BRAND.publicMediaBaseUrl}/${targetSlug}/${fileName}`
        : null,
    });
  }

  return generatedFiles;
}
