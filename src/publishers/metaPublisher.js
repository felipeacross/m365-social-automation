import fs from 'node:fs/promises';
import { BRAND, ENV } from '../config.js';

function graphUrl(endpoint) {
  return `https://graph.facebook.com/${ENV.meta.graphVersion}/${endpoint.replace(/^\//, '')}`;
}

async function metaRequest(endpoint, { method = 'GET', params = {}, body = null, token = ENV.meta.accessToken } = {}) {
  const url = new URL(graphUrl(endpoint));
  url.searchParams.set('access_token', token);
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== null) url.searchParams.set(k, String(v));
  }

  const init = { method };
  if (body instanceof FormData) {
    init.body = body;
  } else if (body) {
    init.headers = { 'Content-Type': 'application/json' };
    init.body = JSON.stringify(body);
  }

  const res = await fetch(url, init);
  const data = await res.json().catch(() => ({}));
  if (!res.ok || data.error) {
    throw new Error(`Meta API erro (${res.status}): ${data?.error?.message || JSON.stringify(data)}`);
  }
  return data;
}

async function resolveFacebookPageToken() {
  const page = await metaRequest(ENV.meta.facebookPageId, {
    params: { fields: 'access_token' },
  });
  return page.access_token || ENV.meta.accessToken;
}

export async function publishToFacebook(post, { dryRun = ENV.dryRun } = {}) {
  if (!ENV.meta.accessToken || !ENV.meta.facebookPageId) {
    return { skipped: true, reason: 'META_ACCESS_TOKEN ou META_FACEBOOK_PAGE_ID não configurado' };
  }
  if (dryRun) {
    return { dryRun: true, platform: 'facebook', preview: post.platforms.facebook.text.slice(0, 120) };
  }

  const pageToken = await resolveFacebookPageToken();

  // Upload each local JPEG as an unpublished photo to build a clean multi-photo post
  const attachedMedia = [];
  for (const media of post.media.slice(0, 10)) {
    const buffer = await fs.readFile(media.localPath);
    const form = new FormData();
    form.append('published', 'false');
    form.append('source', new Blob([buffer], { type: 'image/jpeg' }), media.fileName);

    const uploaded = await metaRequest(`${ENV.meta.facebookPageId}/photos`, {
      method: 'POST',
      body: form,
      token: pageToken,
    });
    attachedMedia.push({ media_fbid: uploaded.id });
  }

  const feedPayload = {
    message: post.platforms.facebook.text,
    attached_media: attachedMedia,
  };

  const published = await metaRequest(`${ENV.meta.facebookPageId}/feed`, {
    method: 'POST',
    body: feedPayload,
    token: pageToken,
  });

  // Add article link as first comment to preserve organic reach
  if (post.platforms.facebook.firstComment && published.id) {
    try {
      await metaRequest(`${published.id}/comments`, {
        method: 'POST',
        body: { message: post.platforms.facebook.firstComment },
        token: pageToken,
      });
    } catch (err) {
      console.warn(`[facebook] Post publicado (${published.id}), falha ao adicionar 1º comentário: ${err.message}`);
    }
  }

  return { published: true, platform: 'facebook', postId: published.id };
}

async function waitInstagramContainerReady(containerId, maxAttempts = 12) {
  for (let i = 0; i < maxAttempts; i++) {
    const status = await metaRequest(containerId, { params: { fields: 'status_code' } });
    if (status.status_code === 'FINISHED') return true;
    if (status.status_code === 'ERROR') {
      throw new Error(`Container Instagram ${containerId} retornou status ERROR`);
    }
    await new Promise((r) => setTimeout(r, 2500));
  }
  return true;
}

export async function publishToInstagram(post, { dryRun = ENV.dryRun } = {}) {
  if (!ENV.meta.accessToken || !ENV.meta.instagramAccountId) {
    return { skipped: true, reason: 'META_ACCESS_TOKEN ou META_INSTAGRAM_ACCOUNT_ID não configurado' };
  }

  const publicUrls = post.media
    .map((m) => m.publicUrl || (BRAND.publicMediaBaseUrl ? `${BRAND.publicMediaBaseUrl}/${post.slug}/${m.fileName}` : null))
    .filter(Boolean);
  if (publicUrls.length < 2) {
    if (dryRun) {
      return {
        dryRun: true,
        platform: 'instagram',
        warning: 'PUBLIC_MEDIA_BASE_URL ainda não configurada (obrigatória para publicação real no Instagram)',
      };
    }
    throw new Error('Instagram Graph API exige PUBLIC_MEDIA_BASE_URL (URLs públicas HTTPS dos JPEGs) para publicar carrosséis.');
  }

  if (dryRun) {
    return {
      dryRun: true,
      platform: 'instagram',
      slideCount: publicUrls.length,
      preview: post.platforms.instagram.caption.slice(0, 120),
    };
  }

  // Step 1: Create child containers for each carousel slide
  const childIds = [];
  for (const imageUrl of publicUrls.slice(0, 10)) {
    const child = await metaRequest(`${ENV.meta.instagramAccountId}/media`, {
      method: 'POST',
      params: {
        image_url: imageUrl,
        is_carousel_item: 'true',
      },
    });
    childIds.push(child.id);
  }

  // Step 2: Create parent CAROUSEL container
  const carousel = await metaRequest(`${ENV.meta.instagramAccountId}/media`, {
    method: 'POST',
    params: {
      media_type: 'CAROUSEL',
      children: childIds.join(','),
      caption: post.platforms.instagram.caption,
    },
  });

  await waitInstagramContainerReady(carousel.id);

  // Step 3: Publish carousel
  const published = await metaRequest(`${ENV.meta.instagramAccountId}/media_publish`, {
    method: 'POST',
    params: { creation_id: carousel.id },
  });

  return { published: true, platform: 'instagram', postId: published.id };
}
