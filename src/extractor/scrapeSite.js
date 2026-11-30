import fs from 'node:fs/promises';
import * as cheerio from 'cheerio';
import { ARTICLES_FILE, BRAND, DATA_DIR } from '../config.js';

function cleanText(str = '') {
  return str.replace(/\s+/g, ' ').trim();
}

function classifyTopic(slug, title, body) {
  const haystack = `${slug} ${title} ${body}`.toLowerCase();
  if (/vazamento|roubado|gta|spam|spf|dkim|dmarc|pirata|vitalicio|desligar|intune|bitlocker|chatgpt|whatsapp/.test(haystack)) {
    return { category: 'Segurança & Risco', tone: 'alerta', viralScore: 95 };
  }
  if (/copilot|excel|produtividade|teams|planner|loop|power-bi/.test(haystack)) {
    return { category: 'Produtividade & IA', tone: 'pratico', viralScore: 88 };
  }
  if (/nce|cancelei|tenant|auditoria|300-licencas|boleto|windows-home|windows-10|business-basic|e7|2026/.test(haystack)) {
    return { category: 'Gestão & Economia de Licenças', tone: 'estrategico', viralScore: 90 };
  }
  return { category: 'Licenciamento & Nuvem', tone: 'educativo', viralScore: 80 };
}

async function fetchText(url) {
  const res = await fetch(url, {
    headers: { 'User-Agent': 'M365EmpresasSocialBot/1.0 (+https://microsoft365empresas.com.br)' },
  });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status} ao acessar ${url}`);
  }
  return res.text();
}

export async function fetchSitemapBlogUrls() {
  const sitemapUrl = `${BRAND.siteBaseUrl}/sitemap.xml`;
  const xml = await fetchText(sitemapUrl);
  const $ = cheerio.load(xml, { xmlMode: true });

  const entries = [];
  $('url').each((_, el) => {
    const loc = cleanText($(el).find('loc').text());
    const lastmod = cleanText($(el).find('lastmod').text());
    if (loc.includes('/blog/') && !loc.endsWith('/blog')) {
      entries.push({ url: loc, lastmod: lastmod || null });
    }
  });
  return entries;
}

export async function parseArticlePage(url, lastmod = null) {
  const html = await fetchText(url);
  const $ = cheerio.load(html);

  const slug = url.split('/blog/')[1]?.replace(/\/$/, '') || url;
  const h1 = cleanText($('article h1').first().text() || $('h1').first().text());
  const metaTitle = cleanText($('title').text().replace(/\|\s*M365 Empresas.*$/i, ''));
  const title = h1 || metaTitle;

  const description = cleanText(
    $('article > p').first().text() ||
    $('meta[name="description"]').attr('content') ||
    $('meta[property="og:description"]').attr('content') ||
    ''
  );

  const articleRoot = $('.m365-article').length ? $('.m365-article') : $('article');
  const lead = cleanText(articleRoot.find('.art-lead').first().text() || articleRoot.find('p').first().text());

  const sections = [];
  articleRoot.find('h2, h3').each((_, heading) => {
    const headingText = cleanText($(heading).text());
    if (!headingText || headingText.length < 4) return;

    const parentSection = $(heading).closest('section');
    const scope = parentSection.length ? parentSection : $(heading).parent();

    const bullets = [];
    scope.find('li, .art-card p, .art-card h3, p').each((__, item) => {
      const txt = cleanText($(item).text());
      if (txt && txt !== headingText && txt.length >= 25 && txt.length <= 260 && !bullets.includes(txt)) {
        bullets.push(txt);
      }
    });

    sections.push({
      heading: headingText,
      points: bullets.slice(0, 4),
    });
  });

  // Fallback key points if headings weren't grouped cleanly
  const paragraphs = [];
  articleRoot.find('p, li').each((_, el) => {
    const txt = cleanText($(el).text());
    if (txt.length >= 40 && txt.length <= 320 && !paragraphs.includes(txt)) {
      paragraphs.push(txt);
    }
  });

  const fullText = cleanText(articleRoot.text());
  const topic = classifyTopic(slug, title, fullText);

  return {
    slug,
    url,
    lastmod,
    title,
    description,
    lead,
    category: topic.category,
    tone: topic.tone,
    viralScore: topic.viralScore,
    sections: sections.slice(0, 8),
    highlights: paragraphs.slice(0, 8),
    extractedAt: new Date().toISOString(),
  };
}

export async function scrapeAllArticles({ limit = null } = {}) {
  await fs.mkdir(DATA_DIR, { recursive: true });
  const entries = await fetchSitemapBlogUrls();
  const target = limit ? entries.slice(0, limit) : entries;

  const articles = [];
  for (const entry of target) {
    try {
      const parsed = await parseArticlePage(entry.url, entry.lastmod);
      articles.push(parsed);
    } catch (err) {
      console.error(`[extractor] Falha em ${entry.url}: ${err.message}`);
    }
  }

  // Sort by viral potential descending so the strongest topics appear first
  articles.sort((a, b) => b.viralScore - a.viralScore || a.slug.localeCompare(b.slug));

  await fs.writeFile(ARTICLES_FILE, JSON.stringify(articles, null, 2), 'utf8');
  return articles;
}

const isDirectRun = process.argv[1] && import.meta.url.endsWith(process.argv[1].replace(/\\/g, '/').split('/').pop());
if (isDirectRun) {
  const limitArg = process.argv.find((a) => a.startsWith('--limit='));
  const limit = limitArg ? Number(limitArg.split('=')[1]) : null;
  const articles = await scrapeAllArticles({ limit });
  console.log(`✅ Extraídos ${articles.length} artigos de ${BRAND.siteBaseUrl} -> ${ARTICLES_FILE}`);
  console.log('Top 5 pautas por potencial de engajamento:');
  articles.slice(0, 5).forEach((a, i) => {
    console.log(`  ${i + 1}. [${a.category} | score ${a.viralScore}] ${a.title}`);
  });
}
