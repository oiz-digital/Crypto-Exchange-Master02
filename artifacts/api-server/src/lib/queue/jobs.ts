// ── Notification ──────────────────────────────────────────────────────────────
export type NotificationJobData = {
  userId: string;
  title: string;
  message: string;
  type: "info" | "success" | "warning" | "error";
};

// ── Email ─────────────────────────────────────────────────────────────────────
export type EmailJobData = {
  to: string;
  subject: string;
  body: string;
  template?: string;
  templateData?: Record<string, unknown>;
};

// ── Audit ─────────────────────────────────────────────────────────────────────
export type AuditJobData = {
  userId: string;
  action: string;
  entity: string;
  entityId?: string;
  ip?: string;
  metadata?: Record<string, unknown>;
};

// ── Broadcast ─────────────────────────────────────────────────────────────────
export type BroadcastJobData = {
  title: string;
  message: string;
  type: "info" | "success" | "warning" | "error";
  targetRole?: "all" | "user" | "admin";
};

// ── Order persistence ─────────────────────────────────────────────────────────
export type OrderJobData = {
  eventType:
    | "ORDER_PLACED"
    | "ORDER_OPENED"
    | "ORDER_PARTIAL"
    | "ORDER_FILLED"
    | "ORDER_CANCELLED"
    | "ORDER_REJECTED"
    | "ORDER_EXPIRED";
  order: {
    id: string;
    clientOrderId?: string;
    userId: string;
    symbol: string;
    side: string;
    type: string;
    status: string;
    timeInForce: string;
    price?: number;
    quantity: number;
    filledQuantity: number;
    remainingQuantity: number;
    feeRate: number;
    rejectReason?: string;
    createdAt: string;
    updatedAt: string;
  };
};

// ── Trade persistence ─────────────────────────────────────────────────────────
export type TradeJobData = {
  trade: {
    id: string;
    symbol: string;
    price: number;
    quantity: number;
    quoteQuantity: number;
    buyOrderId: string;
    sellOrderId: string;
    buyUserId: string;
    sellUserId: string;
    takerSide: string;
    createdAt: string;
  };
  buyerFee?: number;
  sellerFee?: number;
};

// ── Wallet update ─────────────────────────────────────────────────────────────
export type WalletUpdateJobData = {
  type: "lock" | "unlock" | "settle_buy" | "settle_sell";
  userId: string;
  orderId: string;
  symbol: string;
  baseAsset: string;
  quoteAsset: string;
  quantity: number;
  price?: number;
  fee?: number;
};

// ── Registry ──────────────────────────────────────────────────────────────────
export const QUEUES = {
  NOTIFICATION: "notification",
  EMAIL: "email",
  AUDIT: "audit",
  BROADCAST: "broadcast",
  ORDER: "order",
  TRADE: "trade",
  WALLET_UPDATE: "wallet-update",
} as const;

export type QueueName = (typeof QUEUES)[keyof typeof QUEUES];

export type JobDataMap = {
  [QUEUES.NOTIFICATION]: NotificationJobData;
  [QUEUES.EMAIL]: EmailJobData;
  [QUEUES.AUDIT]: AuditJobData;
  [QUEUES.BROADCAST]: BroadcastJobData;
  [QUEUES.ORDER]: OrderJobData;
  [QUEUES.TRADE]: TradeJobData;
  [QUEUES.WALLET_UPDATE]: WalletUpdateJobData;
};
