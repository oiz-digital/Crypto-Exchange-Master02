import http from "node:http";
import app from "./app.js";
import { logger } from "./lib/logger.js";
import { ensureExtensions } from "@workspace/db/extensions";
import { startRedisServer } from "./lib/queue/redis.js";
import { initQueue, closeQueue } from "./lib/queue/index.js";
import { startNotificationWorker, stopNotificationWorker } from "./workers/notification.worker.js";
import { startEmailWorker, stopEmailWorker } from "./workers/email.worker.js";
import { startAuditWorker, stopAuditWorker } from "./workers/audit.worker.js";
import { startBroadcastWorker, stopBroadcastWorker } from "./workers/broadcast.worker.js";
import { startOrderWorker, stopOrderWorker } from "./workers/order.worker.js";
import { startTradeWorker, stopTradeWorker } from "./workers/trade.worker.js";
import { EngineService } from "./services/engine.service.js";
import { wsGateway } from "./ws/gateway.js";

const rawPort = process.env["PORT"];

if (!rawPort) {
  throw new Error("PORT environment variable is required but was not provided.");
}

const port = Number(rawPort);

if (Number.isNaN(port) || port <= 0) {
  throw new Error(`Invalid PORT value: "${rawPort}"`);
}

async function main() {
  // 1. Ensure required PostgreSQL extensions (pgcrypto, uuid-ossp)
  try {
    await ensureExtensions();
  } catch (err) {
    logger.warn({ err }, "Could not ensure DB extensions — UUIDs will still work on PG 13+");
  }

  // 2. Start embedded Redis server (dev mode — set REDIS_URL for external Redis in prod)
  logger.info("Starting Redis server...");
  await startRedisServer();

  // 3. Connect queue provider (BullMQ by default; QUEUE_PROVIDER env switches provider)
  try {
    await initQueue();
    logger.info("Queue provider initialized");
  } catch (err) {
    logger.error({ err }, "Queue init failed — continuing without queue");
  }

  // 4. Start matching engine
  EngineService.init();

  // 5. Start all job workers
  try {
    startNotificationWorker();
    startEmailWorker();
    startAuditWorker();
    startBroadcastWorker();
    startOrderWorker();
    startTradeWorker();
    logger.info("All queue workers started");
  } catch (err) {
    logger.error({ err }, "Failed to start workers — continuing without workers");
  }

  // 6. Start HTTP server + attach WebSocket gateway
  const server = http.createServer(app);
  wsGateway.attach(server);

  server.listen(port, () => {
    logger.info({ port }, "Server listening");
  });

  server.on("error", (err) => {
    logger.error({ err }, "HTTP server error");
    process.exit(1);
  });

  // 7. Graceful shutdown
  async function shutdown(signal: string) {
    logger.info({ signal }, "Shutting down...");
    server.close(async () => {
      await Promise.allSettled([
        stopNotificationWorker(),
        stopEmailWorker(),
        stopAuditWorker(),
        stopBroadcastWorker(),
        stopOrderWorker(),
        stopTradeWorker(),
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
