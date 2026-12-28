/**
 * One tune of the colour row played (ft_1_61 rules 8 and 9): the dots are played left to right in Wait mode, at the student's
 * own pace. The right key is the dot's colour, a key of the same letter in any octave, as the row shows no octave; another key
 * is wrong, is shown, and is waited past (no lives, no fail). While the teacher keeps the holds on, each dot's bubble fills
 * while its key is held (`hold.ts`). Pure: the screen feeds it the keys and the clock.
 */
import { whiteKeyLetter, type Letter } from './colours';
import { bubbleFill, holdLengthMs, holdVerdict, HOLD_RULES, type HoldRules, type HoldVerdict } from './hold';
import type { RowTune } from './rowTunes';
import { LEFT_HAND_DOWN } from './songs';
import type { Hand } from '../contracts';

/** `half`: the first key of a pair (rule 19), its other still to come; `splash`: a palm on the keys, several wrong ones at once, which counts as no try at all. */
export type RowVerdict = 'right' | 'half' | 'wrong' | 'splash' | 'ignored';
/** `AX-3 provisional:` this many wrong keys, each this soon after the one before, are a palm (even one that rolls), not tries. */
export const SPLASH = { keys: 3, withinMs: 150 } as const;

/**
 * `AX-3 provisional:` the first key of a pair counts while it is down and this long after it is let go: a moment for a small hand
 * that slips off the piano, longer for the on-screen keys, where a mouse has one finger and must find the other key. Read at call
 * time (the admin's system settings).
 */
export const PAIR_PRESS: { keepMs: number; onScreenKeepMs: number } = { keepMs: 500, onScreenKeepMs: 8000 };

export interface RowPress {
  readonly verdict: RowVerdict;
  /** The dot the press was for. */
  readonly dot: number;
  /** A right key at first try: the time from the dot being awaited to it (ms); null after a wrong key first, or not right. */
  readonly reachMs: number | null;
}

interface Held {
  /** Its keys: two for a pair, held until either is let go. */
  readonly midis: readonly number[];
  readonly pressMs: number;
  releaseMs: number | null;
  readonly beats: number;
}

export interface RowSummary {
  /** Dots played right at first try. */
  readonly right: number;
  /** Bubbles held full; null with the holds off. */
  readonly full: number | null;
  readonly notes: number;
}

export class RowPlay {
  private at = 0;
  private awaitedAtMs: number;
  private readonly firstTry: boolean[];
  private readonly held: (Held | null)[];
  /** The wrong keys of the awaited dot, and whether it was still at its first try before each. */
  private wrongs: { readonly atMs: number; readonly first: boolean }[] = [];
  /** The wrong key since the last right one (its letter, null for a black key), shown under the awaited dot; null when none. */
  wrong: { letter: Letter | null } | null = null;

  /** The first key of the awaited pair. */
  private first: { readonly midi: number; readonly letter: Letter; releaseMs: number | null; keepMs: number } | null = null;

  constructor(readonly tune: RowTune, readonly holds: boolean, startMs: number, private readonly rules: HoldRules = HOLD_RULES) {
    this.awaitedAtMs = startMs;
    this.firstTry = tune.dots.map(() => true);
    this.held = tune.dots.map(() => null);
  }

  /** The dot awaited now, or null once every dot is played. */
  get awaiting(): number | null {
    return this.at < this.tune.dots.length ? this.at : null;
  }

  /** When the awaited dot began to be awaited (ms on the caller's clock). */
  get awaitedSinceMs(): number {
    return this.awaitedAtMs;
  }

  /** With the holds on, how long the bubble before the awaited one takes to fill: the wait for a light starts after it (rule 2). */
  get heldBeforeMs(): number {
    const before = this.holds ? this.tune.dots[this.at - 1] : undefined;
    return before ? holdLengthMs(before.beats, this.rules) : 0;
  }

  press(midi: number, atMs: number): RowPress {
    const dot = this.at;
    const want = this.tune.dots[dot];
    if (want === undefined) return { verdict: 'ignored', dot, reachMs: null };
    const letter = whiteKeyLetter(midi);
    if (letter === null || (letter !== want.letter && letter !== want.under?.letter)) {
      this.wrongs = [...(atMs - (this.wrongs.at(-1)?.atMs ?? 0) <= SPLASH.withinMs ? this.wrongs : []), { atMs, first: this.firstTry[dot]! }];
      const splash = this.wrongs.length >= SPLASH.keys;
      this.firstTry[dot] = splash && this.wrongs[0]!.first;
      this.wrong = { letter };
      return { verdict: splash ? 'splash' : 'wrong', dot, reachMs: null };
    }
    const before = this.half(atMs);
    const midis = before === null ? [midi] : [this.first!.midi, midi];
    if (want.under && (before === null || before === letter)) {
      this.first = { midi, letter, releaseMs: null, keepMs: 0 };
      this.wrong = null;
      return { verdict: 'half', dot, reachMs: null };
    }
    this.first = null;
    const reachMs = this.firstTry[dot] ? Math.max(0, atMs - this.awaitedAtMs) : null;
    this.held[dot] = { midis, pressMs: atMs, releaseMs: null, beats: want.beats };
    this.wrong = null;
    this.wrongs = [];
    this.at += 1;
    this.awaitedAtMs = atMs;
    return { verdict: 'right', dot, reachMs };
  }

