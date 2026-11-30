import fs from 'node:fs/promises';
import path from 'node:path';
import { ENV, REPORTS_DIR } from '../config.js';

async function fetchJson(url, headers = {}) {
  const res = await fetch(url, { headers });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(`HTTP ${res.status}: ${data?.error?.message || JSON.stringify(data)}`);
  }
  return data;
}

async function collectFacebookMetrics() {
  if (!ENV.meta.accessToken || !ENV.meta.facebookPageId) {
    return { configured: false };
  }
  const base = `https://graph.facebook.com/${ENV.meta.graphVersion}/${ENV.meta.facebookPageId}`;
  const sysToken = encodeURIComponent(ENV.meta.accessToken);
  const page = await fetchJson(`${base}?fields=name,followers_count,fan_count,access_token&access_token=${sysToken}`);
  const pageToken = encodeURIComponent(page.access_token || ENV.meta.accessToken);
  const posts = await fetchJson(
    `${base}/posts?fields=id,message,created_time,comments.limit(5){from,message,created_time},reactions.summary(true)&limit=5&access_token=${pageToken}`
  );
  return {
    configured: true,
    name: page.name,
    followers: page.followers_count ?? page.fan_count ?? 0,
    recentPosts: (posts.data || []).map((p) => ({
      id: p.id,
      created: p.created_time,
      excerpt: (p.message || '').slice(0, 80),
      reactions: p.reactions?.summary?.total_count || 0,
      recentComments: (p.comments?.data || []).map((c) => `${c.from?.name || 'Usuário'}: ${c.message}`),
    })),
  };
}

async function collectInstagramMetrics() {
  if (!ENV.meta.accessToken || !ENV.meta.instagramAccountId) {
    return { configured: false };
  }
  const base = `https://graph.facebook.com/${ENV.meta.graphVersion}/${ENV.meta.instagramAccountId}`;
  const token = encodeURIComponent(ENV.meta.accessToken);
  const profile = await fetchJson(`${base}?fields=username,followers_count,media_count&access_token=${token}`);
  const media = await fetchJson(
    `${base}/media?fields=id,caption,timestamp,like_count,comments_count,comments.limit(5){username,text}&limit=5&access_token=${token}`
  );
  return {
    configured: true,
    username: profile.username,
    followers: profile.followers_count ?? 0,
    mediaCount: profile.media_count ?? 0,
    recentPosts: (media.data || []).map((m) => ({
      id: m.id,
      created: m.timestamp,
      excerpt: (m.caption || '').slice(0, 80),
      likes: m.like_count ?? 0,
      commentsCount: m.comments_count ?? 0,
      recentComments: (m.comments?.data || []).map((c) => `@${c.username || 'user'}: ${c.text}`),
    })),
  };
}

async function collectLinkedInMetrics() {
  if (!ENV.linkedin.accessToken || !ENV.linkedin.organizationId) {
    return { configured: false };
  }
  const orgUrn = encodeURIComponent(`urn:li:organization:${ENV.linkedin.organizationId}`);
  const headers = {
    Authorization: `Bearer ${ENV.linkedin.accessToken}`,
    'LinkedIn-Version': '202502',
    'X-Restli-Protocol-Version': '2.0.0',
  };
  const stats = await fetchJson(
    `https://api.linkedin.com/rest/organizationalEntityShareStatistics?q=organizationalEntity&organizationalEntity=${orgUrn}`,
    headers
  );
  const followers = await fetchJson(
    `https://api.linkedin.com/rest/networkSizes/${orgUrn}?edgeType=COMPANY_FOLLOWED_BY_MEMBER`,
    headers
  ).catch(() => ({ firstDegreeSize: null }));

  const total = stats.elements?.[0]?.totalShareStatistics || {};
  return {
    configured: true,
    followers: followers.firstDegreeSize ?? 'N/D',
    impressions: total.impressionCount ?? 0,
    clicks: total.clickCount ?? 0,
    likes: total.likeCount ?? 0,
    comments: total.commentCount ?? 0,
    shares: total.shareCount ?? 0,
  };
}

async function collectTikTokMetrics() {
  if (!ENV.tiktok.accessToken) {
    return { configured: false };
  }
  const res = await fetch(
    'https://open.tiktokapis.com/v2/user/info/?fields=display_name,follower_count,likes_count,video_count',
    { headers: { Authorization: `Bearer ${ENV.tiktok.accessToken}` } }
  );
  const data = await res.json().catch(() => ({}));
  if (!res.ok || (data?.error?.code && data.error.code !== 'ok')) {
    throw new Error(JSON.stringify(data));
  }
  const u = data?.data?.user || {};
  return {
    configured: true,
    name: u.display_name || 'TikTok',
    followers: u.follower_count ?? 0,
    likes: u.likes_count ?? 0,
    videos: u.video_count ?? 0,
  };
}

function buildMarkdownReport(dateStr, snapshot) {
  const lines = [
    `# Relatório Diário de Redes Sociais — ${dateStr}`,
    '',
    `Gerado automaticamente em \`${snapshot.generatedAt}\`.`,
    '',
    '## Resumo por Plataforma',
    '',
  ];

  const renderSection = (title, obj) => {
    lines.push(`### ${title}`);
    if (obj.error) {
      lines.push(`- ❌ Erro ao coletar: \`${obj.error}\``);
    } else if (!obj.configured) {
      lines.push('- ⏳ Ainda não configurado (preencha as variáveis no `.env` / GitHub Secrets).');
    } else {
      for (const [k, v] of Object.entries(obj)) {
        if (k === 'configured' || k === 'recentPosts') continue;
        lines.push(`- **${k}:** ${v}`);
      }
      if (obj.recentPosts?.length) {
        lines.push('- **Últimos posts e comentários:**');
        for (const p of obj.recentPosts) {
          lines.push(`  - \`${p.id}\`: "${p.excerpt}..." (interações: ${p.likes ?? p.reactions ?? 0})`);
          for (const c of p.recentComments || []) {
            lines.push(`    - 💬 ${c}`);
          }
        }
      }
    }
    lines.push('');
  };

  renderSection('Facebook Page', snapshot.facebook);
  renderSection('Instagram Business', snapshot.instagram);
  renderSection('LinkedIn Company Page', snapshot.linkedin);
  renderSection('TikTok', snapshot.tiktok);

  return lines.join('\n');
}

export async function collectDailyMetrics() {
  await fs.mkdir(REPORTS_DIR, { recursive: true });
  const dateStr = new Date().toISOString().slice(0, 10);

  const safeRun = async (fn) => {
    try {
      return await fn();
    } catch (err) {
      return { configured: true, error: err.message };
    }
  };

  const snapshot = {
    date: dateStr,
    generatedAt: new Date().toISOString(),
    facebook: await safeRun(collectFacebookMetrics),
    instagram: await safeRun(collectInstagramMetrics),
    linkedin: await safeRun(collectLinkedInMetrics),
    tiktok: await safeRun(collectTikTokMetrics),
  };

  const md = buildMarkdownReport(dateStr, snapshot);
  const reportPath = path.join(REPORTS_DIR, `${dateStr}.md`);
  await fs.writeFile(reportPath, md, 'utf8');

  return { reportPath, snapshot, markdown: md };
}

const isDirectRun = process.argv[1] && import.meta.url.endsWith(process.argv[1].replace(/\\/g, '/').split('/').pop());
if (isDirectRun) {
  const res = await collectDailyMetrics();
  console.log(`✅ Relatório salvo em ${res.reportPath}\n`);
  console.log(res.markdown);
}
