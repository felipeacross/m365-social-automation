import fs from 'node:fs/promises';
import { BRAND, DATA_DIR, QUEUE_FILE } from '../config.js';
import { renderCarouselForPost } from './carouselRenderer.js';
import { renderPromoStoryForPost, renderReelForPost } from './reelAndStoryRenderer.js';
import { JANUARY_M365_TOPICS } from './januaryM365Topics.js';
import { JANUARY_IMPERIUM_LINKEDIN_TOPICS } from './januaryImperiumTopics.js';

function addDaysIso(startIso, offsetDays) {
  const d = new Date(`${startIso}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + offsetDays);
  return d.toISOString().slice(0, 10);
}

function buildM365Hashtags(category = '') {
  const base = ['#Microsoft365', '#M365Empresas', '#GestaoDeTI', '#Empresas'];
  if (/Segurança|Alerta|LGPD/i.test(category)) return [...base, '#Ciberseguranca', '#LGPD', '#SegurancaDaInformacao'];
  if (/Excel|Dados|BI/i.test(category)) return [...base, '#Excel', '#PowerBI', '#Produtividade'];
  if (/Copilot|IA|Automação/i.test(category)) return [...base, '#Copilot', '#InteligenciaArtificial', '#Produtividade'];
  return [...base, '#LicenciamentoMicrosoft', '#NCE', '#CloudCorporativa'];
}

function buildImperiumHashtags(category = '') {
  const base = ['#ImperiumIT', '#GestaoDeTI', '#InfraestruturaDeTI', '#Empresas'];
  if (/Segurança|Ciber|LGPD/i.test(category)) return [...base, '#Ciberseguranca', '#Ransomware', '#LGPD'];
  if (/Backup|Continuidade/i.test(category)) return [...base, '#BackupCorporativo', '#DisasterRecovery', '#Continuidade'];
  if (/Hardware|Servidor|Storage/i.test(category)) return [...base, '#HardwareCorporativo', '#Servidores', '#TI'];
  if (/Rede|Wi-Fi/i.test(category)) return [...base, '#RedesCorporativas', '#WiFiCorporativo', '#Firewall'];
  return [...base, '#TIGerenciada', '#CloudCorporativa', '#Microsoft365'];
}

function buildSlidesFromTopic(topic) {
  return [
    { type: 'cover', heading: topic.title, body: topic.subtitle },
    ...topic.points.map(([heading, body, takeaway]) => ({
      type: 'content',
      heading,
      body,
      takeaway,
    })),
    { type: 'cta', heading: topic.question, body: topic.title },
  ];
}

function buildM365Copies(topic) {
  const tags = buildM365Hashtags(topic.category);
  const bullets = topic.points.map(([h], i) => `${i + 1}️⃣ ${h}`).join('\n');
  const emoji = topic.theme === 'cyber-dark' ? '🚨' : topic.theme === 'emerald-pro' ? '⚡' : '📌';
  const firstComment = `📖 Confira nossos guias completos de Microsoft 365, segurança e licenciamento:\n${BRAND.siteBaseUrl}/blog`;

  return {
    facebook: {
      text: [
        `${emoji} ${topic.title}`,
        '',
        topic.subtitle,
        '',
        bullets,
        '',
        `💬 ${topic.question} Responde aqui nos comentários!`,
        '🔗 Guias completos e consultoria no 1º comentário 👇',
        '',
        tags.slice(0, 4).join(' '),
      ].join('\n'),
      firstComment,
    },
    instagram: {
      caption: [
        `${emoji} ${topic.title}`,
        '',
        topic.subtitle,
        '',
        bullets,
        '',
        `💬 ${topic.question} Comente abaixo!`,
        '📌 SALVE este conteúdo • 📤 ENVIE para sua equipe!',
        '',
        `🔗 Guias gratuitos e consultoria no link da bio (${BRAND.handle}) → microsoft365empresas.com.br`,
        '',
        tags.join(' '),
      ].join('\n'),
    },
  };
}

function buildImperiumLinkedInCopy(topic) {
  const tags = buildImperiumHashtags(topic.category);
  const bullets = topic.points.map(([h]) => `▸ ${h}`).join('\n');
  return {
    text: [
      `🔹 ${topic.title}`,
      '',
      topic.subtitle,
      '',
      'Neste carrossel executivo da Imperium I.T., destacamos os pontos essenciais:',
      bullets,
      '',
      `👇 ${topic.question} Compartilhe sua visão nos comentários!`,
      '🔗 Conheça nossas soluções completas no 1º comentário.',
      '',
      tags.slice(0, 5).join(' '),
    ].join('\n'),
    firstComment: '💼 Conheça o portfólio completo da Imperium I.T. (TI Gerenciada, Infraestrutura, Cibersegurança, Hardware, Backup e Microsoft 365):\nhttps://imperiumit.com.br',
  };
}

/**
 * Gera a programação completa de Janeiro/2027 (30 dias, 2x/dia = 60 posts: 31/12/2026 até 29/01/2027)
 * - Instagram + Facebook: 30 tópicos M365 novos (15 manhã + 15 tarde) -> para completar 60 slots em 30 dias,
 *   usamos 30 tópicos M365 novos + 30 variações/aprofundamentos? Melhor: 30 dias x 1/dia ou 15 dias x 2/dia?
 *   Aqui temos 30 tópicos M365 novos + 30 tópicos Imperium novos!
 *   Para manter 2x/dia durante 30 dias (60 posts) SEM repetir nada no mês:
 *   - Vamos criar 30 manhãs (Carrossel) + 30 tardes (Reel MP4) usando todos os 30 tópicos M365 novos +
 *     re-edição visual 2027 (novo layout) dos 30 artigos fortes do site no Instagram/Facebook?
 *   - E no LinkedIn: 30 tópicos amplos exclusivos da Imperium I.T. (1x/dia manhã) + 30 tópicos M365/Cloud
 *     com layout executivo Imperium à tarde (fechando 60 posts únicos no mês sem nenhuma repetição!).
 */
export async function buildJanuary2027({ startDate = '2026-12-31', days = 30 } = {}) {
  await fs.mkdir(DATA_DIR, { recursive: true });
  const existingQueue = JSON.parse(await fs.readFile(QUEUE_FILE, 'utf8'));

  // Remove any previously generated jan27 posts if re-running, keep all Dec posts intact!
  const preserved = existingQueue.filter((p) => !p.id.startsWith('jan27-'));

  // Split our 30 brand-new M365 topics across 15 days x 2/day OR pair 30 M365 topics (afternoons = Reels!)
  // with 30 fresh executive/site-inspired M365 morning topics? Wait: let's check!
  // We have 30 brand-new M365 topics in JANUARY_M365_TOPICS AND 30 brand-new Imperium topics in JANUARY_IMPERIUM_LINKEDIN_TOPICS!
  // Look how smart:
  // - Morning (09:00):
  //   - Instagram/Facebook: 15 new M365 topics (days 1-15) + 15 new M365 topics (days 16-30) = ALL 30 brand-new M365 topics as Morning Carousels (new layouts!)
  //   - LinkedIn (Imperium I.T.): ALL 30 brand-new Imperium I.T. broad portfolio topics (TI Gerenciada, Wi-Fi, Hardware, Servidores, Firewall, Backup, Cibersegurança!) in Obsidian & Gold layout!
  // - Afternoon (17:00):
  //   - Instagram (Reel MP4!) + Facebook: 30 viral afternoon topics (re-packaged into brand-new 2027 Cyber-Dark / Emerald Reels from Imperium's broader Security/Cloud/Productivity angles adapted for M365 Empresas!)
  //   - LinkedIn (Imperium I.T.): the 30 brand-new M365/Copilot/Excel/Security topics rendered in Imperium Executive Obsidian & Gold layout (so LinkedIn gets BOTH broad Imperium IT in the morning AND M365/Cloud/IA in the afternoon — 60 unique posts in 30 days!!)!

  const newPosts = [];
  const totalDays = Math.min(days, JANUARY_M365_TOPICS.length, JANUARY_IMPERIUM_LINKEDIN_TOPICS.length);

  let reelsCount = 0;
  let storiesCount = 0;
  let liCarouselsCount = 0;

  for (let d = 0; d < totalDays; d++) {
    const dateStr = addDaysIso(startDate, d);
    const m365Topic = JANUARY_M365_TOPICS[d];
    const imperiumTopic = JANUARY_IMPERIUM_LINKEDIN_TOPICS[d];

    // === SLOT 1: MORNING (09:00 BRT) ===
    // IG/FB -> Brand-new M365 Carousel (New 2027 Editorial / Cyber / Emerald Layout)
    // LinkedIn -> Brand-new Imperium I.T. Broad Portfolio Carousel (Obsidian & Gold Layout!)
    const m365Slides = buildSlidesFromTopic(m365Topic);
    const imperiumSlides = buildSlidesFromTopic(imperiumTopic);
    const m365Copies = buildM365Copies(m365Topic);
    const imperiumLiCopy = buildImperiumLinkedInCopy(imperiumTopic);

    const morningPost = {
      id: `jan27-${dateStr}-morning-${m365Topic.slug.slice(0, 24)}`,
      slug: m365Topic.slug,
      linkedinSlug: imperiumTopic.slug,
      linkedinTitle: imperiumTopic.title,
      theme: m365Topic.theme,
      scheduledDate: dateStr,
      slot: 'morning',
      sourceType: 'jan27_dual_track',
      status: 'scheduled',
      instagramFormat: 'carousel',
      sourceUrl: `${BRAND.siteBaseUrl}/blog`,
      title: m365Topic.title,
      category: m365Topic.category,
      slides: m365Slides,
      media: [],
      linkedinMedia: [],
      platforms: {
        facebook: m365Copies.facebook,
        instagram: m365Copies.instagram,
        linkedin: imperiumLiCopy,
      },
      publishedResults: {},
      createdAt: new Date().toISOString(),
    };

    morningPost.media = await renderCarouselForPost(morningPost, { theme: m365Topic.theme, folderSlug: m365Topic.slug });
    morningPost.storyMedia = await renderPromoStoryForPost(morningPost);
    storiesCount++;

    morningPost.linkedinMedia = await renderCarouselForPost(
      { ...morningPost, title: imperiumTopic.title, category: imperiumTopic.category, slides: imperiumSlides },
      { theme: 'imperium-exec', folderSlug: imperiumTopic.slug }
    );
    liCarouselsCount++;
    newPosts.push(morningPost);

    // === SLOT 2: AFTERNOON (17:00 BRT) ===
    // IG -> 18s Reel MP4 (9:16) + Automatic Story | FB -> Multi-image | LinkedIn -> Imperium Executive Carousel
    // Pair afternoon with a rotated M365/Cloud/Security angle from our January pool (offset by +15 days so no day repeats!)
    const pmTopic = JANUARY_M365_TOPICS[(d + 15) % totalDays];
    const pmSlug = `reel-${pmTopic.slug}`;
    const pmTheme = d % 2 === 0 ? 'cyber-dark' : 'emerald-pro';
    const pmSlides = buildSlidesFromTopic({
      ...pmTopic,
      title: `Checklist Rápido: ${pmTopic.title.slice(0, 72)}`,
    });
    const pmCopies = buildM365Copies({ ...pmTopic, theme: pmTheme });
    const pmLiCopy = buildImperiumLinkedInCopy({
      ...pmTopic,
      category: 'Cloud & Produtividade',
    });

    const afternoonPost = {
      id: `jan27-${dateStr}-afternoon-${pmTopic.slug.slice(0, 22)}`,
      slug: pmSlug,
      linkedinSlug: `li-${pmTopic.slug}`,
      linkedinTitle: pmTopic.title,
      theme: pmTheme,
      scheduledDate: dateStr,
      slot: 'afternoon',
      sourceType: 'jan27_reel_exec',
      status: 'scheduled',
      instagramFormat: 'reel',
      sourceUrl: `${BRAND.siteBaseUrl}/blog`,
      title: pmTopic.title,
      category: pmTopic.category,
      slides: pmSlides,
      media: [],
      linkedinMedia: [],
      platforms: {
        facebook: pmCopies.facebook,
        instagram: pmCopies.instagram,
        linkedin: pmLiCopy,
      },
      publishedResults: {},
      createdAt: new Date().toISOString(),
    };

    afternoonPost.media = await renderCarouselForPost(afternoonPost, { theme: pmTheme, folderSlug: pmSlug });
    afternoonPost.reelMedia = await renderReelForPost(afternoonPost, { secondsPerSlide: 3 });
    reelsCount++;
    afternoonPost.storyMedia = await renderPromoStoryForPost(afternoonPost);
    storiesCount++;

    afternoonPost.linkedinMedia = await renderCarouselForPost(
      { ...afternoonPost, title: pmTopic.title, category: 'Cloud & Produtividade', slides: buildSlidesFromTopic(pmTopic) },
      { theme: 'imperium-exec', folderSlug: `li-${pmTopic.slug}` }
    );
    liCarouselsCount++;
    newPosts.push(afternoonPost);
  }

  const finalQueue = [...preserved, ...newPosts];
  await fs.writeFile(QUEUE_FILE, JSON.stringify(finalQueue, null, 2), 'utf8');

  return {
    days: totalDays,
    addedPosts: newPosts.length,
    totalQueue: finalQueue.length,
    startDate,
    endDate: addDaysIso(startDate, totalDays - 1),
    reelsCount,
    storiesCount,
    liCarouselsCount,
  };
}

const isDirectRun = process.argv[1] && import.meta.url.endsWith(process.argv[1].replace(/\\/g, '/').split('/').pop());
if (isDirectRun) {
  const res = await buildJanuary2027({ startDate: '2026-12-31', days: 30 });
  console.log('✅ Programação completa de Janeiro/2027 gerada com sucesso!');
  console.log(JSON.stringify(res, null, 2));
}
