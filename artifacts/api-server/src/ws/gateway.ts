// ============================================================
// WebSocket Gateway — Zebvix Exchange
// ============================================================
// Channels:
//   orderbook:{SYMBOL}   — full snapshot on subscribe, then incremental updates
//   trades:{SYMBOL}      — trade executions
//   ticker:{SYMBOL}      — price/24h stats
//   user:orders          — authenticated user's order updates
//   user:notifications   — authenticated user's notifications
//   user:portfolio       — authenticated user's portfolio updates
//
// Protocol messages (JSON):
//   Client → Server:
//     { type: "subscribe",   channels: string[] }
//     { type: "unsubscribe", channels: string[] }
//     { type: "auth",        token: string }
//     { type: "resync",      symbol: string }
//     { type: "ping",        ts: number }
//     { type: "pong",        ts: number, serverTs: number }
//   Server → Client:
//     { type: "connected",       sessionId: string }
//     { type: "subscribed",      channels: string[] }
//     { type: "snapshot",        channel: string, data: OrderBookSnapshot }
//     { type: "update",          channel: string, data: OrderBookUpdate }
//     { type: "trade",           channel: string, data: Trade }
//     { type: "order_update",    data: Order }
//     { type: "ping",            ts: number }
//     { type: "pong",            ts: number, clientTs: number }
//     { type: "error",           code: string, message: string }

import { WebSocketServer, WebSocket } from "ws";
import type { IncomingMessage } from "node:http";
import type { Server } from "node:http";
import { randomUUID } from "node:crypto";
import { verifyToken } from "../lib/auth.js";
import { logger } from "../lib/logger.js";
import { EngineService } from "../services/engine.service.js";
import { HeartbeatManager } from "./heartbeat.js";
import {
  isUserChannel,
  parseSymbolFromChannel,
  orderbookChannel,
  tradesChannel,
} from "./channels.js";
import { computeChecksum } from "@workspace/matching-engine";
import type { EngineEvent } from "@workspace/matching-engine";

// ── Client state ──────────────────────────────────────────────────────────────

interface ClientState {
  sessionId: string;
  userId?: string;
  subscriptions: Set<string>;
  /** symbol → last sequence number sent to this client */
  sequences: Map<string, number>;
}

// ── Gateway ───────────────────────────────────────────────────────────────────

export class WsGateway {
  private wss!: WebSocketServer;
  private clients = new Map<WebSocket, ClientState>();
  private heartbeat: HeartbeatManager;

  constructor(private heartbeatMs = 3000) {
    this.heartbeat = new HeartbeatManager({
      intervalMs: Math.min(5000, Math.max(1000, heartbeatMs)),
      maxMissed: 3,
    });
  }

  attach(server: Server): void {
    this.wss = new WebSocketServer({ server, path: "/ws" });

    this.wss.on("connection", (ws: WebSocket, req: IncomingMessage) => {
      this.handleConnection(ws, req);
    });

    // Subscribe to engine events
    EngineService.on("engine:event", (event: EngineEvent) => {
      this.broadcastEngineEvent(event);
    });

    logger.info({ path: "/ws" }, "WebSocket gateway attached");
  }

  // ── Connection lifecycle ─────────────────────────────────────────────────

  private handleConnection(ws: WebSocket, req: IncomingMessage): void {
    const sessionId = randomUUID();
    const state: ClientState = {
      sessionId,
      subscriptions: new Set(),
      sequences: new Map(),
    };

    // Parse token from query string (optional)
    const url = new URL(req.url ?? "/", "ws://localhost");
    const token = url.searchParams.get("token");
    if (token) {
      try {
        const payload = verifyToken(token);
        state.userId = payload.userId;
      } catch {
        // Invalid token — allow connection but no user channels
      }
    }

    this.clients.set(ws, state);
    this.heartbeat.register(ws);

    this.send(ws, { type: "connected", sessionId });
    logger.debug({ sessionId }, "WS client connected");

    ws.on("message", (raw: Buffer) => {
      try {
        const msg = JSON.parse(raw.toString()) as Record<string, unknown>;
        this.handleMessage(ws, state, msg);
      } catch {
        this.send(ws, { type: "error", code: "PARSE_ERROR", message: "Invalid JSON" });
      }
    });

    ws.on("close", () => {
      this.heartbeat.unregister(ws);
      this.clients.delete(ws);
      logger.debug({ sessionId }, "WS client disconnected");
    });

    ws.on("error", (err) => {
      logger.warn({ err, sessionId }, "WS client error");
    });
  }

  // ── Message handling ──────────────────────────────────────────────────────

  private handleMessage(
    ws: WebSocket,
    state: ClientState,
    msg: Record<string, unknown>,
  ): void {
    switch (msg.type) {
      case "auth":
        this.handleAuth(ws, state, msg);
        break;

      case "subscribe":
        this.handleSubscribe(ws, state, msg);
        break;

      case "unsubscribe":
        this.handleUnsubscribe(state, msg);
        break;

      case "resync":
        this.handleResync(ws, state, msg);
        break;

      case "ping":
        this.send(ws, { type: "pong", ts: Date.now(), clientTs: msg["ts"] });
        break;

      case "pong":
        this.heartbeat.pongReceived(ws);
        break;

      default:
        this.send(ws, { type: "error", code: "UNKNOWN_TYPE", message: `Unknown message type: ${msg.type}` });
    }
  }

