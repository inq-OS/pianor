import type { NoteEvent } from '../judge/types';

/** `AX-3 provisional:` how long the keys must be up, and the longest a press is waited for. */
export const PRESS_SETTLE = { quietMs: 150, mostMs: 1500 } as const;

/**
 * The press that ended the piece heard first (ft_1_32 rule 25): two fingers or a palm land a moment apart, so the learning
 * waits until its keys are up and none followed for `quietMs`, and the rest of the press is no wrong key in the first bar. A
 * key held on, or a release that was lost, is waited for `mostMs` at most. Pure: the caller gives the time.
 */
export class PressSettle {
  private readonly held = new Set<number>();
  private lastMs: number;

  constructor(private readonly startMs: number) {
    this.lastMs = startMs;
  }

  /** A key of the press, down or up, at `nowMs`. */
  hear(event: Pick<NoteEvent, 'kind' | 'midi' | 'velocity'>, nowMs: number): void {
    if (event.kind === 'on' && event.velocity > 0) this.held.add(event.midi);
    else this.held.delete(event.midi);
    this.lastMs = nowMs;
  }

  /** Whether the press is over at `nowMs`. */
  over(nowMs: number): boolean {
    return nowMs - this.startMs >= PRESS_SETTLE.mostMs || (this.held.size === 0 && nowMs - this.lastMs >= PRESS_SETTLE.quietMs);
  }
}
