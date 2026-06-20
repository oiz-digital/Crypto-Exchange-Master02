// ============================================================
// Trade Worker — persist executed trades + update wallet balances
// ============================================================
import { Worker } from "bullmq";
import { db } from "@workspace/db";
import { tradesTable, walletsTable } from "@workspace/db";
import { and, eq, sql } from "drizzle-orm";
import { getRedisConnectionOptions } from "../lib/queue/redis.js";
import { logger } from "../lib/logger.js";
import { QUEUES, type TradeJobData } from "../lib/queue/jobs.js";

let worker: Worker | null = null;

/** Extract base and quote from a symbol like "BTCUSDT" → ["BTC", "USDT"] */
function parseSymbol(symbol: string): { base: string; quote: string } | null {
  const quoteAssets = ["USDT", "BUSD", "BTC", "ETH", "BNB", "USD", "INR"];
  for (const q of quoteAssets) {
    if (symbol.endsWith(q) && symbol.length > q.length) {
      return { base: symbol.slice(0, -q.length), quote: q };
    }
  }
  return null;
}

async function updateWallet(
  userId: string,
  symbol: string,
  delta: number, // positive = credit, negative = debit
): Promise<void> {
  // Upsert wallet row, then apply delta
  await db
    .insert(walletsTable)
    .values({
      userId,
      symbol,
      walletType: "spot",
      balance: Math.max(0, delta),
      lockedBalance: 0,
      isActive: true,
      updatedAt: new Date(),
    })
    .onConflictDoUpdate({
      target: [walletsTable.userId, walletsTable.symbol, walletsTable.walletType],
      set: {
        balance: sql`GREATEST(0, ${walletsTable.balance} + ${delta})`,
        updatedAt: new Date(),
      },
    });
}

export function startTradeWorker(): void {
  worker = new Worker<TradeJobData>(
    QUEUES.TRADE,
    async (job) => {
      const { trade } = job.data;

      try {
        // 1. Persist trade record (idempotent via ON CONFLICT DO NOTHING)
        await db
          .insert(tradesTable)
          .values({
            id: trade.id,
            symbol: trade.symbol,
            price: trade.price,
            quantity: trade.quantity,
            quoteQuantity: trade.quoteQuantity,
            buyOrderId: trade.buyOrderId,
            sellOrderId: trade.sellOrderId,
            buyUserId: trade.buyUserId,
            sellUserId: trade.sellUserId,
            takerSide: trade.takerSide,
            createdAt: new Date(trade.createdAt),
          })
          .onConflictDoNothing();

        // 2. Update wallet balances
        const parsed = parseSymbol(trade.symbol);
        if (parsed) {
          const { base, quote } = parsed;
          const fee = job.data.buyerFee ?? 0;

          // Buyer: receives base asset, spent quote (already locked — simplify: just credit base)
          await updateWallet(trade.buyUserId, base, trade.quantity - fee);
          // Seller: receives quote asset, spent base
          const sellerFee = job.data.sellerFee ?? 0;
          await updateWallet(trade.sellUserId, quote, trade.quoteQuantity - sellerFee);
        }

        logger.debug({ tradeId: trade.id }, "Trade persisted");
      } catch (err) {
        logger.error({ err, tradeId: trade.id }, "Failed to persist trade");
        throw err;
      }
    },
    {
      connection: getRedisConnectionOptions(),
      concurrency: 10,
      removeOnComplete: { count: 500 },
      removeOnFail: { count: 200 },
    },
  );

  worker.on("failed", (job, err) => {
    logger.error({ err, jobId: job?.id }, "Trade worker job failed");
  });

  logger.info({ queue: QUEUES.TRADE }, "Worker started");
}

export async function stopTradeWorker(): Promise<void> {
  await worker?.close();
  worker = null;
}
