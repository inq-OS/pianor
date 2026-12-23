import wanderers from '../../../content/world/wanderers.json';
import { SNIPPET_PICTURE, TOKENS, VISITORS, type Carrier, type ListDraft, type Prize } from '../../core/errands/errands';
import { SNIPPET_RULES, parseSnippet, type Snippet } from '../../core/errands/snippet';
import { RAMP_MAX_PERCENT, TEMPO_PERCENT } from '../../core/transport';

/**
 * Writing a snippet mission on the teacher's screen (ft_Y_21 rule 8, d318): a new snippet's defaults, the bars marked on the
 * staff, the fields she steps, and the list it is sent as. Pure; `TeacherSnippetScene` draws it.
 * AX-3 provisional: a new snippet starts at four fifths of the piece's tempo and aims at the piece's own, +5 a step, 8 laps.
 */

/** Who can bring it: Kiur, a wanderer, a custom visitor (as on the parent's page). */
export const CARRIERS: readonly Carrier[] = [
  { kind: 'kiur' },
  ...wanderers.wanderers.map((w): Carrier => ({ kind: 'wanderer', id: w.id })),
  ...VISITORS.map((id): Carrier => ({ kind: 'visitor', id })),
];
/** What the finished list pays: the parent's page offers the same kinds. AX-3 provisional: three game coins or two errand coins. */
export const PRIZES: readonly Prize[] = [
  { kind: 'game-coins', count: 3 },
  { kind: 'errand-coins', count: 2 },
  ...TOKENS.map((token): Prize => ({ kind: 'token', token })),
  { kind: 'none' },
];
export const HANDS = ['both', 'left', 'right'] as const;
export type Hand = (typeof HANDS)[number];

export interface SnippetDraft {
  readonly piece: string;
  /** The bars marked on the staff, 0-based as the staff counts them; `last` null after the first tap. */
  readonly bars: { readonly first: number; readonly last: number | null } | null;
  readonly startBpm: number;
  readonly stepBpm: number;
  readonly goalBpm: number;
  readonly goalLaps: number;
  /** The tempos practice can play this piece's section at (`TEMPO_PERCENT.min` to `RAMP_MAX_PERCENT` of its own), in BPM. */
  readonly range: { readonly min: number; readonly max: number };
  readonly hand: Hand;
  /** The hands to choose from: one hand or the other only in a piece for both hands. */
  readonly hands: readonly Hand[];
  /** Indexes into `CARRIERS` and `PRIZES`. */
  readonly carrier: number;
  readonly prize: number;
}

export const SNIPPET_FIELDS = ['startBpm', 'stepBpm', 'goalBpm', 'goalLaps', 'hand', 'carrier', 'prize'] as const;
export type SnippetField = (typeof SNIPPET_FIELDS)[number];
/** Each number field's small and big step; the choices turn by one. */
export const SNIPPET_STEPS: Readonly<Record<SnippetField, readonly [number, number]>> = {
  startBpm: [1, 10], stepBpm: [1, 1], goalBpm: [1, 10], goalLaps: [1, 5], hand: [1, 1], carrier: [1, 1], prize: [1, 1],
};

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const bpm = (v: number, range: { min: number; max: number } = { min: SNIPPET_RULES.minBpm, max: SNIPPET_RULES.maxBpm }) =>
  clamp(Math.round(v), range.min, range.max);
const turn = (i: number, by: number, n: number) => (((i + by) % n) + n) % n;

/**
 * The hands a snippet of a piece can be played with, from the hands the piece is written for: both, or either alone, in a
 * piece for two hands; only its own hand in a piece for one.
 */
export function handChoices(pieceHands: readonly string[]): readonly Hand[] {
  const right = pieceHands.includes('RH'), left = pieceHands.includes('LH');
  if (right && left) return HANDS;
  return right ? ['right'] : left ? ['left'] : ['both'];
}

