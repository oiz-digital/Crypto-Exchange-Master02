import { db } from "@workspace/db";
import { tradingPairsTable } from "@workspace/db";
import { TOP_100_COINS } from "../seeds/top100.js";
import { sql } from "drizzle-orm";

// Skip stable coins as base assets (they shouldn't trade against themselves)
const SKIP_BASE = new Set(["USDT", "USDC", "BUSD", "DAI", "TUSD", "FDUSD"]);

export async function seedPairs() {
  const coins = TOP_100_COINS.filter(c => !SKIP_BASE.has(c.symbol));
  const quotes = ["USDT", "INR"];

  const rows = coins.flatMap(coin =>
    quotes.map(quote => ({
      baseSymbol: coin.symbol,
      quoteSymbol: quote,
      displayName: `${coin.symbol}/${quote}`,
      isActive: true,
      // Tighter precision for high-value coins
      pricePrecision: ["BTC", "ETH", "BNB", "SOL"].includes(coin.symbol) ? 2 : 4,
      quantityPrecision: ["BTC", "ETH"].includes(coin.symbol) ? 6 : 2,
      minOrderAmount: quote === "INR" ? 100 : 1,
      maxOrderAmount: 10_000_000,
    }))
  );

  for (const row of rows) {
    await db
      .insert(tradingPairsTable)
      .values(row)
      .onConflictDoNothing();
  }
  console.log(`✔  ${rows.length} trading pairs seeded (${coins.length} coins × ${quotes.length} quotes).`);
}
