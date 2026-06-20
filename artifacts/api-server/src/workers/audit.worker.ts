import { Worker } from "bullmq";
import { db } from "@workspace/db";
import { auditLogsTable } from "@workspace/db/schema";
import { getRedisConnectionOptions } from "../lib/queue/redis.js";
import { QUEUES } from "../lib/queue/jobs.js";
import type { AuditJobData } from "../lib/queue/jobs.js";
import { logger } from "../lib/logger.js";

let worker: Worker | null = null;

export function startAuditWorker(): Worker {
  if (worker) return worker;

  worker = new Worker<AuditJobData>(
    QUEUES.AUDIT,
    async (job) => {
      const { userId, action, entity, entityId, ip, metadata } = job.data;
      logger.debug({ jobId: job.id, userId, action, entity }, "Processing audit job");

      await db.insert(auditLogsTable).values({
        userId,
        action,
        resource: entity,
        resourceId: entityId ?? null,
        ipAddress: ip ?? null,
        details: metadata ?? null,
      });

      logger.debug({ jobId: job.id }, "Audit job completed");
    },
    {
      connection: getRedisConnectionOptions(),
      concurrency: 20,
    }
  );

  worker.on("completed", (job) => {
    logger.debug({ jobId: job.id, queue: QUEUES.AUDIT }, "Job completed");
  });

  worker.on("failed", (job, err) => {
    logger.error({ jobId: job?.id, queue: QUEUES.AUDIT, err }, "Audit job failed");
  });

  logger.info({ queue: QUEUES.AUDIT }, "Worker started");
  return worker;
}

export async function stopAuditWorker(): Promise<void> {
  if (worker) {
    await worker.close();
    worker = null;
    logger.info({ queue: QUEUES.AUDIT }, "Worker stopped");
  }
}
