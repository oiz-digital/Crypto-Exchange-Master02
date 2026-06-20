# Zebvix Exchange — Setup Guide

Full-stack crypto exchange platform: React/Vite frontend + Express 5 API + PostgreSQL + Redis/BullMQ job queues.

---

## Prerequisites

| Tool | Version | Notes |
|------|---------|-------|
| Node.js | 24+ | via Replit modules |
| pnpm | 10+ | workspace package manager |
| PostgreSQL | 14+ | Replit built-in DB |
| Redis | 7+ | auto-started by API server in dev |

---

## Environment Variables

| Variable | Required | Description |
|----------|----------|-------------|
| `DATABASE_URL` | ✅ | PostgreSQL connection string (`postgres://...`) |
| `SESSION_SECRET` | ✅ | JWT signing secret (min 32 chars, keep secret) |
| `REDIS_URL` | ⬜ | Redis connection string (default: `redis://localhost:6379`) |
| `QUEUE_PROVIDER` | ⬜ | Queue backend: `bullmq` (default) \| `rabbitmq` \| `kafka` |
| `PORT` | ⬜ | API server port (set by workflow, default 8080) |

> **Replit**: `DATABASE_URL` and `SESSION_SECRET` are pre-configured as Replit secrets. Do not commit them.

---

## Installation

```bash
# Install all workspace dependencies
pnpm install
```

---

## Database Setup

### 1. Push schema

```bash
pnpm --filter @workspace/db run push
```

This creates all tables using Drizzle Kit. If prompted about column renames, drop the table and re-run.

> **Gotcha**: If push hangs on a rename prompt, run `push-force` instead:
> ```bash
> pnpm --filter @workspace/db run push-force
> ```

### 2. Enable UUID extensions

The API server and seed script both call `ensureExtensions()` automatically on startup. To run manually:

```bash
psql "$DATABASE_URL" -c "
  CREATE EXTENSION IF NOT EXISTS \"pgcrypto\" SCHEMA public;
  CREATE EXTENSION IF NOT EXISTS \"uuid-ossp\" SCHEMA public;
"
```

Installed extensions:

| Extension | Version | Purpose |
|-----------|---------|---------|
| `pgcrypto` | 1.3 | `gen_random_uuid()`, `gen_random_bytes()`, `crypt()`, `digest()` |
| `uuid-ossp` | 1.1 | `uuid_generate_v4()` (legacy compatibility) |

> Drizzle's `uuid().defaultRandom()` uses `gen_random_uuid()` from `pgcrypto`.

### 3. Seed the database

```bash
pnpm --filter @workspace/scripts run seed
```

Seeds created:
- Admin user: `admin@zebvix.com` / `Admin123!`
- 100 coins (BTC, ETH, BNB, SOL, … top market-cap)
- 196 trading pairs (USDT + INR quote currencies)
- Demo wallets for admin user (spot: BTC, ETH, USDT, BNB, SOL)

---

## Running the App

### Development (via Replit workflows)

Replit manages all three services automatically. To start/restart manually:

```bash
# API server (port 8080)
pnpm --filter @workspace/api-server run dev

# React frontend (auto-assigned port)
pnpm --filter @workspace/zebvix run dev
```

### Production build

```bash
pnpm run build
```

---

## Queue System

### Architecture

```
API Server
  └─ index.ts
       ├─ startRedisServer()         → spawns redis-server process
       ├─ initQueue()                → connects BullMQ to Redis
       └─ starts 4 workers:
            ├─ notification.worker   → writes to notifications table
            ├─ email.worker          → log-only stub (wire up Resend/SendGrid)
            ├─ audit.worker          → writes to audit_logs table
            └─ broadcast.worker      → bulk notifications (all/user/admin)
```

### Queues

| Queue | Concurrency | Purpose |
|-------|-------------|---------|
| `notification` | 10 | Insert in-app notifications per user |
| `email` | 5 | Dispatch transactional emails |
| `audit` | 20 | Persist audit log entries |
| `broadcast` | 2 | Fan-out notifications to user groups |

### Dispatching a job

```typescript
import { getQueue, QUEUES } from "@/lib/queue";

// Notification
await getQueue().enqueue(QUEUES.NOTIFICATION, "user-signup", {
  userId: "uuid-here",
  title: "Welcome to Zebvix",
  message: "Your account has been created.",
  type: "success",
});

// Audit log
await getQueue().enqueue(QUEUES.AUDIT, "user.login", {
  userId: "uuid-here",
  action: "login",
  entity: "user",
  ip: req.ip,
});

// Email
await getQueue().enqueue(QUEUES.EMAIL, "password-reset", {
  to: "user@example.com",
  subject: "Reset your password",
  body: "<p>Click here to reset...</p>",
  template: "password-reset",
});

// Broadcast to all users
await getQueue().enqueue(QUEUES.BROADCAST, "platform-maintenance", {
  title: "Scheduled maintenance",
  message: "The platform will be down 02:00–04:00 UTC.",
  type: "warning",
  targetRole: "all", // "all" | "user" | "admin"
});
```

