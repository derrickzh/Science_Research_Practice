// Counts active study time only: it stops 60 seconds after the last input, and while the page is hidden.
export const IDLE_MS = 60_000;

export class ActiveClock {
  private total = 0; private mark: number | null = null; private lastInput = 0;
  constructor(private idle = IDLE_MS) {}
  /** Any key, click, touch or drag. Starts the clock again after a pause. */
  input(now: number) { this.settle(now); this.lastInput = now; if (this.mark === null) this.mark = now; }
  hide(now: number) { this.settle(now); this.mark = null; }
  /** Active milliseconds so far. */
  read(now: number) { this.settle(now); return this.total; }
  running(now: number) { this.settle(now); return this.mark !== null; }
  private settle(now: number) {
    if (this.mark === null) return;
    const end = Math.min(now, this.lastInput + this.idle);
    this.total += Math.max(0, end - this.mark); // a clock set back never subtracts time
    this.mark = now >= this.lastInput + this.idle || now < this.mark ? null : now;
  }
}
