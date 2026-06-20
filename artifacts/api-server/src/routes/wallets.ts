import { Router } from "express";
import { db } from "@workspace/db";
import {
  walletsTable,
  walletTransactionsTable,
  generalSettingsTable,
  coinsTable,
} from "@workspace/db";
import { eq, and, desc, sql } from "drizzle-orm";
import { requireAuth, requireAdmin, type AuthRequest } from "../middlewares/requireAuth";
import type { Response } from "express";

const router = Router();

// ─── helpers ───────────────────────────────────────────────────────────────

async function getOrCreateWallet(userId: string, symbol: string, walletType: string) {
  const [existing] = await db
    .select()
    .from(walletsTable)
    .where(
      and(
        eq(walletsTable.userId, userId),
        eq(walletsTable.symbol, symbol),
        eq(walletsTable.walletType, walletType),
      )
    )
    .limit(1);
  if (existing) return existing;
  const [created] = await db.insert(walletsTable).values({ userId, symbol, walletType }).returning();
  return created;
}

async function getInrRate(): Promise<number> {
  const [settings] = await db.select().from(generalSettingsTable).limit(1);
  if (!settings) return 100.5;
  if (settings.usdtInrRateMode === "manual") return settings.usdtInrRate ?? 100.5;
  const min = settings.usdtInrRateMin ?? 100;
  const max = settings.usdtInrRateMax ?? 101;
  const window = Math.floor(Date.now() / 30000);
  const seed = (window * 9301 + 49297) % 233280;
  return min + (seed / 233280) * (max - min);
}

// Fetch live USDT prices for a list of symbols (cached on market route, re-fetch here simply)
let priceCache: Record<string, number> = {};
let priceCacheTime = 0;
async function getUsdtPrices(): Promise<Record<string, number>> {
  if (Date.now() - priceCacheTime < 30000 && Object.keys(priceCache).length > 0) return priceCache;
  try {
    const resp = await fetch("https://api.binance.com/api/v3/ticker/price");
    if (!resp.ok) return priceCache;
    const data = (await resp.json()) as { symbol: string; price: string }[];
    const map: Record<string, number> = { USDT: 1, INR: 0 };
    for (const t of data) {
      if (t.symbol.endsWith("USDT") && !t.symbol.includes("DOWN") && !t.symbol.includes("UP")) {
        map[t.symbol.replace("USDT", "")] = parseFloat(t.price);
      }
    }
    const inrRate = await getInrRate();
    map["INR"] = 1 / inrRate; // 1 INR = 1/rate USDT
    priceCache = map;
    priceCacheTime = Date.now();
    return map;
  } catch {
    return priceCache;
  }
}

function formatWallet(w: typeof walletsTable.$inferSelect, usdtPrice: number, inrRate: number) {
  const usdValue = w.balance * usdtPrice;
  return {
    ...w,
    availableBalance: w.balance - w.lockedBalance,
    usdValue,
    inrValue: usdValue * inrRate,
  };
}

// ─── user routes ────────────────────────────────────────────────────────────

// GET /v1/wallets  — all wallets grouped by type
router.get("/v1/wallets", requireAuth, async (req: AuthRequest, res: Response) => {
  const userId = req.user!.userId;
  const wallets = await db.select().from(walletsTable).where(eq(walletsTable.userId, userId));

  const prices = await getUsdtPrices();
  const inrRate = await getInrRate();

  const grouped: Record<string, ReturnType<typeof formatWallet>[]> = {
    spot: [], futures: [], fiat: [], funding: [], earn: [],
  };

  for (const w of wallets) {
    const usdtPrice = prices[w.symbol] ?? 0;
    const formatted = formatWallet(w, usdtPrice, inrRate);
    if (grouped[w.walletType]) grouped[w.walletType].push(formatted);
  }

  // Portfolio totals
  const allFormatted = wallets.map(w => formatWallet(w, prices[w.symbol] ?? 0, inrRate));
  const totalUsd = allFormatted.reduce((s, w) => s + w.usdValue, 0);
  const totalInr = allFormatted.reduce((s, w) => s + w.inrValue, 0);

  res.json({ wallets: grouped, totalUsd, totalInr, inrRate: Math.round(inrRate * 10000) / 10000 });
});

