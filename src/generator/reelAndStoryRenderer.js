import fs from 'node:fs/promises';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import sharp from 'sharp';
import { BRAND, MEDIA_DIR, QUEUE_FILE } from '../config.js';

const execFileAsync = promisify(execFile);

function escapeXml(str = '') {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function buildStoryFrameSvg({ label = 'NOVO POST NO FEED', footer = 'Toque no perfil @m365empresas para ver completo' }) {
  return `
<svg width="1080" height="1920" viewBox="0 0 1080 1920" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#0A192F"/>
      <stop offset="50%" stop-color="#093A8E"/>
      <stop offset="100%" stop-color="${BRAND.colors.primary}"/>
    </linearGradient>
    <radialGradient id="g" cx="85%" cy="10%" r="50%">
      <stop offset="0%" stop-color="#38BDF8" stop-opacity="0.32"/>
      <stop offset="100%" stop-color="#0A64E0" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect width="1080" height="1920" fill="url(#bg)"/>
  <rect width="1080" height="1920" fill="url(#g)"/>

  <rect x="290" y="190" width="500" height="62" rx="31" fill="#38BDF8" fill-opacity="0.24" stroke="#38BDF8" stroke-opacity="0.6" stroke-width="2"/>
  <text x="540" y="231" text-anchor="middle" font-family="Segoe UI, DejaVu Sans, Arial, sans-serif" font-size="27" font-weight="800" fill="#FFFFFF" letter-spacing="2">${escapeXml(label)}</text>

  <!-- Soft backdrop card behind slide preview -->
  <rect x="74" y="302" width="932" height="1162" rx="38" fill="#000000" fill-opacity="0.28"/>

  <!-- Bottom CTA pill -->
  <rect x="80" y="1560" width="920" height="92" rx="46" fill="#FFFFFF"/>
  <text x="540" y="1616" text-anchor="middle" font-family="Segoe UI, DejaVu Sans, Arial, sans-serif" font-size="29" font-weight="800" fill="${BRAND.colors.primary}">${escapeXml(footer)}</text>

  <text x="540" y="1720" text-anchor="middle" font-family="Segoe UI, DejaVu Sans, Arial, sans-serif" font-size="25" font-weight="600" fill="#CBD5E1">${escapeXml(BRAND.shortName)} • microsoft365empresas.com.br</text>
</svg>`;
}

/**
 * Gera um Story promocional vertical (1080x1920 JPEG) destacando a capa do post.
 */
export async function renderPromoStoryForPost(post) {
  const postDir = path.join(MEDIA_DIR, post.slug);
  const coverPath = path.join(postDir, 'slide-01.jpg');
  const storyPath = path.join(postDir, 'story.jpg');

  const isReel = post.instagramFormat === 'reel';
  const label = isReel ? 'NOVO REEL NO PERFIL' : 'NOVO CARROSSEL NO FEED';
  const footer = isReel
    ? 'Assista ao Reel completo em @m365empresas'
    : 'Deslize o carrossel completo em @m365empresas';

  const scaledCover = await sharp(coverPath)
    .resize(900, 1125, { fit: 'cover' })
    .jpeg({ quality: 92 })
    .toBuffer();

  const bgBuf = await sharp(Buffer.from(buildStoryFrameSvg({ label, footer }))).png().toBuffer();

  await sharp(bgBuf)
    .composite([{ input: scaledCover, left: 90, top: 320 }])
    .jpeg({ quality: 90, mozjpeg: true })
    .toFile(storyPath);

  return {
    fileName: 'story.jpg',
    localPath: storyPath,
    publicUrl: BRAND.publicMediaBaseUrl ? `${BRAND.publicMediaBaseUrl}/${post.slug}/story.jpg` : null,
  };
}

/**
 * Converte os slides JPEG de um post em um Reel MP4 vertical (1080x1920, H.264 + AAC silencioso)
 * compatível 100% com a Instagram Graph API (media_type: REELS).
 */
export async function renderReelForPost(post, { secondsPerSlide = 3 } = {}) {
  const postDir = path.join(MEDIA_DIR, post.slug);
  const reelPath = path.join(postDir, 'reel.mp4');
  const tmpDir = path.join(postDir, '_tmp_reel');
  await fs.mkdir(tmpDir, { recursive: true });

  const slides = post.media.filter((m) => m.fileName.startsWith('slide-'));
  const totalDuration = slides.length * secondsPerSlide;

  try {
    // Prepare 1080x1920 vertical frame for each slide
    const bgBuf = await sharp(
      Buffer.from(
        buildStoryFrameSvg({
          label: post.category.toUpperCase().slice(0, 26),
          footer: `Salve este Reel • Siga ${BRAND.handle}`,
        })
      )
    )
      .png()
      .toBuffer();

    const listLines = [];
    for (let i = 0; i < slides.length; i++) {
      const framePath = path.join(tmpDir, `frame-${String(i + 1).padStart(2, '0')}.jpg`);
      const scaled = await sharp(slides[i].localPath)
        .resize(900, 1125, { fit: 'cover' })
        .jpeg({ quality: 90 })
        .toBuffer();

      await sharp(bgBuf)
        .composite([{ input: scaled, left: 90, top: 320 }])
        .jpeg({ quality: 88 })
        .toFile(framePath);

      const safePath = framePath.replace(/\\/g, '/').replace(/'/g, "'\\''");
      listLines.push(`file '${safePath}'`);
      listLines.push(`duration ${secondsPerSlide}`);
    }
    // Repeat last frame per ffmpeg concat demuxer spec
    const lastFrame = path.join(tmpDir, `frame-${String(slides.length).padStart(2, '0')}.jpg`).replace(/\\/g, '/');
    listLines.push(`file '${lastFrame}'`);

    const concatFile = path.join(tmpDir, 'frames.txt');
    await fs.writeFile(concatFile, listLines.join('\n'), 'utf8');

    // Encode Instagram-compliant 1080x1920 H.264 + silent AAC stereo audio
    await execFileAsync('ffmpeg', [
      '-y',
      '-f', 'concat',
      '-safe', '0',
      '-i', concatFile,
      '-f', 'lavfi',
      '-i', 'anullsrc=channel_layout=stereo:sample_rate=44100',
      '-t', String(totalDuration),
      '-r', '24',
      '-c:v', 'libx264',
      '-preset', 'veryfast',
      '-crf', '26',
      '-pix_fmt', 'yuv420p',
      '-c:a', 'aac',
      '-b:a', '96k',
      '-movflags', '+faststart',
      '-shortest',
      reelPath,
    ]);
  } finally {
    await fs.rm(tmpDir, { recursive: true, force: true });
  }

  const stat = await fs.stat(reelPath);
  return {
    fileName: 'reel.mp4',
    localPath: reelPath,
    sizeKB: Math.round(stat.size / 1024),
    durationSeconds: totalDuration,
    publicUrl: BRAND.publicMediaBaseUrl ? `${BRAND.publicMediaBaseUrl}/${post.slug}/reel.mp4` : null,
  };
}

/**
 * Gera Stories promocionais para todos os posts agendados e Reels MP4 para os posts da tarde (virais),
 * além de priorizar os 2 posts âncora (Boleto/NF e Comparativo Basic/Standard/Premium) nos dias 1 e 2.
 */
export async function enrichQueueWithReelsAndStories({ maxReels = 30 } = {}) {
  const queue = JSON.parse(await fs.readFile(QUEUE_FILE, 'utf8'));

  // Prioritize the 2 anchor morning posts for Dec 1 and Dec 2 (so user can pin all 3 anchor posts right away!)
  const anchorSlugs = [
    'como-comprar-microsoft-365-no-boleto-bancario-com-nota-fiscal',
    'microsoft-365-business-basic-standard-ou-premium-qual-escolher',
  ];
  const morningScheduled = queue.filter((p) => p.status === 'scheduled' && p.slot === 'morning');
  anchorSlugs.forEach((slug, targetIdx) => {
    const foundIdx = morningScheduled.findIndex((p) => p.slug === slug);
    if (foundIdx > targetIdx && morningScheduled[targetIdx]) {
      const tmpDate = morningScheduled[targetIdx].scheduledDate;
      morningScheduled[targetIdx].scheduledDate = morningScheduled[foundIdx].scheduledDate;
      morningScheduled[foundIdx].scheduledDate = tmpDate;
      // Also swap references in local array so second anchor lands cleanly
      const tmp = morningScheduled[targetIdx];
      morningScheduled[targetIdx] = morningScheduled[foundIdx];
      morningScheduled[foundIdx] = tmp;
    }
  });

  // Sort scheduled posts chronologically (published first, then by date + morning before afternoon)
  queue.sort((a, b) => {
    if (a.status === 'published' && b.status !== 'published') return -1;
    if (b.status === 'published' && a.status !== 'published') return 1;
    if (a.scheduledDate !== b.scheduledDate) return a.scheduledDate.localeCompare(b.scheduledDate);
    return a.slot === 'morning' ? -1 : 1;
  });

  let reelsCount = 0;
  let storiesCount = 0;
  let totalReelKB = 0;

  for (const post of queue) {
    if (post.status !== 'scheduled') continue;

    if (post.slot === 'afternoon' && reelsCount < maxReels) {
      post.instagramFormat = 'reel';
      const reel = await renderReelForPost(post, { secondsPerSlide: 3 });
      post.reelMedia = reel;
      reelsCount++;
      totalReelKB += reel.sizeKB;
    } else {
      post.instagramFormat = 'carousel';
    }

    const story = await renderPromoStoryForPost(post);
    post.storyMedia = story;
    storiesCount++;
  }

  await fs.writeFile(QUEUE_FILE, JSON.stringify(queue, null, 2), 'utf8');
  return { reelsCount, storiesCount, totalReelMB: Number((totalReelKB / 1024).toFixed(2)) };
}

const isDirectRun = process.argv[1] && import.meta.url.endsWith(process.argv[1].replace(/\\/g, '/').split('/').pop());
if (isDirectRun) {
  const maxArg = Number(process.argv.find((a) => a.startsWith('--max-reels='))?.split('=')[1] || 30);
  const res = await enrichQueueWithReelsAndStories({ maxReels: maxArg });
  console.log(`✅ Enriquecimento concluído!`);
  console.log(`   🎬 Reels MP4 (9:16) gerados (tarde): ${res.reelsCount} (${res.totalReelMB} MB total)`);
  console.log(`   📱 Stories promocionais (1080x1920) gerados: ${res.storiesCount}`);
}
