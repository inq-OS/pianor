/**
 * A key's message comes to the page at most about this long (ms) after the moment it carries: 28 ms at the median on the
 * reference laptop (`docs/hardware-notes.md`, Latency numbers), and about twice that is allowed. AX-3 provisional.
 */
export const KEY_DELIVERY_MS = 60;

/** Runs `run` once every message and timer that was due before this call has had its turn. */
export type AfterWaiting = (run: () => void) => void;

/** A timer, not a plain message: the browser runs timers in the order they fall due, and after the messages already waiting. */
const afterTimers: AfterWaiting = (run) => void setTimeout(run, 1);

/**
 * Up to which moment every key pressed has reached the game (core_01 rule 23). A key carries the moment it was pressed, but
 * while the page draws a picture its message waits, and the browser may draw the next picture first: a judge told "it is now
 * 300 ms later" at that picture calls a note missed whose key is still in the queue.
 *
 * So each picture puts a mark at the end of the queue. Once the mark has come through, so has every key that waited before
 * it. A message may have been on its way to the queue still when the mark was made, so the safe moment is `KEY_DELIVERY_MS`
 * before the mark. On a fast machine the mark is one picture old; on one that stutters it is as old as it has to be.
 */
export class KeysArrived {
  private arrivedMs: number;
  private marked = false;

  constructor(private readonly domNow: () => number = () => performance.now(), private readonly afterWaiting: AfterWaiting = afterTimers) {
    this.arrivedMs = domNow();
  }

  /** The DOM time before which no key is still on its way. Ask at every picture: each asking sends the next mark. */
  untilDomMs(): number {
    const now = this.domNow();
    if (!this.marked) {
      this.marked = true;
      this.afterWaiting(() => {
        this.marked = false;
        this.arrivedMs = now;
      });
    }
    return Math.min(this.arrivedMs, now) - KEY_DELIVERY_MS;
  }
}
