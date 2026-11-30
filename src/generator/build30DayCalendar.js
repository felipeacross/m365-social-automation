import fs from 'node:fs/promises';
import { ARTICLES_FILE, BRAND, DATA_DIR, QUEUE_FILE } from '../config.js';
import { renderCarouselForPost } from './carouselRenderer.js';
import { VIRAL_TOPICS } from './viralTopics.js';

function addDaysIso(startIso, offsetDays) {
  const d = new Date(`${startIso}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + offsetDays);
  return d.toISOString().slice(0, 10);
}

function shorten(str = '', max = 140) {
  const clean = String(str).replace(/\s+/g, ' ').trim();
  if (clean.length <= max) return clean;
  return clean.slice(0, max - 1).replace(/\s+\S*$/, '') + '…';
}

function buildHashtags(category = '') {
  const base = ['#Microsoft365', '#M365Empresas', '#GestaoDeTI', '#Empresas'];
  if (/Segurança|Risco|LGPD|Backup/i.test(category)) {
    return [...base, '#SegurancaDaInformacao', '#Ciberseguranca', '#LGPD', '#Compliance'];
  }
  if (/Excel|Dados|BI/i.test(category)) {
    return [...base, '#Excel', '#PowerBI', '#Produtividade', '#DicasDeExcel'];
  }
  if (/IA|Copilot/i.test(category)) {
    return [...base, '#Copilot', '#InteligenciaArtificial', '#Inovacao', '#Produtividade'];
  }
  if (/Teams|Outlook|Windows|Produtividade|Vendas/i.test(category)) {
    return [...base, '#MicrosoftTeams', '#Outlook', '#Produtividade', '#TrabalhoHibrido'];
  }
  return [...base, '#LicenciamentoMicrosoft', '#NCE', '#CloudCorporativa', '#ReducaoDeCustos'];
}

function buildMorningPostFromArticle(article, scheduledDate) {
  const hashtags = buildHashtags(article.category);
  const slides = [];

  slides.push({
    type: 'cover',
    heading: shorten(article.title, 88),
    body: shorten(article.description || article.lead, 125),
  });

  const sourceSections = article.sections.length >= 3
    ? article.sections.slice(0, 4)
    : article.highlights.slice(0, 4).map((h, idx) => ({
        heading: `Ponto-chave #${idx + 1}`,
        points: [h],
      }));

  for (const sec of sourceSections) {
    const body = sec.points[0] || article.description;
    const takeaway = sec.points[1]
      ? shorten(sec.points[1], 76)
      : 'Dica prática para proteger dados e otimizar custos na empresa.';
    slides.push({
      type: 'content',
      heading: shorten(sec.heading, 68),
      body: shorten(body, 200),
      takeaway,
    });
  }

  const ctaQuestion = article.tone === 'alerta'
    ? 'Sua empresa já está protegida contra esse risco?'
    : 'Sua empresa já aplica isso no dia a dia?';

  slides.push({
    type: 'cta',
    heading: ctaQuestion,
    body: article.title,
  });

  const bullets = slides
    .filter((s) => s.type === 'content')
    .map((s) => `▸ ${s.heading}`)
    .join('\n');

  const hook = article.tone === 'alerta'
    ? '⚠️ ALERTA PARA GESTORES E TI:'
    : article.tone === 'estrategico'
      ? '💡 GESTÃO E ECONOMIA DE LICENÇAS:'
      : '🚀 GUIA PRÁTICO MICROSOFT 365:';

  const firstComment = `📖 Leia o guia completo no nosso portal:\n${article.url}`;

  return {
    id: `post-${scheduledDate}-morning-${article.slug.slice(0, 26)}`,
    slug: article.slug,
    scheduledDate,
    slot: 'morning',
    sourceType: 'site_article',
    status: 'scheduled',
    sourceUrl: article.url,
    title: article.title,
    category: article.category,
    tone: article.tone,
    viralScore: article.viralScore,
    slides,
    media: [],
    platforms: {
      facebook: {
        text: [
          `${hook}`,
          article.title,
          '',
          shorten(article.lead || article.description, 230),
          '',
          bullets,
          '',
          '💬 Na sua empresa, esse tema já está resolvido? Conta pra gente nos comentários! (Guia completo no 1º comentário 👇)',
          '',
          hashtags.slice(0, 4).join(' '),
        ].join('\n'),
        firstComment,
      },
      instagram: {
        caption: [
          `${hook} ${article.title}`,
          '',
          'Deslize o carrossel 👉 e veja os pontos essenciais:',
          bullets,
          '',
          '📌 SALVE este post para revisar com sua TI ou financeiro.',
          '📤 ENVIE para um sócio ou gestor que precisa ver isso hoje!',
          '',
          `🔗 Guia completo no link da bio (${BRAND.handle}) → microsoft365empresas.com.br`,
          '',
          hashtags.join(' '),
        ].join('\n'),
      },
      linkedin: {
        text: [
          `${hook} ${article.title}`,
          '',
          shorten(article.description || article.lead, 230),
          '',
          'No carrossel de hoje, resumimos o essencial:',
          bullets,
          '',
          '👇 Como sua empresa lida com isso hoje? Comente abaixo!',
          '🔗 Link do artigo completo no 1º comentário.',
          '',
          hashtags.slice(0, 5).join(' '),
        ].join('\n'),
        firstComment,
      },
    },
    publishedResults: {},
    createdAt: new Date().toISOString(),
  };
}

