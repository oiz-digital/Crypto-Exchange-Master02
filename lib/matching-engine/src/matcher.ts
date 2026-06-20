// ============================================================
// Zebvix Matching Engine — Price-Time Priority Matcher
// ============================================================
//
// Supports:
//   - LIMIT orders (price-time priority FIFO)
//   - MARKET orders (match at any price until filled)
//   - GTC: stays in book until filled or cancelled
//   - IOC: fill what can be filled immediately, cancel remainder
//   - FOK: fill all or reject entirely
//   - Partial fills, full fills
//   - Order cancellation and modification (cancel + re-insert)

import { randomUUID } from "node:crypto";
import type {
  Order,
  Trade,
  Fill,
  EngineEvent,
  PlaceOrderRequest,
  ModifyOrderRequest,
  OrderBookUpdate,
} from "./types.js";
import { OrderBook } from "./order-book.js";
import { computeChecksum } from "./checksum.js";

export class MatchingEngine {
  private books = new Map<string, OrderBook>();

  // ── Book management ───────────────────────────────────────

  getBook(symbol: string): OrderBook {
    let book = this.books.get(symbol);
    if (!book) {
      book = new OrderBook(symbol);
      this.books.set(symbol, book);
    }
    return book;
  }

  listSymbols(): string[] {
    return [...this.books.keys()];
  }

  // ── Place order ───────────────────────────────────────────

  place(req: PlaceOrderRequest): EngineEvent[] {
    const events: EngineEvent[] = [];
    const now = new Date();

    const order: Order = {
      id: req.id,
      clientOrderId: req.clientOrderId,
      userId: req.userId,
      symbol: req.symbol,
      side: req.side,
      type: req.type,
      price: req.price,
      quantity: req.quantity,
      filledQuantity: 0,
      remainingQuantity: req.quantity,
      status: "pending",
      timeInForce: req.timeInForce ?? "GTC",
      feeRate: req.feeRate ?? 0.001,
      createdAt: now,
      updatedAt: now,
    };

    // Validation
    if (req.type === "limit" && (req.price === undefined || req.price <= 0)) {
      order.status = "rejected";
      events.push({ type: "ORDER_REJECTED", order, reason: "Limit order requires a positive price" });
      return events;
    }
    if (req.quantity <= 0) {
      order.status = "rejected";
      events.push({ type: "ORDER_REJECTED", order, reason: "Quantity must be positive" });
      return events;
    }

    const book = this.getBook(req.symbol);
    const changedBids = new Set<number>();
    const changedAsks = new Set<number>();

    // FOK: check if fully fillable before doing anything
    if (order.timeInForce === "FOK") {
      const canFill = this.checkFillable(book, order);
      if (!canFill) {
        order.status = "rejected";
        events.push({ type: "ORDER_REJECTED", order, reason: "FOK order cannot be fully filled immediately" });
        return events;
      }
    }

    // Try matching
    this.matchOrder(book, order, events, changedBids, changedAsks);

    // After matching: if order not fully filled
    if (order.remainingQuantity > 0) {
      if (order.timeInForce === "IOC" || order.timeInForce === "FOK") {
        // Cancel remainder
        order.status = "cancelled";
        order.updatedAt = new Date();
        events.push({ type: "ORDER_CANCELLED", order });
      } else if (order.type === "market") {
        // Market orders cannot rest in the book
        order.status = order.filledQuantity > 0 ? "partial" : "rejected";
        order.updatedAt = new Date();
        if (order.filledQuantity > 0) {
          events.push({ type: "ORDER_CANCELLED", order });
        } else {
          events.push({ type: "ORDER_REJECTED", order, reason: "No liquidity available" });
        }
      } else {
        // GTC limit: add to book
        order.status = order.filledQuantity > 0 ? "partial" : "open";
        order.updatedAt = new Date();
        book.addOrder(order);
        events.push({ type: "ORDER_OPENED", order });
        if (order.side === "buy") changedBids.add(order.price!);
        else changedAsks.add(order.price!);
      }
    }

    // Emit order book update
    const update = this.buildUpdate(book, changedBids, changedAsks);
    if (update.bids.length > 0 || update.asks.length > 0) {
      events.push({ type: "ORDERBOOK_UPDATED", update });
    }

    return events;
  }

