# Deployment Guide

## Architecture Requirements

MusicFlow requires a **Node.js 20+ runtime** for the Express backend (`server/index.js`) so `YOUTUBE_API_KEY` remains strictly server-side. Static-only hosting cannot run `server/` unless API routes are ported to serverless functions.

## Deploying to Vercel (Recommended)

The repository is pre-configured for full-stack Vercel deployment via [`vercel.json`](../vercel.json) and [`api/index.js`](../api/index.js):

- **Frontend (`dist/`)**: Built with `npm run build` and served from Vercel CDN with SPA fallback and PWA headers.
- **Backend (`/api/*`)**: Routed to `api/index.js` (Express Serverless Function). On Vercel, local JSON disk fallbacks are automatically disabled (`VERCEL=1`), `trust proxy` is enabled, and `VERCEL_URL` / `VERCEL_PROJECT_PRODUCTION_URL` are automatically added to the CORS allowlist.

### Vercel Environment Variables

Add these in **Vercel Dashboard → Project Settings → Environment Variables** (never commit `.env`):

- `YOUTUBE_API_KEY` *(Server-only)*
- `SUPABASE_SERVICE_ROLE_KEY` *(Server-only — never prefix with `VITE_`)*
- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_ANON_KEY`
- `VITE_GOOGLE_CLIENT_ID` *(Optional — for Google Identity Services branding)*
- `CLIENT_ORIGIN` *(e.g. `https://your-app.vercel.app`)*

### Post-Deploy Auth Checklist

1. **Google Cloud Console → OAuth Web Client → Authorized JavaScript origins**: add `https://your-app.vercel.app`.
2. **Supabase Dashboard → Authentication → URL Configuration**: set **Site URL** to `https://your-app.vercel.app` and add `https://your-app.vercel.app/**` to **Redirect URLs**.

## Build & Start (Self-Hosted Node.js)

```bash
npm ci
npm run build
NODE_ENV=production npm start
```

## Production Environment Checklist

1. Set `NODE_ENV=production` so stack traces and internal 5xx messages are suppressed.
2. Set `CLIENT_ORIGIN` to the exact HTTPS origin(s) of the deployed frontend (comma-separated if multiple, e.g., `https://musicflow.example.com`).
3. Set `YOUTUBE_API_KEY` restricted to YouTube Data API v3 in Google Cloud Console.
4. Configure `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` at **build time** (Vite embeds `VITE_*` variables during `npm run build`).
5. Optional: Set `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` on the **backend server only** to persist `audit_logs` directly to PostgreSQL.
6. Run `supabase/schema.sql` in Supabase SQL Editor and verify RLS is enabled on all 4 tables.
7. Configure Supabase Authentication redirect URLs for your production origin.

## PWA & Service Worker Caching Rules

Defined in `vite.config.js`:

- `/api/*`: `NetworkOnly` (never cached in Service Worker).
- `https://*.supabase.co/*`: `NetworkOnly` (never caches private user data).
- `youtube.com`, `googlevideo.com`, `youtube-nocookie.com`: `NetworkOnly` (never intercepts or caches video/audio streams).
- `https://i.ytimg.com/*`: `CacheFirst` (up to 100 public thumbnails, 7-day expiration).
