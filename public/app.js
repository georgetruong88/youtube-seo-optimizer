const statusText = document.getElementById('status-text');
const connectBtn = document.getElementById('connect-btn');
const disconnectBtn = document.getElementById('disconnect-btn');
const emptyState = document.getElementById('empty-state');
const channelSection = document.getElementById('channel-section');
const channelName = document.getElementById('channel-name');
const videoList = document.getElementById('video-list');
const detailSection = document.getElementById('detail-section');
const detailContent = document.getElementById('detail-content');
const backBtn = document.getElementById('back-btn');

connectBtn.addEventListener('click', () => { window.location.href = '/auth/google'; });
disconnectBtn.addEventListener('click', async () => {
  await fetch('/api/disconnect', { method: 'POST' });
  window.location.reload();
});
backBtn.addEventListener('click', () => {
  detailSection.hidden = true;
  channelSection.hidden = false;
});

async function init() {
  const status = await (await fetch('/api/status')).json();

  if (!status.connected) {
    statusText.textContent = 'Not connected';
    connectBtn.hidden = false;
    disconnectBtn.hidden = true;
    return;
  }

  statusText.textContent = 'Connected';
  connectBtn.hidden = true;
  disconnectBtn.hidden = false;
  emptyState.hidden = true;

  await loadVideos();
}

async function loadVideos() {
  const res = await fetch('/api/videos');
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    emptyState.hidden = false;
    emptyState.textContent = err.error || 'Failed to load videos.';
    return;
  }
  const data = await res.json();

  channelName.textContent = data.channel.title;
  channelSection.hidden = false;
  videoList.innerHTML = '';

  data.videos.forEach((v) => {
    const card = document.createElement('div');
    card.className = 'video-card';
    card.innerHTML = `
      ${v.thumbnail ? `<img src="${v.thumbnail.url}" alt="">` : ''}
      <div class="meta">
        <h3>${escapeHtml(v.title)}</h3>
        <div class="stats">${v.views.toLocaleString()} views &middot; ${v.likes.toLocaleString()} likes &middot; ${new Date(v.publishedAt).toLocaleDateString()}</div>
      </div>
    `;
    card.addEventListener('click', () => showDetail(v.id));
    videoList.appendChild(card);
  });
}

async function showDetail(videoId) {
  channelSection.hidden = true;
  detailSection.hidden = false;
  detailContent.innerHTML = '<p>Analyzing…</p>';

  const res = await fetch(`/api/optimize/${videoId}`);
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    detailContent.innerHTML = `<p>${err.error || 'Failed to analyze video.'}</p>`;
    return;
  }
  const { video, result } = await res.json();
  detailContent.innerHTML = render(video, result);
}

function render(video, result) {
  const perf = result.analysis.performance;

  const statsHtml = perf.available
    ? `
    <div class="stat-row">
      <div class="stat"><b>${perf.impressions.toLocaleString()}</b>Impressions (90d)</div>
      <div class="stat"><b>${perf.ctr.toFixed(1)}%</b>Click-through rate</div>
      <div class="stat"><b>${perf.avgPct.toFixed(0)}%</b>Avg. view percentage</div>
    </div>`
    : '<p><em>No analytics data yet for this video.</em></p>';

  const titlesHtml = result.suggestions.titles
    .map((t) => `<div class="suggested-title">${escapeHtml(t)}</div>`)
    .join('');

  const tagsHtml = result.suggestions.tags
    .map((t) => `<span class="tag-pill">${escapeHtml(t)}</span>`)
    .join('');

  const issuesList = (issues) =>
    issues.length
      ? `<ul class="issues">${issues.map((i) => `<li>${escapeHtml(i)}</li>`).join('')}</ul>`
      : '<p><em>No issues found.</em></p>';

  return `
    <h2>${escapeHtml(video.title)}</h2>
    <div class="priority-banner">${escapeHtml(result.priorityMessage)}</div>

    <div class="card">
      <h3>Performance (last 90 days)</h3>
      ${statsHtml}
      ${perf.notes.map((n) => `<p>${escapeHtml(n)}</p>`).join('')}
    </div>

    <div class="card">
      <h3>Suggested titles</h3>
      ${titlesHtml}
      <h4>Current title issues</h4>
      ${issuesList(result.analysis.title.issues)}
    </div>

    <div class="card">
      <h3>Suggested tags</h3>
      <div>${tagsHtml}</div>
      <h4>Tag issues</h4>
      ${issuesList(result.analysis.tags.issues)}
    </div>

    <div class="card">
      <h3>Description</h3>
      ${issuesList(result.suggestions.descriptionNotes)}
    </div>
  `;
}

function escapeHtml(str) {
  const div = document.createElement('div');
  div.textContent = str || '';
  return div.innerHTML;
}

init();
