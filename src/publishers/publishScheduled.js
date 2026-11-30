import fs from 'node:fs/promises';
import { ENV, QUEUE_FILE } from '../config.js';
import { publishToFacebook, publishToInstagram } from './metaPublisher.js';
import { publishToLinkedIn } from './linkedinPublisher.js';

function getBrtNow() {
  const now = new Date();
  const brt = new Date(now.getTime() - 3 * 60 * 60 * 1000);
  return {
    date: brt.toISOString().slice(0, 10),
    hour: brt.getUTCHours(),
  };
}

export async function publishDuePosts({ targetDate = null, slot = null, postId = null, dryRun = ENV.dryRun } = {}) {
  const queue = JSON.parse(await fs.readFile(QUEUE_FILE, 'utf8'));
  const brt = getBrtNow();
  const today = targetDate || brt.date;
  const activeSlot = slot || (brt.hour < 14 ? 'morning' : 'afternoon');

  let due;
  if (postId) {
    due = queue.filter((p) => p.id === postId || p.slug === postId);
  } else {
    // Match posts scheduled for today (or missed earlier dates) in the requested slot (or legacy posts without slot)
    const candidates = queue.filter((p) => {
      if (p.status !== 'scheduled') return false;
      if (p.scheduledDate > today) return false;
      if (!p.slot) return true;
      if (p.scheduledDate < today) return true;
      return p.slot === activeSlot;
    });
    // Publish at most 1 post per run so we never flood the feed if a previous run was skipped
    due = candidates.slice(0, 1);
  }

  if (due.length === 0) {
    return { publishedCount: 0, today, slot: activeSlot, dryRun, message: 'Nenhum post agendado para este horário.' };
  }

  const results = [];
  for (const post of due) {
    const runResult = {
      id: post.id,
      title: post.title,
      scheduledDate: post.scheduledDate,
      slot: post.slot || activeSlot,
      dryRun,
      platforms: {},
    };

    const runners = [
      ['facebook', () => publishToFacebook(post, { dryRun })],
      ['instagram', () => publishToInstagram(post, { dryRun })],
      ['linkedin', () => publishToLinkedIn(post, { dryRun })],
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

  return { publishedCount: results.length, today, slot: activeSlot, dryRun, results };
}

const isDirectRun = process.argv[1] && import.meta.url.endsWith(process.argv[1].replace(/\\/g, '/').split('/').pop());
if (isDirectRun) {
  const idArg = process.argv.find((a) => a.startsWith('--id='))?.split('=')[1] || null;
  const dateArg = process.argv.find((a) => a.startsWith('--date='))?.split('=')[1] || null;
  const slotArg = process.argv.find((a) => a.startsWith('--slot='))?.split('=')[1] || null;
  const dryRun = ENV.dryRun || process.argv.includes('--dry-run');

  const out = await publishDuePosts({ targetDate: dateArg, slot: slotArg, postId: idArg, dryRun });
  console.log(JSON.stringify(out, null, 2));
}
