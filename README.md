# MusicFlow PWA

Spotify-inspired music discovery PWA using YouTube Data API v3 for catalog discovery and the official YouTube IFrame Player API for playback.

## Requirements

- Node.js 20+ (LTS recommended)
- npm
- Google account for YouTube Data API key
- Supabase project for real email/password accounts and cloud-synced library (optional; local library works without it)

## 1. Install

```bash
npm install
cp .env.example .env
```

## 2. Configure YouTube Data API

1. Open https://console.cloud.google.com/
2. Create a Google Cloud project.
3. Enable **YouTube Data API v3**.
4. Create an API key under APIs & Services -> Credentials.
5. Restrict the key to YouTube Data API v3 and, where possible, your server IP / deployment environment.
6. Put the key in `.env`:

```env
YOUTUBE_API_KEY=your_key_here
PORT=8787
CLIENT_ORIGIN=http://localhost:5173
```

The key is used only by the Express server. Do not add it to a `VITE_` variable or commit `.env`.

Current default YouTube Data API quotas are subject to change. The `search.list` method has a separate default bucket of 100 calls/day; other read methods generally draw from the shared daily quota. The backend caches search, trending, and recommendation results for five minutes to reduce requests. Check the Google Cloud Console quota page for your project's current limits.

## 3. Optional: Supabase authentication and cloud library

1. Create a project at https://supabase.com/
2. Open Project Settings -> API.
3. Copy the Project URL and publishable/anon key.
4. Add these values to `.env`:

```env
VITE_SUPABASE_URL=https://YOUR_PROJECT.supabase.co
VITE_SUPABASE_ANON_KEY=your_publishable_or_anon_key
```

5. Open Supabase SQL Editor and run all SQL in `supabase/schema.sql`.
6. In Authentication -> Providers, enable Email. Configure email confirmation and redirect URLs for your local and production origins.

The included UI implements Supabase email/password sign-up and sign-in. The first iteration stores favorites/playlists locally in the browser; the schema is provided for the next cloud-sync integration step. Do not expose a Supabase service-role key in frontend code.

## 4. Run locally

```bash
npm run dev
```

Open:

- Frontend: http://localhost:5173
- API health: http://localhost:8787/api/health

Production build:

```bash
npm run build
npm start
```

For a production deployment, host the frontend and Express API on a Node-capable host (for example Render/Railway or your own server), configure environment variables, and set `CLIENT_ORIGIN` to the deployed frontend origin. A static-only host cannot run the Express API unless you move API routes to serverless functions.

## Features included

- PWA manifest and service worker (installable)
- Responsive dark Spotify-inspired UI
- Search YouTube videos in Music category (`videoCategoryId=10`)
- Trending music videos in Indonesia (`chart=mostPopular`, category 10)
- Basic recommendation feed using a search seed
- YouTube IFrame playback, queue, next, repeat, shuffle controls
- Local favorites and playlist creation
- Supabase email/password auth UI
- Five-minute in-memory API cache and API rate limiting

## Important YouTube limitations

- Category `10` means Music, but it does not guarantee every result is an actual song or official audio. Review titles/channels and improve the app's metadata filters as needed.
- Playback uses the official YouTube embedded player. The player must remain visible and comply with YouTube branding, playback, and minimum-size requirements. Do not extract audio, download streams, hide the player, or promise background playback.
- Autoplay may be blocked by browser policy. Start playback from a user gesture.
- Some videos cannot be embedded in certain contexts even if returned by search. Handle player errors in a production version.
- The player API has a minimum viewport requirement of 200 x 200 CSS pixels; avoid shrinking or hiding it.

## Suggested next development steps

1. Connect Supabase tables to the UI for true cross-device playlist/favorite sync.
2. Add pagination (`nextPageToken`) to search.
3. Add a stronger music-only classifier (official audio/music video/channel signals) and a user-visible "hide result" action.
4. Add proper playback error states and volume/progress controls via the IFrame API.
5. Add tests, deployment configuration, and privacy/terms pages.
