/**
 * RabbitMQ Provider — FUTURE HIGH-SCALE ADAPTER
 *
 * Activate when:
 *   - You need complex routing (topic/fanout/direct exchanges)
 *   - You need durable queues with message persistence across restarts
 *   - You need cross-language consumers (Python, Go, etc.)
 *   - Volume > ~10k msg/s per queue
 *
 * Install when ready:
 *   pnpm --filter @workspace/api-server add amqplib @types/amqplib
 *
 * Config env var: RABBITMQ_URL=amqp://user:pass@host:5672/vhost
 *
 * Swap in by setting QUEUE_PROVIDER=rabbitmq in your env, then implement
 * the IQueueProvider interface below using amqplib / amqp-connection-manager.
 */

import type { IQueueProvider, JobOptions, QueueStats, JobInfo } from "../interface.js";
import type { QueueName, JobDataMap } from "../jobs.js";

export class RabbitMQProvider implements IQueueProvider {
  readonly name = "RabbitMQ (AMQP)";
  readonly isConnected = false;

  async enqueue<Q extends QueueName>(
    _queue: Q,
    _jobName: string,
    _data: JobDataMap[Q],
    _opts?: JobOptions
  ): Promise<string> {
    throw new Error("RabbitMQProvider: not yet implemented. Set QUEUE_PROVIDER=bullmq.");
  }

  async getQueueStats(_queue: QueueName): Promise<QueueStats> {
    throw new Error("RabbitMQProvider: not yet implemented.");
  }

  async getAllQueueStats(): Promise<QueueStats[]> {
    throw new Error("RabbitMQProvider: not yet implemented.");
  }

  async getFailedJobs(_queue: QueueName): Promise<JobInfo[]> {
    throw new Error("RabbitMQProvider: not yet implemented.");
  }

  async retryJob(_queue: QueueName, _jobId: string): Promise<void> {
    throw new Error("RabbitMQProvider: not yet implemented.");
  }

  async cleanQueue(_queue: QueueName): Promise<void> {
    throw new Error("RabbitMQProvider: not yet implemented.");
  }

  async close(): Promise<void> {}
}

/*
 * ── Reference Implementation Sketch ──────────────────────────────────────────
 *
 * import amqp from "amqplib";
 *
 * export class RabbitMQProvider implements IQueueProvider {
 *   private conn?: amqp.Connection;
 *   private channel?: amqp.Channel;
 *
 *   async connect() {
 *     this.conn = await amqp.connect(process.env.RABBITMQ_URL!);
 *     this.channel = await this.conn.createChannel();
 *     for (const q of ALL_QUEUES) {
 *       await this.channel.assertQueue(q, { durable: true });
 *     }
 *   }
 *
 *   async enqueue(queue, jobName, data, opts?) {
 *     const payload = Buffer.from(JSON.stringify({ jobName, data, opts }));
 *     this.channel!.sendToQueue(queue, payload, { persistent: true });
 *     return crypto.randomUUID();
 *   }
 *
 *   // ... getQueueStats via RabbitMQ Management HTTP API
 *   // GET http://localhost:15672/api/queues/%2F/<name>
 * }
 */
