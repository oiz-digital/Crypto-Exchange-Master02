// ============================================================
// WebSocket Heartbeat Manager
// ============================================================
// Purpose: connection health, latency measurement, client/server sync.
//
// IMPORTANT: Heartbeats NEVER create fake orders, fake trades,
// or artificial liquidity. They are purely a transport-level mechanism.
//
// Protocol:
//   Server → Client: { type: "ping", ts: <server unix ms> }
//   Client → Server: { type: "pong", ts: <client unix ms>, serverTs: <echoed> }
//
//   Client → Server: { type: "ping", ts: <client unix ms> }
//   Server → Client: { type: "pong", ts: <server unix ms>, clientTs: <echoed> }
//
// If a client fails to respond to 3 consecutive server pings within the
// interval window, the connection is considered dead and closed.

import type { WebSocket } from "ws";

export interface HeartbeatConfig {
  /** Interval in ms between server-initiated pings. Range: 1000–5000 */
  intervalMs: number;
  /** Number of missed pongs before closing the connection */
  maxMissed: number;
}

export const DEFAULT_HEARTBEAT: HeartbeatConfig = {
  intervalMs: 3000,
  maxMissed: 3,
};

interface ClientHeartbeat {
  interval: ReturnType<typeof setInterval>;
  missedPongs: number;
}

export class HeartbeatManager {
  private clients = new Map<WebSocket, ClientHeartbeat>();
  private config: HeartbeatConfig;

  constructor(config: HeartbeatConfig = DEFAULT_HEARTBEAT) {
    const clampedMs = Math.min(5000, Math.max(1000, config.intervalMs));
    this.config = { ...config, intervalMs: clampedMs };
  }

  register(ws: WebSocket): void {
    const interval = setInterval(() => {
      if (ws.readyState !== ws.OPEN) {
        this.unregister(ws);
        return;
      }

      const state = this.clients.get(ws);
      if (!state) return;

      if (state.missedPongs >= this.config.maxMissed) {
        ws.terminate();
        this.unregister(ws);
        return;
      }

      state.missedPongs++;
      ws.send(JSON.stringify({ type: "ping", ts: Date.now() }));
    }, this.config.intervalMs);

    this.clients.set(ws, { interval, missedPongs: 0 });
  }

  /** Call this when client sends a pong response */
  pongReceived(ws: WebSocket): void {
    const state = this.clients.get(ws);
    if (state) state.missedPongs = 0;
  }

  unregister(ws: WebSocket): void {
    const state = this.clients.get(ws);
    if (state) {
      clearInterval(state.interval);
      this.clients.delete(ws);
    }
  }

  get activeCount(): number {
    return this.clients.size;
  }
}
