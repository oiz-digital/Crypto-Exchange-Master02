import { pgTable, text, boolean, timestamp, uuid } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const announcementsTable = pgTable("announcements", {
  id: uuid("id").primaryKey().defaultRandom(),
  title: text("title").notNull(),
  content: text("content").notNull(),
  type: text("type").notNull().default("info"), // info | warning | maintenance | update
  isActive: boolean("is_active").notNull().default(true),
  startsAt: timestamp("starts_at"),
  endsAt: timestamp("ends_at"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const insertAnnouncementSchema = createInsertSchema(announcementsTable, {
  title: z.string().min(1).max(200),
  content: z.string().min(1).max(2000),
  type: z.enum(["info", "warning", "maintenance", "update"]).optional(),
  isActive: z.boolean().optional(),
  startsAt: z.string().datetime().optional(),
  endsAt: z.string().datetime().optional(),
});

export const CreateAnnouncementBody = insertAnnouncementSchema.pick({
  title: true,
  content: true,
  type: true,
  isActive: true,
  startsAt: true,
  endsAt: true,
});

export const UpdateAnnouncementBody = CreateAnnouncementBody.partial();
