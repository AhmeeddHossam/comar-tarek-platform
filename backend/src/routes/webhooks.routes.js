const express = require('express');
const crypto = require('crypto');
const env = require('../config/env');
const videoService = require('../services/video.service');
const asyncHandler = require('../utils/asyncHandler');
const ApiError = require('../utils/apiError');

const router = express.Router();

function verifySignature(req) {
  const signatureHeader = req.headers['webhook-signature'] || '';
  if (!env.CLOUDFLARE_STREAM_WEBHOOK_SECRET) return true; // allow local dev without a configured secret
  const [, timePart, sigPart] = signatureHeader.match(/time=(\d+),sig1=([a-f0-9]+)/) || [];
  if (!timePart || !sigPart) return false;

  const expected = crypto
    .createHmac('sha256', env.CLOUDFLARE_STREAM_WEBHOOK_SECRET)
    .update(`${timePart}.${req.rawBody}`)
    .digest('hex');

  return crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(sigPart));
}

// Cloudflare Stream notifies this endpoint when an upload finishes processing.
router.post(
  '/cloudflare-stream',
  asyncHandler(async (req, res) => {
    if (!verifySignature(req)) {
      throw new ApiError(401, 'Invalid webhook signature', 'INVALID_SIGNATURE');
    }

    const providerAssetId = req.body.uid;
    await videoService.markAssetReady(providerAssetId);
    res.status(200).json({ received: true });
  })
);

module.exports = router;
