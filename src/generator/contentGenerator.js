import fs from 'node:fs/promises';
import { ARTICLES_FILE, BRAND, DATA_DIR, QUEUE_FILE } from '../config.js';
import { renderCarouselForPost } from './carouselRenderer.js';

function addDaysIso(baseDate, offsetDays) {
  const d = new Date(baseDate);
  d.setDate(d.getDate() + offsetDays);
  return d.toISOString().slice(0, 10);
}

function shorten(str = '', max = 140) {
  const clean = str.replace(/\s+/g, ' ').trim();
  if (clean.length <= max) return clean;
  return clean.slice(0, max - 1).replace(/\s+\S*$/, '') + '…';
}

function buildHashtags(category) {
  const base = ['#Microsoft365', '#M365Empresas', '#GestaoDeTI', '#Empresas'];
  if (category.includes('Segurança')) {
    return [...base, '#SegurancaDaInformacao', '#Ciberseguranca', '#LGPD', '#Compliance'];
  }
  if (category.includes('Produtividade')) {
    return [...base, '#Copilot', '#MicrosoftTeams', '#Produtividade', '#Inovacao'];
  }
  return [...base, '#LicenciamentoMicrosoft', '#NCE', '#CloudCorporativa', '#ReducaoDeCustos'];
}

function buildSlidesFromArticle(article) {
  const slides = [];

  // Slide 1: High-impact cover
  slides.push({
    type: 'cover',
    heading: shorten(article.title, 92),
    body: shorten(article.description || article.lead, 125),
  });

  // Slides 2..5: Key sections or highlights
  const sourceSections = article.sections.length >= 3
    ? article.sections.slice(0, 4)
    : article.highlights.slice(0, 4).map((h, idx) => ({
        heading: `Ponto-chave #${idx + 1}`,
        points: [h],
      }));

  for (const sec of sourceSections) {
    const body = sec.points[0] || article.description;
    const takeaway = sec.points[1] ? shorten(sec.points[1], 88) : 'Dica prática para proteger e economizar na sua operação.';
    slides.push({
      type: 'content',
      heading: shorten(sec.heading, 75),
      body: shorten(body, 220),
      takeaway,
    });
  }

  // Ensure at least 4 slides total (cover + 2 content + CTA)
  if (slides.length < 3) {
    slides.push({
      type: 'content',
      heading: 'O que sua empresa precisa revisar hoje',
      body: shorten(article.lead || article.description, 220),
      takeaway: 'A gestão correta de licenças evita riscos jurídicos e custos invisíveis.',
    });
  }

  // Final slide: Engagement CTA
  const ctaQuestion = article.tone === 'alerta'
    ? 'Sua empresa já está protegida contra esse risco?'
    : 'Sua empresa já aplica isso no dia a dia?';

  slides.push({
    type: 'cta',
    heading: ctaQuestion,
    body: article.title,
  });

  return slides;
}

