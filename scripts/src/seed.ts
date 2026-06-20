/**
 * Master seed script — run with:
 *   pnpm --filter @workspace/scripts run seed
 *
 * Creates: admin user, top-100 coins, USDT + INR trading pairs.
 */
import "dotenv/config";
import { seedAdmin } from "./seeds/admin.js";
import { seedCoins } from "./seeds/coins.js";
import { seedPairs } from "./seeds/pairs.js";
import { seedWallets } from "./seeds/wallets.js";

async function main() {
  console.log("\n🌱  Zebvix seed starting...\n");
  await seedAdmin();
  await seedCoins();
  await seedPairs();
  await seedWallets();
  console.log("\n✅  Seed complete.\n");
  process.exit(0);
}

main().catch(err => {
  console.error("❌  Seed failed:", err);
  process.exit(1);
});
