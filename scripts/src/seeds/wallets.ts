import { db } from "@workspace/db";
import { usersTable, walletsTable, walletTransactionsTable } from "@workspace/db";
import { eq, and } from "drizzle-orm";

const DEMO_BALANCES: { symbol: string; walletType: string; balance: number }[] = [
  // Spot wallet — crypto
  { symbol: "BTC",  walletType: "spot",    balance: 0.52135 },
  { symbol: "ETH",  walletType: "spot",    balance: 4.8920 },
  { symbol: "USDT", walletType: "spot",    balance: 12450.00 },
  { symbol: "BNB",  walletType: "spot",    balance: 12.30 },
  { symbol: "SOL",  walletType: "spot",    balance: 55.00 },
  { symbol: "ADA",  walletType: "spot",    balance: 2500.00 },
  { symbol: "XRP",  walletType: "spot",    balance: 3200.00 },
  { symbol: "DOGE", walletType: "spot",    balance: 15000.00 },
  // Futures wallet — USDT margin
  { symbol: "USDT", walletType: "futures", balance: 5000.00 },
  { symbol: "BTC",  walletType: "futures", balance: 0.10 },
  // Fiat wallet — INR and USD
  { symbol: "INR",  walletType: "fiat",    balance: 250000.00 },
  { symbol: "USD",  walletType: "fiat",    balance: 1500.00 },
  // Funding wallet — P2P / lending
  { symbol: "USDT", walletType: "funding", balance: 2000.00 },
  { symbol: "ETH",  walletType: "funding", balance: 1.50 },
  // Earn wallet — staked
  { symbol: "ETH",  walletType: "earn",    balance: 2.00 },
  { symbol: "BNB",  walletType: "earn",    balance: 5.00 },
  { symbol: "USDT", walletType: "earn",    balance: 3000.00 },
];

async function upsertWalletBalance(
  userId: string,
  symbol: string,
  walletType: string,
  balance: number
) {
  const [existing] = await db
    .select()
    .from(walletsTable)
    .where(
      and(
        eq(walletsTable.userId, userId),
        eq(walletsTable.symbol, symbol),
        eq(walletsTable.walletType, walletType)
      )
    )
    .limit(1);

  if (existing) {
    await db
      .update(walletsTable)
      .set({ balance, updatedAt: new Date() })
      .where(eq(walletsTable.id, existing.id));
    return existing;
  }

  const [created] = await db
    .insert(walletsTable)
    .values({ userId, symbol, walletType, balance })
    .returning();

  // Seed transaction
  await db.insert(walletTransactionsTable).values({
    userId,
    walletId: created.id,
    type: "admin_credit",
    symbol,
    walletType,
    amount: balance,
    balanceBefore: 0,
    balanceAfter: balance,
    status: "completed",
    notes: "Seed balance",
  });

  return created;
}

export async function seedWallets() {
  const [admin] = await db
    .select()
    .from(usersTable)
    .where(eq(usersTable.email, "admin@zebvix.com"))
    .limit(1);

  if (!admin) {
    console.log("⚠  Admin user not found — run seed:admin first.");
    return;
  }

  for (const { symbol, walletType, balance } of DEMO_BALANCES) {
    await upsertWalletBalance(admin.id, symbol, walletType, balance);
  }

  console.log(`✔  Wallet balances seeded for admin user (${DEMO_BALANCES.length} wallets).`);
}
