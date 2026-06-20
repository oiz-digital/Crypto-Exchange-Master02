import { Worker } from "bullmq";
import { db } from "@workspace/db";
import { notificationsTable } from "@workspace/db/schema";
import { getRedisConnectionOptions } from "../lib/queue/redis.js";
import { QUEUES } from "../lib/queue/jobs.js";
import type { NotificationJobData } from "../lib/queue/jobs.js";
import { logger } from "../lib/logger.js";

let worker: Worker | null = null;

export function startNotificationWorker(): Worker {
  if (worker) return worker;

  worker = new Worker<NotificationJobData>(
    QUEUES.NOTIFICATION,
    async (job) => {
      const { userId, title, message, type } = job.data;
      logger.info({ jobId: job.id, userId, title }, "Processing notification job");

      await db.insert(notificationsTable).values({ userId, title, message, type });

      logger.info({ jobId: job.id, userId }, "Notification job completed");
    },
    {
      connection: getRedisConnectionOptions(),
      concurrency: 10,
    }
  );

  worker.on("completed", (job) => {
    logger.debug({ jobId: job.id, queue: QUEUES.NOTIFICATION }, "Job completed");
  });

  worker.on("failed", (job, err) => {
    logger.error({ jobId: job?.id, queue: QUEUES.NOTIFICATION, err }, "Job failed");
  });

  logger.info({ queue: QUEUES.NOTIFICATION }, "Worker started");
  return worker;
}

export async function stopNotificationWorker(): Promise<void> {
  if (worker) {
    await worker.close();
    worker = null;
    logger.info({ queue: QUEUES.NOTIFICATION }, "Worker stopped");
  }
}
