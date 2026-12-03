/**
 * The chord wheel (ft_1_48): the circle of fifths regrown, when its hub is pressed, into three rings of chords with the
 * chosen key turned to the top. The major chords are the inner ring, one a step as on the circle. The minor chords are the
 * middle ring in half steps: over each major its iii, between a major and its dominant its vi, so every minor stands twice.
 * The diminished chords stand on the rim's plates, each over the major it is the vii° of. A frame at the top holds the
 * key's seven chords as a pyramid (vii° over ii iii vi over IV I V), and the chords that lead into its own (II and III of a
 * major key, V of a minor key) are marked beside it. Pure: the overlay only draws it.
 */
import { pitchClass, spellingToMidi, type Spelling } from '../chart/pitch';
import { keyChords, seventhOf, stackOn, type KeyChord } from '../trainer/keyChords';
import { scaleSpellings } from '../trainer/scaleChart';
import { noteLabel, type NoteNaming } from '../text/noteName';
import { HUB_REACH, spellingsOf, stepOfFifths, tonicStep, type CircleKey, type CirclePoint } from './circleOfFifths';

export type ChordRing = 'major' | 'minor' | 'dim';

/** A chord a cell plays: the key's own (its degree and numeral), or one marked beside the frame. */
export type WheelChord = Pick<KeyChord, 'notes' | 'midi' | 'quality' | 'seventh'> & { readonly degree: number };

export interface ChordWheelCell {
  readonly kind: ChordRing;
  /** Where it stands from the top, in half steps (15 degrees) clockwise: a major or diminished cell on an even place, -10 to 12. */
  readonly offset: number;
  /** Its middle, in radians clockwise from straight up. */
  readonly angle: number;
  /** The pitch class of its chord's root. */
  readonly root: number;
  /** In the frame (the key's own chords), marked beside it (a chord leading into the key's), or neither. */
  readonly role: 'window' | 'secondary' | null;
  readonly numeral: string | null;
  /** The chord it plays, spelled from the key: only a framed or marked cell has one. */
  readonly chord: WheelChord | null;
  /** The chord its name is written from: its own chord, or for any other cell the chord of its root in its own major's scale. */
  readonly named: WheelChord;
  /** The key a click on it turns the wheel to (outside the frame): a major's major key, a minor's minor key; none for a diminished. */
  readonly key: CircleKey | null;
  /** The middle of its name; a framed or marked cell's numeral stands under it (nearer the hub) and its seventh over it. */
  readonly nameAt: CirclePoint;
  readonly numeralAt: CirclePoint | null;
  readonly seventhAt: CirclePoint | null;
}

export interface ChordWheelLayout {
  readonly cx: number;
  readonly cy: number;
  /** From the middle out: the hub, the paper disc round it (the key's plate), the major ring, the minor ring, the rim's edge. */
  readonly radii: { readonly hub: number; readonly disc: number; readonly major: number; readonly minor: number; readonly edge: number };
  /** The key chosen, and the major step turned to the top (a minor key's relative major). */
  readonly key: CircleKey;
  readonly top: number;
  /** The middle of the key's plate under the I, which shows its count of sharps or flats. */
  readonly keyPlateAt: CirclePoint;
  readonly cells: readonly ChordWheelCell[];
}

/** The rings' outer edges as parts of the radius: the rim is the helm's own, as on the circle. */
const HUB = 0.1;
const DISC = 0.21;
const MAJOR = 0.5;
const MINOR = 0.76;
/** A framed cell's three lines as parts of its ring's depth from the ring's middle: the seventh outward, the name, the numeral inward. */
const SEVENTH_AT = -0.32;
const NAME_AT = 0;
const NUMERAL_AT = 0.32;
/** How far a marked cell's name and numeral stand either side of its middle, in art pixels. */
const MARK_APART = 4;
/** How far from the middle of a seventh's label a press still plays the seventh, across and up or down, in art pixels. */
const SEVENTH_REACH = { x: 9, y: 3 };
const HALF_STEP = Math.PI / 12;

/** An offset in half steps brought into -11..12. */
function wrap(offset: number): number {
  const m = ((offset % 24) + 24) % 24;
  return m > 12 ? m - 24 : m;
}

/**
 * The spelling of a step's key: the one with fewer signs (B, not C flat), and at the bottom, where both have six, the one on
 * the side of the key chosen (G flat for a flat key, F sharp otherwise).
 */
function sideOf(step: number, keyFifths: number): number {
  const spellings = spellingsOf(step).sort((a, b) => Math.abs(a) - Math.abs(b));
  if (spellings.length > 1 && Math.abs(spellings[0]!) === Math.abs(spellings[1]!)) return keyFifths < 0 ? -6 : 6;
  return spellings[0]!;
}

const TRIAD: Readonly<Record<KeyChord['quality'], readonly number[]>> = { major: [0, 4, 7], minor: [0, 3, 7], diminished: [0, 3, 6] };

