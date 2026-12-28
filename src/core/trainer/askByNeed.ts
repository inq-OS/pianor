/**
 * What a trainer asks next, by need (ft_0_17.AC15). Each item (a note, a chord, an interval) has a need from 0 to 1: the
 * share of misses to expect, the newest answers counting most, a slow right answer counting partly as a miss, and an item
 * asked little counting as likely missed. The needier items come more often, but the sure ones never stop coming; a missed
 * item comes back once a few others were asked. It reads the practice record as it stood when the visit began and keeps the
 * visit's own answers beside it, so nothing counts twice. The numbers were chosen over simulated learners of three rival
 * memory theories (`tools/analysis/trainer-trial-cli.ts`). Pure: no DOM, no engine; never saved.
 */
import type { ExercisePay } from '../progression/exercisePay';
import type { Random } from '../random';
import { kindMedian, kindOf } from './practiceRecord';
import type { PracticeRecord } from './noteBook';

/** `AX-3 provisional:` every number. */
export const NEED_RULES = {
  /** Each answer counts this much of the one after it. */
  fade: 0.8,
  /** The newest answers read, an item. */
  answers: 20,
  /** What an item counts as before any answer: this miss share, worth this many answers. */
  prior: { miss: 0.4, answers: 1.5 },
  /** A slow right answer counts as this much of a miss: over the item's quick time and this many times the student's own median. */
  slow: { miss: 0.35, overMedian: 1.5 },
  /** The share of the draw every item keeps, however sure. */
  floor: 0.15,
  /** A missed item comes back once this many others were asked. */
  returnGap: 3,
  /** An item is unsure until it was asked this often with a need under this. */
  unsure: { asked: 3, need: 0.2 },
} as const;

/** An item's answers of one time, newest first: how many, and the miss share each counts as. */
interface Answers {
  readonly count: number;
  readonly miss: number;
}

export class AskByNeed {
  private before: ReadonlyMap<string, readonly Answers[]> = new Map();
  private read = false;
  private slowMs: number;
  /** This visit's answers an item, newest first. */
  private readonly visit = new Map<string, Answers[]>();
  /** The items missed at their last answer here, with the number of the question that was, oldest first. */
  private readonly missed = new Map<string, number>();
  private asked = 0;

  /** `kind`: the record's kind of item asked here (`note`); `quickMs`: a right answer within it is never slow. */
  constructor(private readonly kind: string, private readonly quickMs: number) {
    this.slowMs = quickMs;
  }

  /** The student's record, as it stood when the visit began: the first one told is kept, later ones hold the visit's own answers. True when kept. */
  start(record: PracticeRecord): boolean {
    if (this.read) return false;
    this.read = true;
    this.slowMs = Math.max(this.quickMs, NEED_RULES.slow.overMedian * (kindMedian(record, this.kind) ?? 0));
    this.before = new Map(Object.entries(record.items).filter(([item]) => kindOf(item) === this.kind).map(([item, stat]) => [
      item,
      Object.entries(stat.days).sort(([a], [b]) => (a < b ? 1 : -1)).map(([day, [asked, missed]]) => {
        const times = stat.times.filter(([d]) => d === day);
        const slow = times.length === 0 ? 0 : times.filter(([, ms]) => ms > this.slowMs).length / times.length;
        return { count: asked, miss: (missed + (asked - missed) * slow * NEED_RULES.slow.miss) / asked };
      }),
    ]));
    return true;
  }

  /** An answer given in this visit: right at the first try or not, and its time when it was measured. An item of another kind is no answer here. */
  answered(item: string, right: boolean, ms: number | null = null): void {
    if (kindOf(item) !== this.kind) return;
    const miss = !right ? 1 : ms !== null && ms > this.slowMs ? NEED_RULES.slow.miss : 0;
    this.visit.set(item, [{ count: 1, miss }, ...(this.visit.get(item) ?? [])]);
    this.missed.delete(item);
    if (!right) this.missed.set(item, this.asked);
    this.asked += 1;
  }

  /** A round's `pay` that also tells each answer here before the next item is chosen; `waited` is how long the shown item stood (ms). */
  hears(pay: ExercisePay, waited: () => number | null): ExercisePay {
    return (item, answer) => {
      if (answer.how !== 'left') this.answered(item, answer.how === 'right', waited());
      return pay(item, answer);
    };
  }

  private answersOf(item: string): readonly Answers[] {
    return [...(this.visit.get(item) ?? []), ...(this.before.get(item) ?? [])];
  }

  /** The share of misses to expect of `item`, 0 to 1. */
  need(item: string): number {
    const { fade, answers, prior } = NEED_RULES;
    let weight = prior.answers;
    let miss = prior.answers * prior.miss;
    let at = 0;
    for (const a of this.answersOf(item)) {
      for (let i = 0; i < a.count && at < answers; i++, at++) {
        weight += fade ** at;
        miss += fade ** at * a.miss;
      }
    }
    return miss / weight;
  }

  /** Whether the student has yet to show that they know `item`. */
  unsure(item: string): boolean {
    const asked = this.answersOf(item).reduce((sum, a) => sum + a.count, 0);
    return asked < NEED_RULES.unsure.asked || this.need(item) > NEED_RULES.unsure.need;
  }

  /** The item missed longest ago whose time to come back has come and that `can` be asked; null with none. */
  due(can: (item: string) => boolean): string | null {
    for (const [item, at] of this.missed) if (this.asked - at > NEED_RULES.returnGap && can(item)) return item;
    return null;
  }

  /** One of `from`, the needier the likelier; `itemOf` names the record's item of each. */
  draw<T>(random: Random, from: readonly T[], itemOf: (choice: T) => string): T {
    const weights = new Map<string, number>();
    const weightOf = (item: string): number => {
      const known = weights.get(item) ?? NEED_RULES.floor + this.need(item);
      weights.set(item, known);
      return known;
    };
    return random.weighted(from.map((choice) => [choice, weightOf(itemOf(choice))] as const));
  }

  /** The next of `from` (at least one): one whose missed item is due back, else a draw by need. */
  next<T>(random: Random, from: readonly T[], itemOf: (choice: T) => string): T {
    const back = this.due((item) => from.some((choice) => itemOf(choice) === item));
    return back === null ? this.draw(random, from, itemOf) : random.pick(from.filter((choice) => itemOf(choice) === back));
  }
}
