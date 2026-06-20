import { Router } from "express";
import { db } from "@workspace/db";
import { notificationsTable } from "@workspace/db";
import { eq, and, desc } from "drizzle-orm";
import { requireAuth, type AuthRequest } from "../middlewares/requireAuth";
import type { Response } from "express";

const router = Router();

router.get("/v1/notifications", requireAuth, async (req: AuthRequest, res: Response) => {
  const limit = parseInt(String(req.query["limit"] ?? "20"));
  const offset = parseInt(String(req.query["offset"] ?? "0"));
  const notifications = await db
    .select()
    .from(notificationsTable)
    .where(eq(notificationsTable.userId, req.user!.userId))
    .orderBy(desc(notificationsTable.createdAt))
    .limit(limit)
    .offset(offset);
  res.json(notifications);
});

router.patch("/v1/notifications/:id/read", requireAuth, async (req: AuthRequest, res: Response) => {
  const id = req.params["id"] as string;
  await db
    .update(notificationsTable)
    .set({ isRead: true })
    .where(and(eq(notificationsTable.id, id), eq(notificationsTable.userId, req.user!.userId)));
  res.json({ success: true, message: "Notification marked as read" });
});

router.patch("/v1/notifications/read-all", requireAuth, async (req: AuthRequest, res: Response) => {
  await db
    .update(notificationsTable)
    .set({ isRead: true })
    .where(eq(notificationsTable.userId, req.user!.userId));
  res.json({ success: true, message: "All notifications marked as read" });
});

export default router;
