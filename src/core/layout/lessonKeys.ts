/**
 * The keyboard a lesson draws under its staff, with the finger marks of its steps on it (ft_1_44 rules 1 to 5 and 9): the
 * keys in a box, each mark at its slot along its key, the ties between a finger's marks, the rings of a finger that stays,
 * and the fingers of marks that fall off the range, named at that edge. One layout for the lesson screen (Phaser) and the
 * studio's stage (SVG); both only draw it. Pure: no DOM, no engine.
 */
import { isBlackKey } from '../chart/pitch';
import { DEFAULT_RANGE, marksOffKeyboard, type FingerPlacement, type FingerView, type Hand } from './fingerMarks';

/** A black key's length and width against a white key's. */
const BLACK = { length: 0.6, width: 0.6 } as const;

export interface KeysBox { x: number; y: number; w: number; h: number }

export interface LaidKey { midi: number; x: number; y: number; w: number; h: number; black: boolean }

export interface LaidMark {
  midi: number;
  finger: number;
  hand: Hand;
  /** The step's place in the progression, from 1 (its index, drawn small by the mark). */
  chord: number;
  opacity: number;
  /** The mark's centre and radius. */
  x: number;
  y: number;
  r: number;
  /** A finger that stays on its key from the step before: drawn with a ring. */
  ring: boolean;
  /** A mark of the step in focus. */
  focus: boolean;
}

export interface LaidTie { finger: number; hand: Hand; x1: number; y1: number; x2: number; y2: number; opacity: number }

export interface LessonKeys {
  keys: LaidKey[];
  marks: LaidMark[];
  ties: LaidTie[];
  /** The fingers of the marks below and above the range, each once (an arrow at that edge, d312). */
  off: { below: number[]; above: number[] };
  /** The step in focus, from 1. */
  step: number;
}

/** The keys a lesson's keyboard shows: C3 to C5 (ft_1_44 rule 10's default), widened to every mark of the lesson, white keys at both ends. */
export function lessonKeyRange(chords: readonly (readonly FingerPlacement[])[]): { low: number; high: number } {
  const midis = chords.flat().map((p) => p.midi);
  let low = Math.min(DEFAULT_RANGE.low, ...midis);
  let high = Math.max(DEFAULT_RANGE.high, ...midis);
  while (isBlackKey(low)) low -= 1;
  while (isBlackKey(high)) high += 1;
  return { low, high };
}

/** The keys from `low` to `high` in `box`: the white keys side by side, the black ones over their joins, shorter. */
function layKeys(range: { low: number; high: number }, box: KeysBox): LaidKey[] {
  const whites: number[] = [];
  for (let m = range.low; m <= range.high; m++) if (!isBlackKey(m)) whites.push(m);
  const w = box.w / Math.max(1, whites.length);
  const keys: LaidKey[] = whites.map((midi, i) => ({ midi, x: box.x + i * w, y: box.y, w, h: box.h, black: false }));
  for (let m = range.low; m <= range.high; m++) {
    if (!isBlackKey(m)) continue;
    const left = keys.find((k) => k.midi === m - 1);
    if (left) keys.push({ midi: m, x: left.x + w * (1 - BLACK.width / 2), y: box.y, w: w * BLACK.width, h: box.h * BLACK.length, black: true });
  }
  return keys;
}

/**
 * The marks of `view` on the keyboard of `range` in `box`. A mark's radius lets the slots of the shortest key stand apart, so
 * two marks on one key never overlap (AC1); slot 0 sits at the key's front edge, the last one deepest along it.
 */
export function lessonKeys(view: FingerView, range: { low: number; high: number }, box: KeysBox): LessonKeys {
  const keys = layKeys(range, box);
  const whiteW = keys.find((k) => !k.black)?.w ?? box.w;
  const r = Math.min(whiteW * 0.42, (box.h * BLACK.length) / 6, box.h / 10);
  const at = (m: FingerView['marks'][number]) => {
    const key = keys.find((k) => k.midi === m.midi)!;
    const front = key.y + key.h - r, back = key.y + r;
    const t = m.slotCount <= 1 ? 0 : m.slot / (m.slotCount - 1);
    return { x: key.x + key.w / 2, y: front + (back - front) * t };
  };
  const on = (m: FingerView['marks'][number]) => m.midi >= range.low && m.midi <= range.high;
  const marks: LaidMark[] = view.marks.filter(on).map((m) => ({
    midi: m.midi, finger: m.finger, hand: m.hand, chord: m.chord, opacity: m.opacity, ...at(m), r, ring: view.rings.includes(m), focus: m.chord === view.step,
  }));
  const ties: LaidTie[] = view.ties.filter((t) => on(t.from) && on(t.to)).map((t) => {
    const a = at(t.from), b = at(t.to);
    return { finger: t.finger, hand: t.to.hand, x1: a.x, y1: a.y, x2: b.x, y2: b.y, opacity: t.opacity };
  });
  const off = marksOffKeyboard(view.marks, range);
  const fingers = (ms: readonly { finger: number }[]) => [...new Set(ms.map((m) => m.finger))];
  return { keys, marks, ties, off: { below: fingers(off.below), above: fingers(off.above) }, step: view.step };
}
