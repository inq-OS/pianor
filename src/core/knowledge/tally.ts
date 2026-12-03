/**
 * The answers of one round (core_14.AC2): the items asked, the first tries and each item's answer time, from when it was
 * asked to when it was answered, turned into one evidence record when the round ends. Every trainer and the lesson run feed
 * one; time is the caller's clock in ms (the core takes an injectable clock). Pure: no DOM, no engine. Never saved.
 */
import { median } from '../median';
import type { Evidence } from './evidence';

export class AnswerTally {
  private askedAt: number;
  private answered = 0;
  private firstTries = 0;
  private missed = false;
  private readonly times: number[] = [];

  /** `startMs`: when the first item was asked. */
  constructor(startMs: number) {
    this.askedAt = startMs;
  }

  /** The next item was asked at `atMs` (when it was not asked at once on the last answer). */
  ask(atMs: number): void {
    this.askedAt = atMs;
  }

  /** A wrong answer to the item asked: it is no longer a first try. */
  miss(): void {
    this.missed = true;
  }

  /**
   * The item asked was answered at `atMs`; the next one counts as asked at the same time. `firstTry` overrides the misses
   * seen, for a trainer whose rule takes a miss back (keys pressed together, ft_0_17.AC8).
   */
  right(atMs: number, firstTry = !this.missed): void {
    this.answered += 1;
    if (firstTry) this.firstTries += 1;
    this.times.push(Math.max(0, atMs - this.askedAt));
    this.askedAt = atMs;
    this.missed = false;
  }

  /** Items asked so far: those answered, and the open one once it was missed. */
  get items(): number {
    return this.answered + (this.missed ? 1 : 0);
  }

  get firstTry(): number {
    return this.firstTries;
  }

  /** The round as one record, or null when nothing was asked and tried. */
  evidence(meta: Pick<Evidence, 'at' | 'topics' | 'source' | 'ref'>): Evidence | null {
    if (this.items === 0) return null;
    const latency = median(this.times);
    return { ...meta, items: this.items, firstTry: this.firstTries, ...(latency !== null ? { latencyMs: Math.round(latency) } : {}) };
  }
}
