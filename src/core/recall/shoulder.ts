/**
 * Kiur asks on the shoulder (ft_1_46): when he comes, and one visit's asking. He comes on the day's first room visit with
 * due cards, never while an exchange, a teaching, a check-up, a test or a talk is on; he asks at most `SHOULDER_RULES.cards`
 * of core_15's daily queue, each answered on the keys from the card's item (`recallItem`). A right first try is a dot and
 * the next card. A wrong key keeps the card's answer as a miss at once (core_15 rates it again) and plays the short form:
 * its lesson's short form's notes (core_17 rule 6, `shortFormOf`), else the item's answer, which the student copies with
 * each awaited key lit; then the next card, and the missed card is not
 * asked again in this visit (it comes back on a later one). Leaving at any point keeps only the answers given: the rest
 * stay due. Each right note pays as a theory trainer's note (ft_0_17), the short form's notes too (AX-1.1). No word
 * (d312): dots and the staff. Pure: no DOM, no engine; the clock is the caller's.
 *
 * `AX-3 provisional:` a card with no lesson short form (a teacher's card) copies its own answer; the short form's words
 * are not said (d312: none while the student plays); once in the room on the day's first visit and once more in a scene. TODO(R3) in ft_1_46.
 */
import type { NoteEvent } from '../judge/types';
import type { LessonItem } from '../lessons/lesson';
import { strikeLeft, takeKey } from '../lessons/strikes';
import { flatPay, type LinePay } from '../progression/playXp';
import { skillOfTopic } from '../progression/skillLevels';
import { recallItem, type RecallCard } from './cards';
import type { RecallAnswer } from './recall';

export const SHOULDER_RULES = {
  /** `AX-3 provisional:` the most cards a visit asks. */
  cards: 3,
};

/** Whether Kiur comes to the shoulder now (rule 1, AC1, AC4); `askedToday`: he came to the room today already, before the game was started again. */
export function kiurComes(input: { readonly firstVisitToday: boolean; readonly askedToday: boolean; readonly due: number; readonly busy: boolean }): boolean {
  return input.firstVisitToday && !input.askedToday && input.due > 0 && !input.busy;
}

/**
 * Whether Kiur comes once more, in a scene (rule 1): with cards still due after the room's asking, at most once a day in a
 * scene, never while an exchange, a teaching, a script or a talk is on there (AC4).
 */
export function kiurComesInScene(input: { readonly askedInSceneToday: boolean; readonly due: number; readonly busy: boolean }): boolean {
  return !input.askedInSceneToday && input.due > 0 && !input.busy;
}

/** What is asked now: the card, its item, the notes of the answer played, and whether it is the ask or the short form's copy. */
export interface ShoulderNow {
  readonly card: RecallCard;
  readonly item: LessonItem;
  readonly played: number;
  /** Where in the answer a wrong key came first. */
  readonly slipped: readonly number[];
  readonly phase: 'ask' | 'copy';
}

export type ShoulderPress = { verdict: 'ignored' } | { verdict: 'right'; cardDone: boolean } | { verdict: 'wrong'; midi: number };

/** A card's dot: right at the first try, missed, or not answered yet. */
export type ShoulderDot = 'right' | 'miss' | 'open';

export class ShoulderRun {
  private readonly cards: readonly RecallCard[];
  private readonly items: LessonItem[];
  private index = 0;
  private played = 0;
  private phase: 'ask' | 'copy' = 'ask';
  private shownAt: number;
  private readonly given: { card: string; answer: RecallAnswer }[] = [];
  /** The item copied after a miss: the lesson's short form, or the card's own item. */
  private copy: LessonItem | null = null;
  /** The card's wrong keys and when each right key of the item went down (ms on the key clock), for its pay. */
  private misses = 0;
  private rightMs: number[] = [];
  /** The places of the answer still to strike in a strike where a wrong key came: their notes, right in the end, are drawn apart (d384). */
  private slipped: number[] = [];

  /** `clock` gives ms for the answer time; `now` the ISO time an answer is kept at. */
  constructor(
    queue: readonly RecallCard[],
    seed: string,
    private readonly pay: LinePay = flatPay,
    private readonly clock: () => number = () => 0,
    private readonly now: () => string = () => new Date(0).toISOString(),
    /** The short form of a card's lesson as written, if it has one (core_17 rule 6). */
    private readonly shortFormOf: (card: RecallCard) => LessonItem | null = () => null,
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
    return card ? { card, item: this.item()!, played: this.played, slipped: this.slipped, phase: this.phase } : null;
  }

  /** The item now: the card's, or after a miss the one copied. */
  private item(): LessonItem | undefined {
    return this.phase === 'copy' && this.copy !== null ? this.copy : this.items[this.index];
  }

  /** The keys to light: none while a card is asked, the awaited one in the short form's copy. */
  lit(): number[] {
    const item = this.item();
    return this.phase === 'copy' && item ? strikeLeft(item.answer.length, item.chords, this.played).map((i) => item.answer[i]!) : [];
  }

  press(event: NoteEvent): ShoulderPress {
    if (event.kind === 'off' || event.velocity === 0) return { verdict: 'ignored' };
    const card = this.cards[this.index];
    const item = this.item();
    if (!card || !item || this.played >= item.answer.length) return { verdict: 'ignored' };
    const taken = takeKey(item, this.played, event.midi);
    if (!taken) {
      this.slipped.push(...strikeLeft(item.answer.length, item.chords, this.played));
      this.misses += 1;
      // a miss is kept at once; the short form follows, its answer to copy from its first note
      if (this.phase === 'ask') {
        this.keep(card, false);
        this.phase = 'copy';
        this.played = 0;
        this.rightMs = [];
        this.slipped = [];
        this.copy = this.shortFormOf(card);
      }
      return { verdict: 'wrong', midi: event.midi };
    }
    if (this.phase === 'copy' && this.copy !== null) this.copy = taken;
    else this.items[this.index] = taken;
    this.played += 1;
    this.rightMs.push(event.timeMs);
    if (this.played < item.answer.length) return { verdict: 'right', cardDone: false };
    // the card pays once, as a line read (ft_0_10.AC10): the copied short form after a miss, with the miss counted
    this.pay(`recall:${card.id}`, { notes: item.answer, ms: this.rightMs, misses: this.misses }, skillOfTopic(card.topic));
    this.misses = 0;
    this.rightMs = [];
    this.slipped = [];
    if (this.phase === 'ask') this.keep(card, true);
    this.index += 1;
    this.played = 0;
    this.phase = 'ask';
    this.copy = null;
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
