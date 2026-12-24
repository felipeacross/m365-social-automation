import fs from 'node:fs/promises';
import path from 'node:path';
import { BRAND, ENV, MEDIA_DIR } from '../config.js';

function graphUrl(endpoint) {
  return `https://graph.facebook.com/${ENV.meta.graphVersion}/${endpoint.replace(/^\//, '')}`;
}

async function metaRequest(endpoint, { method = 'GET', params = {}, body = null, token = ENV.meta.accessToken, retries = 2 } = {}) {
  const url = new URL(graphUrl(endpoint));
  url.searchParams.set('access_token', token);
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== null) url.searchParams.set(k, String(v));
  }

  for (let attempt = 0; attempt <= retries; attempt++) {
    const init = { method };
    if (body instanceof FormData) {
      init.body = body;
    } else if (body) {
      init.headers = { 'Content-Type': 'application/json' };
      init.body = JSON.stringify(body);
    }

    const res = await fetch(url, init);
    const data = await res.json().catch(() => ({}));
    if (res.ok && !data.error) return data;

    const msg = data?.error?.message || JSON.stringify(data);
    const isTransient = res.status >= 500 || /Only photo or video|media download|timeout|temporarily|request limit reached|Fatal/i.test(msg);
    if (attempt < retries && isTransient && !(body instanceof FormData)) {
      const waitMs = /request limit reached/i.test(msg) ? 15000 * (attempt + 1) : 3000 * (attempt + 1);
      await new Promise((r) => setTimeout(r, waitMs));
      continue;
    }
    throw new Error(`Meta API erro (${res.status}): ${msg}`);
  }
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

  // Upload up to 4 slides (cover + key slides) to stay well within Meta's hourly app request limit
  const attachedMedia = [];
  for (const media of post.media.slice(0, 4)) {
    const filePath = path.join(MEDIA_DIR, post.slug, media.fileName);
    const buffer = await fs.readFile(filePath);
    const form = new FormData();
    form.append('published', 'false');
    form.append('source', new Blob([buffer], { type: 'image/jpeg' }), media.fileName);

    const uploaded = await metaRequest(`${ENV.meta.facebookPageId}/photos`, {
      method: 'POST',
      body: form,
      token: pageToken,
    });
    attachedMedia.push({ media_fbid: uploaded.id });
    await new Promise((r) => setTimeout(r, 1200));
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

async function waitInstagramContainerReady(containerId, maxAttempts = 12, delayMs = 6000) {
  // Wait before first poll to save Meta API quota and allow media processing to finish in 1 check
  await new Promise((r) => setTimeout(r, delayMs));
  for (let i = 0; i < maxAttempts; i++) {
    const status = await metaRequest(containerId, { params: { fields: 'status_code' } });
    if (status.status_code === 'FINISHED') return true;
    if (status.status_code === 'ERROR') {
      throw new Error(`Container Instagram ${containerId} retornou status ERROR`);
    }
    await new Promise((r) => setTimeout(r, delayMs));
  }
  return true;
}

export async function publishInstagramStoryByUrl(imageUrl, { dryRun = ENV.dryRun } = {}) {
  if (!ENV.meta.accessToken || !ENV.meta.instagramAccountId) {
    return { skipped: true, reason: 'META_ACCESS_TOKEN ou META_INSTAGRAM_ACCOUNT_ID não configurado' };
  }
  if (!imageUrl) {
    return { skipped: true, reason: 'URL pública do Story não informada' };
  }
  if (dryRun) {
    return { dryRun: true, format: 'STORIES', imageUrl };
  }

  const container = await metaRequest(`${ENV.meta.instagramAccountId}/media`, {
    method: 'POST',
    params: {
      media_type: 'STORIES',
      image_url: imageUrl,
    },
  });

  await waitInstagramContainerReady(container.id, 12, 2000);

  const published = await metaRequest(`${ENV.meta.instagramAccountId}/media_publish`, {
    method: 'POST',
    params: { creation_id: container.id },
  });

  return { published: true, format: 'STORIES', storyId: published.id };
}

export async function publishToInstagram(post, { dryRun = ENV.dryRun } = {}) {
  if (!ENV.meta.accessToken || !ENV.meta.instagramAccountId) {
    return { skipped: true, reason: 'META_ACCESS_TOKEN ou META_INSTAGRAM_ACCOUNT_ID não configurado' };
  }

  const useReel = post.instagramFormat === 'reel';
  const reelUrl =
    post.reelMedia?.publicUrl ||
    (useReel && BRAND.publicMediaBaseUrl ? `${BRAND.publicMediaBaseUrl}/${post.slug}/reel.mp4` : null);
  const storyUrl =
    post.storyMedia?.publicUrl ||
    (BRAND.publicMediaBaseUrl ? `${BRAND.publicMediaBaseUrl}/${post.slug}/story.jpg` : null);

  // Mode A: REEL MP4 (9:16 vertical video — maximum reach to non-followers!)
  if (useReel && reelUrl) {
    if (dryRun) {
      return {
        dryRun: true,
        platform: 'instagram',
        format: 'REELS',
        videoUrl: reelUrl,
        storyUrl,
        preview: post.platforms.instagram.caption.slice(0, 120),
      };
    }

    const reelContainer = await metaRequest(`${ENV.meta.instagramAccountId}/media`, {
      method: 'POST',
      params: {
        media_type: 'REELS',
        video_url: reelUrl,
        caption: post.platforms.instagram.caption,
        share_to_feed: 'true',
      },
    });

    await waitInstagramContainerReady(reelContainer.id, 30, 3000);

    const published = await metaRequest(`${ENV.meta.instagramAccountId}/media_publish`, {
      method: 'POST',
      params: { creation_id: reelContainer.id },
    });

    let storyResult = null;
    if (storyUrl) {
      try {
        storyResult = await publishInstagramStoryByUrl(storyUrl, { dryRun: false });
      } catch (err) {
        storyResult = { error: err.message };
      }
    }

    return { published: true, platform: 'instagram', format: 'REELS', postId: published.id, story: storyResult };
  }

  // Mode B: CAROUSEL (4:5 JPEG slides — maximum saves & shares!)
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
      format: 'CAROUSEL',
      slideCount: publicUrls.length,
      storyUrl,
      preview: post.platforms.instagram.caption.slice(0, 120),
    };
  }

  // Small cooldown after Facebook upload to avoid Meta burst rate limits
  await new Promise((r) => setTimeout(r, 5000));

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
    await new Promise((r) => setTimeout(r, 1500));
  }

  // Wait for the final child container to finish downloading before assembling the parent CAROUSEL
  await new Promise((r) => setTimeout(r, 4000));

  const carousel = await metaRequest(`${ENV.meta.instagramAccountId}/media`, {
    method: 'POST',
    params: {
      media_type: 'CAROUSEL',
      children: childIds.join(','),
      caption: post.platforms.instagram.caption,
    },
  });

  await waitInstagramContainerReady(carousel.id, 15, 2500);

  const published = await metaRequest(`${ENV.meta.instagramAccountId}/media_publish`, {
    method: 'POST',
    params: { creation_id: carousel.id },
  });

  let storyResult = null;
  if (storyUrl) {
    try {
      storyResult = await publishInstagramStoryByUrl(storyUrl, { dryRun: false });
    } catch (err) {
      storyResult = { error: err.message };
    }
  }

  return { published: true, platform: 'instagram', format: 'CAROUSEL', postId: published.id, story: storyResult };
}
