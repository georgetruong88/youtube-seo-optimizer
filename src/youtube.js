const { google } = require('googleapis');

function ninetyDaysAgo() {
  const d = new Date();
  d.setDate(d.getDate() - 90);
  return d.toISOString().slice(0, 10);
}

function today() {
  return new Date().toISOString().slice(0, 10);
}

async function getMyChannel(auth) {
  const youtube = google.youtube({ version: 'v3', auth });
  const res = await youtube.channels.list({
    part: ['snippet', 'contentDetails', 'statistics'],
    mine: true,
  });
  return res.data.items && res.data.items[0];
}

async function listRecentVideos(auth, uploadsPlaylistId, maxResults = 25) {
  const youtube = google.youtube({ version: 'v3', auth });

  const playlistRes = await youtube.playlistItems.list({
    part: ['snippet', 'contentDetails'],
    playlistId: uploadsPlaylistId,
    maxResults,
  });

  const videoIds = playlistRes.data.items.map((i) => i.contentDetails.videoId);
  if (videoIds.length === 0) return [];

  const videosRes = await youtube.videos.list({
    part: ['snippet', 'statistics', 'contentDetails'],
    id: videoIds,
  });

  return videosRes.data.items.map((v) => ({
    id: v.id,
    title: v.snippet.title,
    description: v.snippet.description,
    tags: v.snippet.tags || [],
    publishedAt: v.snippet.publishedAt,
    thumbnail:
      (v.snippet.thumbnails && (v.snippet.thumbnails.medium || v.snippet.thumbnails.default)) ||
      null,
    duration: v.contentDetails.duration,
    views: Number(v.statistics.viewCount || 0),
    likes: Number(v.statistics.likeCount || 0),
    comments: Number(v.statistics.commentCount || 0),
  }));
}

async function getVideoAnalytics(auth, channelId, videoId) {
  const youtubeAnalytics = google.youtubeAnalytics({ version: 'v2', auth });

  try {
    const res = await youtubeAnalytics.reports.query({
      ids: `channel==${channelId}`,
      startDate: ninetyDaysAgo(),
      endDate: today(),
      metrics:
        'views,estimatedMinutesWatched,averageViewDuration,averageViewPercentage,impressions,impressionsClickThroughRate,subscribersGained',
      filters: `video==${videoId}`,
    });

    const row = res.data.rows && res.data.rows[0];
    if (!row) return null;

    const headers = res.data.columnHeaders.map((h) => h.name);
    const record = {};
    headers.forEach((h, idx) => (record[h] = row[idx]));
    return record;
  } catch (err) {
    // Analytics can be unavailable for very new videos or channels below
    // reporting thresholds — treat as "no data" rather than a hard failure.
    return null;
  }
}

module.exports = {
  getMyChannel,
  listRecentVideos,
  getVideoAnalytics,
};