// GET /v1/wallets/overview — portfolio summary
router.get("/v1/wallets/overview", requireAuth, async (req: AuthRequest, res: Response) => {
  const userId = req.user!.userId;
  const wallets = await db.select().from(walletsTable).where(
    and(eq(walletsTable.userId, userId), eq(walletsTable.isActive, true))
  );
  const prices = await getUsdtPrices();
  const inrRate = await getInrRate();

  const byType: Record<string, { totalUsd: number; totalInr: number; count: number }> = {};
  let totalUsd = 0;
  for (const w of wallets) {
    const usdtPrice = prices[w.symbol] ?? 0;
    const usdValue = w.balance * usdtPrice;
    if (!byType[w.walletType]) byType[w.walletType] = { totalUsd: 0, totalInr: 0, count: 0 };
    byType[w.walletType].totalUsd += usdValue;
    byType[w.walletType].totalInr += usdValue * inrRate;
    byType[w.walletType].count += 1;
    totalUsd += usdValue;
  }
  res.json({ totalUsd, totalInr: totalUsd * inrRate, inrRate, byType });
});

// GET /v1/wallets/transactions — tx history
router.get("/v1/wallets/transactions", requireAuth, async (req: AuthRequest, res: Response) => {
  const userId = req.user!.userId;
  const limit = parseInt(String(req.query["limit"] ?? "50"));
  const offset = parseInt(String(req.query["offset"] ?? "0"));
  const walletType = req.query["walletType"] as string | undefined;
  const symbol = req.query["symbol"] as string | undefined;

  let whereClause = eq(walletTransactionsTable.userId, userId);
  if (walletType) whereClause = and(whereClause, eq(walletTransactionsTable.walletType, walletType)) as typeof whereClause;
  if (symbol) whereClause = and(whereClause, eq(walletTransactionsTable.symbol, symbol)) as typeof whereClause;

  const txs = await db
    .select()
    .from(walletTransactionsTable)
    .where(whereClause)
    .orderBy(desc(walletTransactionsTable.createdAt))
    .limit(limit)
    .offset(offset);

  const [{ count }] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(walletTransactionsTable)
    .where(whereClause);

  res.json({ transactions: txs, total: count, limit, offset });
});

// POST /v1/wallets/deposit — simulate a deposit (demo)
router.post("/v1/wallets/deposit", requireAuth, async (req: AuthRequest, res: Response) => {
  const userId = req.user!.userId;
  const { symbol, walletType, amount } = req.body as { symbol: string; walletType: string; amount: number };

  if (!symbol || !walletType || !amount || amount <= 0) {
    res.status(400).json({ error: "symbol, walletType, and amount > 0 are required" });
    return;
  }
  const validTypes = ["spot", "futures", "fiat", "funding", "earn"];
  if (!validTypes.includes(walletType)) {
    res.status(400).json({ error: `walletType must be one of: ${validTypes.join(", ")}` });
    return;
  }

  const wallet = await getOrCreateWallet(userId, symbol.toUpperCase(), walletType);
  const balanceBefore = wallet.balance;
  const balanceAfter = balanceBefore + amount;

  await db.update(walletsTable).set({ balance: balanceAfter, updatedAt: new Date() }).where(eq(walletsTable.id, wallet.id));

  const [tx] = await db.insert(walletTransactionsTable).values({
    userId,
    walletId: wallet.id,
    type: "deposit",
    symbol: symbol.toUpperCase(),
    walletType,
    amount,
    balanceBefore,
    balanceAfter,
    status: "completed",
    notes: "Simulated deposit",
  }).returning();

  res.status(201).json({ wallet: { ...wallet, balance: balanceAfter }, transaction: tx });
});

