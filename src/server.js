require('dotenv').config();
const path = require('path');
const express = require('express');
const open = require('open');

const auth = require('./auth');
const yt = require('./youtube');
const { analyzeVideo } = require('./engine');

const PORT = Number(process.env.PORT || 3000);
const app = express();

app.use(express.static(path.join(__dirname, '..', 'public')));
app.use(express.json());

app.get('/api/status', (req, res) => {
  res.json({ connected: auth.hasStoredTokens() });
});

app.get('/auth/google', (req, res) => {
  try {
    res.redirect(auth.getAuthUrl());
  } catch (err) {
    res.status(500).send(err.message);
  }
});

app.get('/auth/google/callback', async (req, res) => {
  const { code, error } = req.query;
  if (error) return res.status(400).send(`Google auth error: ${error}`);
  if (!code) return res.status(400).send('Missing authorization code.');

  try {
    await auth.exchangeCodeForTokens(code);
    res.redirect('/?connected=1');
  } catch (err) {
    res.status(500).send(`Failed to exchange code for tokens: ${err.message}`);
  }
});

app.post('/api/disconnect', (req, res) => {
  auth.clearStoredTokens();
  res.json({ ok: true });
});

app.get('/api/videos', async (req, res) => {
  const client = auth.getAuthedClient();
  if (!client) return res.status(401).json({ error: 'Not connected. Visit /auth/google first.' });

  try {
    const channel = await yt.getMyChannel(client);
    if (!channel) return res.status(404).json({ error: 'No YouTube channel found for this account.' });

    const uploadsPlaylistId = channel.contentDetails.relatedPlaylists.uploads;
    const videos = await yt.listRecentVideos(client, uploadsPlaylistId);

    res.json({
      channel: { id: channel.id, title: channel.snippet.title },
      videos,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/optimize/:videoId', async (req, res) => {
  const client = auth.getAuthedClient();
  if (!client) return res.status(401).json({ error: 'Not connected. Visit /auth/google first.' });

  try {
    const channel = await yt.getMyChannel(client);
    const uploadsPlaylistId = channel.contentDetails.relatedPlaylists.uploads;
    const videos = await yt.listRecentVideos(client, uploadsPlaylistId, 50);
    const video = videos.find((v) => v.id === req.params.videoId);
    if (!video) return res.status(404).json({ error: 'Video not found in your recent uploads.' });

    const analytics = await yt.getVideoAnalytics(client, channel.id, video.id);
    const result = analyzeVideo(video, analytics);

    res.json({ video, result });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.listen(PORT, () => {
  const url = `http://localhost:${PORT}`;
  console.log(`YouTube SEO Optimizer running at ${url}`);
  if (!process.env.YT_CLIENT_ID || !process.env.YT_CLIENT_SECRET) {
    console.log('NOTE: YT_CLIENT_ID / YT_CLIENT_SECRET not set — copy .env.example to .env and fill in your Google OAuth credentials (see README.md).');
  }
  if (process.env.OPEN_BROWSER !== 'false') {
    open(url).catch(() => {});
  }
});
