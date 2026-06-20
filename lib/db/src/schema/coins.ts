import { pgTable, text, boolean, integer, timestamp, uuid } from "drizzle-orm/pg-core";

export const coinsTable = pgTable("coins", {
  id: uuid("id").primaryKey().defaultRandom(),
  symbol: text("symbol").notNull().unique(),
  name: text("name").notNull(),
  logoUrl: text("logo_url"),
  rank: integer("rank").notNull().default(9999),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});
