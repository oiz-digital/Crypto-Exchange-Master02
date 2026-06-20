import {
  pgTable,
  text,
  timestamp,
  uuid,
  doublePrecision,
  index,
} from "drizzle-orm/pg-core";
import { ordersTable } from "./orders";
import { usersTable } from "./users";

/**
 * Trades table — one row per matched fill between two orders.
 * Immutable: never updated after creation.
 */
export const tradesTable = pgTable(
  "trades",
  {
    id: uuid("id").primaryKey(),
    symbol: text("symbol").notNull(),
    price: doublePrecision("price").notNull(),
    quantity: doublePrecision("quantity").notNull(),
    quoteQuantity: doublePrecision("quote_quantity").notNull(),
    buyOrderId: uuid("buy_order_id")
      .notNull()
      .references(() => ordersTable.id),
    sellOrderId: uuid("sell_order_id")
      .notNull()
      .references(() => ordersTable.id),
    buyUserId: uuid("buy_user_id")
      .notNull()
      .references(() => usersTable.id),
    sellUserId: uuid("sell_user_id")
      .notNull()
      .references(() => usersTable.id),
    takerSide: text("taker_side").notNull(), // 'buy' | 'sell'
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("trades_symbol_idx").on(t.symbol),
    index("trades_buy_order_idx").on(t.buyOrderId),
    index("trades_sell_order_idx").on(t.sellOrderId),
    index("trades_buy_user_idx").on(t.buyUserId),
    index("trades_sell_user_idx").on(t.sellUserId),
    index("trades_created_at_idx").on(t.createdAt),
  ],
);

export type Trade = typeof tradesTable.$inferSelect;
export type InsertTrade = typeof tradesTable.$inferInsert;
