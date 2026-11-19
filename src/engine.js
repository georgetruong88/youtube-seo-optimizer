const STOPWORDS = new Set(
  `a an the and or but of to in on for with is are was were be been being this that
   these those it its as at by from into about how what why when your you my our
   i we he she they them his her their vs part ep episode video 2023 2024 2025 2026`
    .split(/\s+/)
    .filter(Boolean)
);

function tokenize(text) {
  return (text || '')
    .toLowerCase()
    .replace(/[^\w\s#]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 2 && !STOPWORDS.has(w));
}

function extractKeywords(video, limit = 8) {
  const freq = new Map();
  const add = (words, weight) => {
    words.forEach((w) => freq.set(w, (freq.get(w) || 0) + weight));
  };
  add(tokenize(video.title), 3);
  add((video.tags || []).flatMap(tokenize), 2);
  add(tokenize(video.description).slice(0, 60), 1);

  return [...freq.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, limit)
    .map(([w]) => w);
}

function analyzeTitle(title) {
  const issues = [];
  const len = title.length;

  if (len < 20) issues.push('Title is short — under 20 characters leaves search-keyword room unused.');
  if (len > 70) issues.push('Title over 70 characters gets truncated in search results and suggested feeds.');

  const firstWord = title.trim().split(/\s+/)[0] || '';
  if (STOPWORDS.has(firstWord.toLowerCase())) {
    issues.push('Leads with a filler word — put your main keyword in the first 3-4 words instead.');
  }

  if (!/[0-9]/.test(title) && !/[?!]/.test(title) && !/[:\-()|]/.test(title)) {
    issues.push('No number, punctuation, or hook device (e.g. "How to", a number, a question) — these tend to lift CTR.');
  }

  return { length: len, issues };
}

function analyzeDescription(description) {
  const issues = [];
  const text = description || '';
  const firstLine = text.split('\n')[0] || '';

  if (text.length < 250) {
    issues.push('Description under 250 characters — YouTube uses this text for search indexing, so short descriptions rank on fewer queries.');
  }
  if (firstLine.length < 25) {
    issues.push('First line is very short — the first ~100 characters show above the fold in search/suggested; make them count.');
  }
  if (!/https?:\/\//.test(text)) {
    issues.push('No links found — consider linking related videos/playlists or your channel/socials.');
  }
  if (!/\d{1,2}:\d{2}/.test(text)) {
    issues.push('No timestamps/chapters detected — chapter markers can improve average view duration.');
  }

  return { length: text.length, issues };
}

function analyzeTags(tags, keywords) {
  const issues = [];
  const tagSet = new Set((tags || []).map((t) => t.toLowerCase()));

  if (tagSet.size < 5) {
    issues.push('Fewer than 5 tags — add more specific and broad variants of your main keywords.');
  }
  if (tagSet.size > 30) {
    issues.push('Over 30 tags — irrelevant/excess tags dilute relevance signal, trim to the most relevant ones.');
  }

  const missingKeywords = keywords.filter((k) => ![...tagSet].some((t) => t.includes(k)));
  if (missingKeywords.length > 0) {
    issues.push(`Primary keywords not present in tags: ${missingKeywords.slice(0, 5).join(', ')}.`);
  }

  return { count: tagSet.size, issues, missingKeywords };
}

function classifyPerformance(analytics) {
  if (!analytics) {
    return {
      available: false,
      notes: ['No analytics data available yet for this video (too new, or below YouTube\'s reporting threshold).'],
    };
  }

  const notes = [];
  const ctr = Number(analytics.impressionsClickThroughRate || 0);
  const avgPct = Number(analytics.averageViewPercentage || 0);
  const impressions = Number(analytics.impressions || 0);

  let priority = 'title-tags'; // default focus area

  if (impressions < 500) {
    notes.push(`Low impressions (${impressions}) — YouTube isn't surfacing this video much yet; discovery/keyword issue.`);
    priority = 'discovery';
  } else if (ctr < 4) {
    notes.push(`Click-through rate is ${ctr.toFixed(1)}% — below the ~4-6% typical range. Title/thumbnail likely isn't compelling enough for the impressions it gets.`);
    priority = 'ctr';
  } else {
    notes.push(`Click-through rate is a healthy ${ctr.toFixed(1)}%.`);
  }

  if (avgPct < 40) {
    notes.push(`Average view percentage is ${avgPct.toFixed(0)}% — viewers are dropping off early; the hook (first 15s) or content pacing may need work.`);
    if (priority !== 'discovery') priority = 'retention';
  } else {
    notes.push(`Average view percentage is ${avgPct.toFixed(0)}%, which is solid retention.`);
  }

  return { available: true, ctr, avgPct, impressions, priority, notes };
}

function titleVariants(title, keywords) {
  const primary = keywords[0] || title.split(/\s+/)[0];
  const secondary = keywords[1] || '';
  const base = title.replace(/\s+/g, ' ').trim();

  const variants = [
    `${capitalize(primary)}${secondary ? ' ' + capitalize(secondary) : ''}: ${base}`,
    `${base} (${new Date().getFullYear()} Guide)`,
    `How to ${lowercaseFirst(base)}`,
    `${base} — What You Need to Know`,
  ];

  return [...new Set(variants)].filter((v) => v.toLowerCase() !== title.toLowerCase()).slice(0, 3);
}

function capitalize(w) {
  return w ? w.charAt(0).toUpperCase() + w.slice(1) : w;
}
function lowercaseFirst(s) {
  return s ? s.charAt(0).toLowerCase() + s.slice(1) : s;
}

function analyzeVideo(video, analytics) {
  const keywords = extractKeywords(video);
  const title = analyzeTitle(video.title);
  const description = analyzeDescription(video.description);
  const tags = analyzeTags(video.tags, keywords);
  const performance = classifyPerformance(analytics);

  const suggestedTitles = titleVariants(video.title, keywords);
  const suggestedTags = [...new Set([...(video.tags || []), ...keywords])].slice(0, 20);

  const priorityMessage = {
    discovery: 'Focus on tags/keywords and description — this video isn\'t being shown much yet.',
    ctr: 'Focus on title and thumbnail — you\'re getting impressions but not enough clicks.',
    retention: 'Focus on the opening hook and pacing — viewers click but leave early.',
    'title-tags': 'Overall solid, minor title/tag polish should help incrementally.',
  }[performance.priority || 'title-tags'];

  return {
    videoId: video.id,
    title: video.title,
    keywords,
    analysis: { title, description, tags, performance },
    priorityMessage,
    suggestions: {
      titles: suggestedTitles,
      tags: suggestedTags,
      descriptionNotes: description.issues,
    },
  };
}

module.exports = { analyzeVideo, extractKeywords };
