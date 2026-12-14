/**
 * The practice record's keys of the ear trainer's questions and the scale trainer's shapes (ft_1_51 slice 3), and back. A
 * sounded note is `ear:65`; two notes are the interval between them, up or down in semitones (`ear:up7`, `ear:down3`), so a
 * fifth up is one item from any first note. A scale or a triad is its key, mode, shape and hand
 * (`shape:-3_minor_scale_LH`). Pure: no DOM, no engine.
 */
import type { KeyMode } from '../editor/key';
import { Random } from '../random';
import type { ShapeChoice } from './shapeTrainer';

/** The EZ-220's keys (CLAUDE.md music conventions): a drilled interval's notes stay on them. */
const LOW_KEY = 36;
const HIGH_KEY = 96;

/** The item of an ear question: its one note, or the interval from its first note to its second. */
export function earItem(notes: readonly number[]): string {
  const [first, second] = notes;
  if (first === undefined) throw new RangeError('an ear question needs a note');
  if (second === undefined || second === first) return `ear:${first}`;
  return second > first ? `ear:up${second - first}` : `ear:down${first - second}`;
}

/**
 * The item of one interval from one first note, `eari:60:up4`: the interval pooled over every first note is `earItem`'s; this
 * one keeps how the same interval went from each note (ft_1_10.AC19). Null for a single note.
 */
export function earPairItem(notes: readonly number[]): string | null {
  const [first, second] = notes;
  if (first === undefined || second === undefined || second === first) return null;
  return `eari:${first}:${second > first ? 'up' : 'down'}${Math.abs(second - first)}`;
}

/** The first note and signed semitones of a pair item; null for an item of another kind. */
export function earPairOf(item: string): { midi: number; semitones: number } | null {
  const m = /^eari:(\d{1,3}):(up|down)(\d{1,2})$/u.exec(item);
  return m ? { midi: Number(m[1]), semitones: (m[2] === 'up' ? 1 : -1) * Number(m[3]) } : null;
}

/** The item of an interval quiz answer, `eaq:up4`: whether the student names the interval's number (ft_1_10.AC17). */
export const quizItem = (semitones: number): string => `eaq:${semitones > 0 ? 'up' : 'down'}${Math.abs(semitones)}`;

/** The signed semitones of a quiz item; null for an item of another kind. */
export function quizItemOf(item: string): number | null {
  const m = /^eaq:(up|down)(\d{1,2})$/u.exec(item);
  return m ? (m[1] === 'up' ? 1 : -1) * Number(m[2]) : null;
}

/** What an ear item asks: a note (`midi`), or an interval in semitones, up (positive) or down. Null for another kind. */
export function earItemOf(item: string): { midi: number } | { semitones: number } | null {
  const m = /^ear:(?:(\d{1,3})|(up|down)(\d{1,2}))$/u.exec(item);
  if (!m) return null;
  if (m[1] !== undefined) return { midi: Number(m[1]) };
  return { semitones: (m[2] === 'up' ? 1 : -1) * Number(m[3]) };
}

/**
 * The notes of an ear item's question in a drill: its note, or a first note drawn by `seed` from `keys` (the step's) such that
 * the second stays on the keyboard, else from the middle of it. Null for an item of another kind.
 */
export function earNotesOf(item: string, keys: readonly number[], seed: string): number[] | null {
  const asked = earItemOf(item);
  if (asked === null) return null;
  if ('midi' in asked) return [asked.midi];
  const fits = (k: number) => k + asked.semitones >= LOW_KEY && k + asked.semitones <= HIGH_KEY;
  const firsts = keys.filter(fits);
  const first = firsts.length > 0 ? Random.derive(seed, item).pick(firsts) : asked.semitones > 0 ? 60 : 72;
  return [first, first + asked.semitones];
}

const INTERVAL_NAMES = ['P1', 'm2', 'M2', 'm3', 'M3', 'P4', 'TT', 'P5', 'm6', 'M6', 'm7', 'M7', 'P8'] as const;

/** An interval's short name with its way, + up and - down (the fonts have no arrows): `+P5`, `-m3`; past an octave, the octaves and the rest (`+P8+M2`, `+P8+P8`). */
export function intervalLabel(semitones: number): string {
  const way = semitones > 0 ? '+' : '-';
  const size = Math.abs(semitones);
  if (size <= 12) return `${way}${INTERVAL_NAMES[size]}`;
  // past an octave: the octaves, then what is left over (none when it is whole octaves)
  const octaves = Array.from({ length: Math.floor(size / 12) }, () => 'P8');
  const rest = size % 12;
  return `${way}${[...octaves, ...(rest > 0 ? [INTERVAL_NAMES[rest]!] : [])].join('+')}`;
}

/** The item of a scale or triad of the scale trainer. */
export function shapeItem(choice: ShapeChoice): string {
  return `shape:${choice.fifths}_${choice.mode}_${choice.shape}_${choice.hand}`;
}

/** The choice a shape item stands for; null for an item of another kind. */
export function shapeOfItem(item: string): ShapeChoice | null {
  const m = /^shape:(-?[0-7])_(major|minor)_(scale|triad)_(RH|LH)$/u.exec(item);
  if (!m) return null;
  return { fifths: Number(m[1]), mode: m[2] as KeyMode, shape: m[3] as ShapeChoice['shape'], hand: m[4] as ShapeChoice['hand'] };
}
