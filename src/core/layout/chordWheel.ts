/**
 * The chord wheel (ft_1_43): the chords of the key chosen on the circle of fifths, as a window over the circle round its
 * step. A major key's I, IV and V are its own step and the steps either side on the major ring, its ii, vi and iii the same
 * three steps on the minor ring, its vii° the minor ring one step further clockwise; a minor key's window is the same cells,
 * named from its own tonic (i iv v inside, III VI VII outside, ii° beyond). Pure: the overlay only draws it.
 */
import { pitchClass } from '../chart/pitch';
import { noteLabel, type NoteNaming } from '../text/noteName';
import { keyChords, type KeyChord } from '../trainer/keyChords';
import { tonicStep, type CircleKey, type CircleLayout, type CirclePoint, type CircleRing } from './circleOfFifths';

/** One chord of the key and the cell of the circle it stands on. */
export interface ChordCell extends KeyChord {
  readonly step: number;
  /** The ring its name stands on: a major chord on the major ring, a minor or diminished one on the minor ring. */
  readonly ring: CircleRing;
}

/**
 * The key's seven chords, tonic first, each on its cell: the cell whose key has the chord's root for its tonic, in the
 * chord's own quality (a diminished chord on the minor ring of its root, the only cell its name is written on).
 */
export function chordWindow(key: CircleKey): ChordCell[] {
  return keyChords(key.fifths, key.mode).map((chord) => {
    const ring: CircleRing = chord.quality === 'major' ? 'major' : 'minor';
    return { ...chord, ring, step: tonicStep(pitchClass(chord.midi[0]!), ring) };
  });
}

/**
 * The chord of the window on a cell (a step and ring the student clicked), or the chord a set of held keys makes in any
 * inversion and octave (every pitch class of the triad there and nothing else); null for a cell outside the window or keys
 * that make none of the key's chords.
 */
export function chordOnWheel(window: readonly ChordCell[], at: { step: number; ring: CircleRing } | readonly number[]): ChordCell | null {
  if (!Array.isArray(at)) {
    const cell = at as { step: number; ring: CircleRing };
    return window.find((c) => c.step === cell.step && c.ring === cell.ring) ?? null;
  }
  const held = new Set((at as readonly number[]).map(pitchClass));
  return window.find((c) => {
    const chord = new Set(c.midi.map(pitchClass));
    return chord.size === held.size && [...held].every((pc) => chord.has(pc));
  }) ?? null;
}

/**
 * A chord's name on its cell, as the circle writes keys: a capital for a major chord, a small letter for a minor one, a small
 * letter and ° for a diminished one (G, e, f#°); its root spelled from the key (A flat in D flat major, G sharp in A major),
 * in the player's B or H naming.
 */
export function chordCellName(cell: ChordCell, naming: NoteNaming): string {
  const root = noteLabel(cell.notes[0]!, naming);
  if (cell.quality === 'major') return root;
  return root.toLowerCase() + (cell.quality === 'diminished' ? '°' : '');
}

/**
 * Where a cell's chord name and its numeral stand (their middles), so the two never meet whatever way the cell faces. The
 * major ring is shallow but wide across: the name over the numeral, a line apart, round the cell's middle. The minor ring is
 * deep but narrows to the hub: one behind the other on the line from the hub through the cell, the name where the key's name
 * stands and the numeral nearer the hub.
 */
export function chordCellPlaces(layout: CircleLayout, cell: { step: number; ring: CircleRing }): { name: CirclePoint; numeral: CirclePoint } {
  const { hub, minor } = layout.radii;
  const step = layout.steps[cell.step]!;
  if (cell.ring === 'major') return { name: { x: step.majorAt.x, y: step.majorAt.y - 4 }, numeral: { x: step.majorAt.x, y: step.majorAt.y + 4 } };
  const at = (r: number): CirclePoint => ({ x: Math.round(layout.cx + Math.sin(step.angle) * r), y: Math.round(layout.cy - Math.cos(step.angle) * r) });
  return { name: at(hub + (minor - hub) * 0.77), numeral: at(hub + (minor - hub) * 0.43) };
}
