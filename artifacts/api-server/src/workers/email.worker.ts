import { Worker } from "bullmq";
import { getRedisConnectionOptions } from "../lib/queue/redis.js";
import { QUEUES } from "../lib/queue/jobs.js";
import type { EmailJobData } from "../lib/queue/jobs.js";
import { logger } from "../lib/logger.js";

/**
 * Email Worker
 *
 * Currently logs the email payload — wire up a real provider when ready:
 *   - Resend:     pnpm add resend          → RESEND_API_KEY env
 *   - SendGrid:   pnpm add @sendgrid/mail  → SENDGRID_API_KEY env
 *   - Nodemailer: pnpm add nodemailer     → SMTP_* env vars
 */

let worker: Worker | null = null;

async function sendEmail(data: EmailJobData): Promise<void> {
  // TODO: replace with real provider
  // Example (Resend):
  //   const { Resend } = await import("resend");
  //   const resend = new Resend(process.env.RESEND_API_KEY);
  //   await resend.emails.send({ from: "noreply@zebvix.com", to: data.to, subject: data.subject, html: data.body });
  logger.info(
    { to: data.to, subject: data.subject, template: data.template },
    "Email job processed (no provider configured — log only)"
  );
}

export function startEmailWorker(): Worker {
  if (worker) return worker;

  worker = new Worker<EmailJobData>(
    QUEUES.EMAIL,
    async (job) => {
      logger.info({ jobId: job.id, to: job.data.to }, "Processing email job");
      await sendEmail(job.data);
      logger.info({ jobId: job.id, to: job.data.to }, "Email job completed");
    },
    {
      connection: getRedisConnectionOptions(),
      concurrency: 5,
    }
  );

  worker.on("completed", (job) => {
    logger.debug({ jobId: job.id, queue: QUEUES.EMAIL }, "Job completed");
  });

  worker.on("failed", (job, err) => {
    logger.error({ jobId: job?.id, queue: QUEUES.EMAIL, err }, "Job failed");
  });

  logger.info({ queue: QUEUES.EMAIL }, "Worker started");
  return worker;
}

export async function stopEmailWorker(): Promise<void> {
  if (worker) {
    await worker.close();
    worker = null;
    logger.info({ queue: QUEUES.EMAIL }, "Worker stopped");
  }
}
