import fs from 'node:fs/promises';
import { ENV, QUEUE_FILE } from '../config.js';
import { publishToLinkedIn } from './linkedinPublisher.js';

/**
 * Publica no LinkedIn (Imperium I.T.) posts antigos que já saíram no Facebook/Instagram
 * enquanto a API do LinkedIn aguardava aprovação — em lotes pequenos (--count=2)
 * para respeitar o limite diário da Development Tier (100 chamadas/dia) e manter bom alcance orgânico.
 */
export async function backfillLinkedIn({ count = 2, dryRun = ENV.dryRun } = {}) {
  const queue = JSON.parse(await fs.readFile(QUEUE_FILE, 'utf8'));

  const pending = queue.filter((p) => {
    if (p.status !== 'published') return false;
    // Skip inaugural post already published manually on LinkedIn on Dec 1
    if (p.id === 'post-estreia-5-erros-m365') return false;
    return !p.publishedResults?.linkedin?.published;
  });

  if (pending.length === 0) {
    return { publishedCount: 0, remaining: 0, message: 'LinkedIn já está 100% sincronizado com Facebook e Instagram!' };
  }

  const batch = pending.slice(0, count);
  const results = [];

  for (const post of batch) {
    try {
      const res = await publishToLinkedIn(post, { dryRun });
      results.push({ id: post.id, title: post.title, date: post.scheduledDate, result: res });
      if (!dryRun && res.published) {
        post.publishedResults = post.publishedResults || {};
        post.publishedResults.linkedin = res;
      }
    } catch (err) {
      results.push({ id: post.id, title: post.title, date: post.scheduledDate, error: err.message });
    }
  }

  if (!dryRun) {
    await fs.writeFile(QUEUE_FILE, JSON.stringify(queue, null, 2), 'utf8');
  }

  return {
    publishedCount: results.filter((r) => r.result?.published).length,
    remainingAfterBatch: Math.max(0, pending.length - results.filter((r) => r.result?.published).length),
    dryRun,
    results,
  };
}

const isDirectRun = process.argv[1] && import.meta.url.endsWith(process.argv[1].replace(/\\/g, '/').split('/').pop());
if (isDirectRun) {
  const countArg = Number(process.argv.find((a) => a.startsWith('--count='))?.split('=')[1] || 2);
  const dryRun = ENV.dryRun || process.argv.includes('--dry-run');
  const out = await backfillLinkedIn({ count: countArg, dryRun });
  console.log(JSON.stringify(out, null, 2));
}
