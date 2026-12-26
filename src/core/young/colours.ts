/**
 * The colours of the young player's notes (ft_1_61 rule 7): one colour for each letter, so a note on the screen matches a
 * sticker of the same colour on its key. Two sets: the classroom rainbow of bells and tubes (C red to B violet), and a
 * colour-blind set (the Okabe-Ito colours in the same order) that gives each letter a shape of its own too, so no student
 * depends on colour alone. Pure data: the screens draw it.
 */
import type { Spelling } from '../chart/pitch';
import { noteLabel, type NoteNaming } from '../text/noteName';
import type { FadeStep, NoteFades } from './fading';
import { staffTintOf, youngHelpOn, type StaffTint, type YoungPlayer } from './youngPlayer';

export type Letter = Spelling['step'];
export const LETTERS: readonly Letter[] = ['C', 'D', 'E', 'F', 'G', 'A', 'B'];

/** A shape of the colour-blind set; the classroom set draws every note round. */
export type DotShape = 'circle' | 'square' | 'triangle' | 'diamond' | 'pentagon' | 'hexagon' | 'star';

export interface NoteColour {
  /** The fill, 0xRRGGBB. */
  readonly fill: number;
  /** The letter's ink on that fill: light on a dark colour, dark on a light one. */
  readonly ink: number;
  readonly shape: DotShape;
}

export type ColourSet = 'classroom' | 'blind';
export const COLOUR_SETS: readonly ColourSet[] = ['classroom', 'blind'];

const LIGHT_INK = 0xffffff;
const DARK_INK = 0x1e1b2e;

const CLASSROOM: Record<Letter, NoteColour> = {
  C: { fill: 0xe53935, ink: LIGHT_INK, shape: 'circle' },
  D: { fill: 0xfb8c00, ink: DARK_INK, shape: 'circle' },
  E: { fill: 0xfdd835, ink: DARK_INK, shape: 'circle' },
  F: { fill: 0x43a047, ink: LIGHT_INK, shape: 'circle' },
  G: { fill: 0x00acc1, ink: LIGHT_INK, shape: 'circle' },
  A: { fill: 0x3949ab, ink: LIGHT_INK, shape: 'circle' },
  B: { fill: 0x8e24aa, ink: LIGHT_INK, shape: 'circle' },
};

/** Okabe and Ito (2002), in rainbow order; each letter a shape of its own. */
const BLIND: Record<Letter, NoteColour> = {
  C: { fill: 0xd55e00, ink: LIGHT_INK, shape: 'circle' },
  D: { fill: 0xe69f00, ink: DARK_INK, shape: 'square' },
  E: { fill: 0xf0e442, ink: DARK_INK, shape: 'triangle' },
  F: { fill: 0x009e73, ink: LIGHT_INK, shape: 'diamond' },
  G: { fill: 0x56b4e9, ink: DARK_INK, shape: 'pentagon' },
  A: { fill: 0x0072b2, ink: LIGHT_INK, shape: 'hexagon' },
  B: { fill: 0xcc79a7, ink: DARK_INK, shape: 'star' },
};

export function noteColour(letter: Letter, set: ColourSet): NoteColour {
  return (set === 'blind' ? BLIND : CLASSROOM)[letter];
}

/** A letter as this player reads it, on a bubble, a key or a sticker: with H naming the B is an H (d087). */
export const letterText = (letter: Letter, naming: NoteNaming): string => noteLabel({ step: letter, alter: 0, octave: 4 }, naming);

/** The letter of a white key (null for a black key). */
export function whiteKeyLetter(midi: number): Letter | null {
  const pc = ((midi % 12) + 12) % 12;
  const at = [0, 2, 4, 5, 7, 9, 11].indexOf(pc);
  return at < 0 ? null : LETTERS[at]!;
}

/** How a young player's staff is coloured (ft_1_61 rule 10): the colour set, the letters in the notes and the tinted lines and spaces. */
export interface ColourLook {
  readonly set: ColourSet;
  readonly letters: boolean;
  /** How the player reads the letters (d087). */
  readonly naming: NoteNaming;
  /** The lines and spaces tinted: those the piece writes a note on, every one, or none. */
  readonly tint: StaffTint;
  /** Ticks, rings and crosses under the notes played (rule 10); without them, the notes shine, light or fade (rule 11). */
  readonly marks: boolean;
  /** A note right at first try shines (rule 11). */
  readonly shine: boolean;
  /** Each note drags a stripe as long as it lasts (rule 16). */
  readonly stripes: boolean;
  /** A stripe is painted along with the held key (rule 8), not at once. */
  readonly holds: boolean;
  /** How far each written note's colours have faded, by its place (rule 17, `fadePlace`); absent, every note has them all. */
  readonly fades?: Readonly<Record<string, FadeStep>>;
}

/**
 * A young player's colour staff, by the teacher's switches; `null` (the plain staff) for any other player or with the colour
 * staff off. `fades`: the notes learned so far, shown as they stand while the teacher lets them fade (rule 17).
 */
export function colourLookOf(young: YoungPlayer | undefined, fades: NoteFades = {}, naming: NoteNaming = 'B'): ColourLook | null {
  if (!young || !youngHelpOn(young, 'staffColours')) return null;
  const steps = Object.entries(fades).filter(([, f]) => f.step > 0).map(([place, f]) => [place, f.step] as const);
  return { set: young.colours ?? 'classroom', letters: youngHelpOn(young, 'letters'), naming, tint: staffTintOf(young), marks: youngHelpOn(young, 'marks'), shine: youngHelpOn(young, 'shine'), stripes: youngHelpOn(young, 'stripes'), holds: youngHelpOn(young, 'holds'), ...(youngHelpOn(young, 'fades') && steps.length > 0 ? { fades: Object.fromEntries(steps) } : {}) };
}

/** The colour of each white key's sticker (ft_1_61 rule 10), by MIDI number over the whole MIDI range: the key matches its notes. */
export function keyColours(set: ColourSet): Map<number, number> {
  const colours = new Map<number, number>();
  for (let midi = 0; midi <= 127; midi++) {
    const letter = whiteKeyLetter(midi);
    if (letter) colours.set(midi, noteColour(letter, set).fill);
  }
  return colours;
}
