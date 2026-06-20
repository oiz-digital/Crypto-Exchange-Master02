// ============================================================
// Channel subscription management for WebSocket clients
// ============================================================
// Channel format:
//   orderbook:{SYMBOL}     — order book snapshots + incremental updates
//   trades:{SYMBOL}        — trade executions
//   ticker:{SYMBOL}        — price / 24h stats
//   user:orders            — user's own order updates (auth required)
//   user:notifications     — user notifications (auth required)
//   user:portfolio         — user portfolio updates (auth required)

export type Channel =
  | `orderbook:${string}`
  | `trades:${string}`
  | `ticker:${string}`
  | "user:orders"
  | "user:notifications"
  | "user:portfolio";

const USER_CHANNELS: Channel[] = ["user:orders", "user:notifications", "user:portfolio"];

export function isUserChannel(channel: string): boolean {
  return USER_CHANNELS.includes(channel as Channel);
}

export function parseSymbolFromChannel(channel: string): string | undefined {
  const match = channel.match(/^(?:orderbook|trades|ticker):(.+)$/);
  return match?.[1];
}

export function orderbookChannel(symbol: string): string {
  return `orderbook:${symbol.toUpperCase()}`;
}

export function tradesChannel(symbol: string): string {
  return `trades:${symbol.toUpperCase()}`;
}

export function tickerChannel(symbol: string): string {
  return `ticker:${symbol.toUpperCase()}`;
}
