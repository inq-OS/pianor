/**
 * The clef changes of an own piece as it keeps them (core_09.AC114): each at a place of one hand, from there on to the next.
 * A right hand starts in the treble clef and a left hand in the bass clef; one that starts in the other says so at the first
 * place of the piece. An edit that moves bars reads the clefs bar by bar, moves the bars and writes them back, as the key and
 * the time are (`changes.ts`), so a clef goes with its bars and one that changes nothing is gone.
 * Pure: it imports only types from model.ts, so model.ts can use these rules without a runtime cycle.
 */
import type { Clef } from '../chart/pitch.ts';
import type { EditorClef, EditorHand, EditorPiece } from './model.ts';

type Clefed = Pick<EditorPiece, 'clefs'>;
/** The clef a hand's staff has with nothing written. */
export const HAND_CLEF: Readonly<Record<EditorHand, Clef>> = { RH: 'treble', LH: 'bass' };
export const otherClef = (clef: Clef): Clef => (clef === 'treble' ? 'bass' : 'treble');

const HANDS = ['RH', 'LH'] as const;
const inTime = (a: { bar: number; start: number }, b: { bar: number; start: number }): number => a.bar - b.bar || a.start - b.start;

/** The clefs of one hand in time order, each really another clef than the one before it; of two at one place the later in the list holds. */
export function clefsOfHand(clefs: readonly EditorClef[] | undefined, hand: EditorHand): EditorClef[] {
  const sorted = (clefs ?? []).filter((c) => c.hand === hand).sort(inTime);
  let now = HAND_CLEF[hand];
  return sorted.filter((c, i) => {
    const next = sorted[i + 1];
    if ((next && inTime(c, next) === 0) || c.clef === now) return false;
    now = c.clef;
    return true;
  });
}

/** The piece with these clefs; one with none has no such field, so it reads as before. */
export function withClefs<P extends Clefed>(piece: P, clefs: readonly EditorClef[]): P {
  const rest = { ...piece };
  delete rest.clefs;
  const kept = HANDS.flatMap((hand) => clefsOfHand(clefs, hand)).sort(inTime);
  return kept.length > 0 ? { ...rest, clefs: kept } : rest;
}

/** One bar's clefs of each hand: the one at its start, and the changes after it. */
export type BarClefs = Readonly<Record<EditorHand, { first: Clef; inside: readonly { start: number; clef: Clef }[] }>>;

/** The clefs of every bar. */
export function clefsPerBar(piece: Clefed & { bars: number }): BarClefs[] {
  const of = { RH: clefsOfHand(piece.clefs, 'RH'), LH: clefsOfHand(piece.clefs, 'LH') };
  const ofBar = (hand: EditorHand, bar: number) => ({
    first: of[hand].filter((c) => inTime(c, { bar, start: 0 }) <= 0).at(-1)?.clef ?? HAND_CLEF[hand],
    inside: of[hand].filter((c) => c.bar === bar && c.start > 0).map(({ start, clef }) => ({ start, clef })),
  });
  return Array.from({ length: piece.bars }, (_, bar) => ({ RH: ofBar('RH', bar), LH: ofBar('LH', bar) }));
}

/** The clefs of `bar`, those of `hands` taken from `from`: pasted bars change the clef of the hands they hold only. */
export const handsClefs = (bar: BarClefs, from: BarClefs, hands: readonly EditorHand[]): BarClefs =>
  ({ RH: hands.includes('RH') ? from.RH : bar.RH, LH: hands.includes('LH') ? from.LH : bar.LH });

/** The clefs a bar put in after this one has: those in force at its end. */
export function clefsAtEnd(bar: BarClefs): BarClefs {
  const end = (hand: EditorHand) => ({ first: bar[hand].inside.at(-1)?.clef ?? bar[hand].first, inside: [] });
  return { RH: end('RH'), LH: end('LH') };
}

/** The clefs a bar put in before this one has: those at its start. */
export const clefsAtStart = (bar: BarClefs): BarClefs => ({ RH: { first: bar.RH.first, inside: [] }, LH: { first: bar.LH.first, inside: [] } });

/** The piece with these clefs, one entry a bar. */
export function withClefsPerBar<P extends Clefed>(piece: P, perBar: readonly BarClefs[]): P {
  return withClefs(piece, perBar.flatMap((of, bar) => HANDS.flatMap((hand) => [{ hand, bar, start: 0, clef: of[hand].first }, ...of[hand].inside.map((c) => ({ hand, bar, ...c }))])));
}
