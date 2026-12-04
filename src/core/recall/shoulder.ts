/**
 * Kiur asks on the shoulder (ft_1_46): when he comes, and one visit's asking. He comes on the day's first room visit with
 * due cards, never while a tug, a teaching, a check-up, a test or a talk is on; he asks at most `SHOULDER_RULES.cards`
 * of core_15's daily queue, each answered on the keys from the card's item (`recallItem`). A right first try is a dot and
 * the next card. A wrong key keeps the card's answer as a miss at once (core_15 rates it again) and plays the short form:
 * the item's answer, which the student copies with each awaited key lit; then the next card, and the missed card is not
 * asked again in this visit (it comes back on a later one). Leaving at any point keeps only the answers given: the rest
 * stay due. Each right note pays as a theory trainer's note (ft_0_17), the short form's notes too (AX-1.1). No word
 * (d312): dots and the staff. Pure: no DOM, no engine; the clock is the caller's.
 *
 * `AX-3 provisional:` the short form is the item's own answer until core_17 writes lessons' short forms; once in the
 * room on the day's first visit, never in a scene yet. TODO(architect, R3) in ft_1_46.
 */
import type { NoteEvent } from '../judge/types';
import type { LessonItem } from '../lessons/lesson';
import { flatPay, type TrainerPay } from '../progression/trainerReward';
import { recallItem, type RecallCard } from './cards';
import type { RecallAnswer } from './recall';

export const SHOULDER_RULES = {
  /** `AX-3 provisional:` the most cards a visit asks. */
  cards: 3,
} as const;

/** Whether Kiur comes to the shoulder now (rule 1, AC1, AC4). */
export function kiurComes(input: { readonly firstVisitToday: boolean; readonly due: number; readonly busy: boolean }): boolean {
  return input.firstVisitToday && input.due > 0 && !input.busy;
}

/** What is asked now: the card, its item, the notes of the answer played, and whether it is the ask or the short form's copy. */
export interface ShoulderNow {
  readonly card: RecallCard;
  readonly item: LessonItem;
  readonly played: number;
  readonly phase: 'ask' | 'copy';
}

export type ShoulderPress = { verdict: 'ignored' } | { verdict: 'right'; cardDone: boolean } | { verdict: 'wrong'; midi: number };

/** A card's dot: right at the first try, missed, or not answered yet. */
export type ShoulderDot = 'right' | 'miss' | 'open';

export class ShoulderRun {
  private readonly cards: readonly RecallCard[];
  private readonly items: readonly LessonItem[];
  private index = 0;
  private played = 0;
  private phase: 'ask' | 'copy' = 'ask';
  private shownAt: number;
  private readonly given: { card: string; answer: RecallAnswer }[] = [];

  /** `clock` gives ms for the answer time; `now` the ISO time an answer is kept at. */
  constructor(
    queue: readonly RecallCard[],
    seed: string,
    private readonly pay: TrainerPay = flatPay,
    private readonly clock: () => number = () => 0,
    private readonly now: () => string = () => new Date(0).toISOString(),
  ) {
    this.cards = queue.slice(0, SHOULDER_RULES.cards);
    this.items = this.cards.map((c, i) => recallItem(c, `${seed}:${i}`));
    this.shownAt = this.clock();
  }

  total(): number {
    return this.cards.length;
  }

  current(): ShoulderNow | null {
    const card = this.cards[this.index];
    return card ? { card, item: this.items[this.index]!, played: this.played, phase: this.phase } : null;
  }

  /** The keys to light: none while a card is asked, the awaited one in the short form's copy. */
  lit(): number[] {
    const awaited = this.items[this.index]?.answer[this.played];
    return this.phase === 'copy' && awaited !== undefined ? [awaited] : [];
  }

  press(event: NoteEvent): ShoulderPress {
    if (event.kind === 'off' || event.velocity === 0) return { verdict: 'ignored' };
    const card = this.cards[this.index];
    const item = this.items[this.index];
    const awaited = item?.answer[this.played];
    if (!card || !item || awaited === undefined) return { verdict: 'ignored' };
    if (event.midi !== awaited) {
      // a miss is kept at once; the short form follows, its answer to copy from its first note
      if (this.phase === 'ask') {
        this.keep(card, false);
        this.phase = 'copy';
        this.played = 0;
      }
      return { verdict: 'wrong', midi: event.midi };
    }
    this.played += 1;
    this.pay(`recall:${card.id}:${awaited}`, 1);
    if (this.played < item.answer.length) return { verdict: 'right', cardDone: false };
    if (this.phase === 'ask') this.keep(card, true);
    this.index += 1;
    this.played = 0;
    this.phase = 'ask';
    this.shownAt = this.clock();
    return { verdict: 'right', cardDone: true };
  }

  /** The answers given, one per card asked, in order: what the caller reviews (`reviewCard`). */
  answers(): readonly { readonly card: string; readonly answer: RecallAnswer }[] {
    return this.given;
  }

  dots(): ShoulderDot[] {
    return this.cards.map((c) => {
      const given = this.given.find((g) => g.card === c.id);
      return given === undefined ? 'open' : given.answer.firstTry ? 'right' : 'miss';
    });
  }

  private keep(card: RecallCard, firstTry: boolean): void {
    this.given.push({ card: card.id, answer: { at: this.now(), firstTry, hint: false, latencyMs: Math.max(0, this.clock() - this.shownAt) } });
  }
}