// POST /v1/wallets/withdraw — create withdrawal request
router.post("/v1/wallets/withdraw", requireAuth, async (req: AuthRequest, res: Response) => {
  const userId = req.user!.userId;
  const { symbol, walletType, amount, address } = req.body as {
    symbol: string; walletType: string; amount: number; address?: string;
  };

  if (!symbol || !walletType || !amount || amount <= 0) {
    res.status(400).json({ error: "symbol, walletType, and amount > 0 are required" });
    return;
  }

  const wallet = await getOrCreateWallet(userId, symbol.toUpperCase(), walletType);
  const available = wallet.balance - wallet.lockedBalance;

  if (available < amount) {
    res.status(400).json({ error: `Insufficient balance. Available: ${available} ${symbol}` });
    return;
  }

  const fee = amount * 0.001; // 0.1% fee
  const netAmount = amount - fee;
  const balanceBefore = wallet.balance;
  const balanceAfter = balanceBefore - amount;

  await db.update(walletsTable).set({ balance: balanceAfter, updatedAt: new Date() }).where(eq(walletsTable.id, wallet.id));

  const [tx] = await db.insert(walletTransactionsTable).values({
    userId,
    walletId: wallet.id,
    type: "withdrawal",
    symbol: symbol.toUpperCase(),
    walletType,
    amount: -amount,
    fee,
    balanceBefore,
    balanceAfter,
    status: "pending",
    notes: address ? `Withdrawal to ${address}` : "Withdrawal request",
  }).returning();

  res.status(201).json({ wallet: { ...wallet, balance: balanceAfter }, transaction: tx, netAmount });
});

// POST /v1/wallets/transfer — internal transfer between wallet types
router.post("/v1/wallets/transfer", requireAuth, async (req: AuthRequest, res: Response) => {
  const userId = req.user!.userId;
  const { symbol, fromType, toType, amount } = req.body as {
    symbol: string; fromType: string; toType: string; amount: number;
  };

  if (!symbol || !fromType || !toType || !amount || amount <= 0) {
    res.status(400).json({ error: "symbol, fromType, toType, and amount > 0 required" });
    return;
  }
  if (fromType === toType) {
    res.status(400).json({ error: "fromType and toType must be different" });
    return;
  }

  const sym = symbol.toUpperCase();
  const fromWallet = await getOrCreateWallet(userId, sym, fromType);
  const available = fromWallet.balance - fromWallet.lockedBalance;

  if (available < amount) {
    res.status(400).json({ error: `Insufficient balance in ${fromType} wallet. Available: ${available} ${sym}` });
    return;
  }

  const toWallet = await getOrCreateWallet(userId, sym, toType);

  // Debit from
  await db.update(walletsTable)
    .set({ balance: fromWallet.balance - amount, updatedAt: new Date() })
    .where(eq(walletsTable.id, fromWallet.id));

  // Credit to
  await db.update(walletsTable)
    .set({ balance: toWallet.balance + amount, updatedAt: new Date() })
    .where(eq(walletsTable.id, toWallet.id));

  // Record both legs
  await db.insert(walletTransactionsTable).values([
    {
      userId, walletId: fromWallet.id, type: "transfer_out", symbol: sym,
      walletType: fromType, amount: -amount, balanceBefore: fromWallet.balance,
      balanceAfter: fromWallet.balance - amount, status: "completed",
      fromWalletType: fromType, toWalletType: toType, notes: `Transfer to ${toType}`,
    },
    {
      userId, walletId: toWallet.id, type: "transfer_in", symbol: sym,
      walletType: toType, amount, balanceBefore: toWallet.balance,
      balanceAfter: toWallet.balance + amount, status: "completed",
      fromWalletType: fromType, toWalletType: toType, notes: `Transfer from ${fromType}`,
    },
  ]);

  res.json({ success: true, transferred: amount, symbol: sym, from: fromType, to: toType });
});

