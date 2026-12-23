import { HELPER_RULES, type HelperAsk } from '../../core/plans/helper';
import type { Hand } from './snippetForm';

/**
 * Writing a teacher's helper on the teacher's screen (ft_1_55 rule 6): the bars marked on the piece's staff (2 to 4), the
 * hand, the clean plays and the days. Pure; `TeacherHelperScene` draws it. AX-3 provisional: the numbers of `HELPER_RULES`.
 */
export interface HelperDraft {
  readonly piece: string;
  /** The bars of the piece, for the check on send. */
  readonly barCount: number;
  /** The bars marked, 0-based as the staff counts them; `last` null after the first tap. */
  readonly bars: { readonly first: number; readonly last: number | null } | null;
  readonly hand: Hand;
  readonly hands: readonly Hand[];
  readonly plays: number;
  readonly days: number;
}

export const HELPER_FIELDS = ['hand', 'plays', 'days'] as const;
export type HelperField = (typeof HELPER_FIELDS)[number];

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const turn = (i: number, by: number, n: number) => (((i + by) % n) + n) % n;

/** A new helper of a piece with `barCount` bars, no bars marked yet. */
export function newHelperDraft(piece: string, barCount: number, hands: readonly Hand[]): HelperDraft {
  return { piece, barCount, bars: null, hand: hands[0] ?? 'both', hands, plays: HELPER_RULES.playsDefault, days: HELPER_RULES.daysDefault };
}

/** A draft filled in from one of the game's proposals (nothing is sent by it). */
export function draftFromProposal(proposal: HelperAsk, barCount: number, hands: readonly Hand[]): HelperDraft {
  const hand: Hand = proposal.hand !== undefined && hands.includes(proposal.hand) ? proposal.hand : (hands[0] ?? 'both');
  return { ...newHelperDraft(proposal.piece, barCount, hands), bars: { first: proposal.from - 1, last: proposal.to - 1 }, hand };
}

/**
 * Homework from the bars being practised (ft_1_55.AC17): the section `bars` (0-based) and the hand practised alone. One bar
 * takes the next with it (the last bar the one before); of a longer section the first `barsMax` bars where there is something
 * to play (`plays`: by that hand, in bars `first` to `last`), as bars of rests could never be played clean.
 */
export function draftFromPractice(piece: string, barCount: number, bars: { first: number; last: number }, hand: 'left' | 'right' | undefined, hands: readonly Hand[], plays: (first: number, last: number) => boolean = () => true): HelperDraft {
  const { barsMin, barsMax } = HELPER_RULES;
  const starts = Array.from({ length: Math.max(1, bars.last - bars.first + 1) }, (_, i) => bars.first + i);
  const start = starts.find((b) => plays(b, Math.min(bars.last, b + barsMax - 1))) ?? bars.first;
  const first = Math.max(0, Math.min(start, barCount - barsMin));
  const last = Math.min(barCount - 1, clamp(bars.last, first + barsMin - 1, first + barsMax - 1));
  return { ...newHelperDraft(piece, barCount, hands), bars: { first, last }, hand: hand !== undefined && hands.includes(hand) ? hand : (hands[0] ?? 'both') };
}

/** A tap on bar `bar`: the first tap marks the first bar, the second the last (put in order, at most `barsMax` bars), a third starts again. */
export function pickHelperBar(draft: HelperDraft, bar: number): HelperDraft {
  const b = draft.bars;
  if (b === null || b.last !== null) return { ...draft, bars: { first: bar, last: null } };
  const first = Math.min(b.first, bar);
  const last = Math.min(Math.max(b.first, bar), first + HELPER_RULES.barsMax - 1, draft.barCount - 1);
  return { ...draft, bars: { first, last } };
}

/** `draft` with `field` moved by `by`: the plays and the days stay within their limits; the hand turns through the choices. */
export function stepHelper(draft: HelperDraft, field: HelperField, by: number): HelperDraft {
  switch (field) {
    case 'hand': return { ...draft, hand: draft.hands[turn(draft.hands.indexOf(draft.hand), by, draft.hands.length)]! };
    case 'plays': return { ...draft, plays: clamp(draft.plays + by, HELPER_RULES.playsMin, HELPER_RULES.playsMax) };
    case 'days': return { ...draft, days: clamp(draft.days + by, HELPER_RULES.daysMin, HELPER_RULES.daysMax) };
  }
}

/** The ask the draft makes (bars counted from 1), or null until 2 to 4 bars are marked. */
export function helperAskOf(draft: HelperDraft): HelperAsk | null {
  const b = draft.bars;
  if (b === null || b.last === null) return null;
  const n = b.last - b.first + 1;
  if (n < HELPER_RULES.barsMin || n > HELPER_RULES.barsMax) return null;
  return { piece: draft.piece, from: b.first + 1, to: b.last + 1, ...(draft.hand === 'both' ? {} : { hand: draft.hand }), plays: draft.plays, days: draft.days };
}
