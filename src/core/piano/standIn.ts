/**
 * A piano with fewer keys than a piece asks for (ft_1_89 rule 7): the whole piece is played an octave or two away where it
 * fits so, else a note without a key is played on the same letter in the nearest octave there is. The student still reads
 * every note, and no piece can stop them. The judges know nothing of
 * it: a key that stands in reaches them as the note it stands for.
 */
import type { Chart } from '../chart';
import type { Hints, JudgeEvent, NoteEvent, PlayMode, PlayState } from '../judge/types';

export interface PianoKeys {
  readonly low: number;
  readonly high: number;
}

/**
 * The keys of the piano attached now, by its setup; null when it is not known, and every note is then asked as written.
 * Mutable on purpose, as `PIANO_DELAY` is: set by the record of the pianos set up, read at call time.
 */
export const PIANO_KEYS: { now: PianoKeys | null } = { now: null };

/** The key to press for a written note: its own, or the same letter in the nearest octave the piano has. */
export function keyFor(midi: number, keys: PianoKeys | null = PIANO_KEYS.now): number {
  // less than an octave of keys is no piano: such a record changes nothing
  if (!keys || keys.high - keys.low < 11) return midi;
  if (midi < keys.low) return midi + 12 * Math.ceil((keys.low - midi) / 12);
  if (midi > keys.high) return midi - 12 * Math.ceil((midi - keys.high) / 12);
  return midi;
}

/** Which key plays each note of a piece on a piano too short for it. */
export interface KeyPlan {
  readonly keys: PianoKeys;
  /**
   * Semitones the whole piece is moved by, in octaves, because it fits so: its shapes and the distance of the hands stay.
   * 0: it fits nowhere whole, and each note without a key is played on its stand-in (`keyFor`) alone.
   */
  readonly move: number;
}

/** The nearest octaves first, down before up. */
const MOVES = [-12, 12, -24, 24];

const played = (chart: Pick<Chart, 'notes' | 'tracks'>) => {
  const play = new Set(chart.tracks.filter((t) => t.role === 'play').map((t) => t.id));
  return chart.notes.filter((n) => play.has(n.track));
};

/** How `chart` is played on these keys, or null when every note to play has its own key. */
export function keyPlanOf(chart: Pick<Chart, 'notes' | 'tracks'>, keys: PianoKeys | null = PIANO_KEYS.now): KeyPlan | null {
  if (!keys) return null;
  const midis = played(chart).map((n) => n.midi);
  if (midis.every((m) => keyFor(m, keys) === m)) return null;
  const fits = (move: number) => midis.every((m) => m + move >= keys.low && m + move <= keys.high);
  return { keys, move: MOVES.find(fits) ?? 0 };
}

/** The key that plays a written note. */
export function plannedKey(midi: number, plan: KeyPlan | null): number {
  if (!plan) return midi;
  return plan.move === 0 ? keyFor(midi, plan.keys) : midi + plan.move;
}

/** The note a key pressed gives while `awaited` is asked: that note when the key stands in for it, else the key's own. */
export function noteOfKey(midi: number, awaited: number, keys: PianoKeys | null = PIANO_KEYS.now): number {
  return keyFor(awaited, keys) === midi ? awaited : midi;
}

/** Per chart note, the octaves from it to its key, for the marks on the staff: 1 when it is played an octave higher than written. */
export function octavesOff(chart: Pick<Chart, 'notes'>, plan: KeyPlan | null): number[] {
  return plan ? chart.notes.map((n) => (plannedKey(n.midi, plan) - n.midi) / 12) : [];
}

/**
 * A play mode on a piano too short for its chart: a press of a key that stands in for notes of the step awaited is given to
 * the mode as those notes, and its release too. One press plays every note of the step that lies on that key, as a unison
 * of two hands does.
 */
class StandInMode implements PlayMode {
  /** The notes each key held stands for. */
  private readonly down = new Map<number, readonly number[]>();
  private readonly notesAt = new Map<number, number[]>();

  constructor(private readonly chart: Chart, private readonly mode: PlayMode, private readonly plan: KeyPlan) {
    for (const n of played(chart)) this.notesAt.set(n.tick, [...(this.notesAt.get(n.tick) ?? []), n.midi]);
  }

  get id(): string {
    return this.mode.id;
  }

  handle(event: NoteEvent): JudgeEvent[] {
    if (event.kind === 'off' || event.velocity === 0) {
      const notes = this.down.get(event.midi) ?? [event.midi];
      this.down.delete(event.midi);
      return notes.flatMap((midi) => this.mode.handle({ ...event, midi }));
    }
    const notes = this.written(event.midi);
    this.down.set(event.midi, notes);
    return notes.flatMap((midi) => this.mode.handle({ ...event, midi }));
  }

  /**
   * The notes of the step awaited that `key` plays, or the note it is by itself: in a piece moved whole, moved back, so a
   * wrong key is shown where the piece is written. A key beyond the piano's ends (its octave button) is what it says.
   */
  private written(key: number): readonly number[] {
    const { keys, move } = this.plan;
    if (key < keys.low || key > keys.high) return [key];
    if (move !== 0) return [key - move];
    const awaited = this.mode.getState().awaiting[0];
    const step = awaited === undefined ? [] : this.notesAt.get(this.chart.notes[awaited]!.tick) ?? [];
    const notes = [...new Set(step.filter((midi) => plannedKey(midi, this.plan) === key))];
    return notes.length > 0 ? notes : [key];
  }

  advance(nowMs: number): JudgeEvent[] {
    return this.mode.advance?.(nowMs) ?? [];
  }

  standsAt(nowMs: number): number {
    return this.mode.standsAt?.(nowMs) ?? nowMs;
  }

  resumed(): void {
    this.mode.resumed?.();
  }

  setHints(hints: Hints): void {
    this.mode.setHints?.(hints);
  }

  getState(): PlayState {
    return this.mode.getState();
  }
}

/** `mode` as it is played on the attached piano: the mode itself when every note to play has its key. */
export function onPianoKeys(chart: Chart, mode: PlayMode, plan: KeyPlan | null = keyPlanOf(chart)): PlayMode {
  return plan && !(mode instanceof StandInMode) ? new StandInMode(chart, mode, plan) : mode;
}
