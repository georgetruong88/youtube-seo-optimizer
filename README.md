# YouTube SEO Optimizer

A local dashboard that reads your **own** YouTube channel's real videos and
analytics (via the official YouTube Data API + YouTube Analytics API) and
suggests title/tag/description improvements. Read-only — it never uploads,
edits, or deletes anything, and it never touches view counts. It only makes
*your real* videos easier to find and click on.

## 1. Create Google OAuth credentials

You need your own Google Cloud project and OAuth client — this app can't
create one for you.

1. Go to https://console.cloud.google.com/ and create a new project (or reuse one).
2. **APIs & Services → Library** — enable:
   - `YouTube Data API v3`
   - `YouTube Analytics API`
3. **APIs & Services → OAuth consent screen** — set it up in "External" mode,
   add yourself as a test user (you don't need to publish/verify the app for
   personal use).
4. **APIs & Services → Credentials → Create Credentials → OAuth client ID**
   - Application type: **Web application**
   - Authorized redirect URI: `http://localhost:3000/auth/google/callback`
5. Copy the generated **Client ID** and **Client Secret**.

## 2. Configure

```bash
cp .env.example .env
```

Edit `.env` and paste in your Client ID / Client Secret.

## 3. Run

```bash
npm install
npm start
```

This opens `http://localhost:3000` in your browser. Click **Connect
YouTube**, sign in with the Google account that owns the channel, and accept
the read-only permissions.

## What it does

- Pulls your recent uploads (titles, tags, descriptions, stats).
- Pulls each video's real performance: impressions, click-through rate,
  average view percentage (via YouTube Analytics).
- Flags the actual bottleneck per video:
  - **Low impressions** → discovery/keyword problem → tag/description suggestions.
  - **Low CTR** → title/thumbnail problem → suggested title rewrites.
  - **Low average view %** → retention problem → hook/pacing notes.
- Suggests alternate titles, missing tags, and description gaps — all
  heuristic, based on your own video's text and real numbers, not guesses
  about "trending topics."

## Notes

- Tokens are stored locally in `data/tokens.json` (gitignored). Delete that
  file or click **Disconnect** to revoke local access.
- Analytics can return "no data yet" for very new or low-traffic videos —
  that's a YouTube API limitation, not a bug.
