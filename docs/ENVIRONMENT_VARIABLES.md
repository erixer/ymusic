# Environment Variables

Template: [.env.example](../.env.example). Never commit `.env` or `.env.local`, and never put secret values in documentation.

## Server-Only Variables (NEVER prefix with `VITE_`)

Validated at startup by `server/config/env.js`:

| Variable | Required | Default | Description |
| --- | --- | --- | --- |
| `NODE_ENV` | No | `development` | `development`, `test`, or `production` |
| `PORT` | No | `8787` | Port for the Express API server |
| `CLIENT_ORIGIN` | No | `http://localhost:5173` | Comma-separated CORS allowlist of frontend origins |
| `YOUTUBE_API_KEY` | Yes (for catalog) | `""` | Google Cloud YouTube Data API v3 key (server-only) |
| `SUPABASE_URL` | No | Falls back to `VITE_SUPABASE_URL` | Supabase project URL for backend JWT verification & audit persistence |
| `SUPABASE_ANON_KEY` | No | Falls back to `VITE_SUPABASE_ANON_KEY` | Supabase anon key for backend JWT verification |
| `SUPABASE_SERVICE_ROLE_KEY` | No | `""` | Server-only key for writing `public.audit_logs` directly from Express. **Never expose to frontend.** |
| `CACHE_TTL_MS` | No | `300000` | In-memory YouTube response cache TTL in milliseconds (5 minutes) |
| `CACHE_MAX_ENTRIES` | No | `200` | Maximum entries kept in `CacheService` |
| `RATE_LIMIT_WINDOW_MS` | No | `60000` | Rate limiter window in milliseconds |
| `RATE_LIMIT_MAX` | No | `50` | Max requests per window for `/api/search`, `/api/trending`, `/api/recommend` |
| `AUDIT_RATE_LIMIT_MAX` | No | `120` | Max requests per window for `/api/audit` |
| `REQUEST_BODY_LIMIT` | No | `16kb` | Maximum JSON body size accepted by Express |
| `LOG_LEVEL` | No | `info` (`silent` in test) | Minimum log level: `debug`, `info`, `warn`, `error`, `silent` |

## Client-Safe Public Variables (`VITE_` Prefix)

Embedded into the frontend bundle by Vite (`src/lib/supabase.js`):

| Variable | Required | Description |
| --- | --- | --- |
| `VITE_SUPABASE_URL` | Optional | Public Supabase project URL |
| `VITE_SUPABASE_ANON_KEY` | Optional | Public Supabase publishable/anon key (safe only because RLS is enforced on all tables) |
| `VITE_GOOGLE_CLIENT_ID` | Optional | Public Google OAuth Web Client ID for Google Identity Services (`signInWithIdToken`) so Google login shows the app name (`YMusic`) instead of the Supabase domain |
