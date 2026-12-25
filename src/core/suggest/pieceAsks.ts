/**
 * What a piece asks that a trainer can practise on its own (core_26 rule 11): the scale of its key and its chords, as the items
 * of the scales and the chords trainer. Read from the notes alone, a hand at a time. Pure.
 */
import type { Spelling } from '../chart/pitch';
import type { Chart, ChartNote } from '../chart/schema';
import { itemOfChord, parseChord, type ChordContent } from '../trainer/chordTrainer';
import { nameChord } from '../trainer/chordNamer';
import { scaleSpellings } from '../trainer/scaleChart';
import { shapeItem } from '../trainer/trainerItems';

/** `AX-3 provisional`: a chord counts from this many bars of the piece on; one met in passing is not worth an exercise. */
export const CHORD_BARS = 2;

export interface PieceAsks {
  /** The key's scale for each hand whose part goes through all of its notes; a minor key's as written by its signature, so not for a part that only has its raised notes; none for an old mode, which the trainer has not. */
  readonly shape: readonly string[];
  /** The chords one hand strikes together, or breaks over a bar with nothing else in it, the one in the most bars first. */
  readonly chord: readonly string[];
}

const handsOf = (chart: Chart) => chart.tracks.filter((t) => t.role === 'play').flatMap(({ id, hand }) => (hand ? [{ hand, notes: chart.notes.filter((n) => n.track === id) }] : []));

/** The first step of the chords trainer that asks for `item`, not one of two chords in a row; -1 for none. */
export const chordStepOf = (content: ChordContent, item: string): number =>
  content.steps.findIndex((step) => !step.progression && step.chords.some((name) => itemOfChord(content, parseChord(content, name)) === item));

/** What `chart` asks of the scales and the chords trainer, only what they can ask. */
export function pieceAsks(chart: Chart, content: ChordContent): PieceAsks {
  const hands = handsOf(chart), key = chart.keyMap[0];
  const named = ({ step, alter }: Pick<Spelling, 'step' | 'alter'>) => `${step}${alter}`;
  const scale = key === undefined || key.colour ? [] : scaleSpellings(key.fifths, key.mode).map(named);
  const holdsScale = (notes: readonly ChartNote[]) => { const has = new Set(notes.map((n) => named(n.spelling))); return scale.every((note) => has.has(note)); };
  const shape = key === undefined || key.colour ? [] : hands.filter(({ notes }) => holdsScale(notes))
    .map(({ hand }) => shapeItem({ fifths: key.fifths, mode: key.mode, shape: 'scale', hand }));
  const bars = new Map<string, Set<number>>();
  const name = (notes: readonly ChartNote[]) => {
    const chord = nameChord(content, notes.map((n) => n.midi));
    if (chord === null) return;
    const item = itemOfChord(content, chord);
    bars.set(item, (bars.get(item) ?? new Set()).add(notes[0]!.bar));
  };
  for (const { notes } of hands) for (const by of ['tick', 'bar'] as const) for (const at of new Set(notes.map((n) => n[by]))) name(notes.filter((n) => n[by] === at));
  const chord = [...bars].filter(([item, { size }]) => size >= CHORD_BARS && chordStepOf(content, item) >= 0).sort((a, b) => b[1].size - a[1].size).map(([item]) => item);
  return { shape, chord };
}

