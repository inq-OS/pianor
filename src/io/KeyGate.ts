import type { NoteEvent } from '../core/judge/types';
import { CallHold } from '../core/navigation/callHold';
import { callKeys, type EndKeys } from '../core/navigation/pianoNavigation';
import { Emitter } from './emitter';
import type { KeyboardInput, KeyboardStatus, Unsubscribe } from './keyboard';

/** The keyboard before the gate, for the navigation with the piano's keys alone (ft_1_90). */
export interface KeyWatch {
  /** Every key, whatever the screen gets of it. The listener answers whether its screen plays, so that a call is held back from it. `asked`: the piece asks for all the calling keys now, so together they are its music. */
  onEveryKey(listener: (event: NoteEvent, asked: boolean) => boolean): Unsubscribe;
  /** While shut, the screens hear no key: they choose things. A key that went through still gets its release. */
  shut(shut: boolean): void;
}

/**
 * The keyboard as the screens hear it (ft_1_90 rule 11): the player's keys, less those that call the navigation's notes up and
 * those that choose while they are up. The rule of what is held back is `core/navigation/callHold.ts`.
 */
export class KeyGate implements KeyboardInput, KeyWatch {
  readonly id: string;
  private readonly notes = new Emitter<NoteEvent>();
  private readonly watchers = new Set<(event: NoteEvent, asked: boolean) => boolean>();
  private readonly hold = new CallHold<NoteEvent>();
  /** Keys whose press went to nobody, so their release does not either. */
  private readonly kept = new Set<number>();
  private closed = false;
  private asked: readonly number[] = [];
  private timer: ReturnType<typeof setTimeout> | null = null;
  private readonly unsubscribe: Unsubscribe;

  constructor(private readonly source: KeyboardInput, private readonly ends: () => EndKeys | null) {
    this.id = source.id;
    this.unsubscribe = source.onNote((event) => this.hear(event));
  }

  /** The keys the piece asks for now: a calling key among them is music. */
  setAsked(keys: readonly number[]): void {
    this.asked = keys;
  }

  onEveryKey(listener: (event: NoteEvent, asked: boolean) => boolean): Unsubscribe {
    this.watchers.add(listener);
    return () => this.watchers.delete(listener);
  }

  shut(shut: boolean): void {
    this.closed = shut;
    if (!shut) return;
    for (const event of this.hold.answered()) if (event.kind === 'on') this.kept.add(event.midi);
  }

  private hear(event: NoteEvent): void {
    const down = event.kind === 'on' && event.velocity > 0, ends = this.ends();
    // as it was when the key came: the key that puts the notes away is no music either
    const { closed } = this;
    const calls = ends ? callKeys(ends) : [], asked = calls.filter((midi) => this.asked.includes(midi)).length;
    const plays = [...this.watchers].map((watch) => watch(event, asked > 0 && asked === calls.length)).includes(true);
    if ((closed || this.closed) && down) {
      this.kept.add(event.midi);
      return;
    }
    if (down) this.kept.delete(event.midi);
    else if (this.kept.delete(event.midi)) return;
    const key = { down, midi: event.midi, ms: performance.now(), event };
    if (!plays || !ends) this.pass(this.hold.through(key, ends));
    else this.pass(this.hold.key(key, ends, asked > 0));
    this.wait();
  }

  private pass(events: readonly NoteEvent[]): void {
    for (const event of events) this.notes.emit(event);
  }

  /** A lone calling key goes on once its wait is over. */
  private wait(): void {
    if (this.timer !== null) clearTimeout(this.timer);
    const due = this.hold.dueMs;
    this.timer = due === null ? null : setTimeout(() => {
      this.timer = null;
      this.pass(this.hold.release(Math.max(due, performance.now())));
    }, Math.max(0, due - performance.now()));
  }

  getStatus(): KeyboardStatus {
    return this.source.getStatus();
  }

  onNote(listener: (event: NoteEvent) => void): Unsubscribe {
    return this.notes.on(listener);
  }

  onStatus(listener: (status: KeyboardStatus) => void): Unsubscribe {
    return this.source.onStatus(listener);
  }

  /** The keyboard behind the gate stays: its owner disposes it. */
  dispose(): void {
    this.unsubscribe();
    if (this.timer !== null) clearTimeout(this.timer);
    this.notes.clear();
    this.watchers.clear();
  }
}
