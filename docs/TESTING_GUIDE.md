# Testing Guide

MusicFlow uses **Vitest**, **React Testing Library**, and **Supertest** to validate business logic, UI components, API contracts, and security controls.

## Running Tests

```bash
npm test                # Run full test suite once
npm run test:watch      # Watch mode during development
npm run test:coverage   # Run with V8 coverage report
```

## Test Structure

```
tests/
├── setup.js                         # Testing Library jest-dom matchers & cleanup
├── unit/
│   ├── library.service.test.js      # Playlists, favorites, queue, shuffle/next logic
│   ├── schemas-and-sanitize.test.js # Zod schemas, video ID validation, URL & secret redaction
│   └── audit.service.test.js        # Frontend AuditService redaction & non-blocking dispatch
├── components/
│   └── ui.components.test.jsx       # SearchBar, TrackCard, PlayerBar, CreatePlaylistModal, AuthModal
├── api/
│   └── api.routes.test.js           # Supertest: /api/health, /search, /trending, /recommend, caching, validation
└── security/
    └── security.test.js             # AuthZ, CORS, Helmet headers, rate limits, XSS/SQLi payloads, audit isolation, secret leakage
```

## Verification Rules

- Never mark a test as passed unless it was actually executed.
- Keep unit tests deterministic (mock `fetch`, Supabase verifiers, and RNG where appropriate).
- Every bug fix or security hardening change must include a regression test.
