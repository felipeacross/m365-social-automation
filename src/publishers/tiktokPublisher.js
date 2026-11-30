import { BRAND, ENV } from '../config.js';

/**
 * TikTok Content Posting API v2 — Photo Carousel publisher
 * - MEDIA_UPLOAD: envia o carrossel pronto (JPEG) para a Caixa de Rascunhos (Inbox) no app TikTok (funciona SEM auditoria!)
 * - DIRECT_POST: publica automaticamente no perfil (requer app aprovado na auditoria gratuita do TikTok)
 */
export async function publishToTikTok(post, { dryRun = ENV.dryRun } = {}) {
  if (!ENV.tiktok.accessToken) {
    return { skipped: true, reason: 'TIKTOK_ACCESS_TOKEN não configurado' };
  }

  const photoUrls = post.media
    .map((m) => m.publicUrl || (BRAND.publicMediaBaseUrl ? `${BRAND.publicMediaBaseUrl}/${post.slug}/${m.fileName}` : null))
    .filter(Boolean);
  if (photoUrls.length === 0) {
    if (dryRun) {
      return {
        dryRun: true,
        platform: 'tiktok',
        mode: ENV.tiktok.postMode,
        warning: 'PUBLIC_MEDIA_BASE_URL ainda não configurada (obrigatória para envio real ao TikTok Photo API)',
      };
    }
    throw new Error('TikTok Photo API exige PUBLIC_MEDIA_BASE_URL (URLs públicas HTTPS dos JPEGs em domínio verificado).');
  }

  if (dryRun) {
    return {
      dryRun: true,
      platform: 'tiktok',
      mode: ENV.tiktok.postMode,
      slideCount: photoUrls.length,
      title: post.platforms.tiktok.title,
    };
  }

  const isDirect = ENV.tiktok.postMode === 'DIRECT_POST';
  const payload = {
    post_info: {
      title: post.platforms.tiktok.title.slice(0, 90),
      description: post.platforms.tiktok.description.slice(0, 4000),
      ...(isDirect
        ? {
            privacy_level: ENV.tiktok.privacyLevel,
            disable_comment: false,
            auto_add_music: true,
          }
        : {}),
    },
    source_info: {
      source: 'PULL_FROM_URL',
      photo_cover_index: 0,
      photo_images: photoUrls.slice(0, 35),
    },
    post_mode: isDirect ? 'DIRECT_POST' : 'MEDIA_UPLOAD',
    media_type: 'PHOTO',
  };

  const res = await fetch('https://open.tiktokapis.com/v2/post/publish/content/init/', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${ENV.tiktok.accessToken}`,
      'Content-Type': 'application/json; charset=UTF-8',
    },
    body: JSON.stringify(payload),
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok || (data?.error?.code && data.error.code !== 'ok')) {
    throw new Error(`TikTok API erro (${res.status}): ${JSON.stringify(data)}`);
  }

  return {
    published: true,
    platform: 'tiktok',
    mode: payload.post_mode,
    publishId: data?.data?.publish_id || null,
  };
}
