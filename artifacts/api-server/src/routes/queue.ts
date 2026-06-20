import { Router } from "express";
import type { Request, Response } from "express";
import { requireAdmin, type AuthRequest } from "../middlewares/requireAuth.js";
import { getQueue, QUEUES } from "../lib/queue/index.js";
import type { QueueName } from "../lib/queue/index.js";
import { logger } from "../lib/logger.js";

const router = Router();
const VALID_QUEUES = new Set<QueueName>(Object.values(QUEUES));

function parseQueueName(raw: string): QueueName | null {
  return VALID_QUEUES.has(raw as QueueName) ? (raw as QueueName) : null;
}

router.get("/v1/admin/queues", requireAdmin, async (_req: Request, res: Response) => {
  try {
    const q = getQueue();
    const stats = await q.getAllQueueStats();
    res.json({
      provider: q.name,
      connected: q.isConnected,
      queues: stats,
    });
  } catch (err) {
    logger.error({ err }, "Failed to get queue stats");
    res.status(500).json({ error: "Failed to get queue stats" });
  }
});

router.get("/v1/admin/queues/:name", requireAdmin, async (req: Request, res: Response) => {
  const name = parseQueueName(req.params.name as string);
  if (!name) {
    res.status(404).json({ error: `Unknown queue: ${req.params.name}` });
    return;
  }
  try {
    const q = getQueue();
    const [stats, failed] = await Promise.all([
      q.getQueueStats(name),
      q.getFailedJobs(name, 20),
    ]);
    res.json({ ...stats, failedJobs: failed });
  } catch (err) {
    logger.error({ err }, "Failed to get queue details");
    res.status(500).json({ error: "Failed to get queue details" });
  }
});

router.post("/v1/admin/queues/:name/retry/:jobId", requireAdmin, async (req: Request, res: Response) => {
  const name = parseQueueName(req.params.name as string);
  if (!name) {
    res.status(404).json({ error: `Unknown queue: ${req.params.name}` });
    return;
  }
  try {
    await getQueue().retryJob(name, req.params.jobId as string);
    res.json({ success: true });
  } catch (err) {
    logger.error({ err }, "Failed to retry job");
    res.status(500).json({ error: "Failed to retry job" });
  }
});

router.delete("/v1/admin/queues/:name/clean", requireAdmin, async (req: Request, res: Response) => {
  const name = parseQueueName(req.params.name as string);
  if (!name) {
    res.status(404).json({ error: `Unknown queue: ${req.params.name}` });
    return;
  }
  try {
    await getQueue().cleanQueue(name);
    res.json({ success: true });
  } catch (err) {
    logger.error({ err }, "Failed to clean queue");
    res.status(500).json({ error: "Failed to clean queue" });
  }
});

router.post("/v1/admin/queues/test", requireAdmin, async (req: Request, res: Response) => {
  const authReq = req as AuthRequest;
  try {
    const q = getQueue();
    const userId = (req.body as { userId?: string }).userId ?? authReq.user?.userId;
    if (!userId) {
      res.status(400).json({ error: "userId required" });
      return;
    }
    const jobId = await q.enqueue(QUEUES.NOTIFICATION, "test-notification", {
      userId,
      title: "Queue test",
      message: "This is a test job dispatched from the admin queue test endpoint.",
      type: "info",
    });
    res.json({ success: true, jobId, queue: QUEUES.NOTIFICATION });
  } catch (err) {
    logger.error({ err }, "Failed to enqueue test job");
    res.status(500).json({ error: "Failed to enqueue test job" });
  }
});

export default router;
