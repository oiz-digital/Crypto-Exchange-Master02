// ============================================================
// Zebvix Matching Engine — Core Types
// ============================================================

export type OrderSide = "buy" | "sell";
export type OrderType = "limit" | "market";
export type OrderStatus =
  | "pending"
  | "open"
  | "partial"
  | "filled"
  | "cancelled"
  | "rejected"
  | "expired";
export type TimeInForce = "GTC" | "IOC" | "FOK";

export interface Order {
  id: string;
  clientOrderId?: string;
  userId: string;
  symbol: string;
  side: OrderSide;
  type: OrderType;
  /** Undefined for market orders */
  price?: number;
  quantity: number;
  filledQuantity: number;
  remainingQuantity: number;
  status: OrderStatus;
  timeInForce: TimeInForce;
  /** Fee rate (e.g. 0.001 = 0.1%) */
  feeRate?: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface Fill {
  tradeId: string;
  orderId: string;
  counterOrderId: string;
  price: number;
  quantity: number;
  quoteQuantity: number;
  side: OrderSide;
  /** Maker = resting order in book; Taker = aggressor */
  isMaker: boolean;
  fee?: number;
}

export interface Trade {
  id: string;
  symbol: string;
  price: number;
  quantity: number;
  quoteQuantity: number;
  buyOrderId: string;
  sellOrderId: string;
  buyUserId: string;
  sellUserId: string;
  /** Which side was the aggressor */
  takerSide: OrderSide;
  createdAt: Date;
}

export interface OrderBookLevel {
  price: number;
  quantity: number;
  orderCount: number;
}

export interface OrderBookSnapshot {
  symbol: string;
  sequence: number;
  checksum: number;
  /** Sorted descending by price */
  bids: OrderBookLevel[];
  /** Sorted ascending by price */
  asks: OrderBookLevel[];
  timestamp: number;
}

export interface OrderBookUpdate {
  symbol: string;
  sequence: number;
  checksum: number;
  /** Changed bid levels only; quantity=0 means level removed */
  bids: OrderBookLevel[];
  /** Changed ask levels only; quantity=0 means level removed */
  asks: OrderBookLevel[];
  timestamp: number;
}

export type EngineEvent =
  | { type: "ORDER_OPENED"; order: Order }
  | { type: "ORDER_PARTIAL"; order: Order; fill: Fill; trade: Trade }
  | { type: "ORDER_FILLED"; order: Order; fill: Fill; trade: Trade }
  | { type: "ORDER_CANCELLED"; order: Order }
  | { type: "ORDER_REJECTED"; order: Order; reason: string }
  | { type: "ORDER_EXPIRED"; order: Order }
  | { type: "ORDERBOOK_UPDATED"; update: OrderBookUpdate }
  | { type: "TRADE_EXECUTED"; trade: Trade };

export interface PlaceOrderRequest {
  id: string;
  clientOrderId?: string;
  userId: string;
  symbol: string;
  side: OrderSide;
  type: OrderType;
  price?: number;
  quantity: number;
  timeInForce?: TimeInForce;
  feeRate?: number;
}

export interface ModifyOrderRequest {
  orderId: string;
  symbol: string;
  userId: string;
  /** New price (limit orders only) */
  newPrice?: number;
  /** New quantity — must be >= filledQuantity */
  newQuantity?: number;
}
