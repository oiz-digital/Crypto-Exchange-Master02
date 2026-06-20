import { db } from "@workspace/db";
import { coinsTable } from "@workspace/db";
import { TOP_100_COINS } from "../seeds/top100.js";
import { sql } from "drizzle-orm";

export async function seedCoins() {
  for (const coin of TOP_100_COINS) {
    await db
      .insert(coinsTable)
      .values({
        symbol: coin.symbol,
        name: coin.name,
        logoUrl: coin.logoUrl,
        rank: coin.rank,
        isActive: true,
      })
      .onConflictDoUpdate({
        target: coinsTable.symbol,
        set: {
          name: sql`EXCLUDED.name`,
          logoUrl: sql`EXCLUDED.logo_url`,
          rank: sql`EXCLUDED.rank`,
        },
      });
  }
  console.log(`✔  ${TOP_100_COINS.length} coins seeded.`);
}
