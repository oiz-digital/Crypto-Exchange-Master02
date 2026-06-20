import { pgTable, text, boolean, integer, real, timestamp, uuid } from "drizzle-orm/pg-core";

export const tradingPairsTable = pgTable("trading_pairs", {
  id: uuid("id").primaryKey().defaultRandom(),
  baseSymbol: text("base_symbol").notNull(),
  quoteSymbol: text("quote_symbol").notNull(),
  displayName: text("display_name").notNull(),
  isActive: boolean("is_active").notNull().default(true),
  minOrderAmount: real("min_order_amount").notNull().default(10),
  maxOrderAmount: real("max_order_amount").notNull().default(1_000_000),
  pricePrecision: integer("price_precision").notNull().default(2),
  quantityPrecision: integer("quantity_precision").notNull().default(6),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});