function buildPlatformCopies(article, slides) {
  const hashtags = buildHashtags(article.category);
  const bulletSummary = slides
    .filter((s) => s.type === 'content')
    .map((s) => `▸ ${s.heading}`)
    .join('\n');

  const hookPrefix = article.tone === 'alerta'
    ? '⚠️ ALERTA PARA GESTORES E TI:'
    : article.tone === 'estrategico'
      ? '💡 DINHEIRO NA MESA (LICENCIAMENTO):'
      : '🚀 PRODUTIVIDADE NA PRÁTICA:';

  // LinkedIn: Native authority text + link in 1st comment (higher reach!)
  const linkedinText = [
    `${hookPrefix} ${article.title}`,
    '',
    shorten(article.description || article.lead, 240),
    '',
    'No carrossel de hoje, resumimos os pontos essenciais:',
    bulletSummary,
    '',
    '👇 Na sua empresa, esse tema já está resolvido ou ainda gera dor de cabeça? Comente abaixo!',
    '',
    '🔗 Link do guia completo no 1º comentário.',
    '',
    hashtags.slice(0, 5).join(' '),
  ].join('\n');

  const linkedinFirstComment = `📖 Leia o artigo completo em nosso portal (com checklist e detalhes técnicos):\n${article.url}`;

  // Facebook: Conversational + link in 1st comment
  const facebookText = [
    `${hookPrefix}`,
    article.title,
    '',
    shorten(article.lead || article.description, 260),
    '',
    bulletSummary,
    '',
    '💬 Sua equipe já passou por isso? Conta pra gente nos comentários! (Artigo completo no 1º comentário 👇)',
    '',
    hashtags.slice(0, 4).join(' '),
  ].join('\n');

  // Instagram: Save/Share CTA + Link in Bio (no clickable links in IG caption)
  const instagramCaption = [
    `${hookPrefix} ${article.title}`,
    '',
    'Deslize o carrossel 👉 e veja o passo a passo direto ao ponto:',
    bulletSummary,
    '',
    '📌 SALVE este post para revisar com o responsável de TI ou financeiro da sua empresa.',
    '📤 ENVIE para um sócio ou gestor que precisa ver isso hoje!',
    '',
    `🔗 Guia completo no link da bio (${BRAND.handle}) → microsoft365empresas.com.br`,
    '',
    hashtags.join(' '),
  ].join('\n');

  // TikTok: Title MUST be <= 90 chars per TikTok Photo API rules
  const tiktokTitle = shorten(article.title, 88);
  const tiktokDescription = [
    `${shorten(article.description || article.lead, 200)}`,
    '',
    'Deslize as imagens 👉 Salve para mostrar na empresa!',
    `Mais guias em microsoft365empresas.com.br (${BRAND.partnerLabel})`,
    '',
    hashtags.slice(0, 6).join(' '),
  ].join('\n');

  // 30-second vertical video script (for Reels / TikTok Video optional boost)
  const videoScript = {
    durationSeconds: 30,
    hook0to3s: `Se sua empresa usa Microsoft 365, para tudo: ${shorten(article.title, 95)}`,
    body3to24s: slides
      .filter((s) => s.type === 'content')
      .slice(0, 3)
      .map((s, i) => `Passo ${i + 1}: ${s.heading}. ${shorten(s.body, 110)}`)
      .join(' '),
    cta24to30s: 'Salva esse vídeo, manda pro seu time de TI e acessa o guia completo no link da bio da M365 Empresas!',
  };

  return {
    linkedin: { text: linkedinText, firstComment: linkedinFirstComment },
    facebook: { text: facebookText, firstComment: linkedinFirstComment },
    instagram: { caption: instagramCaption },
    tiktok: { title: tiktokTitle, description: tiktokDescription },
    videoScript,
  };
}

export async function generateCampaign({ count = 5, startDate = null, renderImages = true } = {}) {
  await fs.mkdir(DATA_DIR, { recursive: true });
  const raw = await fs.readFile(ARTICLES_FILE, 'utf8');
  const articles = JSON.parse(raw);

  // Load existing queue so we don't duplicate already-queued slugs
  let existingQueue = [];
  try {
    existingQueue = JSON.parse(await fs.readFile(QUEUE_FILE, 'utf8'));
  } catch {
    existingQueue = [];
  }
  const existingSlugs = new Set(existingQueue.map((p) => p.slug));

  const candidates = articles.filter((a) => !existingSlugs.has(a.slug)).slice(0, count);
  const baseDate = startDate ? new Date(`${startDate}T12:00:00Z`) : new Date();
  if (!startDate) baseDate.setDate(baseDate.getDate() + 1); // Start tomorrow by default

  const createdPosts = [];
  for (let i = 0; i < candidates.length; i++) {
    const article = candidates[i];
    const slides = buildSlidesFromArticle(article);
    const platforms = buildPlatformCopies(article, slides);

    const post = {
      id: `post-${article.slug.slice(0, 32)}`,
      slug: article.slug,
      scheduledDate: addDaysIso(baseDate, existingQueue.length + i),
      status: 'scheduled',
      sourceUrl: article.url,
      title: article.title,
      category: article.category,
      tone: article.tone,
      viralScore: article.viralScore,
      slides,
      media: [],
      platforms,
      publishedResults: {},
      createdAt: new Date().toISOString(),
    };

    if (renderImages) {
      post.media = await renderCarouselForPost(post);
    }

    createdPosts.push(post);
  }

  const finalQueue = [...existingQueue, ...createdPosts];
  await fs.writeFile(QUEUE_FILE, JSON.stringify(finalQueue, null, 2), 'utf8');
  return { createdCount: createdPosts.length, totalQueued: finalQueue.length, createdPosts };
}

const isDirectRun = process.argv[1] && import.meta.url.endsWith(process.argv[1].replace(/\\/g, '/').split('/').pop());
if (isDirectRun) {
  const countArg = process.argv.find((a) => a.startsWith('--count='));
  const count = countArg ? Number(countArg.split('=')[1]) : 5;
  const noImages = process.argv.includes('--no-images');

  const res = await generateCampaign({ count, renderImages: !noImages });
  console.log(`✅ Gerados ${res.createdCount} pacotes completos (total na fila: ${res.totalQueued}) -> ${QUEUE_FILE}`);
  for (const p of res.createdPosts) {
    console.log(`  📅 ${p.scheduledDate} | ${p.title} (${p.media.length} slides JPEG)`);
  }
}
