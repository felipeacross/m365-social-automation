import fs from 'node:fs/promises';
import path from 'node:path';
import { DATA_DIR, ENV, REPORTS_DIR } from '../config.js';

const SEEN_COMMENTS_FILE = path.join(DATA_DIR, 'seen-comments.json');
const NEW_ALERTS_FILE = path.join(DATA_DIR, 'new-interactions.md');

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
    return { configured: false, comments: [] };
  }
  const base = `https://graph.facebook.com/${ENV.meta.graphVersion}/${ENV.meta.facebookPageId}`;
  const sysToken = encodeURIComponent(ENV.meta.accessToken);
  const page = await fetchJson(`${base}?fields=name,followers_count,fan_count,access_token&access_token=${sysToken}`);
  const pageToken = encodeURIComponent(page.access_token || ENV.meta.accessToken);
  const posts = await fetchJson(
    `${base}/posts?fields=id,message,permalink_url,created_time,comments.limit(20){id,from,message,created_time},reactions.summary(true)&limit=10&access_token=${pageToken}`
  );

  const comments = [];
  const recentPosts = (posts.data || []).map((p) => {
    const postComments = p.comments?.data || [];
    for (const c of postComments) {
      // Ignore our own page's automated 1st comment
      if (c.from?.id === ENV.meta.facebookPageId) continue;
      comments.push({
        id: `fb:${c.id}`,
        platform: 'Facebook',
        author: c.from?.name || 'Usuário',
        text: c.message || '',
        createdAt: c.created_time,
        postExcerpt: (p.message || '').slice(0, 70),
        postUrl: p.permalink_url || `https://www.facebook.com/${ENV.meta.facebookPageId}`,
      });
    }
    return {
      id: p.id,
      created: p.created_time,
      excerpt: (p.message || '').slice(0, 80),
      reactions: p.reactions?.summary?.total_count || 0,
      recentComments: postComments.map((c) => `${c.from?.name || 'Usuário'}: ${c.message}`),
    };
  });

  return {
    configured: true,
    name: page.name,
    followers: page.followers_count ?? page.fan_count ?? 0,
    recentPosts,
    comments,
  };
}

async function collectInstagramMetrics() {
  if (!ENV.meta.accessToken || !ENV.meta.instagramAccountId) {
    return { configured: false, comments: [] };
  }
  const base = `https://graph.facebook.com/${ENV.meta.graphVersion}/${ENV.meta.instagramAccountId}`;
  const token = encodeURIComponent(ENV.meta.accessToken);
  const profile = await fetchJson(`${base}?fields=username,followers_count,media_count&access_token=${token}`);
  const media = await fetchJson(
    `${base}/media?fields=id,caption,permalink,timestamp,like_count,comments_count,comments.limit(20){id,username,text,timestamp}&limit=10&access_token=${token}`
  );

  const comments = [];
  const recentPosts = (media.data || []).map((m) => {
    const postComments = m.comments?.data || [];
    for (const c of postComments) {
      if (c.username && c.username.toLowerCase() === (profile.username || '').toLowerCase()) continue;
      comments.push({
        id: `ig:${c.id}`,
        platform: 'Instagram',
        author: c.username ? `@${c.username}` : 'Usuário',
        text: c.text || '',
        createdAt: c.timestamp,
        postExcerpt: (m.caption || '').slice(0, 70),
        postUrl: m.permalink || `https://www.instagram.com/${profile.username}/`,
      });
    }
    return {
      id: m.id,
      created: m.timestamp,
      excerpt: (m.caption || '').slice(0, 80),
      likes: m.like_count ?? 0,
      commentsCount: m.comments_count ?? 0,
      recentComments: postComments.map((c) => `@${c.username || 'user'}: ${c.text}`),
    };
  });

  return {
    configured: true,
    username: profile.username,
    followers: profile.followers_count ?? 0,
    mediaCount: profile.media_count ?? 0,
    recentPosts,
    comments,
  };
}

