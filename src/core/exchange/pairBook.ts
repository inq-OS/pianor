/**
 * Pairs in the book (ft_1_22.AC11, AC12; program-concepts section 5): the question-and-answer pairs of the student's pieces
 * (core_18) that are the exchange's vocabulary. A pair of a learned piece is *mine* from the day it was learned; a pair of a
 * piece a character taught, or a pair asked in an exchange, is *heard* from that day and *mine* once answered with no wrong
 * key on a later day. Derived from the world and the learning record (d092); nothing turns mine back to heard (AX-1.1). Pure.
 */
import type { DayString, PieceId } from '../contracts';
import type { PairDays, WorldState } from '../island/worldState';
import type { Pair } from '../phrases';

export type PairState = 'heard' | 'mine';
export interface BookPair {
  readonly pair: string;
  readonly state: PairState;
  readonly heardOn: DayString;
  readonly mineOn?: DayString;
}

const earliest = (...days: (DayString | undefined)[]): DayString | undefined => days.filter((d) => d !== undefined).sort()[0];

/**
 * The book's pairs, in the order of `pairs` (the student's pieces' pairs, as core_18 finds them); unsure pairs and pairs of
 * pieces neither learned, taught, played well on two days nor asked are left out. `learnedOn` is the day each learned piece
 * was learned (ft_1_32); `wellOn` the days each piece was played through well (`wellPlayDays`).
 */
export function pairBook(input: { pairs: readonly Pair[]; learnedOn: Readonly<Record<PieceId, DayString>>; world: WorldState; wellOn?: Readonly<Record<PieceId, readonly DayString[]>> }): BookPair[] {
  // a piece played through well on two different days is heard from the second (d362)
  const wellOn = (piece: PieceId) => [...new Set(input.wellOn?.[piece] ?? [])].sort()[1];
  const taughtOn = (piece: PieceId) =>
    earliest(...Object.values(input.world.met).filter((m) => m.taught.includes(piece)).map((m) => m.taughtOn?.[piece] ?? m.lastDay));
  return input.pairs.flatMap((p): BookPair[] => {
    if (p.confidence !== 'sure') return [];
    const record = input.world.pairs?.[p.id];
    const learned = input.learnedOn[p.piece];
    const heardOn = earliest(learned, record?.heardOn, taughtOn(p.piece), wellOn(p.piece));
    if (heardOn === undefined) return [];
    const mineOn = earliest(learned, record?.mineOn);
    return [{ pair: p.id, state: mineOn ? 'mine' : 'heard', heardOn, ...(mineOn ? { mineOn } : {}) }];
  });
}

/**
 * An exchange's asked pairs written into the world: each pair heard from its first day, or from `heardOn` when the book already
 * had it (a taught piece); answered with no wrong key on a later day makes it mine. A pair asked but not answered passes no `wrong`.
 */
export function recordAnswers(world: WorldState, answered: readonly { pair: string; wrong?: number; heardOn?: DayString }[], day: DayString): WorldState {
  const pairs: Record<string, PairDays> = { ...world.pairs };
  for (const a of answered) {
    const before: PairDays = pairs[a.pair] ?? { heardOn: earliest(a.heardOn, day)! };
    const heardOn = earliest(before.heardOn, a.heardOn)!;
    const mine = !before.mineOn && a.wrong === 0 && day > heardOn;
    pairs[a.pair] = { ...before, heardOn, ...(mine ? { mineOn: day } : {}) };
  }
  return { ...world, pairs };
}
