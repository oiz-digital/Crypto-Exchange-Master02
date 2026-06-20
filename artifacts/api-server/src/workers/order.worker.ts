// ============================================================
// Order Worker — persist order state changes to PostgreSQL
// ============================================================
import { Worker } from "bullmq";
import { db } from "@workspace/db";
import { ordersTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { getRedisConnectionOptions } from "../lib/queue/redis.js";
import { logger } from "../lib/logger.js";
import { QUEUES, type OrderJobData } from "../lib/queue/jobs.js";

let worker: Worker | null = null;

export function startOrderWorker(): void {
  worker = new Worker<OrderJobData>(
    QUEUES.ORDER,
    async (job) => {
      const { eventType, order } = job.data;

      try {
        if (eventType === "ORDER_OPENED" || eventType === "ORDER_PLACED") {
          // Upsert — may already exist if a previous partial was inserted
          await db
            .insert(ordersTable)
            .values({
              id: order.id,
              clientOrderId: order.clientOrderId,
              userId: order.userId,
              symbol: order.symbol,
              side: order.side,
              type: order.type,
              status: order.status,
              timeInForce: order.timeInForce,
              price: order.price,
              quantity: order.quantity,
              filledQuantity: order.filledQuantity,
              remainingQuantity: order.remainingQuantity,
              feeRate: order.feeRate,
              rejectReason: order.rejectReason,
              createdAt: new Date(order.createdAt),
              updatedAt: new Date(order.updatedAt),
            })
            .onConflictDoUpdate({
              target: ordersTable.id,
              set: {
                status: order.status,
                filledQuantity: order.filledQuantity,
                remainingQuantity: order.remainingQuantity,
                updatedAt: new Date(order.updatedAt),
              },
            });
        } else {
          // UPDATE existing order
          const updateFields: Partial<typeof ordersTable.$inferInsert> = {
            status: order.status,
            filledQuantity: order.filledQuantity,
            remainingQuantity: order.remainingQuantity,
            updatedAt: new Date(order.updatedAt),
          };

          if (eventType === "ORDER_FILLED") {
            updateFields.filledAt = new Date(order.updatedAt);
          }
          if (eventType === "ORDER_CANCELLED") {
            updateFields.cancelledAt = new Date(order.updatedAt);
          }
          if (eventType === "ORDER_REJECTED" && order.rejectReason) {
            updateFields.rejectReason = order.rejectReason;
          }

          await db
            .insert(ordersTable)
            .values({
              id: order.id,
              clientOrderId: order.clientOrderId,
              userId: order.userId,
              symbol: order.symbol,
              side: order.side,
              type: order.type,
              status: order.status,
              timeInForce: order.timeInForce,
              price: order.price,
              quantity: order.quantity,
              filledQuantity: order.filledQuantity,
              remainingQuantity: order.remainingQuantity,
              feeRate: order.feeRate,
              rejectReason: order.rejectReason,
              createdAt: new Date(order.createdAt),
              updatedAt: new Date(order.updatedAt),
              filledAt: eventType === "ORDER_FILLED" ? new Date(order.updatedAt) : undefined,
              cancelledAt: eventType === "ORDER_CANCELLED" ? new Date(order.updatedAt) : undefined,
            })
            .onConflictDoUpdate({
              target: ordersTable.id,
              set: updateFields,
            });
        }

        logger.debug({ orderId: order.id, eventType }, "Order persisted");
      } catch (err) {
        logger.error({ err, orderId: order.id, eventType }, "Failed to persist order");
        throw err; // BullMQ will retry
      }
    },
    {
      connection: getRedisConnectionOptions(),
      concurrency: 20,
      removeOnComplete: { count: 500 },
      removeOnFail: { count: 200 },
    },
  );

  worker.on("failed", (job, err) => {
    logger.error({ err, jobId: job?.id }, "Order worker job failed");
  });

  logger.info({ queue: QUEUES.ORDER }, "Worker started");
}

export async function stopOrderWorker(): Promise<void> {
  await worker?.close();
  worker = null;
}
