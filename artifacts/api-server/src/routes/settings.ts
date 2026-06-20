import { Router } from "express";
import { db } from "@workspace/db";
import {
  generalSettingsTable,
  securitySettingsTable,
  emailSettingsTable,
  smsSettingsTable,
  apiSettingsTable,
  brandingSettingsTable,
} from "@workspace/db";
import {
  UpdateGeneralSettingsBody,
  UpdateSecuritySettingsBody,
  UpdateEmailSettingsBody,
  UpdateSmsSettingsBody,
  UpdateApiSettingsBody,
  UpdateBrandingSettingsBody,
  TestEmailSettingsBody,
  TestSmsSettingsBody,
} from "@workspace/api-zod";
import { requireAuth, requireAdmin } from "../middlewares/requireAuth";
import type { Request, Response } from "express";

const router = Router();

router.get("/v1/settings/general", async (_req: Request, res: Response) => {
  const rows = await db.select().from(generalSettingsTable).limit(1);
  if (rows.length === 0) {
    const [row] = await db.insert(generalSettingsTable).values({}).returning();
    res.json(row);
    return;
  }
  res.json(rows[0]);
});

router.patch("/v1/settings/general", requireAdmin, async (req: Request, res: Response) => {
  const parsed = UpdateGeneralSettingsBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const rows = await db.select().from(generalSettingsTable).limit(1);
  if (rows.length === 0) {
    const [row] = await db.insert(generalSettingsTable).values(parsed.data).returning();
    res.json(row);
    return;
  }
  const [row] = await db.update(generalSettingsTable).set(parsed.data).where(db.select().from(generalSettingsTable).limit(1) as never).returning();
  res.json(row ?? rows[0]);
});

router.get("/v1/settings/security", requireAuth, async (_req: Request, res: Response) => {
  const rows = await db.select().from(securitySettingsTable).limit(1);
  if (rows.length === 0) {
    const [row] = await db.insert(securitySettingsTable).values({}).returning();
    res.json(row);
    return;
  }
  res.json(rows[0]);
});

router.patch("/v1/settings/security", requireAdmin, async (req: Request, res: Response) => {
  const parsed = UpdateSecuritySettingsBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const rows = await db.select().from(securitySettingsTable).limit(1);
  if (rows.length === 0) {
    const [row] = await db.insert(securitySettingsTable).values(parsed.data).returning();
    res.json(row);
    return;
  }
  await db.update(securitySettingsTable).set(parsed.data);
  const [updated] = await db.select().from(securitySettingsTable).limit(1);
  res.json(updated);
});

router.get("/v1/settings/email", requireAuth, async (_req: Request, res: Response) => {
  const rows = await db.select().from(emailSettingsTable).limit(1);
  if (rows.length === 0) {
    const [row] = await db.insert(emailSettingsTable).values({}).returning();
    res.json(row);
    return;
  }
  res.json(rows[0]);
});

router.patch("/v1/settings/email", requireAdmin, async (req: Request, res: Response) => {
  const parsed = UpdateEmailSettingsBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const rows = await db.select().from(emailSettingsTable).limit(1);
  if (rows.length === 0) {
    const [row] = await db.insert(emailSettingsTable).values(parsed.data).returning();
    res.json(row);
    return;
  }
  await db.update(emailSettingsTable).set(parsed.data);
  const [updated] = await db.select().from(emailSettingsTable).limit(1);
  res.json(updated);
});

router.post("/v1/settings/email/test", requireAdmin, async (req: Request, res: Response) => {
  const parsed = TestEmailSettingsBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  res.json({ success: true, message: `Test email would be sent to ${parsed.data.toEmail}` });
});

router.get("/v1/settings/sms", requireAuth, async (_req: Request, res: Response) => {
  const rows = await db.select().from(smsSettingsTable).limit(1);
  if (rows.length === 0) {
    const [row] = await db.insert(smsSettingsTable).values({}).returning();
    res.json(row);
    return;
  }
  res.json(rows[0]);
});

router.patch("/v1/settings/sms", requireAdmin, async (req: Request, res: Response) => {
  const parsed = UpdateSmsSettingsBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const rows = await db.select().from(smsSettingsTable).limit(1);
  if (rows.length === 0) {
    const [row] = await db.insert(smsSettingsTable).values(parsed.data).returning();
    res.json(row);
    return;
  }
  await db.update(smsSettingsTable).set(parsed.data);
  const [updated] = await db.select().from(smsSettingsTable).limit(1);
  res.json(updated);
});

router.post("/v1/settings/sms/test", requireAdmin, async (req: Request, res: Response) => {
  const parsed = TestSmsSettingsBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  res.json({ success: true, message: `Test SMS would be sent to ${parsed.data.phone}` });
});

router.get("/v1/settings/api", requireAuth, async (_req: Request, res: Response) => {
  const rows = await db.select().from(apiSettingsTable).limit(1);
  if (rows.length === 0) {
    const [row] = await db.insert(apiSettingsTable).values({}).returning();
    res.json(row);
    return;
  }
  res.json(rows[0]);
});

router.patch("/v1/settings/api", requireAdmin, async (req: Request, res: Response) => {
  const parsed = UpdateApiSettingsBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const rows = await db.select().from(apiSettingsTable).limit(1);
  if (rows.length === 0) {
    const [row] = await db.insert(apiSettingsTable).values(parsed.data).returning();
    res.json(row);
    return;
  }
  await db.update(apiSettingsTable).set(parsed.data);
  const [updated] = await db.select().from(apiSettingsTable).limit(1);
  res.json(updated);
});

router.get("/v1/settings/branding", async (_req: Request, res: Response) => {
  const rows = await db.select().from(brandingSettingsTable).limit(1);
  if (rows.length === 0) {
    const [row] = await db.insert(brandingSettingsTable).values({}).returning();
    res.json(row);
    return;
  }
  res.json(rows[0]);
});

router.patch("/v1/settings/branding", requireAdmin, async (req: Request, res: Response) => {
  const parsed = UpdateBrandingSettingsBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const rows = await db.select().from(brandingSettingsTable).limit(1);
  if (rows.length === 0) {
    const [row] = await db.insert(brandingSettingsTable).values(parsed.data).returning();
    res.json(row);
    return;
  }
  await db.update(brandingSettingsTable).set(parsed.data);
  const [updated] = await db.select().from(brandingSettingsTable).limit(1);
  res.json(updated);
});

export default router;