/** A new snippet of a piece whose own tempo is `pieceBpm` (a quarter a beat), with the hands `handChoices` gives. */
export function newSnippetDraft(piece: string, pieceBpm: number, hands: readonly Hand[]): SnippetDraft {
  const range = {
    min: Math.max(SNIPPET_RULES.minBpm, Math.ceil((pieceBpm * TEMPO_PERCENT.min) / 100)),
    max: Math.min(SNIPPET_RULES.maxBpm, Math.floor((pieceBpm * RAMP_MAX_PERCENT) / 100)),
  };
  const goal = bpm(pieceBpm, range);
  return {
    piece, bars: null, startBpm: Math.min(goal, bpm(pieceBpm * 0.8, range)), stepBpm: SNIPPET_RULES.maxStepBpm, goalBpm: goal, goalLaps: 8, range,
    hand: hands[0] ?? 'both', hands, carrier: 0, prize: 0,
  };
}

/** A tap on bar `bar`: the first tap marks the first bar, the second the last (put in order), a third starts again. */
export function pickBar(draft: SnippetDraft, bar: number): SnippetDraft {
  const b = draft.bars;
  if (b === null || b.last !== null) return { ...draft, bars: { first: bar, last: null } };
  return { ...draft, bars: { first: Math.min(b.first, bar), last: Math.max(b.first, bar) } };
}

/** `draft` with `field` moved by `by`: the step 1 to 5, the laps 1 to 20, the goal never below the start (each pushes the other). */
export function stepSnippet(draft: SnippetDraft, field: SnippetField, by: number): SnippetDraft {
  switch (field) {
    case 'startBpm': {
      const start = bpm(draft.startBpm + by, draft.range);
      return { ...draft, startBpm: start, goalBpm: Math.max(draft.goalBpm, start) };
    }
    case 'goalBpm': {
      const goal = bpm(draft.goalBpm + by, draft.range);
      return { ...draft, goalBpm: goal, startBpm: Math.min(draft.startBpm, goal) };
    }
    case 'stepBpm': return { ...draft, stepBpm: clamp(draft.stepBpm + by, 1, SNIPPET_RULES.maxStepBpm) };
    case 'goalLaps': return { ...draft, goalLaps: clamp(draft.goalLaps + by, 1, SNIPPET_RULES.maxGoalLaps) };
    case 'hand': return { ...draft, hand: draft.hands[turn(draft.hands.indexOf(draft.hand), by, draft.hands.length)]! };
    case 'carrier': return { ...draft, carrier: turn(draft.carrier, by, CARRIERS.length) };
    case 'prize': return { ...draft, prize: turn(draft.prize, by, PRIZES.length) };
  }
}

/** The snippet the draft makes (bars counted from 1), or null until both bars are marked. */
export function snippetOf(draft: SnippetDraft): Snippet | null {
  const b = draft.bars;
  if (b === null || b.last === null) return null;
  return parseSnippet({
    piece: draft.piece, from: b.first + 1, to: b.last + 1, startBpm: draft.startBpm, stepBpm: draft.stepBpm, goalBpm: draft.goalBpm,
    goalLaps: draft.goalLaps, ...(draft.hand === 'both' ? {} : { hand: draft.hand }),
  }) ?? null;
}

/** The most letters of the piece's title in the snippet's list. */
export const LIST_TITLE = 60;

/** The list the snippet is sent as: one snippet errand, the piece's title as its words; null until the snippet is whole. */
export function snippetList(draft: SnippetDraft, to: { id: string; player: string; title: string }): ListDraft | null {
  const snippet = snippetOf(draft);
  if (snippet === null) return null;
  return {
    id: to.id, player: to.player, carrier: CARRIERS[draft.carrier]!, prize: PRIZES[draft.prize]!,
    errands: [{ picture: SNIPPET_PICTURE, words: [...to.title].slice(0, LIST_TITLE).join(''), snippet }],
  };
}
