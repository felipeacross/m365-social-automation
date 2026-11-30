import fs from 'node:fs/promises';
import { ENV, QUEUE_FILE } from '../config.js';
import { publishToFacebook, publishToInstagram } from './metaPublisher.js';
import { publishToLinkedIn } from './linkedinPublisher.js';
import { publishToTikTok } from './tiktokPublisher.js';

export async function publishDuePosts({ targetDate = null, postId = null, dryRun = ENV.dryRun } = {}) {
  const queue = JSON.parse(await fs.readFile(QUEUE_FILE, 'utf8'));
  const today = targetDate || new Date().toISOString().slice(0, 10);

  const due = queue.filter((p) => {
    if (postId) return p.id === postId || p.slug === postId;
    return p.status === 'scheduled' && p.scheduledDate <= today;
  });

  if (due.length === 0) {
    return { publishedCount: 0, today, dryRun, message: 'Nenhum post agendado para hoje ou pendente.' };
  }

  const results = [];
  for (const post of due) {
    const runResult = {
      id: post.id,
      title: post.title,
      scheduledDate: post.scheduledDate,
      dryRun,
      platforms: {},
    };

    const runners = [
      ['facebook', () => publishToFacebook(post, { dryRun })],
      ['instagram', () => publishToInstagram(post, { dryRun })],
      ['linkedin', () => publishToLinkedIn(post, { dryRun })],
      ['tiktok', () => publishToTikTok(post, { dryRun })],
    ];

    for (const [name, fn] of runners) {
      try {
        runResult.platforms[name] = await fn();
      } catch (err) {
        runResult.platforms[name] = { error: err.message };
      }
    }

    if (!dryRun) {
      const anyPublished = Object.values(runResult.platforms).some((r) => r.published);
      post.publishedResults = runResult.platforms;
      post.publishedAt = new Date().toISOString();
      post.status = anyPublished ? 'published' : 'error';
    }

    results.push(runResult);
  }

  if (!dryRun) {
    await fs.writeFile(QUEUE_FILE, JSON.stringify(queue, null, 2), 'utf8');
  }

  return { publishedCount: results.length, today, dryRun, results };
}

const isDirectRun = process.argv[1] && import.meta.url.endsWith(process.argv[1].replace(/\\/g, '/').split('/').pop());
if (isDirectRun) {
  const idArg = process.argv.find((a) => a.startsWith('--id='))?.split('=')[1] || null;
  const dateArg = process.argv.find((a) => a.startsWith('--date='))?.split('=')[1] || null;
  const dryRun = ENV.dryRun || process.argv.includes('--dry-run');

  const out = await publishDuePosts({ targetDate: dateArg, postId: idArg, dryRun });
  console.log(JSON.stringify(out, null, 2));
}