async function collectLinkedInMetrics() {
  if (!ENV.linkedin.accessToken || !ENV.linkedin.organizationId) {
    return { configured: false, comments: [] };
  }
  const orgUrn = encodeURIComponent(`urn:li:organization:${ENV.linkedin.organizationId}`);
  const headers = {
    Authorization: `Bearer ${ENV.linkedin.accessToken}`,
    'LinkedIn-Version': '202611',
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
    commentsCount: total.commentCount ?? 0,
    shares: total.shareCount ?? 0,
    comments: [],
  };
}

async function detectNewComments(allComments) {
  let seen = [];
  try {
    seen = JSON.parse(await fs.readFile(SEEN_COMMENTS_FILE, 'utf8'));
  } catch {
    seen = [];
  }
  const seenSet = new Set(seen);
  const fresh = allComments.filter((c) => !seenSet.has(c.id));

  if (fresh.length > 0) {
    const updated = [...seenSet, ...fresh.map((c) => c.id)].slice(-2000);
    await fs.writeFile(SEEN_COMMENTS_FILE, JSON.stringify(updated, null, 2), 'utf8');

    const alertMd = [
      `## 🔔 ${fresh.length} novo(s) comentário(s) detectado(s) nas redes da M365 Empresas`,
      '',
      ...fresh.map(
        (c) =>
          `- **[${c.platform}] ${c.author}:** "${c.text}"\n  - Post: "${c.postExcerpt}..." — [Abrir post](${c.postUrl})`
      ),
      '',
      'Responda diretamente pelo app **Meta Business Suite** ou pelo perfil oficial.',
    ].join('\n');

    await fs.writeFile(NEW_ALERTS_FILE, alertMd, 'utf8');

    // Optional free webhook notification (Microsoft Teams / Discord / Slack)
    const webhookUrl = process.env.ALERT_WEBHOOK_URL || '';
    if (webhookUrl) {
      try {
        await fetch(webhookUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ text: alertMd, content: alertMd }),
        });
      } catch (err) {
        console.warn(`[monitor] Falha ao enviar webhook de alerta: ${err.message}`);
      }
    }
  } else {
    // Clear previous alert file so GitHub Actions does not open an empty issue
    await fs.rm(NEW_ALERTS_FILE, { force: true });
  }

  return fresh;
}

function buildMarkdownReport(dateStr, snapshot, newComments) {
  const lines = [
    `# Relatório Diário de Redes Sociais — ${dateStr}`,
    '',
    `Gerado automaticamente em \`${snapshot.generatedAt}\`.`,
    `Novos comentários de usuários detectados nesta rodada: **${newComments.length}**`,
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
        if (k === 'configured' || k === 'recentPosts' || k === 'comments') continue;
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

  return lines.join('\n');
}

export async function collectDailyMetrics() {
  await fs.mkdir(REPORTS_DIR, { recursive: true });
  await fs.mkdir(DATA_DIR, { recursive: true });
  const dateStr = new Date().toISOString().slice(0, 10);

  const safeRun = async (fn) => {
    try {
      return await fn();
    } catch (err) {
      return { configured: true, error: err.message, comments: [] };
    }
  };

  const snapshot = {
    date: dateStr,
    generatedAt: new Date().toISOString(),
    facebook: await safeRun(collectFacebookMetrics),
    instagram: await safeRun(collectInstagramMetrics),
    linkedin: await safeRun(collectLinkedInMetrics),
  };

  const allComments = [
    ...(snapshot.facebook.comments || []),
    ...(snapshot.instagram.comments || []),
    ...(snapshot.linkedin.comments || []),
  ];
  const newComments = await detectNewComments(allComments);

  const md = buildMarkdownReport(dateStr, snapshot, newComments);
  const reportPath = path.join(REPORTS_DIR, `${dateStr}.md`);
  await fs.writeFile(reportPath, md, 'utf8');

  return { reportPath, snapshot, newComments, markdown: md };
}

const isDirectRun = process.argv[1] && import.meta.url.endsWith(process.argv[1].replace(/\\/g, '/').split('/').pop());
if (isDirectRun) {
  const res = await collectDailyMetrics();
  console.log(`✅ Relatório salvo em ${res.reportPath} (${res.newComments.length} novos comentários de usuários)\n`);
  console.log(res.markdown);
}
