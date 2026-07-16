const prisma = require('../config/db');
const streamProvider = require('../config/streamProvider');
const ApiError = require('../utils/apiError');

async function createUploadSlot({ title, description, category, tags, uploadedById }) {
  const { uploadUrl, providerAssetId } = await streamProvider.createDirectUploadUrl();

  const video = await prisma.video.create({
    data: {
      title,
      description,
      category,
      tags: tags || [],
      provider: 'cloudflare_stream',
      providerAssetId,
      status: 'processing',
      uploadedById,
    },
  });

  return { video, uploadUrl };
}

// Called by the Cloudflare Stream webhook once processing finishes.
async function markAssetReady(providerAssetId) {
  const details = await streamProvider.getAssetDetails(providerAssetId);

  const status = details.status === 'ready' ? 'ready' : details.status === 'error' ? 'errored' : 'processing';

  return prisma.video.updateMany({
    where: { providerAssetId },
    data: {
      status,
      thumbnailUrl: details.thumbnailUrl,
      durationSeconds: details.durationSeconds ? Math.round(details.durationSeconds) : undefined,
    },
  });
}

async function assignVideo(videoId, { tierIds = [], clientIds = [] }) {
  const visibility = clientIds.length > 0 ? 'client' : 'tier';

  return prisma.$transaction(async (tx) => {
    await tx.videoTierAssignment.deleteMany({ where: { videoId } });
    await tx.videoClientAssignment.deleteMany({ where: { videoId } });

    if (tierIds.length) {
      await tx.videoTierAssignment.createMany({
        data: tierIds.map((tierId) => ({ videoId, tierId })),
      });
    }
    if (clientIds.length) {
      await tx.videoClientAssignment.createMany({
        data: clientIds.map((clientId) => ({ videoId, clientId })),
      });
    }

    return tx.video.update({ where: { id: videoId }, data: { visibility } });
  });
}

// Returns the list of videos a given client (with their tierId) is allowed to see.
async function listVideosForClient({ profileId, tierId }) {
  return prisma.video.findMany({
    where: {
      status: 'ready',
      OR: [
        { tierAssignments: { some: { tierId: tierId || '__none__' } } },
        { clientAssignments: { some: { clientId: profileId } } },
      ],
    },
    orderBy: { createdAt: 'desc' },
  });
}

async function getSignedPlaybackUrlForClient({ videoId, profileId, tierId }) {
  const video = await prisma.video.findFirst({
    where: {
      id: videoId,
      status: 'ready',
      OR: [
        { tierAssignments: { some: { tierId: tierId || '__none__' } } },
        { clientAssignments: { some: { clientId: profileId } } },
      ],
    },
  });

  if (!video) {
    throw new ApiError(404, 'Video not found or not assigned to you', 'NOT_FOUND');
  }

  const url = await streamProvider.getSignedPlaybackUrl(video.providerAssetId);
  return { url, video };
}

module.exports = {
  createUploadSlot,
  markAssetReady,
  assignVideo,
  listVideosForClient,
  getSignedPlaybackUrlForClient,
};
