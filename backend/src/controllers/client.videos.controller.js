const videoService = require('../services/video.service');
const asyncHandler = require('../utils/asyncHandler');

const list = asyncHandler(async (req, res) => {
  const videos = await videoService.listVideosForClient({
    profileId: req.user.id,
    tierId: req.user.tier?.id,
  });
  res.json(videos);
});

const play = asyncHandler(async (req, res) => {
  const { url, video } = await videoService.getSignedPlaybackUrlForClient({
    videoId: req.params.id,
    profileId: req.user.id,
    tierId: req.user.tier?.id,
  });
  res.json({ url, video });
});

module.exports = { list, play };
