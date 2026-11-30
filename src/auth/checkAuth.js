import { BRAND, ENV } from '../config.js';

export function getAuthStatus() {
  return {
    dryRun: ENV.dryRun,
    publicMediaBaseUrlConfigured: Boolean(BRAND.publicMediaBaseUrl),
    facebook: {
      ready: Boolean(ENV.meta.accessToken && ENV.meta.facebookPageId),
      missing: [
        !ENV.meta.accessToken && 'META_ACCESS_TOKEN',
        !ENV.meta.facebookPageId && 'META_FACEBOOK_PAGE_ID',
      ].filter(Boolean),
    },
    instagram: {
      ready: Boolean(ENV.meta.accessToken && ENV.meta.instagramAccountId && BRAND.publicMediaBaseUrl),
      missing: [
        !ENV.meta.accessToken && 'META_ACCESS_TOKEN',
        !ENV.meta.instagramAccountId && 'META_INSTAGRAM_ACCOUNT_ID',
        !BRAND.publicMediaBaseUrl && 'PUBLIC_MEDIA_BASE_URL',
      ].filter(Boolean),
    },
    linkedin: {
      ready: Boolean(ENV.linkedin.accessToken && ENV.linkedin.organizationId),
      missing: [
        !ENV.linkedin.accessToken && 'LINKEDIN_ACCESS_TOKEN',
        !ENV.linkedin.organizationId && 'LINKEDIN_ORGANIZATION_ID',
      ].filter(Boolean),
    },
    tiktok: {
      ready: Boolean(ENV.tiktok.accessToken && BRAND.publicMediaBaseUrl),
      postMode: ENV.tiktok.postMode,
      missing: [
        !ENV.tiktok.accessToken && 'TIKTOK_ACCESS_TOKEN',
        !BRAND.publicMediaBaseUrl && 'PUBLIC_MEDIA_BASE_URL',
      ].filter(Boolean),
    },
  };
}

export async function runLiveChecks() {
  const out = {};
  if (ENV.meta.accessToken && ENV.meta.facebookPageId) {
    const v = ENV.meta.graphVersion;
    const t = encodeURIComponent(ENV.meta.accessToken);
    const fbRes = await fetch(
      `https://graph.facebook.com/${v}/${ENV.meta.facebookPageId}?fields=id,name,followers_count,instagram_business_account,access_token&access_token=${t}`
    );
    const fb = await fbRes.json().catch(() => ({}));
    out.facebook = {
      ok: fbRes.ok && !fb.error,
      id: fb.id,
      name: fb.name,
      followers: fb.followers_count,
      hasPageToken: Boolean(fb.access_token),
      linkedInstagramViaPage: fb.instagram_business_account || null,
      error: fb.error?.message || null,
    };
  }

  if (ENV.meta.accessToken && ENV.meta.instagramAccountId) {
    const v = ENV.meta.graphVersion;
    const t = encodeURIComponent(ENV.meta.accessToken);
    const igRes = await fetch(
      `https://graph.facebook.com/${v}/${ENV.meta.instagramAccountId}?fields=id,username,name,followers_count,media_count&access_token=${t}`
    );
    const ig = await igRes.json().catch(() => ({}));
    const limRes = await fetch(
      `https://graph.facebook.com/${v}/${ENV.meta.instagramAccountId}/content_publishing_limit?access_token=${t}`
    );
    const lim = await limRes.json().catch(() => ({}));
    out.instagram = {
      ok: igRes.ok && !ig.error,
      id: ig.id,
      username: ig.username,
      name: ig.name,
      followers: ig.followers_count,
      mediaCount: ig.media_count,
      publishingLimit: lim.data?.[0] || lim.error?.message || null,
      error: ig.error?.message || null,
    };
  }
  return out;
}

const isDirectRun = process.argv[1] && import.meta.url.endsWith(process.argv[1].replace(/\\/g, '/').split('/').pop());
if (isDirectRun) {
  const status = getAuthStatus();
  console.log('=== Status das Integrações Oficiais (Custo R$ 0) ===');
  for (const net of ['facebook', 'instagram', 'linkedin', 'tiktok']) {
    const item = status[net];
    const icon = item.ready ? '✅' : '⏳';
    const extra = item.missing.length ? `Faltando: ${item.missing.join(', ')}` : 'Pronto para publicar!';
    console.log(`${icon} ${net.toUpperCase().padEnd(10)} -> ${extra}`);
  }
  console.log(`\nModo DRY_RUN: ${status.dryRun ? 'ATIVADO (simulação segura)' : 'DESATIVADO (publicação real)'}`);

  if (process.argv.includes('--live')) {
    console.log('\n=== Teste Real nas APIs (Somente Leitura) ===');
    const live = await runLiveChecks();
    console.log(JSON.stringify(live, null, 2));
  }
}
