/**
 * The contract of the variation engine (core_19 rule 1): a known phrase changed by one rule, or refused with its reason.
 * Readers (the concept character's warm-up of ft_1_52, the side quest "Ear, spot the slip" of ft_1_68) build against these
 * types only; the changes and the gate behind `variation` grow without changing them. Pure.
 */
import type { Chart, LevelDefinition } from '../chart';
import type { PieceId } from '../contracts';
import type { Ladder } from '../concepts/index.ts';
import type { BarSpan } from '../phrases/index.ts';
import type { StyleList } from '../properties/styles.ts';

/** The changes the engine knows (core_19 rule 3). Any other kind is refused. */
export const CHANGE_KINDS = ['octave', 'widen', 'key', 'shift', 'dotted', 'held', 'mode', 'slip'] as const;
export type ChangeKind = (typeof CHANGE_KINDS)[number];
/** The changes that make a phrase to learn and play (a concept character's warm-up); a slip is made to be heard as wrong. */
export type PlayedKind = Exclude<ChangeKind, 'slip'>;

/**
 * The kind of concept ladder each change serves (core_19 rule 3): an octave, another key, position and mode are read on the
 * staff; a widened step is a leap; a dotted pair a note value; a held note a second hand; a slip is heard.
 */
export const CHANGE_LADDER: Readonly<Record<ChangeKind, Ladder['kind']>> = {
  octave: 'reading', widen: 'intervals', key: 'reading', shift: 'reading', dotted: 'values', held: 'hands', mode: 'reading', slip: 'ear',
};

export type Hand = 'RH' | 'LH';
/** How a slip misses its key: by keys of the scale, by a sharp or flat on the same letter, or by another leap that fits as well. */
export type SlipBy = 'scale' | 'sign' | 'leap';

/**
 * One change and its argument (core_19 rule 3).
 * - `octave`: every note of one hand an octave up (`arg` 1) or down (`arg` -1).
 * - `widen`: one step of the melody widened to the generic interval `arg` (3 a third ... 8 an octave), within the key.
 * - `key`: the whole phrase, both hands, in the key of the signature `arg` (-7 to 7 fifths, its own mode kept).
 * - `shift`: the whole phrase `arg` letters up or down (1 to 6 either way) in its own key, every interval kept: the same hand
 *   shape in another five-finger position.
 * - `dotted`: two equal notes of the melody, each one `arg`th of a whole note (2 halves, 4 quarters, 8 eighths), made a dotted
 *   one and a short one, in every bar of the rhythm most of the phrase's bars share.
 * - `held`: a left hand under a tune the right hand plays alone, one note held a bar: the home note (`arg` 1), or the home
 *   note and the fifth, whichever the bar's tune asks (`arg` 5).
 * - `mode`: the whole phrase on its own home note in the mode of the colour `arg` (`MODE_COLOURS`: 0 major, 3 minor, how many
 *   flats more than the major; the others wait for a chart that can name them).
 * - `slip`: one note of the melody one or two keys of the scale (`arg` 1, 2 up, -1, -2 down) from where it is written, or
 *   with `by` 'sign' the same letter a semitone off, outside the key (a sharp or flat forgotten or added), for the student to
 *   find by ear; never a key that would do as well (rule 7). With `by` 'leap' the end of a leap a third off (2 or -2), still a
 *   leap the same way and at home in its bar, so nothing but the page gives it away.
 * `hand` names the hand changed; without it, the hand of the phrase's melody. `key`, `shift`, `held` and `mode` take none.
 */
export type Change =
  | { readonly kind: 'octave'; readonly arg: 1 | -1; readonly hand?: Hand }
  | { readonly kind: 'widen'; readonly arg: number; readonly hand?: Hand }
  | { readonly kind: 'key'; readonly arg: number }
  | { readonly kind: 'shift'; readonly arg: number }
  | { readonly kind: 'dotted'; readonly arg: 2 | 4 | 8; readonly hand?: Hand }
  | { readonly kind: 'held'; readonly arg: 1 | 5 }
  | { readonly kind: 'mode'; readonly arg: number }
  | { readonly kind: 'slip'; readonly arg: number; readonly by?: SlipBy; readonly hand?: Hand };

