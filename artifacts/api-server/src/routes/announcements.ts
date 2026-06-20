import { Router } from "express";
import { db } from "@workspace/db";
import { announcementsTable } from "@workspace/db";
import { eq, and, or, isNull, lte, gte, desc } from "drizzle-orm";
import { requireAdmin, type AuthRequest } from "../middlewares/requireAuth";
import type { Response, Request } from "express";

const router = Router();

// Public: get active announcements
router.get("/v1/announcements", async (_req: Request, res: Response) => {
  const now = new Date();
  const announcements = await db
    .select()
    .from(announcementsTable)
    .where(
      and(
        eq(announcementsTable.isActive, true),
        or(isNull(announcementsTable.startsAt), lte(announcementsTable.startsAt, now)),
        or(isNull(announcementsTable.endsAt), gte(announcementsTable.endsAt, now)),
      )
    )
    .orderBy(desc(announcementsTable.createdAt))
    .limit(10);
  res.json(announcements);
});

// Admin: get all announcements
router.get("/v1/admin/announcements", requireAdmin, async (_req: AuthRequest, res: Response) => {
  const announcements = await db
    .select()
    .from(announcementsTable)
    .orderBy(desc(announcementsTable.createdAt));
  res.json(announcements);
});

// Admin: create announcement
router.post("/v1/admin/announcements", requireAdmin, async (req: AuthRequest, res: Response) => {
  const { title, content, type, isActive, startsAt, endsAt } = req.body as {
    title: string;
    content: string;
    type?: string;
    isActive?: boolean;
    startsAt?: string;
    endsAt?: string;
  };

  if (!title || !content) {
    res.status(400).json({ error: "title and content are required" });
    return;
  }

  const [announcement] = await db
    .insert(announcementsTable)
    .values({
      title,
      content,
      type: type ?? "info",
      isActive: isActive ?? true,
      startsAt: startsAt ? new Date(startsAt) : null,
      endsAt: endsAt ? new Date(endsAt) : null,
    })
    .returning();

  res.status(201).json(announcement);
});

// Admin: update announcement
router.patch("/v1/admin/announcements/:id", requireAdmin, async (req: AuthRequest, res: Response) => {
  const id = req.params["id"] as string;
  const { title, content, type, isActive, startsAt, endsAt } = req.body as {
    title?: string;
    content?: string;
    type?: string;
    isActive?: boolean;
    startsAt?: string;
    endsAt?: string;
  };

  const updates: Partial<typeof announcementsTable.$inferInsert> = { updatedAt: new Date() };
  if (title !== undefined) updates.title = title;
  if (content !== undefined) updates.content = content;
  if (type !== undefined) updates.type = type;
  if (isActive !== undefined) updates.isActive = isActive;
  if (startsAt !== undefined) updates.startsAt = startsAt ? new Date(startsAt) : null;
  if (endsAt !== undefined) updates.endsAt = endsAt ? new Date(endsAt) : null;

  const [announcement] = await db
    .update(announcementsTable)
    .set(updates)
    .where(eq(announcementsTable.id, id))
    .returning();

  if (!announcement) {
    res.status(404).json({ error: "Announcement not found" });
    return;
  }

  res.json(announcement);
});

// Admin: delete announcement
router.delete("/v1/admin/announcements/:id", requireAdmin, async (req: AuthRequest, res: Response) => {
  const id = req.params["id"] as string;
  const [deleted] = await db
    .delete(announcementsTable)
    .where(eq(announcementsTable.id, id))
    .returning();

  if (!deleted) {
    res.status(404).json({ error: "Announcement not found" });
    return;
  }

  res.json({ success: true });
});

export default router;
