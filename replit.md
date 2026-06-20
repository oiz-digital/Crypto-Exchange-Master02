# Zebvix Crypto Exchange

A full-stack crypto exchange platform with user-facing frontend, admin panel, and REST API.

## Run & Operate

- `pnpm --filter @workspace/api-server run dev` — run the API server (port 8080)
- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from the OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)
- `pnpm --filter @workspace/scripts run seed` — seed admin user, 100 coins, 196 trading pairs, demo wallets
- Required env: `DATABASE_URL` — Postgres connection string, `SESSION_SECRET` — JWT signing secret

## Stack

- pnpm workspaces, Node.js 24, TypeScript 5.9
- API: Express 5
- DB: PostgreSQL + Drizzle ORM
- Validation: Zod (`zod/v4`), `drizzle-zod`
- API codegen: Orval (from OpenAPI spec)
- Build: esbuild (CJS bundle)
- Auth: JWT (access token 1h, refresh token 30d)
- Market data: Binance public API (30s cache)

## Where things live

- `lib/api-spec/openapi.yaml` — OpenAPI spec (source of truth for all API contracts)
- `lib/db/src/schema/` — Drizzle ORM table definitions
- `lib/api-zod/src/generated/api.ts` — Zod request/response schemas (generated)
- `lib/api-client-react/src/generated/api.ts` — React Query hooks (generated)
- `artifacts/api-server/src/routes/` — Express route handlers
- `scripts/src/seeds/` — Seed files (admin, coins, pairs, wallets)

## Architecture decisions

- **Contract-first**: `lib/api-spec/openapi.yaml` is the single source of truth. Orval generates React Query hooks and Zod schemas from it.
- **JWT auth**: Access tokens expire in 1h, refresh tokens in 30d. Stored in localStorage as `zebvix_access_token` / `zebvix_refresh_token`.
- **Market data**: Proxied from Binance public API. Cached 30s in-memory per endpoint.
- **Settings are singletons**: Each settings table has exactly one row, auto-created on first GET.
- **Admin gate**: All `/api/v1/admin/*` routes require JWT with `role === 'admin'`.

## Product

- **User Exchange**: Registration, login, market data (live from Binance), portfolio wallet overview, deposit/withdraw/transfer
- **Admin Panel**: User management (ban/unban), system health, audit logs, announcements, notification dispatch
- **REST API**: Full CRUD for users, settings (general/security/email/SMS/API/branding), coins, trading pairs, wallets

## Credentials

| Role  | Email              | Password   |
|-------|--------------------|------------|
| Admin | admin@zebvix.com   | Admin123!  |
| User  | Register at /register | —       |

## Gotchas

- Never use `console.log` in server code — use `req.log` in routes and `logger` singleton elsewhere
- Always run `pnpm run typecheck:libs` after changing `lib/db/src/schema/` before leaf artifact checks
- After editing `openapi.yaml`, run codegen before using updated types
- `pnpm run push` may hang with column rename prompt — drop the table and re-push

## Pointers

- See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details
- See `SETUP.md` for full setup guide and API reference

## User preferences

_Populate as you build — explicit user instructions worth remembering across sessions._
