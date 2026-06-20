import { db } from "@workspace/db";
import { usersTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import bcrypt from "bcryptjs";

export async function seedAdmin() {
  const email = "admin@zebvix.com";
  const existing = await db.select().from(usersTable).where(eq(usersTable.email, email)).limit(1);

  if (existing.length > 0) {
    // Ensure it has admin role
    await db.update(usersTable)
      .set({ role: "admin", isEmailVerified: true, status: "active" })
      .where(eq(usersTable.email, email));
    console.log("✔  Admin user already exists — role ensured.");
    return;
  }

  const passwordHash = await bcrypt.hash("Admin123!", 10);
  await db.insert(usersTable).values({
    email,
    passwordHash,
    firstName: "Admin",
    lastName: "Zebvix",
    username: "admin",
    role: "admin",
    status: "active",
    isEmailVerified: true,
  });
  console.log("✔  Admin user created: admin@zebvix.com / Admin123!");
}
