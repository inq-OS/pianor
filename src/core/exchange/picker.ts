/**
 * The question picker (ft_1_21.AC24, program-concepts section 3): an exchange's questions drawn from the student's askable
 * pairs (sure pairs in the book), none twice while there are enough (a thin book repeats, d362), at least `weekShare` of them from the week's piece (AX-0: exchange time is school
 * time), the ones where the student's mistakes lie first (ft_1_52 rule 10), the same draw for the same player, visitor and day. A pair is anything with an id and a piece: a learned piece's
 * pair (core_18) or, later, a made one (core_21). Pure.
 */
import type { DayString, PieceId } from '../contracts';
import { Random } from '../random';
import { maxTurns, type ExchangeRules } from './answer';

/** The student's wrong notes at the spots of a pair's answer, by pair id. */
export type Mistakes = ReadonlyMap<string, number>;

export interface Askable {
  readonly id: string;
  readonly piece: PieceId;
}

function shuffled<T>(items: readonly T[], random: Random): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = random.int(0, i);
    [out[i], out[j]] = [out[j]!, out[i]!];
  }
  return out;
}

/** Puts the pairs where the student's mistakes lie first, the most mistakes before fewer, the others in the order they had. */
type Sore = (pairs: readonly Askable[]) => Askable[];

/**
 * A thin book (d362): every pair once, then as many again as the turns need, the week's piece's first, each back at most
 * once and never twice in a row.
 */
function withRepeats(ids: readonly Askable[], count: number, week: PieceId | undefined, random: Random, sore: Sore): string[] {
  const first = sore(shuffled(ids, random));
  const again = [...sore(shuffled(ids.filter((p) => p.piece === week), random)), ...shuffled(ids.filter((p) => p.piece !== week), random)].slice(0, count - ids.length);
  const second = shuffled(again, random);
  // the second round never starts with the pair that ended the first
  if (second.length > 1 && second[0]!.id === first.at(-1)!.id) [second[0], second[1]] = [second[1]!, second[0]!];
  else if (second.length === 1 && second[0]!.id === first.at(-1)!.id) [first[0], first[first.length - 1]] = [first.at(-1)!, first[0]!];
  return [...first, ...second].map((p) => p.id);
}

/**
 * The askable pairs a visitor needs to offer the exchange: `minPairs`, and never fewer than half its turns, since a pair comes
 * back at most once (d362), so tunables set past that wait for a fuller book rather than break.
 */
export const pairsNeeded = (rules: ExchangeRules): number => Math.max(rules.minPairs, Math.ceil(maxTurns(rules) / 2));

/**
 * The exchange's questions in the order asked, or null while fewer than `pairsNeeded` pairs can be asked (the visitor waits).
 * `mistakes` counts, by pair, the wrong notes at the spots of its answer: the week's piece's pairs with any are chosen before
 * its others and asked first (ft_1_52 rule 10).
 */
export function pickQuestions(input: { askable: readonly Askable[]; weekPiece?: PieceId; mistakes?: Mistakes; rules: ExchangeRules; seed: string }): string[] | null {
  const { rules } = input;
  const ids = [...new Map(input.askable.map((p) => [p.id, p])).values()];
  const count = maxTurns(rules);
  if (ids.length < pairsNeeded(rules)) return null;
  const random = new Random(`exchange#${input.seed}`);
  const mistakesOf = (p: Askable) => (p.piece === input.weekPiece ? input.mistakes?.get(p.id) ?? 0 : 0);
  const sore: Sore = (pairs) => [...pairs].sort((a, b) => mistakesOf(b) - mistakesOf(a));
  if (ids.length < count) return withRepeats(ids, count, input.weekPiece, random, sore);
  const week = sore(shuffled(ids.filter((p) => p.piece === input.weekPiece), random));
  const rest = shuffled(ids.filter((p) => p.piece !== input.weekPiece), random);
  const fromWeek = Math.min(week.length, Math.ceil(rules.weekShare * count));
  const chosen = [...week.slice(0, fromWeek), ...rest.slice(0, count - fromWeek)];
  chosen.push(...week.slice(fromWeek, fromWeek + count - chosen.length));
  return sore(shuffled(chosen, random)).map((p) => p.id);
}

/**
 * The week's piece (program-concepts section 8, choice 3, AX-3 provisional): the piece in hand (ft_1_62), else the assigned
 * piece with the nearest due day not yet past, else the piece learned or practised last.
 */
export function weekPiece(input: { inHand?: PieceId | undefined; due: Readonly<Record<PieceId, DayString>>; today: DayString; lastPlayed?: PieceId }): PieceId | undefined {
  if (input.inHand !== undefined) return input.inHand;
  const next = Object.entries(input.due).filter(([, day]) => day >= input.today).sort(([, a], [, b]) => a.localeCompare(b))[0];
  return next?.[0] ?? input.lastPlayed;
}

/** The due day of each piece on the player's roads (ft_1_45): a piece node's due day by its piece, the earliest not before `today` kept. */
export function pieceDues(today: DayString, roads: readonly { plan: { nodes: readonly { id: string; kind: string; ref?: string | undefined }[] }; due: Readonly<Record<string, DayString>> }[]): Record<PieceId, DayString> {
  const out: Record<PieceId, DayString> = {};
  for (const { plan, due } of roads) {
    for (const node of plan.nodes) {
      const day = due[node.id];
      if (node.kind !== 'piece' || node.ref === undefined || day === undefined || day < today) continue;
      const before = out[node.ref];
      if (before === undefined || day < before) out[node.ref] = day;
    }
  }
  return out;
}
