import {
  pgTable,
  text,
  timestamp,
  uuid,
  doublePrecision,
  index,
} from "drizzle-orm/pg-core";
import { usersTable } from "./users";

/**
 * Orders table — persists every order placed on the exchange.
 * The matching engine keeps live state in-memory; this table is
 * the durable record for audit, reporting, and recovery.
 */
export const ordersTable = pgTable(
  "orders",
  {
    id: uuid("id").primaryKey(),
    clientOrderId: text("client_order_id"),
    userId: uuid("user_id")
      .notNull()
      .references(() => usersTable.id, { onDelete: "cascade" }),
    symbol: text("symbol").notNull(),
    side: text("side").notNull(), // 'buy' | 'sell'
    type: text("type").notNull(), // 'limit' | 'market'
    status: text("status").notNull().default("pending"),
    // 'pending' | 'open' | 'partial' | 'filled' | 'cancelled' | 'rejected' | 'expired'
    timeInForce: text("time_in_force").notNull().default("GTC"),
    price: doublePrecision("price"),             // null for market orders
    quantity: doublePrecision("quantity").notNull(),
    filledQuantity: doublePrecision("filled_quantity").notNull().default(0),
    remainingQuantity: doublePrecision("remaining_quantity").notNull(),
    avgFillPrice: doublePrecision("avg_fill_price"),
    quoteQuantity: doublePrecision("quote_quantity"),  // total quote traded
    feeRate: doublePrecision("fee_rate").notNull().default(0.001),
    feePaid: doublePrecision("fee_paid").notNull().default(0),
    rejectReason: text("reject_reason"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
    filledAt: timestamp("filled_at", { withTimezone: true }),
    cancelledAt: timestamp("cancelled_at", { withTimezone: true }),
  },
  (t) => [
    index("orders_user_id_idx").on(t.userId),
    index("orders_symbol_idx").on(t.symbol),
    index("orders_symbol_status_idx").on(t.symbol, t.status),
    index("orders_user_symbol_idx").on(t.userId, t.symbol),
    index("orders_created_at_idx").on(t.createdAt),
  ],
);

export type Order = typeof ordersTable.$inferSelect;
export type InsertOrder = typeof ordersTable.$inferInsert;