  // ── Cancel order ──────────────────────────────────────────

  cancel(symbol: string, orderId: string, userId?: string): EngineEvent[] {
    const events: EngineEvent[] = [];
    const book = this.getBook(symbol);

    const order = book.removeOrder(orderId);
    if (!order) return events; // already filled or not in book

    // Optional owner check
    if (userId && order.userId !== userId) return events;

    order.status = "cancelled";
    order.updatedAt = new Date();
    events.push({ type: "ORDER_CANCELLED", order });

    const changedBids = new Set<number>();
    const changedAsks = new Set<number>();
    if (order.side === "buy") changedBids.add(order.price!);
    else changedAsks.add(order.price!);

    const update = this.buildUpdate(book, changedBids, changedAsks);
    if (update.bids.length > 0 || update.asks.length > 0) {
      events.push({ type: "ORDERBOOK_UPDATED", update });
    }

    return events;
  }

  // ── Modify order (cancel + re-insert) ────────────────────

  modify(req: ModifyOrderRequest): EngineEvent[] {
    const book = this.getBook(req.symbol);
    const existing = book.getOrder(req.orderId);
    if (!existing) return [];
    if (req.userId && existing.userId !== req.userId) return [];
    if (existing.type === "market") return [];

    // Cancel and re-place with updated fields
    const cancelEvents = this.cancel(req.symbol, req.orderId, req.userId);

    const newQty = req.newQuantity ?? existing.quantity;
    if (newQty < existing.filledQuantity) return cancelEvents; // can't reduce below filled

    const placeEvents = this.place({
      id: existing.id,
      clientOrderId: existing.clientOrderId,
      userId: existing.userId,
      symbol: existing.symbol,
      side: existing.side,
      type: existing.type,
      price: req.newPrice ?? existing.price,
      quantity: newQty,
      timeInForce: existing.timeInForce,
      feeRate: existing.feeRate,
    });

    return [...cancelEvents, ...placeEvents];
  }

  // ── Internal: Matching loop ───────────────────────────────