/** A phrase the student knows: a chart and its bars (a pair's answer, or any bars of a chart). */
export interface KnownPhrase {
  readonly chart: Chart;
  readonly bars: BarSpan;
}

/** A note the change moved, by where it stood in the plain phrase and the key it moved from and to. */
export interface MovedNote {
  readonly track: string;
  readonly tick: number;
  readonly from: number;
  readonly to: number;
  /** Where the note starts now, for a change of rhythm (`dotted`): the key stays. */
  readonly toTick?: number;
}

/** A note the change added (`held`). */
export interface AddedNote {
  readonly track: string;
  readonly tick: number;
  readonly midi: number;
}

/** What a variation is made of (core_19 rule 1): the change, its argument, the seed and the notes it moved or added. */
export interface VariationDerivation {
  readonly change: Change;
  readonly seed: string;
  readonly hand: Hand;
  readonly moved: readonly MovedNote[];
  readonly added?: readonly AddedNote[];
}

/**
 * Why a change or the gate refused (core_19 rules 1 and 2), each its own reason:
 * - `unknown-change`: a kind the engine does not know; `bad-argument`: an argument the change does not take;
 * - `no-hand`: the phrase has no notes in the hand asked; `nothing-to-change`: the change finds nothing it can
 *   change (no step to widen, a shape the position does not keep, a tune no held note fits);
 * - the gate, in its order: `keyboard` (outside MIDI 36 to 96), `level-range` (outside the student's range), `leap` (wider
 *   than an octave within a hand), `hand-span` (notes together in one hand wider than `SMALL_HAND`), `ledger` (more ledger
 *   lines than `MAX_LEDGER`), `demand` (a ladder above the one asked), `piece-check` (the piece checks fail).
 */
export const REFUSAL_REASONS = [
  'unknown-change',
  'bad-argument',
  'no-hand',
  'nothing-to-change',
  'keyboard',
  'level-range',
  'leap',
  'hand-span',
  'ledger',
  'demand',
  'piece-check',
] as const;
export type RefusalReason = (typeof REFUSAL_REASONS)[number];

/** A refusal: its reason, and a line for a person or a board saying where it held. */
export interface Refusal {
  readonly reason: RefusalReason;
  readonly detail: string;
}

/** The answer of `variation`: the changed phrase (a chart of the same bars) with its derivation, or a refusal. */
export type VariationResult =
  | { readonly ok: true; readonly phrase: KnownPhrase; readonly derivation: VariationDerivation }
  | ({ readonly ok: false } & Refusal);

/** What the gate holds a changed phrase to, beyond the keyboard, the leap and the hand's span (core_19 rule 2). */
export interface GateLimits {
  /** The student's level range (ft_0_04); none, no check. */
  readonly range?: { readonly low: number; readonly high: number };
  /** The highest level asked per ladder (core_22 `profileOf`); a ladder not named is not held. Needs `content.ladders`. */
  readonly demand?: Readonly<Record<string, number>>;
  /** Ledger lines the staff of the level draws; default `MAX_LEDGER`. */
  readonly maxLedger?: number;
}

/** The content the gate's demand and piece checks read; without it those two checks are skipped. */
export interface GateContent {
  readonly ladders: readonly Ladder[];
  readonly levels: readonly LevelDefinition[];
  readonly styles: StyleList;
}

export interface VariationOptions {
  readonly limits?: GateLimits;
  readonly content?: GateContent;
}

/** A variation is kept only as its recipe (core_19 rule 4) and rebuilt from it with `rebuild`; never as a piece. */
export interface VariationRecipe {
  readonly schemaVersion: 1;
  readonly piece: PieceId;
  readonly bars: BarSpan;
  readonly change: Change;
  readonly seed: string;
}
