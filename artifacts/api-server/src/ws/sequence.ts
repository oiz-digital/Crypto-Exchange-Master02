// ============================================================
// Per-symbol sequence tracking for WebSocket clients
// ============================================================
// Each symbol has a monotonically increasing sequence number.
// When a client receives an update with sequence != expected,
// it must request a new snapshot (resync).

export class SequenceTracker {
  /** symbol → last sequence sent */
  private sequences = new Map<string, number>();

  set(symbol: string, seq: number): void {
    this.sequences.set(symbol, seq);
  }

  get(symbol: string): number {
    return this.sequences.get(symbol) ?? 0;
  }

  /**
   * Check if a received sequence is exactly what was expected.
   * Returns true if the sequence is valid (no gap detected).
   */
  validate(symbol: string, receivedSeq: number): boolean {
    const last = this.get(symbol);
    return receivedSeq === last + 1 || last === 0;
  }
}
