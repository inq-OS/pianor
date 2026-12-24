/**
 * The awaited key's light in an exercise (ft_1_61 rule 20): a question is asked with its keys, waits, and its keys light once it
 * has waited as long as the player's light settings say (ft_Y_06 rule 12). The wait is counted frame by frame, so it stands still
 * while the screen shows no frames (a page or an overlay over it) or is paused by whoever else needs the piano's keys. Pure: the
 * caller gives the time (ms), and lights `litKeys`.
 */
import type { KeyLightSettings } from '../judge/keyLightHint';

/** What is asked now: its keys, and an id that is another one for every question. */
export interface AskedKeys {
  readonly id?: string | number;
  readonly keys: readonly number[];
  /** How long the note before it lasts (ms): the student is still holding that one, so the wait starts after it. */
  readonly gapMs?: number;
}

/** The most one frame counts (ms): a longer gap is a screen that stood still, not a student thinking. */
export const LONGEST_FRAME_MS = 250;

export class AwaitedLight {
  private asked: AskedKeys | null = null;
  private waitedMs = 0;
  private lastMs: number | null = null;
  private lit = false;
  private wasLit = false;
  private share: number | null = null;
  private paused = false;
  private one = false;

  /** Asks a question, or none; the same one told again keeps its wait. */
  ask(asked: AskedKeys | null): void {
    if (asked?.id !== this.asked?.id) {
      this.waitedMs = -(asked?.gapMs ?? 0);
      this.lit = false;
      this.wasLit = false;
      this.share = null;
      this.one = asked?.keys.length === 1;
    }
    this.asked = asked;
  }

  /** Every frame; `offered`: a light now could be seen, and this run may have one. */
  tick(nowMs: number, settings: KeyLightSettings, offered: boolean): void {
    if (this.asked && !this.paused) this.waitedMs = this.waited(nowMs);
    this.lastMs = nowMs;
    const dueMs = (settings.afterSeconds ?? 0) * 1000;
    const on = this.asked !== null && offered && settings.enabled && dueMs > 0 && Number.isFinite(dueMs);
    this.lit = on && this.waitedMs >= dueMs;
    this.share = on && !this.lit && this.waitedMs >= 0 ? this.waitedMs / dueMs : null;
    if (this.lit && !this.paused) this.wasLit = true;
  }

  /** How long the question has waited at `nowMs`, from the last frame on; below 0 while the note before it lasts. */
  waited(nowMs: number): number {
    if (!this.asked) return 0;
    if (this.paused || this.lastMs === null) return this.waitedMs;
    return this.waitedMs + Math.min(LONGEST_FRAME_MS, Math.max(0, nowMs - this.lastMs));
  }

  /** The wait stands still and nothing is lit until `resume`. */
  pause(): void {
    this.paused = true;
  }

  resume(): void {
    this.paused = false;
  }

  /** The keys to light now. */
  get litKeys(): readonly number[] {
    return this.lit && !this.paused && this.asked ? this.asked.keys : [];
  }

  /** The question's keys were lit: whoever plays them now was shown them. */
  get given(): boolean {
    return this.wasLit;
  }

  /** One key was asked for, not a chord (a chord's last key is no note of its own). */
  get single(): boolean {
    return this.one;
  }

  /** How far the wait has run, 0 to 1; null while no light is on its way. */
  get fraction(): number | null {
    return this.paused ? null : this.share;
  }
}
