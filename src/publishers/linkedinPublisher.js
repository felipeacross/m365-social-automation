import fs from 'node:fs/promises';
import path from 'node:path';
import { ENV, MEDIA_DIR } from '../config.js';

const LINKEDIN_VERSION = '202611';

function liHeaders(extra = {}) {
  return {
    Authorization: `Bearer ${ENV.linkedin.accessToken}`,
    'LinkedIn-Version': LINKEDIN_VERSION,
    'X-Restli-Protocol-Version': '2.0.0',
    ...extra,
  };
}

async function uploadImageToLinkedIn(ownerUrn, localPath) {
  // Step 1: Initialize upload
  const initRes = await fetch('https://api.linkedin.com/rest/images?action=initializeUpload', {
    method: 'POST',
    headers: liHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify({
      initializeUploadRequest: { owner: ownerUrn },
    }),
  });
  const initData = await initRes.json().catch(() => ({}));
  if (!initRes.ok || !initData?.value?.uploadUrl) {
    throw new Error(`LinkedIn initializeUpload falhou (${initRes.status}): ${JSON.stringify(initData)}`);
  }

  const { uploadUrl, image: imageUrn } = initData.value;
  const buffer = await fs.readFile(localPath);

  // Step 2: PUT binary JPEG
  const putRes = await fetch(uploadUrl, {
    method: 'PUT',
    headers: {
      Authorization: `Bearer ${ENV.linkedin.accessToken}`,
      'Content-Type': 'image/jpeg',
    },
    body: buffer,
  });
  if (!putRes.ok) {
    throw new Error(`LinkedIn PUT imagem falhou (${putRes.status})`);
  }

  return imageUrn;
}

export async function publishToLinkedIn(post, { dryRun = ENV.dryRun } = {}) {
  if (!ENV.linkedin.accessToken || !ENV.linkedin.organizationId) {
    return { skipped: true, reason: 'LINKEDIN_ACCESS_TOKEN ou LINKEDIN_ORGANIZATION_ID não configurado' };
  }
  if (dryRun) {
    return { dryRun: true, platform: 'linkedin', preview: post.platforms.linkedin.text.slice(0, 120) };
  }

  const authorUrn = `urn:li:organization:${ENV.linkedin.organizationId}`;

  // Support dedicated LinkedIn Imperium I.T. media (post.linkedinMedia) or fallback to post.media
  const mediaList = (post.linkedinMedia && post.linkedinMedia.length ? post.linkedinMedia : post.media) || [];
  const imageUrns = [];
  for (const media of mediaList.slice(0, 10)) {
    const slugFolder = media.folderSlug || post.linkedinSlug || post.slug;
    const filePath = path.join(MEDIA_DIR, slugFolder, media.fileName);
    const urn = await uploadImageToLinkedIn(authorUrn, filePath);
    imageUrns.push({ id: urn, altText: (post.linkedinTitle || post.title).slice(0, 120) });
  }

  const payload = {
    author: authorUrn,
    commentary: post.platforms.linkedin.text,
    visibility: 'PUBLIC',
    distribution: {
      feedDistribution: 'MAIN_FEED',
      targetEntities: [],
      thirdPartyDistributionChannels: [],
    },
    lifecycleState: 'PUBLISHED',
    isReshareDisabledByAuthor: false,
  };

  if (imageUrns.length >= 2) {
    payload.content = { multiImage: { images: imageUrns } };
  } else if (imageUrns.length === 1) {
    payload.content = { media: { id: imageUrns[0].id, title: post.title.slice(0, 120) } };
  }

  const res = await fetch('https://api.linkedin.com/rest/posts', {
    method: 'POST',
    headers: liHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify(payload),
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`LinkedIn create post falhou (${res.status}): ${errText}`);
  }

  const postUrn = res.headers.get('x-restli-id') || 'unknown';

  // Add article link as first comment to maximize feed reach
  if (post.platforms.linkedin.firstComment && postUrn !== 'unknown') {
    try {
      const encodedUrn = encodeURIComponent(postUrn);
      await fetch(`https://api.linkedin.com/rest/socialActions/${encodedUrn}/comments`, {
        method: 'POST',
        headers: liHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({
          actor: authorUrn,
          message: { text: post.platforms.linkedin.firstComment },
        }),
      });
    } catch (err) {
      console.warn(`[linkedin] Post publicado (${postUrn}), falha no 1º comentário: ${err.message}`);
    }
  }

  return { published: true, platform: 'linkedin', postId: postUrn };
}
