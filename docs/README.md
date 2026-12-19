# MusicFlow Documentation Hub

Welcome to the MusicFlow engineering documentation. Every document in this directory is maintained against the actual source code in `src/`, `server/`, and `supabase/`.

## Documentation Index

| Document | Purpose |
| --- | --- |
| [SYSTEM_OVERVIEW.md](./SYSTEM_OVERVIEW.md) | Product overview, capabilities, constraints, and tech stack |
| [ARCHITECTURE.md](./ARCHITECTURE.md) | Frontend, backend, data-flow Mermaid diagrams, and module dependencies |
| [DATABASE_SCHEMA.md](./DATABASE_SCHEMA.md) | PostgreSQL tables, constraints, indexes, RLS policies, and retention |
| [API_DOCUMENTATION.md](./API_DOCUMENTATION.md) | REST API contracts, validation schemas, rate limits, and error codes |
| [AUTHENTICATION.md](./AUTHENTICATION.md) | Supabase Authentication flows, JWT verification, and session handling |
| [SECURITY.md](./SECURITY.md) | Threat model, defense-in-depth controls, secret management, and incident response |
| [AUDIT_LOGGING.md](./AUDIT_LOGGING.md) | Centralized audit architecture, event catalog, redaction, and retention |
| [CODING_STANDARDS.md](./CODING_STANDARDS.md) | Clean code rules, naming conventions, ESLint, Prettier, and JSDoc typechecks |
| [COMPONENT_GUIDELINES.md](./COMPONENT_GUIDELINES.md) | React component patterns, hooks, ErrorBoundary, and accessibility |
| [DEVELOPMENT_GUIDE.md](./DEVELOPMENT_GUIDE.md) | Local setup, 8-step feature workflow, and quality gates |
| [DEPLOYMENT_GUIDE.md](./DEPLOYMENT_GUIDE.md) | Production build, Node hosting, CORS/CSP, and PWA caching rules |
| [ENVIRONMENT_VARIABLES.md](./ENVIRONMENT_VARIABLES.md) | All server and client environment variables (without secret values) |
| [TESTING_GUIDE.md](./TESTING_GUIDE.md) | Vitest, React Testing Library, Supertest, and security testing strategy |
| [TROUBLESHOOTING.md](./TROUBLESHOOTING.md) | Common setup, API quota, CORS, playback, and auth issues |
| [CHANGELOG.md](./CHANGELOG.md) | Semantic Versioning release history |
| [FEATURE_ROADMAP.md](./FEATURE_ROADMAP.md) | Planned engineering and product milestones |
| [ADR/README.md](./ADR/README.md) | Architecture Decision Records index and template |
| [IMPLEMENTATION_REPORT.md](./IMPLEMENTATION_REPORT.md) | Engineering foundation audit and implementation report |

## Documentation Agent Responsibilities

The MusicFlow Documentation Agent enforces documentation accuracy across every pull request and release:

1. **Source-of-Truth Verification**: Compare all file paths, exported functions, routes, schemas, and SQL policies against `src/`, `server/`, and `supabase/schema.sql`. Never invent unimplemented features.
2. **Change Synchronization**: Whenever an API route, Zod validator, database table, RLS policy, or environment variable changes, update the corresponding document in the same commit.
3. **Drift Detection**: Flag outdated file paths, removed endpoints, or undocumented environment variables before merging.
4. **Release Hygiene**: Maintain [CHANGELOG.md](./CHANGELOG.md) using Semantic Versioning (`MAJOR.MINOR.PATCH`) and record breaking changes and ADRs in `docs/ADR/`.
