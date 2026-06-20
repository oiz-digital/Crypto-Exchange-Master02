import { Router } from "express";
import { db } from "@workspace/db";
import { coinsTable, tradingPairsTable, generalSettingsTable } from "@workspace/db";
import { eq, asc, and } from "drizzle-orm";
import type { Request, Response } from "express";

const router = Router();

// Public: list all active coins
router.get("/v1/coins", async (_req: Request, res: Response) => {
  const coins = await db
    .select()
    .from(coinsTable)
    .where(eq(coinsTable.isActive, true))
    .orderBy(asc(coinsTable.rank));
  res.json(coins);
});

// Public: list active trading pairs, optionally filter by ?quote=USDT|INR
router.get("/v1/trading-pairs", async (req: Request, res: Response) => {
  const quote = req.query["quote"] as string | undefined;
  const rows = quote
    ? await db.select().from(tradingPairsTable).where(
        and(eq(tradingPairsTable.isActive, true), eq(tradingPairsTable.quoteSymbol, quote.toUpperCase()))
      )
    : await db.select().from(tradingPairsTable).where(eq(tradingPairsTable.isActive, true));
  res.json(rows);
});

// Public: get current USDT↔INR exchange rate
router.get("/v1/exchange-rate/usdt-inr", async (_req: Request, res: Response) => {
  const rows = await db.select().from(generalSettingsTable).limit(1);
  const settings = rows[0];
  if (!settings) {
    res.json({ rate: 100.5, mode: "auto", min: 100, max: 101 });
    return;
  }
  let rate = settings.usdtInrRate ?? 100.5;
  if (settings.usdtInrRateMode === "auto") {
    const min = settings.usdtInrRateMin ?? 100;
    const max = settings.usdtInrRateMax ?? 101;
    // Deterministic drift: changes slightly every 30s window
    const window = Math.floor(Date.now() / 30000);
    const seed = (window * 9301 + 49297) % 233280;
    const rand = seed / 233280;
    rate = min + rand * (max - min);
  }
  res.json({
    rate: Math.round(rate * 10000) / 10000,
    mode: settings.usdtInrRateMode ?? "auto",
    min: settings.usdtInrRateMin ?? 100,
    max: settings.usdtInrRateMax ?? 101,
  });
});

export default router;
