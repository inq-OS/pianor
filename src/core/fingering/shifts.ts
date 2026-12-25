/**
 * Where the hand moves along the keyboard (ft_1_30.AC9): from the fingering of each hand (written fingers kept, the rest
 * from `bestFingering`), the white key the thumb lies over. The hand covers five white keys from there (up for the right
 * hand, down for the left), so a broken chord or a stretch inside them is not a move. It moves when the thumb plays
 * another key, or a note falls outside those five keys (the hand goes to where that note's finger lies on its own white
 * key): up the keyboard (to the right) or down (to the left), by that many white keys. The staff shows it as a small
 * arrow. Pure.
 */
import { diatonicIndex, type Chart, type LevelDefinition } from '../chart';
import { chartHands } from './chart';
import { bestFingering, struckKeys, type FingerSlice } from './search';

export interface HandShift {
  /** The chart's index of the note where the hand is in its new place (a chord's lowest key). */
  note: number;
  direction: 'up' | 'down';
  /** How far the thumb moves, in white keys. */
  keys: number;
}

/** The white keys a hand covers from its thumb, the thumb's own included less one. */
const SPAN = 4;

/**
 * Where the thumb lies after a slice with these fingers on these white keys (`keys`, in the slice's order), the hand
 * before having its thumb at `thumb` (null: not placed yet): kept while the thumb plays there or not at all and every key
 * is within the hand's five; else where the thumb plays, or where the first key outside puts it. `placing`: the finger alone says where the hand lies.
 */
function handPlace(hand: 'RH' | 'LH', thumb: number | null, keys: readonly number[], fingers: readonly number[], placing: boolean): number {
  const dir = hand === 'RH' ? 1 : -1;
  const own = (k: number) => keys[k]! - dir * (fingers[k]! - 1);
  const t = fingers.indexOf(1);
  if (t >= 0) return keys[t]!;
  if (thumb === null || placing) return own(0);
  const outside = keys.findIndex((key) => (key - thumb) * dir < 0 || (key - thumb) * dir > SPAN);
  return outside < 0 ? thumb : own(outside);
}

const written = (slice: FingerSlice | undefined): boolean => slice?.fixed?.some((f) => f !== undefined) ?? false;

/**
 * A number that places the hand for the notes after it: on a single key where the hand is set down anew, with no number on
 * the next note. Where every note has one (a study by Czerny), a finger closer than its key is a narrow hand, not a move.
 */
const placesHand = (slices: readonly FingerSlice[], s: number): boolean =>
  slices[s]!.setDown === true && struckKeys(slices[s]!) === 1 && slices[s + 1] !== undefined && !written(slices[s + 1]);

export function handShifts(chart: Chart, level?: Pick<LevelDefinition, 'fingerings'>): HandShift[] {
  const out: HandShift[] = [];
  for (const { hand, notes, sliced } of chartHands(chart, level, true)) {
    const best = bestFingering(hand, sliced.slices);
    // the chart notes of each slice, lowest key first
    const slotted: number[][] = sliced.slices.map(() => []);
    sliced.places.forEach((p, k) => (slotted[p.slice]![p.key] = notes[k]!));
    let thumb: number | null = null;
    best.fingers.forEach((fingers, s) => {
      if (fingers === null) {
        thumb = null;
        return;
      }
      // a key only held on from before has no note here
      const struck = fingers.flatMap((finger, key) => (slotted[s]![key] === undefined ? [] : [{ note: slotted[s]![key]!, finger }]));
      const { note } = struck[0]!;
      const keys = struck.map((k) => diatonicIndex(chart.notes[k.note]!.spelling));
      const here = handPlace(hand, thumb, keys, struck.map((k) => k.finger), placesHand(sliced.slices, s));
      if (thumb !== null && here !== thumb) out.push({ note, direction: here > thumb ? 'up' : 'down', keys: Math.abs(here - thumb) });
      thumb = here;
    });
  }
  return out.sort((a, b) => a.note - b.note);
}

/**
 * The shifts of a practised `section` of `whole` (from its bar `firstBar`), by the section's note index: fingered over the
 * whole piece, so a section never teaches other moves than the piece; a move inside a bar left out is not shown.
 */
export function sectionShiftMap(whole: Chart, section: Chart, firstBar: number, level?: Pick<LevelDefinition, 'fingerings'>): Map<number, HandShift['direction']> {
  const offset = whole.bars[firstBar]?.startTick ?? 0;
  const at = (n: Chart['notes'][number], from: number) => `${n.track}:${n.tick - from}:${n.midi}`;
  const moves = new Map(handShifts(whole, level).map((s) => [at(whole.notes[s.note]!, offset), s.direction]));
  return new Map(section.notes.flatMap((n, i) => {
    const move = moves.get(at(n, 0));
    return move === undefined ? [] : [[i, move] as const];
  }));
}

/** The shifts by chart note index, as the staff draws them. */
export function handShiftMap(chart: Chart, level?: Pick<LevelDefinition, 'fingerings'>): Map<number, HandShift['direction']> {
  return new Map(handShifts(chart, level).map((s) => [s.note, s.direction]));
}
