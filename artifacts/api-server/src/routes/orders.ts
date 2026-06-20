// ============================================================
// Order Routes — place, list, cancel, modify
// ============================================================
import { Router } from "express";
import type { Response } from "express";
import { requireAuth, type AuthRequest } from "../middlewares/requireAuth.js";
import { EngineService } from "../services/engine.service.js";
import { db } from "@workspace/db";
import { ordersTable, tradesTable } from "@workspace/db";
import { eq, and, desc } from "drizzle-orm";

const router = Router();

// ── Validation helpers ────────────────────────────────────────────────────────

interface PlaceOrderBody {
  clientOrderId?: string;
  symbol?: string;
  side?: string;
  type?: string;
  price?: number;
  quantity?: number;
  timeInForce?: string;
}

interface ModifyOrderBody {
  newPrice?: number;
  newQuantity?: number;
}

// ── POST /api/v1/orders — Place order ────────────────────────────────────────

router.post("/v1/orders", requireAuth, async (req: AuthRequest, res: Response) => {
  const body = req.body as PlaceOrderBody;
  const { symbol, side, type, quantity, price, timeInForce, clientOrderId } = body;

  if (!symbol || typeof symbol !== "string" || symbol.trim().length === 0) {
    res.status(400).json({ error: "symbol is required" });
    return;
  }
  if (side !== "buy" && side !== "sell") {
    res.status(400).json({ error: "side must be 'buy' or 'sell'" });
    return;
  }
  if (type !== "limit" && type !== "market") {
    res.status(400).json({ error: "type must be 'limit' or 'market'" });
    return;
  }
  if (typeof quantity !== "number" || quantity <= 0) {
    res.status(400).json({ error: "quantity must be a positive number" });
    return;
  }
  if (type === "limit" && (price === undefined || price <= 0)) {
    res.status(400).json({ error: "Limit orders require a positive price" });
    return;
  }
  const tif = (timeInForce ?? "GTC") as "GTC" | "IOC" | "FOK";
  if (!["GTC", "IOC", "FOK"].includes(tif)) {
    res.status(400).json({ error: "timeInForce must be GTC, IOC, or FOK" });
    return;
  }

  const { orderId, events } = EngineService.placeOrder({
    clientOrderId,
    userId: req.user!.userId,
    symbol: symbol.toUpperCase(),
    side,
    type,
    price,
    quantity,
    timeInForce: tif,
  });

  const orderEvent = events.find(
    (e) =>
      (e.type === "ORDER_OPENED" ||
        e.type === "ORDER_FILLED" ||
        e.type === "ORDER_PARTIAL" ||
        e.type === "ORDER_CANCELLED" ||
        e.type === "ORDER_REJECTED") &&
      (e as any).order?.id === orderId,
  );

  const status = orderEvent ? (orderEvent as any).order?.status ?? "pending" : "pending";
  const rejectReason = orderEvent?.type === "ORDER_REJECTED" ? (orderEvent as any).reason : undefined;

  res.status(201).json({
    orderId,
    status,
    rejectReason,
    events: events.map((e) => e.type),
  });
});

// ── GET /api/v1/orders — List user orders ─────────────────────────────────────

router.get("/v1/orders", requireAuth, async (req: AuthRequest, res: Response) => {
  const symbol = typeof req.query["symbol"] === "string" ? req.query["symbol"].toUpperCase() : undefined;
  const status = typeof req.query["status"] === "string" ? req.query["status"] : undefined;
  const limit = Math.min(200, Number(req.query["limit"] ?? 50));

  const conditions = [eq(ordersTable.userId, req.user!.userId)];
  if (symbol) conditions.push(eq(ordersTable.symbol, symbol));
  if (status) conditions.push(eq(ordersTable.status, status));

  const orders = await db
    .select()
    .from(ordersTable)
    .where(and(...conditions))
    .orderBy(desc(ordersTable.createdAt))
    .limit(limit);

  res.json(orders);
});

// ── GET /api/v1/orders/:id — Get single order ────────────────────────────────

router.get("/v1/orders/:id", requireAuth, async (req: AuthRequest, res: Response) => {
  const id = String(req.params["id"]);
  const [order] = await db
    .select()
    .from(ordersTable)
    .where(
      and(
        eq(ordersTable.id, id),
        eq(ordersTable.userId, req.user!.userId),
      ),
    )
    .limit(1);

  if (!order) {
    res.status(404).json({ error: "Order not found" });
    return;
  }
  res.json(order);
});

// ── DELETE /api/v1/orders/:id — Cancel order ─────────────────────────────────

router.delete("/v1/orders/:id", requireAuth, async (req: AuthRequest, res: Response) => {
  const orderId = String(req.params["id"]);

  // First check the order exists in DB for this user
  const [existing] = await db
    .select({ id: ordersTable.id, symbol: ordersTable.symbol, status: ordersTable.status })
    .from(ordersTable)
    .where(and(eq(ordersTable.id, orderId), eq(ordersTable.userId, req.user!.userId)))
    .limit(1);

  if (!existing) {
    res.status(404).json({ error: "Order not found" });
    return;
  }
  if (existing.status === "filled" || existing.status === "cancelled") {
    res.status(409).json({ error: `Order is already ${existing.status}` });
    return;
  }

  const events = EngineService.cancelOrder(existing.symbol, orderId, req.user!.userId);
  const cancelled = events.some((e) => e.type === "ORDER_CANCELLED");

  if (!cancelled) {
    // Already filled by the time cancel arrived — look up in DB
    res.status(409).json({ error: "Order could not be cancelled (may already be filled)" });
    return;
  }

  res.json({ orderId, status: "cancelled" });
});

