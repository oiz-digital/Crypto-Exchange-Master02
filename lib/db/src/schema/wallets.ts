import { pgTable, text, boolean, timestamp, uuid, doublePrecision, index, uniqueIndex } from "drizzle-orm/pg-core";
import { usersTable } from "./users";

// Wallet types across the exchange
export type WalletType = "spot" | "futures" | "fiat" | "funding" | "earn";

export const walletsTable = pgTable("wallets", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id").notNull().references(() => usersTable.id, { onDelete: "cascade" }),
  symbol: text("symbol").notNull(),           // BTC, ETH, USDT, INR, USD …
  walletType: text("wallet_type").notNull(),  // spot | futures | fiat | funding | earn
  balance: doublePrecision("balance").notNull().default(0),
  lockedBalance: doublePrecision("locked_balance").notNull().default(0), // in open orders
  isActive: boolean("is_active").notNull().default(true),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
}, (t) => [
  index("wallets_user_id_idx").on(t.userId),
  uniqueIndex("wallets_user_symbol_type_uniq").on(t.userId, t.symbol, t.walletType),
]);

// Transaction types
export type WalletTxType =
  | "deposit"
  | "withdrawal"
  | "transfer_in"
  | "transfer_out"
  | "trade_buy"
  | "trade_sell"
  | "fee"
  | "admin_credit"
  | "admin_debit";

export const walletTransactionsTable = pgTable("wallet_transactions", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id").notNull().references(() => usersTable.id, { onDelete: "cascade" }),
  walletId: uuid("wallet_id").notNull().references(() => walletsTable.id, { onDelete: "cascade" }),
  type: text("type").notNull(),               // WalletTxType
  symbol: text("symbol").notNull(),
  walletType: text("wallet_type").notNull(),
  amount: doublePrecision("amount").notNull(), // positive = credit, negative = debit
  fee: doublePrecision("fee").notNull().default(0),
  balanceBefore: doublePrecision("balance_before").notNull(),
  balanceAfter: doublePrecision("balance_after").notNull(),
  status: text("status").notNull().default("completed"), // pending | completed | failed
  txHash: text("tx_hash"),
  fromWalletType: text("from_wallet_type"),
  toWalletType: text("to_wallet_type"),
  notes: text("notes"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (t) => [
  index("wallet_tx_user_id_idx").on(t.userId),
  index("wallet_tx_wallet_id_idx").on(t.walletId),
]);
