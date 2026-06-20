import { Queue } from "bullmq";
import type { IQueueProvider, JobOptions, QueueStats, JobInfo } from "../interface.js";
import type { QueueName, JobDataMap } from "../jobs.js";
import { QUEUES } from "../jobs.js";
import { getRedisConnectionOptions } from "../redis.js";
import { logger } from "../../logger.js";

const ALL_QUEUES = Object.values(QUEUES) as QueueName[];

export class BullMQProvider implements IQueueProvider {
  readonly name = "BullMQ (Redis)";
  private queues = new Map<QueueName, Queue>();
  private _connected = false;

  get isConnected() {
    return this._connected;
  }

  async connect(): Promise<void> {
    const connection = getRedisConnectionOptions();

    for (const name of ALL_QUEUES) {
      const q = new Queue(name, {
        connection,
        defaultJobOptions: {
          attempts: 3,
          backoff: { type: "exponential", delay: 1000 },
          removeOnComplete: 100,
          removeOnFail: 200,
        },
      });

      q.on("error", (err) => {
        logger.error({ queue: name, err }, "Queue error");
      });

      this.queues.set(name, q);
      logger.info({ queue: name }, "BullMQ queue initialized");
    }

    this._connected = true;
    logger.info({ provider: this.name }, "Queue provider connected");
  }

  private getQueue(name: QueueName): Queue {
    const q = this.queues.get(name);
    if (!q) throw new Error(`Queue "${name}" not registered`);
    return q;
  }

  async enqueue<Q extends QueueName>(
    queue: Q,
    jobName: string,
    data: JobDataMap[Q],
    opts?: JobOptions
  ): Promise<string> {
    if (!this._connected) {
      logger.warn({ queue, jobName }, "Queue not connected — job dropped");
      return "";
    }
    const q = this.getQueue(queue);
    const job = await q.add(jobName, data, {
      delay: opts?.delay,
      attempts: opts?.attempts,
      backoff: opts?.backoff,
      priority: opts?.priority,
      removeOnComplete: opts?.removeOnComplete,
      removeOnFail: opts?.removeOnFail,
    });
    logger.debug({ queue, jobName, jobId: job.id }, "Job enqueued");
    return job.id ?? "";
  }

  async getQueueStats(name: QueueName): Promise<QueueStats> {
    const q = this.getQueue(name);
    const [waiting, active, completed, failed, delayed] = await Promise.all([
      q.getWaitingCount(),
      q.getActiveCount(),
      q.getCompletedCount(),
      q.getFailedCount(),
      q.getDelayedCount(),
    ]);
    return { name, waiting, active, completed, failed, delayed };
  }

  async getAllQueueStats(): Promise<QueueStats[]> {
    return Promise.all(ALL_QUEUES.map((name) => this.getQueueStats(name)));
  }

  async getFailedJobs(name: QueueName, limit = 10): Promise<JobInfo[]> {
    const q = this.getQueue(name);
    const jobs = await q.getFailed(0, limit - 1);
    return jobs.map((j) => ({
      id: j.id ?? "",
      name: j.name,
      data: j.data,
      status: "failed" as const,
      attemptsMade: j.attemptsMade,
      timestamp: j.timestamp,
      failedReason: j.failedReason,
    }));
  }

  async retryJob(name: QueueName, jobId: string): Promise<void> {
    const q = this.getQueue(name);
    const job = await q.getJob(jobId);
    if (!job) throw new Error(`Job ${jobId} not found in queue ${name}`);
    await job.retry("failed");
  }

  async cleanQueue(name: QueueName, grace = 0): Promise<void> {
    const q = this.getQueue(name);
    await Promise.all([
      q.clean(grace, 100, "completed"),
      q.clean(grace, 100, "failed"),
    ]);
    logger.info({ queue: name }, "Queue cleaned");
  }

  async close(): Promise<void> {
    await Promise.all([...this.queues.values()].map((q) => q.close()));
    this._connected = false;
    logger.info({ provider: this.name }, "Queue provider closed");
  }
}
