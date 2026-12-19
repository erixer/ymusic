# Troubleshooting

## 1. `503 SERVICE_UNAVAILABLE` — `YOUTUBE_API_KEY belum diatur`
- Copy `.env.example` to `.env` and set `YOUTUBE_API_KEY`.
- Restart `npm run dev` (or `npm run dev:server`) after editing `.env`.

## 2. `403 AUTHORIZATION_ERROR` — `CORS origin not allowed`
- Ensure `CLIENT_ORIGIN` in `.env` matches the exact browser origin (including protocol and port, e.g., `http://localhost:5173`).
- Multiple origins can be comma-separated (`http://localhost:5173,https://app.example.com`).

## 3. `429 RATE_LIMIT_EXCEEDED`
- Default limits are 50 requests/minute on `/api/*` and 120/minute on `/api/audit`.
- Increase `RATE_LIMIT_MAX` or `RATE_LIMIT_WINDOW_MS` in `.env` if needed for load testing.

## 4. YouTube Video Will Not Play
- Some YouTube videos disable third-party embedding (`onError` codes `101` or `150`). `YouTubePlayer.jsx` surfaces an error banner automatically.
- Browser autoplay policies require playback to start from a user click/tap.
- Ensure the player dock remains visible and at least `200x200` CSS pixels.

## 5. Supabase Auth Shows Demo Mode
- Verify both `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` are set in `.env` and do not contain `YOUR_PROJECT`.
- Restart Vite (`npm run dev`) so updated `VITE_*` variables are loaded.
- Ensure `supabase/schema.sql` has been executed in Supabase SQL Editor.

## 6. `npm run typecheck` or `npm run lint` Fails
- Run `npm run lint:fix` and `npm run format` to resolve formatting/lint issues.
- Check JSDoc parameter types in modified `.js`/`.jsx` files.
