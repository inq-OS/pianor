/**
 * Chords in the practice record (ft_1_51 slice 2): a chord's item key, the chords a piece asks for, and the chords the student
 * played in pieces. A chord is one item whatever its inversion, octave or spelling: its root's pitch class and its quality
 * (`chord:Bb-minor`), the root named as the chord trainer's content writes it (flats, and sharps for C#, F# and G# minor).
 * In a piece, the notes one hand presses together are a chord when they hold three pitch classes or more that make one of the
 * content's qualities exactly. `AX-3 provisional:` a chord split between the hands is not one (TODO(R2) in ft_1_51). Pure: no
 * DOM, no engine.
 */
import type { Chart } from '../chart';
import type { PlayStep } from '../judge/steps';
import type { JudgeEvent } from '../judge/types';
import { chordItem, type ChordContent } from './chordTrainer';
import type { ItemAnswer } from './noteBook';

type Qualities = ChordContent['qualities'];

export { chordItem, chordOfItem, itemOfChord } from './chordTrainer';

/**
 * The chord some keys make: three pitch classes or more that are exactly one quality over one of them as root; the lowest
 * key's pitch class is tried as root first (C6 and Am7 share their keys: with A in the bass it is Am7). Null when none fits.
 */
export function chordOfKeys(qualities: Qualities, midis: readonly number[]): string | null {
  const pcs = [...new Set(midis.map((m) => m % 12))];
  if (pcs.length < 3) return null;
  const bass = Math.min(...midis) % 12;
  const roots = [bass, ...pcs.filter((pc) => pc !== bass)];
  for (const root of roots) {
    for (const q of qualities) {
      if (q.intervals.length !== pcs.length) continue;
      const set = new Set(q.intervals.map((i) => (root + i) % 12));
      if (set.size === pcs.length && pcs.every((pc) => set.has(pc))) return chordItem(root, q);
    }
  }
  return null;
}

/** A chord a step of a piece asks for: its item and its keys. */
export interface PieceChord {
  readonly item: string;
  readonly midis: readonly number[];
}

/** Per step index, the chords its notes make, one hand at a time (a track without a hand counts as one hand). */
export function pieceChords(chart: Chart, steps: readonly PlayStep[], qualities: Qualities): ReadonlyMap<number, readonly PieceChord[]> {
  const out = new Map<number, PieceChord[]>();
  const handOf = new Map(chart.tracks.map((t) => [t.id, t.hand ?? t.id]));
  for (const step of steps) {
    const byHand = new Map<string, number[]>();
    for (const i of step.noteIndices) {
      const note = chart.notes[i]!;
      const hand = handOf.get(note.track) ?? note.track;
      byHand.set(hand, [...(byHand.get(hand) ?? []), note.midi]);
    }
    const chords = [...byHand.values()].flatMap((midis) => {
      const item = chordOfKeys(qualities, midis);
      return item ? [{ item, midis }] : [];
    });
    if (chords.length > 0) out.set(step.index, chords);
  }
  return out;
}

/**
 * The chords the student played in pieces (ft_1_51 rule 1), from the judge's events: each chord of a step is asked once a
 * pass; it is missed when a press meant for one of its keys was wrong or one of its keys ran out (a wrong press meant for another
 * part of the step is not its miss); played through
 * right at once it keeps how late its last key came (0 when on time or early). A chord read off its notes' shown names is
 * not kept, and one left halfway with no miss is not kept either. Never saved.
 */
export class PieceChordTally {
  private open = new Map<string, { item: string; left: Set<number>; missed: boolean; late: number | null }>();
  private seen = new Set<string>();
  private lastStep = -1;
  private answers: ItemAnswer[] = [];

  constructor(private readonly chords: ReadonlyMap<number, readonly PieceChord[]>) {}

  /** One judge event; other kinds are passed over. */
  judged(event: JudgeEvent): void {
    if (event.type === 'PieceCompleted') {
      this.newPass();
      return;
    }
    if (event.type !== 'NoteJudged' && event.type !== 'NoteMissed') return;
    if (event.stepIndex < this.lastStep) this.newPass();
    if (event.stepIndex !== this.lastStep) this.closeOthers(event.stepIndex);
    this.lastStep = event.stepIndex;
    if (event.hints.noteNames) return;
    const midi = event.type === 'NoteJudged' && event.verdict === 'wrong' ? event.expectedMidi : event.midi;
    (this.chords.get(event.stepIndex) ?? []).forEach((chord, i) => {
      if (!chord.midis.includes(midi)) return;
      const key = `${event.stepIndex}:${i}`;
      if (this.seen.has(key)) return;
      let entry = this.open.get(key);
      if (!entry) {
        entry = { item: chord.item, left: new Set(chord.midis), missed: false, late: null };
        this.open.set(key, entry);
      }
      // the judge's firstTry is the whole step's: a wrong press meant for another part does not blame this chord, so only a
      // wrong press nearest one of its own keys (or one of them running out) is its miss
      if (event.type === 'NoteJudged' && event.verdict === 'correct') {
        entry.left.delete(midi);
        if (event.intervalErrorMs !== null) entry.late = Math.max(entry.late ?? 0, Math.round(event.intervalErrorMs), 0);
      } else {
        entry.missed = true;
        entry.left.delete(midi);
      }
      if (entry.missed || entry.left.size === 0) this.close(key);
    });
  }

  /** A new pass (the run started over): every chord may be asked again. */
  newPass(): void {
    this.closeOthers(null);
    this.seen = new Set();
    this.lastStep = -1;
  }

  /** The answers so far, taken out (each kept once). */
  take(): ItemAnswer[] {
    const taken = this.answers;
    this.answers = [];
    return taken;
  }

  private close(key: string): void {
    const entry = this.open.get(key);
    if (!entry) return;
    this.open.delete(key);
    this.seen.add(key);
    if (entry.missed) this.answers.push({ item: entry.item, firstTry: false });
    else if (entry.left.size === 0) this.answers.push(entry.late === null ? { item: entry.item, firstTry: true } : { item: entry.item, firstTry: true, lateMs: entry.late });
  }

  /** Every open chord not of step `keep` is closed: the run moved on (a chord half played and never missed is not kept). */
  private closeOthers(keep: number | null): void {
    for (const key of [...this.open.keys()]) if (keep === null || !key.startsWith(`${keep}:`)) this.close(key);
  }
}
