// Abstraction over the video hosting provider (Cloudflare Stream today, Mux possible later).
// Only this file talks to the provider's HTTP API — everything else in the app
// goes through the exported functions below, so swapping providers means
// editing only this file.
const env = require('./env');
const ApiError = require('../utils/apiError');

const CF_API_BASE = `https://api.cloudflare.com/client/v4/accounts/${env.CLOUDFLARE_ACCOUNT_ID}/stream`;

function authHeaders() {
  return {
    Authorization: `Bearer ${env.CLOUDFLARE_STREAM_API_TOKEN}`,
    'Content-Type': 'application/json',
  };
}

// Surfaces the real Cloudflare error (bad account id, bad token, etc.) as a
// 502 with a readable message, instead of letting it fall through to the
// generic 500 handler where the admin sees only "Something went wrong".
function cloudflareError(action, data) {
  const detail = data.errors?.map((e) => e.message).join('; ') || 'Unknown error';
  return new ApiError(502, `Cloudflare Stream ${action} failed: ${detail}`, 'CLOUDFLARE_STREAM_ERROR');
}

async function createDirectUploadUrl({ maxDurationSeconds = 3600 } = {}) {
  const res = await fetch(`${CF_API_BASE}/direct_upload`, {
    method: 'POST',
    headers: authHeaders(),
    body: JSON.stringify({ maxDurationSeconds }),
  });
  const data = await res.json();
  if (!data.success) {
    throw cloudflareError('direct_upload', data);
  }
  return {
    uploadUrl: data.result.uploadURL,
    providerAssetId: data.result.uid,
  };
}

async function getAssetDetails(providerAssetId) {
  const res = await fetch(`${CF_API_BASE}/${providerAssetId}`, {
    headers: authHeaders(),
  });
  const data = await res.json();
  if (!data.success) {
    throw cloudflareError('asset lookup', data);
  }
  return {
    status: data.result.status?.state, // 'inprogress' | 'ready' | 'error'
    thumbnailUrl: data.result.thumbnail,
    durationSeconds: data.result.duration,
  };
}

async function getSignedPlaybackUrl(providerAssetId, { expiresInSeconds = 3600 } = {}) {
  const exp = Math.floor(Date.now() / 1000) + expiresInSeconds;
  const res = await fetch(`${CF_API_BASE}/${providerAssetId}/token`, {
    method: 'POST',
    headers: authHeaders(),
    body: JSON.stringify({
      exp,
      id: env.CLOUDFLARE_STREAM_SIGNING_KEY_ID,
    }),
  });
  const data = await res.json();
  if (!data.success) {
    throw cloudflareError('signed token', data);
  }
  const token = data.result.token;
  return `https://customer-${env.CLOUDFLARE_ACCOUNT_ID}.cloudflarestream.com/${token}/manifest/video.m3u8`;
}

async function deleteAsset(providerAssetId) {
  const res = await fetch(`${CF_API_BASE}/${providerAssetId}`, {
    method: 'DELETE',
    headers: authHeaders(),
  });
  const data = await res.json();
  if (!data.success) {
    throw cloudflareError('delete', data);
  }
}

module.exports = {
  createDirectUploadUrl,
  getAssetDetails,
  getSignedPlaybackUrl,
  deleteAsset,
};
