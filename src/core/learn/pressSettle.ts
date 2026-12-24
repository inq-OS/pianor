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

/** `AX-3 provisional:` keys closer than this belong to one stretch of playing. */
export const PLAYING_ON_MS = 700;

/**
 * The keys that go on from the playing before when the screen moves to something new (a new layer's sign, ft_1_64 rule 17; the
 * last mistake cleared, ft_1_67 rule 11): a student whose hands play on has not seen it yet, so those keys start and answer
 * nothing. Over with the first key after a pause. Pure: the caller gives the time.
 */
export class PlayingOn {
  /** Keys before `untilMs` are of the playing before, whatever came between. */
  constructor(private untilMs: number) {}

  /** Whether a key struck at `atMs` still belongs to the playing before; each such key moves the wait on. */
  has(atMs: number): boolean {
    if (atMs >= this.untilMs) return false;
    this.untilMs = Math.max(this.untilMs, atMs + PLAYING_ON_MS);
    return true;
  }
}
