import { Router } from "express";
import { db } from "@workspace/db";
import { usersTable, auditLogsTable, notificationsTable } from "@workspace/db";
import { eq, ilike, or, desc, sql } from "drizzle-orm";
import { AdminUpdateUserBody } from "@workspace/api-zod";
import { requireAdmin, type AuthRequest } from "../middlewares/requireAuth";
import type { Response } from "express";

const router = Router();

function safeUser(u: typeof usersTable.$inferSelect) {
  return {
    id: u.id,
    email: u.email,
    firstName: u.firstName,
    lastName: u.lastName,
    username: u.username,
    role: u.role,
    status: u.status,
    isEmailVerified: u.isEmailVerified,
    lastLoginAt: u.lastLoginAt,
    createdAt: u.createdAt,
  };
}

router.get("/v1/admin/users", requireAdmin, async (req: AuthRequest, res: Response) => {
  const limit = parseInt(String(req.query["limit"] ?? "20"));
  const offset = parseInt(String(req.query["offset"] ?? "0"));
  const search = req.query["search"] as string | undefined;
  const status = req.query["status"] as string | undefined;

  const conditions = [];
  if (search) {
    conditions.push(or(
      ilike(usersTable.email, `%${search}%`),
      ilike(usersTable.firstName, `%${search}%`),
      ilike(usersTable.lastName, `%${search}%`),
    ));
  }
  if (status) {
    conditions.push(eq(usersTable.status, status));
  }

  let users;
  if (conditions.length > 0) {
    users = await db.select().from(usersTable).where(conditions.length === 1 ? conditions[0] : sql`${conditions[0]} AND ${conditions[1]}`).orderBy(desc(usersTable.createdAt)).limit(limit).offset(offset);
  } else {
    users = await db.select().from(usersTable).orderBy(desc(usersTable.createdAt)).limit(limit).offset(offset);
  }

  const [{ count }] = await db.select({ count: sql<number>`count(*)::int` }).from(usersTable);
  res.json({
    users: users.map(safeUser),
    total: count,
    limit,
    offset,
  });
});

router.get("/v1/admin/users/:id", requireAdmin, async (req: AuthRequest, res: Response) => {
  const id = req.params["id"] as string;
  const [user] = await db.select().from(usersTable).where(eq(usersTable.id, id)).limit(1);
  if (!user) {
    res.status(404).json({ error: "User not found" });
    return;
  }
  res.json({
    id: user.id,
    email: user.email,
    firstName: user.firstName,
    lastName: user.lastName,
    username: user.username,
    avatarUrl: user.avatarUrl,
    phone: user.phone,
    role: user.role,
    status: user.status,
    isEmailVerified: user.isEmailVerified,
    isPhoneVerified: user.isPhoneVerified,
    twoFactorEnabled: user.twoFactorEnabled,
    lastLoginAt: user.lastLoginAt,
    createdAt: user.createdAt,
  });
});

router.patch("/v1/admin/users/:id", requireAdmin, async (req: AuthRequest, res: Response) => {
  const id = req.params["id"] as string;
  const parsed = AdminUpdateUserBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const updates: Partial<typeof usersTable.$inferInsert> = {};
  if (parsed.data.status) updates.status = parsed.data.status;
  if (parsed.data.role) updates.role = parsed.data.role;
  const [user] = await db.update(usersTable).set(updates).where(eq(usersTable.id, id)).returning();
  if (!user) {
    res.status(404).json({ error: "User not found" });
    return;
  }
  res.json(safeUser(user));
});

router.post("/v1/admin/users/:id/ban", requireAdmin, async (req: AuthRequest, res: Response) => {
  const id = req.params["id"] as string;
  const [user] = await db.update(usersTable).set({ status: "banned" }).where(eq(usersTable.id, id)).returning();
  if (!user) {
    res.status(404).json({ error: "User not found" });
    return;
  }
  await db.insert(auditLogsTable).values({
    userId: req.user!.userId,
    action: "ban_user",
    resource: "user",
    resourceId: id,
    ipAddress: String(req.ip ?? ""),
  });
  res.json({ success: true, message: "User banned" });
});

router.post("/v1/admin/users/:id/unban", requireAdmin, async (req: AuthRequest, res: Response) => {
  const id = req.params["id"] as string;
  const [user] = await db.update(usersTable).set({ status: "active" }).where(eq(usersTable.id, id)).returning();
  if (!user) {
    res.status(404).json({ error: "User not found" });
    return;
  }
  await db.insert(auditLogsTable).values({
    userId: req.user!.userId,
    action: "unban_user",
    resource: "user",
    resourceId: id,
    ipAddress: String(req.ip ?? ""),
  });
  res.json({ success: true, message: "User unbanned" });
});

router.get("/v1/admin/dashboard", requireAdmin, async (_req: AuthRequest, res: Response) => {
  const [{ totalUsers }] = await db.select({ totalUsers: sql<number>`count(*)::int` }).from(usersTable);
  const [{ activeUsers }] = await db.select({ activeUsers: sql<number>`count(*)::int` }).from(usersTable).where(eq(usersTable.status, "active"));
  const [{ bannedUsers }] = await db.select({ bannedUsers: sql<number>`count(*)::int` }).from(usersTable).where(eq(usersTable.status, "banned"));
  const [{ verifiedUsers }] = await db.select({ verifiedUsers: sql<number>`count(*)::int` }).from(usersTable).where(eq(usersTable.isEmailVerified, true));
  const recentUsers = await db.select().from(usersTable).orderBy(desc(usersTable.createdAt)).limit(5);
  res.json({
    totalUsers,
    activeUsers,
    bannedUsers,
    verifiedUsers,
    totalVolume24h: 2_847_392_847,
    totalTrades24h: 1_284_739,
    recentUsers: recentUsers.map(safeUser),
  });
});

router.get("/v1/admin/system-health", requireAdmin, async (_req: AuthRequest, res: Response) => {
  const start = Date.now();
  await db.select({ one: sql<number>`1` }).from(usersTable).limit(1);
  const dbLatency = Date.now() - start;
  res.json({
    status: "healthy",
    database: { status: "healthy", latencyMs: dbLatency },
    api: { status: "healthy", uptimeSeconds: Math.floor(process.uptime()) },
    memory: {
      usedMb: Math.round(process.memoryUsage().heapUsed / 1024 / 1024),
      totalMb: Math.round(process.memoryUsage().heapTotal / 1024 / 1024),
    },
  });
});

router.get("/v1/admin/logs", requireAdmin, async (req: AuthRequest, res: Response) => {
  const limit = parseInt(String(req.query["limit"] ?? "50"));
  const offset = parseInt(String(req.query["offset"] ?? "0"));
  const logs = await db.select().from(auditLogsTable).orderBy(desc(auditLogsTable.createdAt)).limit(limit).offset(offset);
  res.json(logs);
});

router.post("/v1/admin/notifications", requireAdmin, async (req: AuthRequest, res: Response) => {
  const { userId, title, message, type } = req.body as { userId: string; title: string; message: string; type?: string };
  if (!userId || !title || !message) {
    res.status(400).json({ error: "userId, title, and message are required" });
    return;
  }
  const [notif] = await db.insert(notificationsTable).values({
    userId,
    title,
    message,
    type: type ?? "info",
  }).returning();
  res.status(201).json(notif);
});

export default router;