### Admin API endpoints (JWT admin-only)

| Method | Path | Description |
|--------|------|-------------|
| `GET` | `/api/v1/admin/queues` | All queue stats + provider name |
| `GET` | `/api/v1/admin/queues/:name` | Queue detail + last 20 failed jobs |
| `POST` | `/api/v1/admin/queues/:name/retry/:jobId` | Retry a failed job |
| `DELETE` | `/api/v1/admin/queues/:name/clean` | Clean completed + failed jobs |
| `POST` | `/api/v1/admin/queues/test` | Fire test notification to self |

### Switching providers

Set `QUEUE_PROVIDER` env var before starting the server:

```bash
# Default — Redis + BullMQ (live)
QUEUE_PROVIDER=bullmq

# Future: RabbitMQ (stub — implement providers/rabbitmq.ts)
QUEUE_PROVIDER=rabbitmq
RABBITMQ_URL=amqp://user:pass@host:5672/vhost
# pnpm --filter @workspace/api-server add amqplib @types/amqplib

# Future: Kafka (stub — implement providers/kafka.ts)
QUEUE_PROVIDER=kafka
KAFKA_BROKERS=broker1:9092,broker2:9092
KAFKA_CLIENT_ID=zebvix-api
# pnpm --filter @workspace/api-server add kafkajs
```

### Wiring up the email worker

Edit `artifacts/api-server/src/workers/email.worker.ts`, replace the TODO block:

```typescript
// Resend
import { Resend } from "resend";
const resend = new Resend(process.env.RESEND_API_KEY);
await resend.emails.send({ from: "noreply@zebvix.com", to, subject, html: body });

// SendGrid
import sgMail from "@sendgrid/mail";
sgMail.setApiKey(process.env.SENDGRID_API_KEY!);
await sgMail.send({ from: "noreply@zebvix.com", to, subject, html: body });
```

---

## Project Structure

```
.
├── artifacts/
│   ├── api-server/          # Express 5 API (port 8080)
│   │   └── src/
│   │       ├── app.ts        # Express app setup
│   │       ├── index.ts      # Server entrypoint (Redis + queue + workers)
│   │       ├── lib/
│   │       │   ├── auth.ts   # JWT sign/verify
│   │       │   ├── logger.ts # Pino singleton
│   │       │   └── queue/    # Queue abstraction
│   │       │       ├── index.ts          # Factory + init/get/close
│   │       │       ├── jobs.ts           # Typed job payloads
│   │       │       ├── interface.ts      # IQueueProvider contract
│   │       │       ├── redis.ts          # Redis startup + connection options
│   │       │       └── providers/
│   │       │           ├── bullmq.ts     # BullMQ/Redis (LIVE ✅)
│   │       │           ├── rabbitmq.ts   # RabbitMQ (stub, future)
│   │       │           └── kafka.ts      # Kafka (stub, future)
│   │       ├── middlewares/
│   │       │   └── requireAuth.ts        # JWT + admin guard
│   │       ├── routes/                   # Express routers
│   │       └── workers/                  # BullMQ job processors
│   │           ├── notification.worker.ts
│   │           ├── email.worker.ts
│   │           ├── audit.worker.ts
│   │           └── broadcast.worker.ts
│   └── zebvix/              # React + Vite frontend (preview /)
│       └── src/
│           ├── App.tsx       # Router + QueryClient + AuthProvider
│           ├── pages/        # All page components
│           ├── components/   # Layout, shadcn UI
│           ├── hooks/        # useAuth, use-toast
│           └── lib/          # auth token getter, utils
├── lib/
│   ├── api-spec/
│   │   └── openapi.yaml      # OpenAPI spec (source of truth)
│   ├── api-client-react/
│   │   └── src/generated/    # React Query hooks (codegen)
│   ├── api-zod/
│   │   └── src/generated/    # Zod schemas (codegen)
│   └── db/
│       └── src/
│           ├── index.ts       # Drizzle pool + db export
│           ├── extensions.ts  # ensureExtensions() — pgcrypto, uuid-ossp
│           └── schema/        # Drizzle table definitions
└── scripts/
    └── src/
        ├── seed.ts            # Master seed entry point
        └── seeds/             # admin, coins, pairs, wallets
```

---

