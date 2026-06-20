// ============================================================
// EngineService — singleton managing MatchingEngine + event dispatch
// ============================================================
// Responsibilities:
//   1. Hold a MatchingEngine instance (one order book per symbol)
//   2. Process place/cancel/modify requests synchronously (in-memory)
//   3. Emit engine events via Node.js EventEmitter → WsGateway listens
//   4. Dispatch persistence jobs via BullMQ (async, non-blocking)
//   5. Publish events to Redis Pub/Sub for future multi-process scaling

import { EventEmitter } from "node:events";
import { randomUUID } from "node:crypto";
import { MatchingEngine } from "@workspace/matching-engine";
import type {
  EngineEvent,
  PlaceOrderRequest,
  ModifyOrderRequest,
  OrderBookSnapshot,
  Order as EngineOrder,
} from "@workspace/matching-engine";
import { getQueue, QUEUES } from "../lib/queue/index.js";
import { logger } from "../lib/logger.js";

// ── Types ─────────────────────────────────────────────────────────────────────

export interface PlaceOrderInput {
  clientOrderId?: string;
  userId: string;
  symbol: string;
  side: "buy" | "sell";
  type: "limit" | "market";
  price?: number;
  quantity: number;
  timeInForce?: "GTC" | "IOC" | "FOK";
}

// ── EngineService ─────────────────────────────────────────────────────────────

class EngineServiceClass extends EventEmitter {
  private engine = new MatchingEngine();
  private initialized = false;

  init(): void {
    if (this.initialized) return;
    this.initialized = true;
    logger.info("MatchingEngine initialized");
  }

  // ── Order placement ────────────────────────────────────────────────────────

  placeOrder(input: PlaceOrderInput): {
    orderId: string;
    events: EngineEvent[];
  } {
    const orderId = randomUUID();
    const req: PlaceOrderRequest = {
      id: orderId,
      clientOrderId: input.clientOrderId,
      userId: input.userId,
      symbol: input.symbol.toUpperCase(),
      side: input.side,
      type: input.type,
      price: input.price,
      quantity: input.quantity,
      timeInForce: input.timeInForce ?? "GTC",
      feeRate: 0.001,
    };

    const events = this.engine.place(req);
    this.dispatchEvents(events);
    return { orderId, events };
  }

  // ── Cancel ─────────────────────────────────────────────────────────────────

  cancelOrder(symbol: string, orderId: string, userId: string): EngineEvent[] {
    const events = this.engine.cancel(symbol.toUpperCase(), orderId, userId);
    this.dispatchEvents(events);
    return events;
  }

  // ── Modify ─────────────────────────────────────────────────────────────────

  modifyOrder(req: ModifyOrderRequest): EngineEvent[] {
    const events = this.engine.modify(req);
    this.dispatchEvents(events);
    return events;
  }

  // ── Order book queries ─────────────────────────────────────────────────────

  getSnapshot(symbol: string, depth = 50): OrderBookSnapshot {
    return this.engine.getBook(symbol.toUpperCase()).getSnapshot(depth);
  }

  getOrder(symbol: string, orderId: string): EngineOrder | undefined {
    return this.engine.getBook(symbol.toUpperCase()).getOrder(orderId);
  }

  listSymbols(): string[] {
    return this.engine.listSymbols();
  }

  // ── Event dispatch ────────────────────────────────────────────────────────

  private dispatchEvents(events: EngineEvent[]): void {
    for (const event of events) {
      // 1. Broadcast to WsGateway (same process, zero-copy)
      this.emit("engine:event", event);

      // 2. Persist asynchronously via BullMQ
      this.persistAsync(event).catch((err) => {
        logger.error({ err, eventType: event.type }, "Failed to enqueue persistence job");
      });
    }
  }

  private async persistAsync(event: EngineEvent): Promise<void> {
    const q = getQueue();

    if (
      event.type === "ORDER_OPENED" ||
      event.type === "ORDER_PARTIAL" ||
      event.type === "ORDER_FILLED" ||
      event.type === "ORDER_CANCELLED" ||
      event.type === "ORDER_REJECTED"
    ) {
      const order = event.order;
      await q.enqueue(QUEUES.ORDER, event.type, {
        eventType: event.type as any,
        order: {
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
          feeRate: order.feeRate ?? 0.001,
          rejectReason: event.type === "ORDER_REJECTED" ? (event as any).reason : undefined,
          createdAt: order.createdAt.toISOString(),
          updatedAt: order.updatedAt.toISOString(),
        },
      });
    }

    if (event.type === "TRADE_EXECUTED") {
      const trade = event.trade;
      await q.enqueue(QUEUES.TRADE, "TRADE_EXECUTED", {
        trade: {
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
          createdAt: trade.createdAt.toISOString(),
        },
      });
    }
  }
}

export const EngineService = new EngineServiceClass();