  private matchOrder(
    book: OrderBook,
    taker: Order,
    events: EngineEvent[],
    changedBids: Set<number>,
    changedAsks: Set<number>,
  ): void {
    const isBuy = taker.side === "buy";
    const makerSide = isBuy ? "sell" : "buy";

    while (taker.remainingQuantity > 0) {
      const bestMakerPrice = isBuy ? book.bestAskPrice() : book.bestBidPrice();
      if (bestMakerPrice === undefined) break;

      // Price check for limit orders
      if (taker.type === "limit" && taker.price !== undefined) {
        if (isBuy && bestMakerPrice > taker.price) break;
        if (!isBuy && bestMakerPrice < taker.price) break;
      }

      // Peek at maker
      const makerMap = isBuy ? (book as any).asks : (book as any).bids;
      const makerQueue: Order[] | undefined = makerMap.get(bestMakerPrice);
      if (!makerQueue || makerQueue.length === 0) break;

      const maker = makerQueue[0]!;
      const tradePrice = bestMakerPrice; // maker's price is execution price
      const fillQty = Math.min(taker.remainingQuantity, maker.remainingQuantity);
      const quoteQty = +(tradePrice * fillQty).toFixed(10);

      const tradeId = randomUUID();
      const now = new Date();

      const trade: Trade = {
        id: tradeId,
        symbol: taker.symbol,
        price: tradePrice,
        quantity: fillQty,
        quoteQuantity: quoteQty,
        buyOrderId: isBuy ? taker.id : maker.id,
        sellOrderId: isBuy ? maker.id : taker.id,
        buyUserId: isBuy ? taker.userId : maker.userId,
        sellUserId: isBuy ? maker.userId : taker.userId,
        takerSide: taker.side,
        createdAt: now,
      };

      const takerFill: Fill = {
        tradeId,
        orderId: taker.id,
        counterOrderId: maker.id,
        price: tradePrice,
        quantity: fillQty,
        quoteQuantity: quoteQty,
        side: taker.side,
        isMaker: false,
        fee: +(fillQty * (taker.feeRate ?? 0.001)).toFixed(10),
      };

      const makerFill: Fill = {
        tradeId,
        orderId: maker.id,
        counterOrderId: taker.id,
        price: tradePrice,
        quantity: fillQty,
        quoteQuantity: quoteQty,
        side: maker.side,
        isMaker: true,
        fee: +(fillQty * (maker.feeRate ?? 0.001)).toFixed(10),
      };

      // Update taker
      taker.filledQuantity += fillQty;
      taker.remainingQuantity -= fillQty;
      taker.updatedAt = now;

      // Update maker
      maker.filledQuantity += fillQty;
      maker.remainingQuantity -= fillQty;
      maker.updatedAt = now;

      events.push({ type: "TRADE_EXECUTED", trade });

      if (maker.remainingQuantity === 0) {
        // Fully fill maker — remove from book
        makerQueue.shift();
        (book as any).byId.delete(maker.id);
        book.cleanLevel(makerSide, bestMakerPrice);
        maker.status = "filled";
        events.push({ type: "ORDER_FILLED", order: { ...maker }, fill: makerFill, trade });
      } else {
        // Partial fill maker
        maker.status = "partial";
        events.push({ type: "ORDER_PARTIAL", order: { ...maker }, fill: makerFill, trade });
      }

      // Track changed levels for order book update
      if (isBuy) changedAsks.add(bestMakerPrice);
      else changedBids.add(bestMakerPrice);

      // Update taker status (emitted by caller after loop)
      if (taker.remainingQuantity === 0) {
        taker.status = "filled";
        events.push({ type: "ORDER_FILLED", order: { ...taker }, fill: takerFill, trade });
        break;
      } else {
        taker.status = "partial";
        events.push({ type: "ORDER_PARTIAL", order: { ...taker }, fill: takerFill, trade });
      }
    }
  }

  // ── FOK pre-check ─────────────────────────────────────────

  private checkFillable(book: OrderBook, order: Order): boolean {
    const isBuy = order.side === "buy";
    let needed = order.quantity;

    const iter = isBuy ? book.iterateAsks() : book.iterateBids();
    for (const maker of iter) {
      if (order.type === "limit" && order.price !== undefined) {
        if (isBuy && maker.price! > order.price) break;
        if (!isBuy && maker.price! < order.price) break;
      }
      needed -= maker.remainingQuantity;
      if (needed <= 0) return true;
    }
    return false;
  }

  // ── Build incremental update ──────────────────────────────

  private buildUpdate(
    book: OrderBook,
    changedBids: Set<number>,
    changedAsks: Set<number>,
  ): OrderBookUpdate {
    const allBids = book.getLevels("buy");
    const allAsks = book.getLevels("sell");

    const bidUpdates = [...changedBids].map((price) => {
      const level = allBids.find((b) => b.price === price);
      return level ?? { price, quantity: 0, orderCount: 0 };
    });

    const askUpdates = [...changedAsks].map((price) => {
      const level = allAsks.find((a) => a.price === price);
      return level ?? { price, quantity: 0, orderCount: 0 };
    });

    return {
      symbol: book.symbol,
      sequence: book.sequence,
      checksum: computeChecksum(allBids, allAsks),
      bids: bidUpdates,
      asks: askUpdates,
      timestamp: Date.now(),
    };
  }
}
