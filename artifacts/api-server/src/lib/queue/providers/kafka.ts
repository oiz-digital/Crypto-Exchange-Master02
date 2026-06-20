/**
 * Kafka Provider — FUTURE ULTRA-HIGH-SCALE ADAPTER
 *
 * Activate when:
 *   - You need event streaming / replay (audit trails, analytics)
 *   - You need fan-out to many consumer groups simultaneously
 *   - Volume > ~100k msg/s
 *   - You need exactly-once or at-least-once with full offset control
 *
 * Install when ready:
 *   pnpm --filter @workspace/api-server add kafkajs
 *
 * Config env vars:
 *   KAFKA_BROKERS=broker1:9092,broker2:9092
 *   KAFKA_CLIENT_ID=zebvix-api
 *   KAFKA_GROUP_ID=zebvix-workers
 *
 * Swap in by setting QUEUE_PROVIDER=kafka in your env, then implement
 * the IQueueProvider interface below using kafkajs.
 */

import type { IQueueProvider, JobOptions, QueueStats, JobInfo } from "../interface.js";
import type { QueueName, JobDataMap } from "../jobs.js";

export class KafkaProvider implements IQueueProvider {
  readonly name = "Kafka (KafkaJS)";
  readonly isConnected = false;

  async enqueue<Q extends QueueName>(
    _queue: Q,
    _jobName: string,
    _data: JobDataMap[Q],
    _opts?: JobOptions
  ): Promise<string> {
    throw new Error("KafkaProvider: not yet implemented. Set QUEUE_PROVIDER=bullmq.");
  }

  async getQueueStats(_queue: QueueName): Promise<QueueStats> {
    throw new Error("KafkaProvider: not yet implemented.");
  }

  async getAllQueueStats(): Promise<QueueStats[]> {
    throw new Error("KafkaProvider: not yet implemented.");
  }

  async getFailedJobs(_queue: QueueName): Promise<JobInfo[]> {
    throw new Error("KafkaProvider: not yet implemented.");
  }

  async retryJob(_queue: QueueName, _jobId: string): Promise<void> {
    throw new Error("KafkaProvider: not yet implemented.");
  }

  async cleanQueue(_queue: QueueName): Promise<void> {
    throw new Error("KafkaProvider: not yet implemented.");
  }

  async close(): Promise<void> {}
}

/*
 * ── Reference Implementation Sketch ──────────────────────────────────────────
 *
 * import { Kafka } from "kafkajs";
 *
 * export class KafkaProvider implements IQueueProvider {
 *   private kafka = new Kafka({
 *     clientId: process.env.KAFKA_CLIENT_ID ?? "zebvix-api",
 *     brokers: (process.env.KAFKA_BROKERS ?? "localhost:9092").split(","),
 *   });
 *   private producer = this.kafka.producer();
 *
 *   async connect() {
 *     await this.producer.connect();
 *   }
 *
 *   async enqueue(queue, jobName, data) {
 *     const key = crypto.randomUUID();
 *     await this.producer.send({
 *       topic: queue,
 *       messages: [{ key, value: JSON.stringify({ jobName, data }) }],
 *     });
 *     return key;
 *   }
 *
 *   // Note: Kafka has no native "getQueueStats" — use kafka-lag-exporter
 *   // or Kafka Admin API for consumer group lag metrics.
 * }
 */