  /** The letter of the awaited pair's key already played, while it counts; null when there is none. */
  half(nowMs: number): Letter | null {
    const { first } = this;
    return first && (first.releaseMs === null || nowMs - first.releaseMs <= first.keepMs) ? first.letter : null;
  }

  /** Nothing of the tune is played yet, nor the first key of a pair down: the game may play it again. */
  untouched(nowMs: number): boolean {
    return this.at === 0 && this.half(nowMs) === null;
  }

  /** A key let go: it ends the hold of the latest dot played on it that is still held. The first key of a pair counts a while longer, longest on the on-screen keys. */
  release(midi: number, atMs: number, onScreen = false): void {
    if (this.first?.midi === midi && this.first.releaseMs === null) {
      this.first.releaseMs = atMs;
      this.first.keepMs = onScreen ? PAIR_PRESS.onScreenKeepMs : PAIR_PRESS.keepMs;
      return;
    }
    for (let i = this.held.length - 1; i >= 0; i--) {
      const h = this.held[i];
      if (h && h.midis.includes(midi) && h.releaseMs === null) {
        h.releaseMs = atMs;
        return;
      }
    }
  }

  /** How full a dot's bubble looks: 0 before its key, then by the hold, full once it counts as full; with the holds off a played dot is full. */
  fill(dot: number, nowMs: number): number {
    const h = this.held[dot];
    if (!h) return 0;
    return this.holds ? bubbleFill(h, nowMs, this.rules) : 1;
  }

  /** A dot's hold once known (null before its key, while held and not full, or with the holds off). */
  holdOf(dot: number, nowMs: number): HoldVerdict | null {
    const h = this.held[dot];
    return h && this.holds ? holdVerdict(h, nowMs, this.rules) : null;
  }

  /**
   * When the dot shone (rule 11), ms on the caller's clock: played right at first try, at its key; with the holds on, once its
   * bubble is full, at the moment it filled. Null while it has not shone, and for a dot that will not.
   */
  shoneAtMs(dot: number, nowMs: number): number | null {
    const h = this.held[dot];
    if (!h || !this.firstTry[dot]) return null;
    if (!this.holds) return h.pressMs;
    return this.holdOf(dot, nowMs) === 'full' ? h.pressMs + holdLengthMs(h.beats, this.rules) * this.rules.fullAt : null;
  }

  /** When each dot's key was pressed (ms on the caller's clock), up to the awaited one. */
  get pressedMs(): readonly number[] {
    return this.held.slice(0, this.at).map((h) => h!.pressMs);
  }

  /** Whether the dot was played right at first try (null before it is played). */
  rightAtFirst(dot: number): boolean | null {
    return this.held[dot] ? this.firstTry[dot]! : null;
  }

  /** Every dot played, and with the holds on, the last one's hold known. */
  finished(nowMs: number): boolean {
    if (this.awaiting !== null) return false;
    return !this.holds || this.holdOf(this.tune.dots.length - 1, nowMs) !== null;
  }

  summary(nowMs: number): RowSummary {
    const dots = this.tune.dots.map((_, i) => i);
    return {
      right: dots.filter((i) => this.rightAtFirst(i) === true).length,
      full: this.holds ? dots.filter((i) => this.holdOf(i, nowMs) === 'full').length : null,
      notes: dots.length,
    };
  }
}

/** A clean tune (every dot right at first try, every bubble full where holds are asked) moves on to the next; any other plays again. */
export const tuneClean = (summary: RowSummary): boolean => summary.right === summary.notes && (summary.full === null || summary.full === summary.notes);

/**
 * The one octave of on-screen keys the colour row shows (ft_1_61 rule 9, the maintainer's ask: one octave for simplicity), middle
 * C up to its B; any octave counts on the row, so every dot has its key there.
 */
export const ROW_KEYS = { low: 60, high: 71 } as const;
const LEFT_ROW_KEYS = { low: ROW_KEYS.low - LEFT_HAND_DOWN, high: ROW_KEYS.high - LEFT_HAND_DOWN } as const;
/** The octave of the hand that plays (rule 18): the left's lies under middle C. */
export const rowKeys = (hand: Hand): { readonly low: number; readonly high: number } => (hand === 'left' ? LEFT_ROW_KEYS : ROW_KEYS);

/**
 * The on-screen keys the big staff shows (rule 14): the row's octave, reaching down to the C or F and up to the B or E past the
 * notes of the song, so a note lower on the staff has its own key further left.
 */
export function staffKeys(notes: readonly { readonly midi: number }[], hand: Hand): { low: number; high: number } {
  let { low, high }: { low: number; high: number } = rowKeys(hand);
  const lowest = Math.min(low, ...notes.map((n) => n.midi)), highest = Math.max(high, ...notes.map((n) => n.midi));
  while (low > lowest || (low % 12 !== 0 && low % 12 !== 5)) low--;
  while (high < highest || (high % 12 !== 4 && high % 12 !== 11)) high++;
  return { low, high };
}

/** The key of `midi`'s letter in the octave the row shows for `hand`. */
export function rowKeyOf(midi: number, hand: Hand): number {
  const { low } = rowKeys(hand);
  return low + (((midi - low) % 12) + 12) % 12;
}

/** The on-screen key Kiur points at for a note: on the big staff the note's own, as its height says it; on the row its letter's there. */
export const pointedKey = (midi: number, onStaff: boolean, hand: Hand): number => (onStaff ? midi : rowKeyOf(midi, hand));
