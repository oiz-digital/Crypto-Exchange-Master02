import { BullMQProvider } from "./providers/bullmq.js";
import { RabbitMQProvider } from "./providers/rabbitmq.js";
import { KafkaProvider } from "./providers/kafka.js";
import type { IQueueProvider } from "./interface.js";
import { logger } from "../logger.js";

export type { IQueueProvider } from "./interface.js";
export type { QueueStats, JobInfo, JobOptions } from "./interface.js";
export * from "./jobs.js";

let _provider: IQueueProvider | null = null;

function createProvider(): IQueueProvider {
  const name = (process.env["QUEUE_PROVIDER"] ?? "bullmq").toLowerCase();
  switch (name) {
    case "rabbitmq":
      logger.info("Queue provider: RabbitMQ (stub — not yet implemented)");
      return new RabbitMQProvider();
    case "kafka":
      logger.info("Queue provider: Kafka (stub — not yet implemented)");
      return new KafkaProvider();
    case "bullmq":
    default:
      logger.info("Queue provider: BullMQ/Redis");
      return new BullMQProvider();
  }
}

export async function initQueue(): Promise<IQueueProvider> {
  if (_provider) return _provider;
  const provider = createProvider();
  if (provider instanceof BullMQProvider) {
    await provider.connect();
  }
  _provider = provider;
  return _provider;
}

export function getQueue(): IQueueProvider {
  if (!_provider) {
    throw new Error("Queue not initialized. Call initQueue() first.");
  }
  return _provider;
}

export async function closeQueue(): Promise<void> {
  if (_provider) {
    await _provider.close();
    _provider = null;
  }
}
