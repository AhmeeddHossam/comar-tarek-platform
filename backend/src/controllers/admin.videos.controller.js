const prisma = require('../config/db');
const videoService = require('../services/video.service');
const asyncHandler = require('../utils/asyncHandler');
const ApiError = require('../utils/apiError');

const createUploadSlot = asyncHandler(async (req, res) => {
  const { title, description, category, tags } = req.body;
  if (typeof title !== 'string' || !title.trim()) {
    throw new ApiError(400, 'title must be a non-empty string', 'VALIDATION_ERROR');
  }
  if (tags !== undefined && !Array.isArray(tags)) {
    throw new ApiError(400, 'tags must be an array', 'VALIDATION_ERROR');
  }
  const { video, uploadUrl } = await videoService.createUploadSlot({
    title,
    description,
    category,
    tags,
    uploadedById: req.user.id,
  });
  res.status(201).json({ video, uploadUrl });
});

const list = asyncHandler(async (req, res) => {
  const videos = await prisma.video.findMany({
    orderBy: { createdAt: 'desc' },
    include: { tierAssignments: { include: { tier: true } }, clientAssignments: true },
  });
  res.json(videos);
});

const update = asyncHandler(async (req, res) => {
  const { title, description, category, tags } = req.body;
  const video = await prisma.video.update({
    where: { id: req.params.id },
    data: { title, description, category, tags },
  });
  res.json(video);
});

const assign = asyncHandler(async (req, res) => {
  const { tierIds, clientIds } = req.body;
  if (tierIds !== undefined && !Array.isArray(tierIds)) {
    throw new ApiError(400, 'tierIds must be an array', 'VALIDATION_ERROR');
  }
  if (clientIds !== undefined && !Array.isArray(clientIds)) {
    throw new ApiError(400, 'clientIds must be an array', 'VALIDATION_ERROR');
  }
  const video = await prisma.video.findUnique({ where: { id: req.params.id } });
  if (!video) throw new ApiError(404, 'Video not found', 'NOT_FOUND');
  const updated = await videoService.assignVideo(req.params.id, { tierIds, clientIds });
  res.json(updated);
});

const remove = asyncHandler(async (req, res) => {
  const video = await prisma.video.findUnique({ where: { id: req.params.id } });
  if (!video) throw new ApiError(404, 'Video not found', 'NOT_FOUND');
  await prisma.video.delete({ where: { id: req.params.id } });
  res.status(204).send();
});

module.exports = { createUploadSlot, list, update, assign, remove };
