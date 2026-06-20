import app from "./app.js";
import { logger } from "./lib/logger.js";
import { ensureExtensions } from "@workspace/db/extensions";
import { startRedisServer } from "./lib/queue/redis.js";
import { initQueue, closeQueue } from "./lib/queue/index.js";
import { startNotificationWorker, stopNotificationWorker } from "./workers/notification.worker.js";
import { startEmailWorker, stopEmailWorker } from "./workers/email.worker.js";
import { startAuditWorker, stopAuditWorker } from "./workers/audit.worker.js";
import { startBroadcastWorker, stopBroadcastWorker } from "./workers/broadcast.worker.js";

const rawPort = process.env["PORT"];

if (!rawPort) {
  throw new Error("PORT environment variable is required but was not provided.");
}

const port = Number(rawPort);

if (Number.isNaN(port) || port <= 0) {
  throw new Error(`Invalid PORT value: "${rawPort}"`);
}

async function main() {
  // 1. Ensure required PostgreSQL extensions are present (pgcrypto, uuid-ossp)
  try {
    await ensureExtensions();
  } catch (err) {
    logger.warn({ err }, "Could not ensure DB extensions — UUIDs will still work on PG 13+ without pgcrypto");
  }

  // 2. Start embedded Redis server (dev convenience — swap for external Redis URL in prod)
  logger.info("Starting Redis server...");
  await startRedisServer();

  // 3. Connect queue provider (BullMQ by default, switch via QUEUE_PROVIDER env)
  try {
    await initQueue();
    logger.info("Queue provider initialized");
  } catch (err) {
    logger.error({ err }, "Queue init failed — continuing without queue (jobs will be dropped)");
  }

  // 4. Start job workers
  try {
    startNotificationWorker();
    startEmailWorker();
    startAuditWorker();
    startBroadcastWorker();
    logger.info("All queue workers started");
  } catch (err) {
    logger.error({ err }, "Failed to start workers — continuing without workers");
  }

  // 5. Start HTTP server
  const server = app.listen(port, (err?: Error) => {
    if (err) {
      logger.error({ err }, "Error listening on port");
      process.exit(1);
    }
    logger.info({ port }, "Server listening");
  });

  // 6. Graceful shutdown
  async function shutdown(signal: string) {
    logger.info({ signal }, "Shutting down...");
    server.close(async () => {
      await Promise.allSettled([
        stopNotificationWorker(),
        stopEmailWorker(),
        stopAuditWorker(),
        stopBroadcastWorker(),
      ]);
      await closeQueue();
      logger.info("Graceful shutdown complete");
      process.exit(0);
    });
  }

  process.on("SIGTERM", () => shutdown("SIGTERM"));
  process.on("SIGINT", () => shutdown("SIGINT"));
}

main().catch((err) => {
  logger.error({ err }, "Fatal startup error");
  process.exit(1);
});