// ── PATCH /api/v1/orders/:id — Modify order ──────────────────────────────────

router.patch("/v1/orders/:id", requireAuth, async (req: AuthRequest, res: Response) => {
  const orderId = String(req.params["id"]);

  const body = req.body as ModifyOrderBody;
  const { newPrice, newQuantity } = body;
  if (!newPrice && !newQuantity) {
    res.status(400).json({ error: "Provide at least newPrice or newQuantity" });
    return;
  }
  if (newPrice !== undefined && (typeof newPrice !== "number" || newPrice <= 0)) {
    res.status(400).json({ error: "newPrice must be a positive number" });
    return;
  }
  if (newQuantity !== undefined && (typeof newQuantity !== "number" || newQuantity <= 0)) {
    res.status(400).json({ error: "newQuantity must be a positive number" });
    return;
  }

  const [existingMod] = await db
    .select({ id: ordersTable.id, symbol: ordersTable.symbol, status: ordersTable.status })
    .from(ordersTable)
    .where(and(eq(ordersTable.id, orderId), eq(ordersTable.userId, req.user!.userId)))
    .limit(1);

  if (!existingMod) {
    res.status(404).json({ error: "Order not found" });
    return;
  }
  if (existingMod.status === "filled" || existingMod.status === "cancelled") {
    res.status(409).json({ error: `Order is already ${existingMod.status}` });
    return;
  }

  const events = EngineService.modifyOrder({
    orderId,
    symbol: existingMod.symbol,
    userId: req.user!.userId,
    newPrice,
    newQuantity,
  });

  res.json({ orderId, events: events.map((e) => e.type) });
});

// ── GET /api/v1/orders/:id/trades — Trades for an order ─────────────────────

router.get("/v1/orders/:id/trades", requireAuth, async (req: AuthRequest, res: Response) => {
  const orderId = String(req.params["id"]);

  const [order] = await db
    .select({ id: ordersTable.id })
    .from(ordersTable)
    .where(and(eq(ordersTable.id, orderId), eq(ordersTable.userId, req.user!.userId)))
    .limit(1);

  if (!order) {
    res.status(404).json({ error: "Order not found" });
    return;
  }

  const trades = await db
    .select()
    .from(tradesTable)
    .where(eq(tradesTable.buyOrderId, orderId))
    .orderBy(desc(tradesTable.createdAt))
    .limit(100);

  res.json(trades);
});

// ── GET /api/v1/orderbook/:symbol — Public order book snapshot ───────────────

router.get("/v1/orderbook/:symbol", async (req, res: Response) => {
  const symbol = String(req.params["symbol"]).toUpperCase();
  const depth = Math.min(100, Number(req.query["depth"] ?? 50));
  const snapshot = EngineService.getSnapshot(symbol, depth);
  res.json(snapshot);
});

// ── GET /api/v1/trades/:symbol — Public recent trades ────────────────────────

router.get("/v1/trades/:symbol", async (req, res: Response) => {
  const symbol = String(req.params["symbol"]).toUpperCase();
  const limit = Math.min(200, Number(req.query["limit"] ?? 50));

  const trades = await db
    .select()
    .from(tradesTable)
    .where(eq(tradesTable.symbol, symbol))
    .orderBy(desc(tradesTable.createdAt))
    .limit(limit);

  res.json(trades);
});

// ── Admin routes ──────────────────────────────────────────────────────────────

router.get("/v1/admin/orders", requireAuth, async (req: AuthRequest, res: Response) => {
  if (req.user?.role !== "admin") {
    res.status(403).json({ error: "Forbidden" });
    return;
  }

  const symbol = typeof req.query["symbol"] === "string" ? req.query["symbol"].toUpperCase() : undefined;
  const limit = Math.min(500, Number(req.query["limit"] ?? 100));

  const conditions = symbol ? [eq(ordersTable.symbol, symbol)] : [];
  const orders = await db
    .select()
    .from(ordersTable)
    .where(conditions.length ? and(...conditions) : undefined)
    .orderBy(desc(ordersTable.createdAt))
    .limit(limit);

  res.json(orders);
});

router.get("/v1/admin/trades", requireAuth, async (req: AuthRequest, res: Response) => {
  if (req.user?.role !== "admin") {
    res.status(403).json({ error: "Forbidden" });
    return;
  }

  const symbol = typeof req.query["symbol"] === "string" ? req.query["symbol"].toUpperCase() : undefined;
  const limit = Math.min(500, Number(req.query["limit"] ?? 100));

  const conditions = symbol ? [eq(tradesTable.symbol, symbol)] : [];
  const trades = await db
    .select()
    .from(tradesTable)
    .where(conditions.length ? and(...conditions) : undefined)
    .orderBy(desc(tradesTable.createdAt))
    .limit(limit);

  res.json(trades);
});

export default router;
