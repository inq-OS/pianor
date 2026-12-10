import { abilityGrade, planMove, type AbilityGrade, type AwaitedStep } from '../../core/autoplay';
import { AUTOPLAY_SOURCE, type NoteEvent } from '../../core/judge/types';
import { mulberry32 } from '../../core/random';
import { Emitter } from '../emitter';
import type { AutoPlayControl, KeyboardInput, KeyboardStatus, Unsubscribe } from '../keyboard';

export { AUTOPLAY_SOURCE };

export type AwaitedAnnouncement = AwaitedStep;

export interface AutoPlayTimers {
  /** Song time now (ms), the clock the other keyboards stamp their keys with. */
  now(): number;
  setTimeout(run: () => void, ms: number): unknown;
  clearTimeout(handle: unknown): void;
}

const browserTimers = (now: () => number): AutoPlayTimers => ({
  now, setTimeout: (run, ms) => globalThis.setTimeout(run, ms), clearTimeout: (h) => globalThis.clearTimeout(h as ReturnType<typeof setTimeout>),
});

/**
 * The auto-player (ft_1_57): a keyboard whose keys the game presses itself, for a power user who tests the game without
 * playing. It joins the merged keyboard like any other, so the judge, the results, XP and levels see ordinary key events.
 * It is told what the game awaits (`setAwaited`) and, while a grade is on, plays each awaited step as a player of that grade
 * would (`planMove`). It stops when a person presses a key on any other keyboard (`stopOnKeysOf`).
 */
export class AutoPlay implements KeyboardInput, AutoPlayControl {
  readonly id = 'autoplay';

  private readonly notes = new Emitter<NoteEvent>();
  private readonly statuses = new Emitter<KeyboardStatus>();
  private readonly changes = new Emitter<AbilityGrade | null>();
  private readonly timers: AutoPlayTimers;
  private on: AbilityGrade | null = null;
  private random: () => number;
  private awaited: AwaitedAnnouncement | null = null;
  /** The step the move in hand is for, and whether all its presses have gone out. */
  private planned: { keys: string; id: string | number | undefined; done: boolean } | null = null;
  private pending: unknown[] = [];
  private readonly down = new Set<number>();
  private moves = 0;

  constructor(options: { now: () => number; timers?: AutoPlayTimers; seed?: number }) {
    this.timers = options.timers ?? browserTimers(options.now);
    this.random = mulberry32(options.seed ?? Date.now());
  }

  /** The grade playing now, or null when the auto-player is off. */
  grade(): AbilityGrade | null {
    return this.on;
  }

  /** Steps played since the grade was chosen (a person's lap counter). */
  played(): number {
    return this.moves;
  }

  /** Start playing as a player of `grade` (1 to 5), or stop with null. */
  setGrade(grade: number | null): void {
    const next = grade === null ? null : abilityGrade(grade);
    if (next?.grade === this.on?.grade) return;
    this.cancel();
    this.on = next;
    this.moves = 0;
    this.changes.emit(next);
    if (next && this.awaited) this.consider(this.awaited);
  }

  onChange(listener: (grade: AbilityGrade | null) => void): Unsubscribe {
    return this.changes.on(listener);
  }

  /** What the game awaits now; null or no keys when it awaits nothing. */
  setAwaited(step: AwaitedAnnouncement | null): void {
    this.awaited = step && step.keys.length > 0 ? step : null;
    if (!this.awaited) {
      this.cancel();
      return;
    }
    if (this.on) this.consider(this.awaited);
  }

  /** A press of a person on `keyboard` stops the auto-player: their hands took over. */
  stopOnKeysOf(keyboard: KeyboardInput): Unsubscribe {
    return keyboard.onNote((e) => {
      if (e.source !== AUTOPLAY_SOURCE && e.kind === 'on' && e.velocity > 0 && this.on) this.setGrade(null);
    });
  }

  private consider(step: AwaitedAnnouncement): void {
    const keys = [...step.keys].sort((a, b) => a - b).join(',');
    // with an id, the move in hand is for this step while the id holds (a chord's keys go out of the awaited set as they are
    // pressed); with none, while the keys are the same and it is still being played (then the same keys are a repeated note)
    if (this.planned !== null && (step.id !== undefined ? this.planned.id === step.id : this.planned.keys === keys && !this.planned.done)) return;
    this.cancel();
    const planned = { keys, id: step.id, done: false };
    this.planned = planned;
    const move = planMove(step, this.on!, this.random);
    const lastOn = move.keys.reduce((last, k, i) => (k.kind === 'on' ? i : last), -1);
    move.keys.forEach((key, i) => {
      this.pending.push(this.timers.setTimeout(() => {
        if (key.kind === 'on') this.down.add(key.midi);
        else this.down.delete(key.midi);
        this.notes.emit({ kind: key.kind, midi: key.midi, velocity: key.velocity, timeMs: this.timers.now(), source: AUTOPLAY_SOURCE });
        if (i === lastOn) {
          planned.done = true;
          this.moves++;
        }
      }, key.atMs));
    });
  }

  /** Forget the presses not yet made and let go of every key still down. */
  private cancel(): void {
    this.pending.forEach((h) => this.timers.clearTimeout(h));
    this.pending = [];
    this.planned = null;
    for (const midi of this.down) this.notes.emit({ kind: 'off', midi, velocity: 0, timeMs: this.timers.now(), source: AUTOPLAY_SOURCE });
    this.down.clear();
  }

  getStatus(): KeyboardStatus {
    return { state: 'disconnected', name: null };
  }

  onNote(listener: (event: NoteEvent) => void): Unsubscribe {
    return this.notes.on(listener);
  }

  onStatus(listener: (status: KeyboardStatus) => void): Unsubscribe {
    return this.statuses.on(listener);
  }

  dispose(): void {
    this.cancel();
    this.on = null;
    this.notes.clear();
    this.statuses.clear();
    this.changes.clear();
  }
}
