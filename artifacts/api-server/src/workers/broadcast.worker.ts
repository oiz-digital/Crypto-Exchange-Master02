import { Worker } from "bullmq";
import { db } from "@workspace/db";
import { notificationsTable, usersTable } from "@workspace/db/schema";
import { eq } from "drizzle-orm";
import { getRedisConnectionOptions } from "../lib/queue/redis.js";
import { QUEUES } from "../lib/queue/jobs.js";
import type { BroadcastJobData } from "../lib/queue/jobs.js";
import { logger } from "../lib/logger.js";

let worker: Worker | null = null;

export function startBroadcastWorker(): Worker {
  if (worker) return worker;

  worker = new Worker<BroadcastJobData>(
    QUEUES.BROADCAST,
    async (job) => {
      const { title, message, type, targetRole = "all" } = job.data;
      logger.info({ jobId: job.id, targetRole, title }, "Processing broadcast job");

      const allUsers = await db
        .select({ id: usersTable.id, role: usersTable.role })
        .from(usersTable)
        .where(
          targetRole === "all"
            ? undefined
            : eq(usersTable.role, targetRole === "admin" ? "admin" : "user")
        );

      if (allUsers.length === 0) {
        logger.info({ jobId: job.id }, "No users to broadcast to");
        return;
      }

      const rows = allUsers.map((u) => ({ userId: u.id, title, message, type }));

      const CHUNK = 500;
      for (let i = 0; i < rows.length; i += CHUNK) {
        await db.insert(notificationsTable).values(rows.slice(i, i + CHUNK));
      }

      logger.info({ jobId: job.id, count: rows.length, targetRole }, "Broadcast job completed");
    },
    {
      connection: getRedisConnectionOptions(),
      concurrency: 2,
    }
  );

  worker.on("completed", (job) => {
    logger.debug({ jobId: job.id, queue: QUEUES.BROADCAST }, "Job completed");
  });

  worker.on("failed", (job, err) => {
    logger.error({ jobId: job?.id, queue: QUEUES.BROADCAST, err }, "Broadcast job failed");
  });

  logger.info({ queue: QUEUES.BROADCAST }, "Worker started");
  return worker;
}

export async function stopBroadcastWorker(): Promise<void> {
  if (worker) {
    await worker.close();
    worker = null;
    logger.info({ queue: QUEUES.BROADCAST }, "Worker stopped");
  }
}
