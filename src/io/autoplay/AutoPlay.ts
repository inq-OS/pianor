import { abilityGrade, lastKeysAfter, planMove, RETRY_AFTER_MS, rollPlayer, tunePlayer, TUNABLES, type Tunable, type AbilityGrade, type AwaitedStep } from '../../core/autoplay';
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
  /** The player last started, kept after a stop: the panel opens on them. */
  private lastPlayer: AbilityGrade | null = null;
  private random: () => number;
  private awaited: AwaitedAnnouncement | null = null;
  /** The step the move in hand is for, and whether all its presses have gone out. */
  private planned: { keys: string; id: string | number | undefined; done: boolean } | null = null;
  /** Timers not yet run, with the key event each will send. */
  private pending: { handle: unknown; kind: 'on' | 'off' | 'retry'; midi: number; move: number }[] = [];
  /** Moves planned so far: a key's lift belongs to the move that pressed it. */
  private planCount = 0;
  /** The keys of the step the last move was for: what a player strikes again while looking for the next note. */
  private lastKeys: readonly number[] = [];
  private readonly down = new Set<number>();
  private moves = 0;
  private stoppedMs = -Infinity;
  /** The timer that lets go once the game has awaited nothing for a moment. */
  private nothingSince: unknown = null;

  constructor(options: { now: () => number; timers?: AutoPlayTimers; seed?: number }) {
    this.timers = options.timers ?? browserTimers(options.now);
    this.random = mulberry32(options.seed ?? Date.now());
  }

  /** The grade playing now, or null when the auto-player is off. */
  grade(): AbilityGrade | null {
    return this.on;
  }

  /** Whether it was on at any time in the last `ms`: what a person ends after stopping it is still partly its play. */
  playedWithin(ms: number): boolean {
    return this.on !== null || this.timers.now() - this.stoppedMs <= ms;
  }

  /** Steps played since the grade was chosen (a person's lap counter). */
  played(): number {
    return this.moves;
  }

  /** Start playing as a player of `grade` (1 to 5), or stop with null. */
  setGrade(grade: number | null): void {
    const next = grade === null ? null : abilityGrade(grade);
    if (next !== null && this.on !== null && next.grade === this.on.grade && this.on.seed === undefined) return;
    this.setPlayer(next);
  }

  /** Play as `player` (the dice's draw, or tuned by hand), or stop with null. */
  setPlayer(player: AbilityGrade | null): void {
    if (player === null && this.on === null) return;
    this.cancel();
    if (player === null) this.stoppedMs = this.timers.now();
    this.on = player;
    if (player) this.lastPlayer = player;
    this.moves = 0;
    this.lastKeys = [];
    this.changes.emit(player);
    if (player && this.awaited) this.consider(this.awaited);
  }

  /** Play as the player set up on the panel (a grade, drawn by the dice, tuned by hand). */
  play(player: AbilityGrade): void {
    // each tunable number kept inside what the model allows, whatever the caller sends
    this.setPlayer(tunePlayer(player, Object.fromEntries(TUNABLES.map((key) => [key, player[key]]))));
  }

  /** The player last started, also after a stop; null before the first. */
  last(): AbilityGrade | null {
    return this.lastPlayer;
  }

  /** The dice: a player drawn inside `grade`'s ranges with a new seed (kept on the player, to play them again). */
  roll(grade: number, seed: number = Math.floor(this.random() * 2 ** 31)): void {
    this.setPlayer(rollPlayer(grade, seed));
  }

  /** Set some of the playing player's numbers by hand (rule 7); nothing while off. */
  tune(changes: Partial<Record<Tunable, number>>): void {
    if (this.on) this.setPlayer(tunePlayer(this.on, changes));
  }

  onChange(listener: (grade: AbilityGrade | null) => void): Unsubscribe {
    return this.changes.on(listener);
  }

  /** What the game awaits now; null or no keys when it awaits nothing. */
  setAwaited(step: AwaitedAnnouncement | null): void {
    this.awaited = step && step.keys.length > 0 ? step : null;
    if (!this.awaited) {
      // a screen drawn again tells its new step before its old one says "nothing": wait a moment before letting go
      this.nothingSince ??= this.timers.setTimeout(() => {
        this.nothingSince = null;
        if (!this.awaited) this.cancel();
      }, 0);
      return;
    }
    if (this.nothingSince !== null) {
      this.timers.clearTimeout(this.nothingSince);
      this.nothingSince = null;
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
    // a new step: the presses not made yet go, the keys already down keep their own time to go up
    this.pending = this.pending.filter((p) => {
      if (p.kind === 'off' && this.down.has(p.midi)) return true;
      this.timers.clearTimeout(p.handle);
      return false;
    });
    const planned = { keys, id: step.id, done: false };
    this.planned = planned;
    const move = ++this.planCount;
    const plannedAt = this.timers.now();
    const moveKeys = planMove(step, this.on!, this.random, { nowMs: plannedAt, lastKeys: this.lastKeys });
    this.lastKeys = lastKeysAfter(moveKeys, step.keys, this.lastKeys);
    // on a clock (Tempo) a key carries the moment the player meant, as a real key's message does: a timer that fires late on
    // a busy machine does not make the note late
    const stampOf = (atMs: number) => (step.dueAtMs === undefined ? this.timers.now() : plannedAt + atMs);
    const lastOn = moveKeys.keys.reduce((last, k, i) => (k.kind === 'on' ? i : last), -1);
    moveKeys.keys.forEach((key, i) => {
      const entry = { handle: null as unknown, kind: key.kind, midi: key.midi, move };
      entry.handle = this.timers.setTimeout(() => {
        this.pending = this.pending.filter((p) => p !== entry);
        if (key.kind === 'on') {
          // the same key still down from the step before goes up first, as a finger lifts before it strikes again
          if (this.down.has(key.midi)) {
            this.send('off', key.midi, 0);
            // its lift planned by the move before goes too: it would cut this note
            this.pending = this.pending.filter((p) => {
              if (p.kind !== 'off' || p.midi !== key.midi || p.move >= move) return true;
              this.timers.clearTimeout(p.handle);
              return false;
            });
          }
          this.down.add(key.midi);
        } else if (!this.down.delete(key.midi)) return;
        if (i === lastOn) {
          planned.done = true;
          this.moves++;
        }
        this.send(key.kind, key.midi, key.velocity, stampOf(key.atMs));
        if (i === lastOn && step.dueAtMs === undefined) this.retryLater(planned);
      }, key.atMs);
      this.pending.push(entry);
    });
  }

  /**
   * The move's last key is down: if the same step is still awaited a while later, the move did not land (a chord tone let go
   * too early, or misread as another tone of the chord) and the player tries it again (`RETRY_AFTER_MS`), as a person would.
   * Only a step with no clock: on a running clock (Tempo) the game moves on by itself.
   */
  private retryLater(planned: { id?: string | number | undefined }): void {
    const entry = { handle: null as unknown, kind: 'retry' as const, midi: -1, move: this.planCount };
    entry.handle = this.timers.setTimeout(() => {
      this.pending = this.pending.filter((p) => p !== entry);
      if (this.planned !== planned || !this.on || !this.awaited || planned.id === undefined || this.awaited.id !== planned.id) return;
      this.planned = null;
      this.consider(this.awaited);
    }, RETRY_AFTER_MS);
    this.pending.push(entry);
  }

  private send(kind: 'on' | 'off', midi: number, velocity: number, timeMs: number = this.timers.now()): void {
    this.notes.emit({ kind, midi, velocity, timeMs, source: AUTOPLAY_SOURCE });
  }

  /**
   * Forget the presses not yet made and let go of every key still down. The keys go up once the event being sent now has
   * reached every listener (this is often called from inside it: the judge hears the last key and the game awaits nothing).
   */
  private cancel(): void {
    this.pending.forEach((p) => this.timers.clearTimeout(p.handle));
    this.pending = [];
    this.planned = null;
    const down = [...this.down];
    this.down.clear();
    if (down.length > 0) this.timers.setTimeout(() => down.forEach((midi) => this.send('off', midi, 0)), 0);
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