/** A triad on `root` (`stackOn`). */
function triadOn(root: Spelling, quality: KeyChord['quality']): Spelling[] {
  return stackOn(root, TRIAD[quality]);
}

/** A chord outside the key's own: a marked one is a dominant, so its seventh is the dominant seventh; the rest stack their own. */
const asChord = (notes: Spelling[], quality: KeyChord['quality'], degree: number): WheelChord => ({
  notes, midi: notes.map(spellingToMidi), quality, degree,
  seventh: seventhOf(stackOn(notes[0]!, quality === 'major' ? [0, 4, 7, 10] : quality === 'minor' ? [0, 3, 7, 10] : [0, 3, 6, 10])),
});

/**
 * The chord wheel laid out in a round area of `radius` about (`cx`, `cy`) with `key` at the top. A major key's chords: I on
 * the top major cell, IV and V either side, ii iii vi on the minor cells over them, vii° on the top plate. A minor key is
 * framed in its relative major's cells, named from its own tonic (i on the vi cell; the natural minor, AX-3 provisional).
 */
export function chordWheelLayout(area: { cx: number; cy: number; radius: number }, key: CircleKey): ChordWheelLayout {
  const { cx, cy, radius } = area;
  const radii = { hub: radius * HUB, disc: radius * DISC, major: radius * MAJOR, minor: radius * MINOR, edge: radius };
  const top = stepOfFifths(key.fifths);
  const point = (angle: number, r: number): CirclePoint => ({ x: Math.round(cx + Math.sin(angle) * r), y: Math.round(cy - Math.cos(angle) * r) });
  const ringMiddle: Record<ChordRing, number> = { major: (radii.disc + radii.major) / 2, minor: (radii.major + radii.minor) / 2, dim: (radii.minor + radii.edge) / 2 };
  const ringDepth: Record<ChordRing, number> = { major: radii.major - radii.disc, minor: radii.minor - radii.major, dim: radii.edge - radii.minor };

  // the key's own chords, by the place they take in the frame: a major key's degrees 1..7, a minor key's from its own tonic
  const own = keyChords(key.fifths, key.mode);
  const frameOf = key.mode === 'major'
    ? { 'major:0': 1, 'minor:-1': 2, 'minor:0': 3, 'major:-2': 4, 'major:2': 5, 'minor:1': 6, 'dim:0': 7 }
    : { 'minor:1': 1, 'dim:0': 2, 'major:0': 3, 'minor:-1': 4, 'minor:0': 5, 'major:-2': 6, 'major:2': 7 };
  // the chords that lead into the key's, major chords on scale steps outside it: II and III (V of V, V of vi), or a minor key's V
  const scale = scaleSpellings(key.fifths, key.mode);
  const marked: Record<string, { numeral: string; chord: WheelChord }> = key.mode === 'major'
    ? { 'major:4': { numeral: 'II', chord: asChord(triadOn(scale[1]!, 'major'), 'major', 2) }, 'major:8': { numeral: 'III', chord: asChord(triadOn(scale[2]!, 'major'), 'major', 3) } }
    : { 'major:8': { numeral: 'V', chord: asChord(triadOn(scale[4]!, 'major'), 'major', 5) } };

  const cell = (kind: ChordRing, offset: number, root: number, key: CircleKey | null, fallback: () => WheelChord): ChordWheelCell => {
    const angle = offset * HALF_STEP;
    const place = `${kind}:${offset}`;
    const degree = (frameOf as Record<string, number>)[place];
    const ownChord = degree === undefined ? null : own[degree - 1]!;
    const mark = marked[place];
    const role = ownChord ? 'window' : mark ? 'secondary' : null;
    const middle = point(angle, ringMiddle[kind]);
    const chord = ownChord ? { notes: ownChord.notes, midi: ownChord.midi, quality: ownChord.quality, degree: ownChord.degree, seventh: ownChord.seventh } : mark ? mark.chord : fallback();
    return {
      kind, offset, angle, root, role, key,
      numeral: ownChord?.numeral ?? mark?.numeral ?? null,
      chord: role ? chord : null,
      named: chord,
      ...placesOf(role, middle, ringDepth[kind]),
    };
  };

  const cells: ChordWheelCell[] = [];
  for (let step = 0; step < 12; step++) {
    const offset = wrap(2 * (step - top));
    const fifths = sideOf(step, key.fifths);
    const majorScale = scaleSpellings(fifths, 'major');
    const tonic = majorScale[0]!;
    cells.push(cell('major', offset, pitchClass(spellingToMidi(tonic)), { fifths, mode: 'major' }, () => asChord(triadOn(tonic, 'major'), 'major', 0)));
    // over the major its iii; between it and its dominant its vi
    const third = majorScale[2]!;
    const thirdStep = tonicStep(pitchClass(spellingToMidi(third)), 'minor');
    cells.push(cell('minor', offset, pitchClass(spellingToMidi(third)), { fifths: sideOf(thirdStep, key.fifths), mode: 'minor' }, () => asChord(triadOn(third, 'minor'), 'minor', 0)));
    const sixth = majorScale[5]!;
    cells.push(cell('minor', wrap(offset + 1), pitchClass(spellingToMidi(sixth)), { fifths, mode: 'minor' }, () => asChord(triadOn(sixth, 'minor'), 'minor', 0)));
    const seventh = majorScale[6]!;
    cells.push(cell('dim', offset, pitchClass(spellingToMidi(seventh)), null, () => asChord(triadOn(seventh, 'diminished'), 'diminished', 0)));
  }
  return { cx, cy, radii, key, top, keyPlateAt: point(0, (radii.hub + radii.disc) / 2 + 0.5), cells };
}