// ─── admin routes ────────────────────────────────────────────────────────────

// GET /v1/admin/wallets  — all wallets with user info
router.get("/v1/admin/wallets", requireAdmin, async (req: AuthRequest, res: Response) => {
  const limit = parseInt(String(req.query["limit"] ?? "50"));
  const offset = parseInt(String(req.query["offset"] ?? "0"));
  const userId = req.query["userId"] as string | undefined;

  const condition = userId ? eq(walletsTable.userId, userId) : undefined;
  const wallets = condition
    ? await db.select().from(walletsTable).where(condition).orderBy(desc(walletsTable.updatedAt)).limit(limit).offset(offset)
    : await db.select().from(walletsTable).orderBy(desc(walletsTable.updatedAt)).limit(limit).offset(offset);

  const prices = await getUsdtPrices();
  const inrRate = await getInrRate();

  res.json(wallets.map(w => formatWallet(w, prices[w.symbol] ?? 0, inrRate)));
});

// POST /v1/admin/wallets/credit — credit any user's wallet
router.post("/v1/admin/wallets/credit", requireAdmin, async (req: AuthRequest, res: Response) => {
  const adminId = req.user!.userId;
  const { userId, symbol, walletType, amount, notes } = req.body as {
    userId: string; symbol: string; walletType: string; amount: number; notes?: string;
  };

  if (!userId || !symbol || !walletType || !amount || amount <= 0) {
    res.status(400).json({ error: "userId, symbol, walletType, amount > 0 required" });
    return;
  }

  const wallet = await getOrCreateWallet(userId, symbol.toUpperCase(), walletType);
  const balanceBefore = wallet.balance;
  const balanceAfter = balanceBefore + amount;

  await db.update(walletsTable).set({ balance: balanceAfter, updatedAt: new Date() }).where(eq(walletsTable.id, wallet.id));
  await db.insert(walletTransactionsTable).values({
    userId, walletId: wallet.id, type: "admin_credit",
    symbol: symbol.toUpperCase(), walletType, amount,
    balanceBefore, balanceAfter, status: "completed",
    notes: notes ?? `Admin credit by ${adminId}`,
  });

  res.json({ success: true, wallet: { ...wallet, balance: balanceAfter } });
});

// POST /v1/admin/wallets/debit — debit any user's wallet
router.post("/v1/admin/wallets/debit", requireAdmin, async (req: AuthRequest, res: Response) => {
  const adminId = req.user!.userId;
  const { userId, symbol, walletType, amount, notes } = req.body as {
    userId: string; symbol: string; walletType: string; amount: number; notes?: string;
  };

  if (!userId || !symbol || !walletType || !amount || amount <= 0) {
    res.status(400).json({ error: "userId, symbol, walletType, amount > 0 required" });
    return;
  }

  const wallet = await getOrCreateWallet(userId, symbol.toUpperCase(), walletType);
  if (wallet.balance < amount) {
    res.status(400).json({ error: `Insufficient balance: ${wallet.balance} ${symbol}` });
    return;
  }

  const balanceBefore = wallet.balance;
  const balanceAfter = balanceBefore - amount;

  await db.update(walletsTable).set({ balance: balanceAfter, updatedAt: new Date() }).where(eq(walletsTable.id, wallet.id));
  await db.insert(walletTransactionsTable).values({
    userId, walletId: wallet.id, type: "admin_debit",
    symbol: symbol.toUpperCase(), walletType, amount: -amount,
    balanceBefore, balanceAfter, status: "completed",
    notes: notes ?? `Admin debit by ${adminId}`,
  });

  res.json({ success: true, wallet: { ...wallet, balance: balanceAfter } });
});

export default router;