  private handleAuth(ws: WebSocket, state: ClientState, msg: Record<string, unknown>): void {
    const token = msg["token"];
    if (typeof token !== "string") {
      this.send(ws, { type: "error", code: "AUTH_REQUIRED", message: "token must be a string" });
      return;
    }
    try {
      const payload = verifyToken(token);
      state.userId = payload.userId;
      this.send(ws, { type: "authenticated", userId: payload.userId });
    } catch {
      this.send(ws, { type: "error", code: "AUTH_FAILED", message: "Invalid or expired token" });
    }
  }

  private handleSubscribe(
    ws: WebSocket,
    state: ClientState,
    msg: Record<string, unknown>,
  ): void {
    const channels = msg["channels"];
    if (!Array.isArray(channels)) {
      this.send(ws, { type: "error", code: "INVALID_CHANNELS", message: "channels must be an array" });
      return;
    }

    const subscribed: string[] = [];

    for (const ch of channels) {
      if (typeof ch !== "string") continue;

      // User channels require auth
      if (isUserChannel(ch) && !state.userId) {
        this.send(ws, { type: "error", code: "AUTH_REQUIRED", message: `Channel ${ch} requires authentication` });
        continue;
      }

      state.subscriptions.add(ch);
      subscribed.push(ch);

      // Send snapshot for order book channels
      const symbol = parseSymbolFromChannel(ch);
      if (symbol && ch.startsWith("orderbook:")) {
        const snapshot = EngineService.getSnapshot(symbol);
        state.sequences.set(symbol, snapshot.sequence);
        this.send(ws, { type: "snapshot", channel: ch, data: snapshot });
      }
    }

    this.send(ws, { type: "subscribed", channels: subscribed });
  }

  private handleUnsubscribe(state: ClientState, msg: Record<string, unknown>): void {
    const channels = msg["channels"];
    if (!Array.isArray(channels)) return;
    for (const ch of channels) {
      if (typeof ch === "string") state.subscriptions.delete(ch);
    }
  }

  private handleResync(ws: WebSocket, state: ClientState, msg: Record<string, unknown>): void {
    const symbol = msg["symbol"];
    if (typeof symbol !== "string") {
      this.send(ws, { type: "error", code: "INVALID_SYMBOL", message: "symbol must be a string" });
      return;
    }
    const ch = orderbookChannel(symbol);
    if (!state.subscriptions.has(ch)) return;

    const snapshot = EngineService.getSnapshot(symbol);
    state.sequences.set(symbol, snapshot.sequence);
    this.send(ws, { type: "snapshot", channel: ch, data: snapshot });
    logger.debug({ symbol, sessionId: state.sessionId }, "WS resync sent");
  }

  // ── Engine event broadcasting ─────────────────────────────────────────────

  private broadcastEngineEvent(event: EngineEvent): void {
    switch (event.type) {
      case "ORDERBOOK_UPDATED": {
        const { update } = event;
        const ch = orderbookChannel(update.symbol);
        for (const [ws, state] of this.clients) {
          if (!state.subscriptions.has(ch)) continue;
          if (ws.readyState !== WebSocket.OPEN) continue;

          const lastSeq = state.sequences.get(update.symbol) ?? 0;
          // Verify sequence continuity — client must detect gaps itself
          state.sequences.set(update.symbol, update.sequence);
          this.send(ws, { type: "update", channel: ch, data: update, prevSequence: lastSeq });
        }
        break;
      }

      case "TRADE_EXECUTED": {
        const { trade } = event;
        const ch = tradesChannel(trade.symbol);
        for (const [ws, state] of this.clients) {
          if (!state.subscriptions.has(ch)) continue;
          if (ws.readyState !== WebSocket.OPEN) continue;
          this.send(ws, { type: "trade", channel: ch, data: trade });
        }
        break;
      }

      case "ORDER_OPENED":
      case "ORDER_PARTIAL":
      case "ORDER_FILLED":
      case "ORDER_CANCELLED":
      case "ORDER_REJECTED": {
        const { order } = event;
        // Broadcast only to the owning user
        for (const [ws, state] of this.clients) {
          if (!state.subscriptions.has("user:orders")) continue;
          if (state.userId !== order.userId) continue;
          if (ws.readyState !== WebSocket.OPEN) continue;
          this.send(ws, { type: "order_update", data: order });
        }
        break;
      }
    }
  }

  // ── Public: broadcast notification to a user ──────────────────────────────

  broadcastNotification(userId: string, notification: unknown): void {
    for (const [ws, state] of this.clients) {
      if (!state.subscriptions.has("user:notifications")) continue;
      if (state.userId !== userId) continue;
      if (ws.readyState !== WebSocket.OPEN) continue;
      this.send(ws, { type: "notification", data: notification });
    }
  }

  // ── Stats ─────────────────────────────────────────────────────────────────

  stats() {
    return {
      connections: this.clients.size,
      heartbeatIntervalMs: this.heartbeat.activeCount,
    };
  }

  // ── Helpers ───────────────────────────────────────────────────────────────

  private send(ws: WebSocket, data: unknown): void {
    if (ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(data));
    }
  }
}

export const wsGateway = new WsGateway(
  Number(process.env["WS_HEARTBEAT_MS"] ?? 3000),
);