/**
 * Where a cell's words stand. A framed cell, at the top where its ring runs across, holds three lines: its seventh outward,
 * its name, its numeral inward. A marked cell stands to the side, where its ring runs up and down: its name and its numeral
 * side by side, and no seventh's label (its seventh is played on the piano, AX-3 provisional). Any other cell its name.
 */
function placesOf(role: ChordWheelCell['role'], middle: CirclePoint, depth: number): Pick<ChordWheelCell, 'nameAt' | 'numeralAt' | 'seventhAt'> {
  if (role === 'window') {
    const at = (part: number): CirclePoint => ({ x: middle.x, y: Math.round(middle.y + part * depth) });
    return { nameAt: at(NAME_AT), numeralAt: at(NUMERAL_AT), seventhAt: at(SEVENTH_AT) };
  }
  if (role === 'secondary') return { nameAt: { x: middle.x - MARK_APART, y: middle.y }, numeralAt: { x: middle.x + MARK_APART, y: middle.y }, seventhAt: null };
  return { nameAt: middle, numeralAt: null, seventhAt: null };
}

/** The hub (`'hub'`), the cell under a point, or null off the wheel or on the paper disc. */
export function chordWheelHit(layout: ChordWheelLayout, x: number, y: number): ChordWheelCell | 'hub' | null {
  const dx = x - layout.cx;
  const dy = y - layout.cy;
  const r = Math.hypot(dx, dy);
  const { hub, disc, major, minor, edge } = layout.radii;
  if (r < hub * HUB_REACH) return 'hub';
  if (r < disc || r > edge) return null;
  const halfSteps = Math.atan2(dx, -dy) / HALF_STEP;
  const kind: ChordRing = r < major ? 'major' : r < minor ? 'minor' : 'dim';
  const offset = wrap(kind === 'minor' ? Math.round(halfSteps) : 2 * Math.round(halfSteps / 2));
  return layout.cells.find((c) => c.kind === kind && c.offset === offset) ?? null;
}

/** Whether a press at a point on a framed or marked cell is on its seventh's label (it plays the seventh, not the triad). */
export function onSeventh(cell: ChordWheelCell, x: number, y: number): boolean {
  const at = cell.seventhAt;
  return at !== null && Math.abs(x - at.x) <= SEVENTH_REACH.x && Math.abs(y - at.y) <= SEVENTH_REACH.y;
}

/**
 * The framed or marked cell whose chord a set of held keys makes, its triad or its seventh, in any inversion and octave
 * (every pitch class of the chord there and nothing else), or null.
 */
export function chordOnWheel(cells: readonly ChordWheelCell[], keys: readonly number[]): { cell: ChordWheelCell; seventh: boolean } | null {
  const held = new Set(keys.map(pitchClass));
  const same = (midi: readonly number[]) => {
    const chord = new Set(midi.map(pitchClass));
    return chord.size === held.size && [...held].every((pc) => chord.has(pc));
  };
  for (const cell of cells) {
    if (!cell.chord) continue;
    if (same(cell.chord.midi)) return { cell, seventh: false };
    if (same(cell.chord.seventh.midi)) return { cell, seventh: true };
  }
  return null;
}

/** E sharp, B sharp, C flat and F flat as the plain letter they sound (F, C, B, E); any other spelling as it is. */
function plainer(root: Spelling): Spelling {
  const plain: Record<string, Spelling['step']> = { 'E1': 'F', 'B1': 'C', 'C-1': 'B', 'F-1': 'E' };
  const step = plain[`${root.step}${root.alter}`];
  return step ? { step, alter: 0, octave: root.octave } : root;
}

/**
 * A cell's name as the circle writes keys: a capital for a major chord, a small letter for a minor one, a small letter and °
 * for a diminished one (G, e, f#°), in the player's B or H naming. A framed or marked cell's root is spelled from the key;
 * the others with fewer signs (a plain letter for E sharp, B sharp, C flat or F flat: f°, not e#°), the bottom one (six
 * either way) on the key's side.
 */
export function chordCellName(cell: ChordWheelCell, naming: NoteNaming): string {
  const root = noteLabel(cell.chord ? cell.chord.notes[0]! : plainer(cell.named.notes[0]!), naming);
  if (cell.kind === 'major') return root;
  return root.toLowerCase() + (cell.kind === 'dim' ? '°' : '');
}

