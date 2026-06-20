---
name: Queue Architecture
description: Redis+BullMQ setup, provider abstraction, workers, and future RabbitMQ/Kafka stubs in api-server
---

# Queue Architecture

## Live: Redis + BullMQ

Provider abstraction lives at `artifacts/api-server/src/lib/queue/`.
Switch provider via `QUEUE_PROVIDER=bullmq|rabbitmq|kafka` env var.

### Critical: ioredis version conflict
BullMQ bundles its own ioredis (5.10.x). If you pass an ioredis instance from a separately installed version, TypeScript errors occur.
**Solution**: always pass plain connection options from `getRedisConnectionOptions()`, never an ioredis instance.

### Redis startup
Redis-server is spawned as a child process inside `index.ts` via `startRedisServer()`.
It outputs "Ready to accept connections" to **stderr** (not stdout). If port 6379 is already in use, redis-server exits with code 1 — handled gracefully (reuses existing instance).
Default: `REDIS_URL=redis://localhost:6379`. For production, set this env var to an external Redis URL.

## Queues & Workers

4 queues, 4 workers:
- `notification` → inserts into `notificationsTable`
- `email` → log-only stub; wire up Resend/SendGrid/Nodemailer
- `audit` → inserts into `auditLogsTable` (fields: `resource`, `resourceId`, `details` — NOT `entity`, `metadata`)
- `broadcast` → bulk inserts notifications to all/user/admin via `usersTable`

## Admin API

- `GET /api/v1/admin/queues` — all queue stats + provider info
- `GET /api/v1/admin/queues/:name` — queue detail + failed jobs
- `POST /api/v1/admin/queues/:name/retry/:jobId` — retry failed job
- `DELETE /api/v1/admin/queues/:name/clean` — clean completed+failed
- `POST /api/v1/admin/queues/test` — fires test notification to self (admin userId)

## Future: RabbitMQ / Kafka (stubs)
Stubs live at `providers/rabbitmq.ts` and `providers/kafka.ts` with reference implementation sketches.
- RabbitMQ: `pnpm add amqplib @types/amqplib`, set `RABBITMQ_URL`, set `QUEUE_PROVIDER=rabbitmq`
- Kafka: `pnpm add kafkajs`, set `KAFKA_BROKERS`, set `QUEUE_PROVIDER=kafka`

**Why:** The interface is locked so all three providers can be swapped without touching workers or route handlers.
