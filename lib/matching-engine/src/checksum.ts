// ============================================================
// CRC32 Checksum for Order Book Integrity Validation
// ============================================================
// Used by clients to detect missed incremental updates.
// The server computes checksum over top-N bid/ask price levels.
// If client checksum != server checksum, client requests a fresh snapshot.

/** CRC32 lookup table (IEEE polynomial) */
const TABLE: number[] = (() => {
  const t = new Array<number>(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    t[i] = c;
  }
  return t;
})();

function crc32(data: string): number {
  let crc = -1;
  for (let i = 0; i < data.length; i++) {
    crc = TABLE[(crc ^ data.charCodeAt(i)) & 0xff]! ^ (crc >>> 8);
  }
  return (crc ^ -1) >>> 0;
}

/**
 * Compute a deterministic checksum of the top-N bid/ask levels.
 *
 * Format (Kraken-style): price:quantity|price:quantity|...:price:quantity|...
 * Bids are listed first (desc), then asks (asc).
 */
export function computeChecksum(
  bids: Array<{ price: number; quantity: number }>,
  asks: Array<{ price: number; quantity: number }>,
  depth = 10,
): number {
  const topBids = bids.slice(0, depth);
  const topAsks = asks.slice(0, depth);
  const parts: string[] = [];
  for (const b of topBids) parts.push(`${b.price}:${b.quantity}`);
  for (const a of topAsks) parts.push(`${a.price}:${a.quantity}`);
  return crc32(parts.join("|"));
}
