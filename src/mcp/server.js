import fs from 'node:fs/promises';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { z } from 'zod';
import { QUEUE_FILE } from '../config.js';
import { scrapeAllArticles } from '../extractor/scrapeSite.js';
import { generateCampaign } from '../generator/contentGenerator.js';
import { publishDuePosts } from '../publishers/publishScheduled.js';
import { collectDailyMetrics } from '../monitor/collectMetrics.js';
import { getAuthStatus } from '../auth/checkAuth.js';

const server = new McpServer({
  name: 'm365-social-mcp',
  version: '1.0.0',
});

server.tool(
  'sync_site_articles',
  'Extrai os artigos atualizados de microsoft365empresas.com.br/sitemap.xml e classifica por potencial de engajamento.',
  { limit: z.number().int().positive().optional().describe('Limite opcional de artigos para extrair') },
  async ({ limit }) => {
    const articles = await scrapeAllArticles({ limit: limit ?? null });
    return {
      content: [
        {
          type: 'text',
          text: JSON.stringify(
            {
              extracted: articles.length,
              top5: articles.slice(0, 5).map((a) => ({
                slug: a.slug,
                title: a.title,
                category: a.category,
                viralScore: a.viralScore,
              })),
            },
            null,
            2
          ),
        },
      ],
    };
  }
);

server.tool(
  'generate_posts',
  'Gera pacotes completos de posts (LinkedIn, Facebook, Instagram, TikTok + roteiro de vídeo + carrosséis JPEG 1080x1350) a partir dos artigos extraídos.',
  {
    count: z.number().int().min(1).max(30).default(5).describe('Quantidade de dias/posts para gerar'),
    startDate: z.string().optional().describe('Data inicial YYYY-MM-DD (padrão: amanhã)'),
    renderImages: z.boolean().default(true).describe('Renderizar slides JPEG do carrossel'),
  },
  async ({ count, startDate, renderImages }) => {
    const res = await generateCampaign({ count, startDate: startDate ?? null, renderImages });
    return {
      content: [
        {
          type: 'text',
          text: JSON.stringify(
            {
              createdCount: res.createdCount,
              totalQueued: res.totalQueued,
              posts: res.createdPosts.map((p) => ({
                id: p.id,
                scheduledDate: p.scheduledDate,
                title: p.title,
                slidesCount: p.media.length,
              })),
            },
            null,
            2
          ),
        },
      ],
    };
  }
);

server.tool(
  'list_queue',
  'Lista os posts na fila de agendamento com data, status e redes.',
  {},
  async () => {
    const queue = JSON.parse(await fs.readFile(QUEUE_FILE, 'utf8').catch(() => '[]'));
    return {
      content: [
        {
          type: 'text',
          text: JSON.stringify(
            queue.map((p) => ({
              id: p.id,
              scheduledDate: p.scheduledDate,
              status: p.status,
              category: p.category,
              title: p.title,
              slides: p.media?.length || 0,
            })),
            null,
            2
          ),
        },
      ],
    };
  }
);

server.tool(
  'publish_due_posts',
  'Publica os posts agendados até a data informada (ou um post específico) no Facebook, Instagram, LinkedIn e TikTok.',
  {
    postId: z.string().optional().describe('ID ou slug de um post específico'),
    targetDate: z.string().optional().describe('Data limite YYYY-MM-DD (padrão: hoje)'),
    dryRun: z.boolean().default(true).describe('true = simula sem publicar; false = publica nas APIs oficiais'),
  },
  async ({ postId, targetDate, dryRun }) => {
    const result = await publishDuePosts({ postId: postId ?? null, targetDate: targetDate ?? null, dryRun });
    return { content: [{ type: 'text', text: JSON.stringify(result, null, 2) }] };
  }
);

server.tool(
  'collect_daily_report',
  'Coleta métricas e comentários recentes das 4 redes via APIs oficiais e gera o relatório diário em reports/.',
  {},
  async () => {
    const res = await collectDailyMetrics();
    return { content: [{ type: 'text', text: `Relatório salvo em ${res.reportPath}\n\n${res.markdown}` }] };
  }
);

server.tool(
  'check_auth_status',
  'Verifica quais redes sociais (Facebook, Instagram, LinkedIn, TikTok) já estão configuradas e prontas.',
  {},
  async () => {
    return { content: [{ type: 'text', text: JSON.stringify(getAuthStatus(), null, 2) }] };
  }
);

const transport = new StdioServerTransport();
await server.connect(transport);