function buildAfternoonViralPost(topic, scheduledDate) {
  const hashtags = buildHashtags(topic.category);
  const slides = [
    {
      type: 'cover',
      heading: topic.title,
      body: topic.subtitle,
    },
    ...topic.points.map(([heading, body, takeaway]) => ({
      type: 'content',
      heading,
      body,
      takeaway: shorten(takeaway, 78),
    })),
    {
      type: 'cta',
      heading: topic.question,
      body: topic.title,
    },
  ];

  const bullets = topic.points.map(([h], i) => `${i + 1}️⃣ ${h}`).join('\n');
  const emoji = topic.tone === 'alerta' ? '🚨' : topic.tone === 'estrategico' ? '💡' : '⚡';
  const firstComment = `📖 Mais guias práticos e consultoria de Microsoft 365 para empresas:\n${BRAND.siteBaseUrl}/blog`;

  return {
    id: `post-${scheduledDate}-afternoon-${topic.slug.slice(0, 26)}`,
    slug: topic.slug,
    scheduledDate,
    slot: 'afternoon',
    sourceType: 'original_viral',
    status: 'scheduled',
    sourceUrl: `${BRAND.siteBaseUrl}/blog`,
    title: topic.title,
    category: topic.category,
    tone: topic.tone,
    viralScore: 96,
    slides,
    media: [],
    platforms: {
      facebook: {
        text: [
          `${emoji} ${topic.title}`,
          '',
          topic.subtitle,
          '',
          bullets,
          '',
          `💬 ${topic.question} Responde aqui nos comentários!`,
          '🔗 Mais guias gratuitos no 1º comentário 👇',
          '',
          hashtags.slice(0, 4).join(' '),
        ].join('\n'),
        firstComment,
      },
      instagram: {
        caption: [
          `${emoji} ${topic.title}`,
          '',
          'Deslize o carrossel 👉 e salve este checklist:',
          bullets,
          '',
          `💬 ${topic.question} Comente abaixo!`,
          '📌 SALVE para consultar depois • 📤 ENVIE para sua equipe!',
          '',
          `🔗 Mais guias e consultoria no link da bio (${BRAND.handle}) → microsoft365empresas.com.br`,
          '',
          hashtags.join(' '),
        ].join('\n'),
      },
      linkedin: {
        text: [
          `${emoji} ${topic.title}`,
          '',
          topic.subtitle,
          '',
          topic.points.map(([h]) => `▸ ${h}`).join('\n'),
          '',
          `👇 ${topic.question} Compartilhe sua experiência nos comentários!`,
          '🔗 Guia completo e consultoria no 1º comentário.',
          '',
          hashtags.slice(0, 5).join(' '),
        ].join('\n'),
        firstComment,
      },
    },
    publishedResults: {},
    createdAt: new Date().toISOString(),
  };
}

export async function build30DayCalendar({ startDate = '2026-12-01', days = 30 } = {}) {
  await fs.mkdir(DATA_DIR, { recursive: true });
  const articles = JSON.parse(await fs.readFile(ARTICLES_FILE, 'utf8'));

  // Preserve already published posts in history
  let existing = [];
  try {
    existing = JSON.parse(await fs.readFile(QUEUE_FILE, 'utf8'));
  } catch {
    existing = [];
  }
  const publishedHistory = existing.filter((p) => p.status === 'published');

  const scheduled = [];
  const totalDays = Math.min(days, articles.length, VIRAL_TOPICS.length);

  for (let d = 0; d < totalDays; d++) {
    const dateStr = addDaysIso(startDate, d);

    const morningPost = buildMorningPostFromArticle(articles[d], dateStr);
    morningPost.media = await renderCarouselForPost(morningPost);
    scheduled.push(morningPost);

    const afternoonPost = buildAfternoonViralPost(VIRAL_TOPICS[d], dateStr);
    afternoonPost.media = await renderCarouselForPost(afternoonPost);
    scheduled.push(afternoonPost);
  }

  const finalQueue = [...publishedHistory, ...scheduled];
  await fs.writeFile(QUEUE_FILE, JSON.stringify(finalQueue, null, 2), 'utf8');

  return {
    days: totalDays,
    scheduledCount: scheduled.length,
    publishedPreserved: publishedHistory.length,
    totalSlides: scheduled.reduce((acc, p) => acc + p.media.length, 0),
    startDate,
    endDate: addDaysIso(startDate, totalDays - 1),
  };
}

const isDirectRun = process.argv[1] && import.meta.url.endsWith(process.argv[1].replace(/\\/g, '/').split('/').pop());
if (isDirectRun) {
  const startArg = process.argv.find((a) => a.startsWith('--start='))?.split('=')[1] || '2026-12-01';
  const daysArg = Number(process.argv.find((a) => a.startsWith('--days='))?.split('=')[1] || 30);
  const res = await build30DayCalendar({ startDate: startArg, days: daysArg });
  console.log(`✅ Calendário gerado com sucesso!`);
  console.log(`   📅 Período: ${res.startDate} até ${res.endDate} (${res.days} dias, 2x ao dia)`);
  console.log(`   📝 Posts agendados: ${res.scheduledCount} (30 manhã [site] + 30 tarde [virais inéditos])`);
  console.log(`   🖼️ Total de slides JPEG renderizados: ${res.totalSlides}`);
  console.log(`   ✅ Posts já publicados preservados: ${res.publishedPreserved}`);
}