## API Reference

### Authentication

All protected routes require `Authorization: Bearer <accessToken>`.

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| `POST` | `/api/v1/auth/register` | — | Register new user |
| `POST` | `/api/v1/auth/login` | — | Login → returns `accessToken` + `refreshToken` |
| `POST` | `/api/v1/auth/refresh` | — | Exchange refresh token |
| `POST` | `/api/v1/auth/logout` | — | Invalidate refresh token |
| `POST` | `/api/v1/auth/forgot-password` | — | Request reset email |
| `POST` | `/api/v1/auth/reset-password` | — | Reset with token |

### Users

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| `GET` | `/api/v1/users/me` | User | Current user profile |
| `PUT` | `/api/v1/users/me` | User | Update profile |
| `POST` | `/api/v1/users/me/change-password` | User | Change password |

### Market Data (live from Binance, 30s cache)

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| `GET` | `/api/v1/market/tickers` | — | All USDT pairs (`?limit=N`) |
| `GET` | `/api/v1/market/ticker/:symbol` | — | Single pair ticker |
| `GET` | `/api/v1/market/gainers` | — | Top gainers (`?limit=N`) |
| `GET` | `/api/v1/market/losers` | — | Top losers (`?limit=N`) |
| `GET` | `/api/v1/market/trending` | — | Top by volume |
| `GET` | `/api/v1/market/overview` | — | Market summary stats |

### Notifications

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| `GET` | `/api/v1/notifications` | User | List notifications (`?limit=N`) |
| `PUT` | `/api/v1/notifications/:id/read` | User | Mark one read |
| `PUT` | `/api/v1/notifications/read-all` | User | Mark all read |

### Announcements

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| `GET` | `/api/v1/announcements` | — | List announcements |

### Admin

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| `GET` | `/api/v1/admin/users` | Admin | List users |
| `PUT` | `/api/v1/admin/users/:id/ban` | Admin | Ban user |
| `PUT` | `/api/v1/admin/users/:id/unban` | Admin | Unban user |
| `GET` | `/api/v1/admin/audit-logs` | Admin | Audit log entries |
| `POST` | `/api/v1/admin/announcements` | Admin | Create announcement |
| `PUT` | `/api/v1/admin/announcements/:id` | Admin | Update announcement |
| `DELETE` | `/api/v1/admin/announcements/:id` | Admin | Delete announcement |
| `POST` | `/api/v1/admin/notifications/dispatch` | Admin | Dispatch notification |
| `GET` | `/api/v1/admin/queues` | Admin | Queue stats |
| `GET` | `/api/v1/admin/queues/:name` | Admin | Queue detail |
| `POST` | `/api/v1/admin/queues/:name/retry/:jobId` | Admin | Retry failed job |
| `DELETE` | `/api/v1/admin/queues/:name/clean` | Admin | Clean queue |
| `POST` | `/api/v1/admin/queues/test` | Admin | Fire test job |

---

## Useful Commands

```bash
# Full typecheck (libs + all artifacts)
pnpm run typecheck

# Regenerate React Query hooks + Zod schemas from openapi.yaml
pnpm --filter @workspace/api-spec run codegen

# Push DB schema changes (dev only)
pnpm --filter @workspace/db run push

# Re-seed the database
pnpm --filter @workspace/scripts run seed

# Check Redis is up
redis-cli ping

# Test queue stats (replace TOKEN)
curl http://localhost:80/api/v1/admin/queues \
  -H "Authorization: Bearer TOKEN"
```

---

## Default Credentials

| Role | Email | Password |
|------|-------|----------|
| Admin | `admin@zebvix.com` | `Admin123!` |
| User | Register at `/register` | — |

---

## Architecture Decisions

- **Contract-first API**: `lib/api-spec/openapi.yaml` is the single source of truth. Orval generates React Query hooks and Zod schemas from it. Never hand-write API types.
- **JWT auth**: Access tokens expire in 1h, refresh tokens in 30d. Stored in `localStorage` as `zebvix_access_token` / `zebvix_refresh_token`.
- **Queue provider abstraction**: All queue operations go through `IQueueProvider`. Swap `QUEUE_PROVIDER` to switch backends with zero worker/route changes.
- **Redis embedded in dev**: `startRedisServer()` spawns `redis-server` as a child process on API server boot. In production, set `REDIS_URL` to an external Redis instance.
- **Market data**: Proxied from Binance public API. Cached 30s in-memory per endpoint.
- **Settings singletons**: Each settings table row is auto-created on first `GET` if absent.
- **Logging**: Never use `console.log` in server code. Use `req.log` in route handlers and the `logger` singleton elsewhere (Pino structured JSON).
