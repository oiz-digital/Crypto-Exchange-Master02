// ============================================================
// Zebvix Order Book — In-Memory, Price-Time Priority (FIFO)
// ============================================================
//
// Data structures:
//   bids:      Map<price, Order[]>   — price level → FIFO queue
//   asks:      Map<price, Order[]>   — price level → FIFO queue
//   bidPrices: number[]              — bid prices sorted descending
//   askPrices: number[]              — ask prices sorted ascending
//   byId:      Map<orderId, side>    — fast lookup for cancel/modify
//
// Complexity:
//   add     O(log P) — binary search price insertion
//   remove  O(P + Q) — worst case iterate price levels
//   match   O(F)     — F = number of fills produced
//   where P = distinct price levels, Q = queue depth at level

import type { Order, OrderSide, OrderBookLevel, OrderBookSnapshot } from "./types.js";
import { computeChecksum } from "./checksum.js";

function binarySearchInsert(
  arr: number[],
  val: number,
  comparator: (a: number, b: number) => number,
): void {
  let lo = 0;
  let hi = arr.length;
  while (lo < hi) {
    const mid = (lo + hi) >>> 1;
    if (comparator(arr[mid]!, val) < 0) lo = mid + 1;
    else hi = mid;
  }
  arr.splice(lo, 0, val);
}

/** Descending comparator for bids (highest first) */
const descCmp = (a: number, b: number) => b - a;
/** Ascending comparator for asks (lowest first) */
const ascCmp = (a: number, b: number) => a - b;

export class OrderBook {
  readonly symbol: string;
  private bids = new Map<number, Order[]>();
  private asks = new Map<number, Order[]>();
  private bidPrices: number[] = [];
  private askPrices: number[] = [];
  private byId = new Map<string, { side: OrderSide; price: number }>();

  /** Monotonically increasing counter; increments on every state change */
  private _sequence = 0;

  constructor(symbol: string) {
    this.symbol = symbol;
  }

  get sequence(): number {
    return this._sequence;
  }

  private nextSequence(): number {
    return ++this._sequence;
  }

  // ── Insertion ─────────────────────────────────────────────

  addOrder(order: Order): void {
    const { id, side, price } = order;
    if (price === undefined) throw new Error("Cannot add market order to book");

    const map = side === "buy" ? this.bids : this.asks;
    const prices = side === "buy" ? this.bidPrices : this.askPrices;
    const cmp = side === "buy" ? descCmp : ascCmp;

    if (!map.has(price)) {
      map.set(price, []);
      binarySearchInsert(prices, price, cmp);
    }
    map.get(price)!.push(order);
    this.byId.set(id, { side, price });
    this.nextSequence();
  }

  // ── Removal ───────────────────────────────────────────────

  removeOrder(orderId: string): Order | undefined {
    const meta = this.byId.get(orderId);
    if (!meta) return undefined;

    const { side, price } = meta;
    const map = side === "buy" ? this.bids : this.asks;
    const prices = side === "buy" ? this.bidPrices : this.askPrices;

    const queue = map.get(price);
    if (!queue) return undefined;

    const idx = queue.findIndex((o) => o.id === orderId);
    if (idx === -1) return undefined;

    const [removed] = queue.splice(idx, 1);
    this.byId.delete(orderId);

    if (queue.length === 0) {
      map.delete(price);
      const pi = prices.indexOf(price);
      if (pi !== -1) prices.splice(pi, 1);
    }

    this.nextSequence();
    return removed;
  }

  // ── Queries ───────────────────────────────────────────────

  getOrder(orderId: string): Order | undefined {
    const meta = this.byId.get(orderId);
    if (!meta) return undefined;
    const map = meta.side === "buy" ? this.bids : this.asks;
    const queue = map.get(meta.price);
    return queue?.find((o) => o.id === orderId);
  }

  bestBidPrice(): number | undefined {
    return this.bidPrices[0];
  }

  bestAskPrice(): number | undefined {
    return this.askPrices[0];
  }

  /** Iterate bids in price-time priority (highest price first, FIFO within level) */
  *iterateBids(): Generator<Order> {
    for (const price of this.bidPrices) {
      const queue = this.bids.get(price)!;
      for (const order of queue) yield order;
    }
  }

  /** Iterate asks in price-time priority (lowest price first, FIFO within level) */
  *iterateAsks(): Generator<Order> {
    for (const price of this.askPrices) {
      const queue = this.asks.get(price)!;
      for (const order of queue) yield order;
    }
  }

  /** Remove exhausted price level (called after a fill empties it) */
  cleanLevel(side: OrderSide, price: number): void {
    const map = side === "buy" ? this.bids : this.asks;
    const prices = side === "buy" ? this.bidPrices : this.askPrices;
    const queue = map.get(price);
    if (queue && queue.length === 0) {
      map.delete(price);
      const pi = prices.indexOf(price);
      if (pi !== -1) prices.splice(pi, 1);
    }
  }

  /** Remove an order from the front of its price-level queue (used after fills) */
  shiftOrder(side: OrderSide, price: number): Order | undefined {
    const map = side === "buy" ? this.bids : this.asks;
    const queue = map.get(price);
    if (!queue || queue.length === 0) return undefined;
    const order = queue.shift()!;
    this.byId.delete(order.id);
    this.cleanLevel(side, price);
    return order;
  }

  // ── Snapshot / Levels ─────────────────────────────────────

  getLevels(side: OrderSide, depth = 50): OrderBookLevel[] {
    const map = side === "buy" ? this.bids : this.asks;
    const prices = side === "buy" ? this.bidPrices : this.askPrices;
    return prices.slice(0, depth).map((price) => {
      const queue = map.get(price)!;
      const quantity = queue.reduce((s, o) => s + o.remainingQuantity, 0);
      return { price, quantity, orderCount: queue.length };
    });
  }

  getSnapshot(depth = 50): OrderBookSnapshot {
    const bids = this.getLevels("buy", depth);
    const asks = this.getLevels("sell", depth);
    return {
      symbol: this.symbol,
      sequence: this._sequence,
      checksum: computeChecksum(bids, asks),
      bids,
      asks,
      timestamp: Date.now(),
    };
  }

  getMidPrice(): number | undefined {
    const bid = this.bestBidPrice();
    const ask = this.bestAskPrice();
    if (bid === undefined || ask === undefined) return undefined;
    return (bid + ask) / 2;
  }

  getSpread(): number | undefined {
    const bid = this.bestBidPrice();
    const ask = this.bestAskPrice();
    if (bid === undefined || ask === undefined) return undefined;
    return ask - bid;
  }

  size(): { bids: number; asks: number } {
    let bids = 0, asks = 0;
    for (const q of this.bids.values()) bids += q.length;
    for (const q of this.asks.values()) asks += q.length;
    return { bids, asks };
  }
}
