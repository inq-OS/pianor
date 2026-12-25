/**
 * How much of what lessons taught is still known months later, and what it costs in cards a day (core_15), on simulated
 * learners (`learner.ts`, ft_1_71). The students take lessons at a pace, answer Kiur's cards on the days they come (ft_1_46),
 * and may play a piece they know by heart every day. It runs the game's own queue, reviews and credit, so a change to them
 * is tried here first. Pure and seeded; read it only where the three theories of memory agree.
 */
import { addEvidence, emptyKnowledge, KNOWLEDGE_CAP, type Credit, type Knowledge } from '../knowledge/knowledge';
import type { TopicId } from '../knowledge/topics';
import type { LessonItem } from '../lessons/lesson';
import { TIMES_READ } from '../progression/barsRead';
import { mulberry32 } from '../random';
import { recallItem, type RecallCard } from '../recall/cards';
import { newSchedule } from '../recall/fsrs';
import { addCards, dailyQueue, reviewCard, type RecallConfig } from '../recall/recall';
import { Learner, type LearnerNumbers, type LearnerTheory } from './learner';
import { byTheory, type ByTheory } from './trial';

/** `AX-3 provisional:` invented: how the simulated students live. */
export const RECALL_TRIAL_RULES = {
  /** Days in a hundred the student comes, and of those the days a scene is entered too, where Kiur asks once more. */
  dayShare: 0.8, sceneShare: 0.5,
  /** Questions a lesson asks before its medal: Copy, Try and the check. */
  lessonAsks: 20,
  /** Different questions drawn to know what a lesson can ask. */
  drawn: 120,
  /** A play of the daily piece: its notes, and those right at the first try. */
  piece: { items: 60, firstTry: 58 },
} as const;

export interface RecallTrialOptions {
  readonly numbers: LearnerNumbers;
  readonly learners: number;
  readonly seed: number;
  readonly days: number;
  /** Lessons a week. */
  readonly pace: number;
  /** Cards asked at most in one visit of Kiur's; 0: he never asks. */
  readonly visit: number;
  readonly config: RecallConfig;
  readonly credit?: Credit;
  /** Whether each question of a lesson is learned for itself, or all of them as the one idea. */
  readonly apart: boolean;
  /** The topics of one piece played every day, and which plays give the cards credit: all of them, or the first ones only, while it is read (`TIMES_READ`). */
  readonly piece?: { readonly topics: readonly TopicId[]; readonly credits: 'all' | 'read' };
}

export interface RecallTrialRow {
  /** On the last day, over every question of every lesson taken: the share right at the first try. */
  readonly right: number;
  /** Cards asked on a day the student came: the mean, and of the last third of the days. */
  readonly cards: number;
  readonly cardsLate: number;
  /** Cards due and not asked on the last day. */
  readonly waiting: number;
}

/** What a card asks, told from its other questions. */
const questionOf = (item: LessonItem): string => `${item.sign ?? ''}|${item.hand ?? ''}|${item.scale ?? item.cadence ?? item.named ?? ''}|${item.number ?? ''}|${item.sign === undefined || item.read ? [...item.shown, ...item.answer].join(' ') : ''}`;
const FIRST_DAY = Date.UTC(2000, 0, 1, 12);
const isoOf = (day: number) => new Date(FIRST_DAY + day * 86_400_000).toISOString();
const dayOf = (iso: string) => iso.slice(0, 10);
const mean = (values: readonly number[]) => values.reduce((sum, v) => sum + v, 0) / Math.max(1, values.length);

function student(cards: readonly RecallCard[], pools: ReadonlyMap<string, readonly string[]>, theory: LearnerTheory, seed: number, o: RecallTrialOptions): RecallTrialRow {
  const random = mulberry32(seed * 131 + 7);
  const learner = new Learner(o.numbers, { theory, seed });
  const thing = (card: string, question: string) => (o.apart ? `${card}:${question}` : card);
  const pick = <T>(all: readonly T[]): T => all[Math.floor(random() * all.length)]!;
  let k: Knowledge = emptyKnowledge(), taken = 0, came = 0;
  const asked: { day: number; n: number }[] = [];
  for (let day = 0; day < o.days; day++) {
    if (random() > RECALL_TRIAL_RULES.dayShare) continue;
    came += 1;
    let n = 0;
    const visits = random() < RECALL_TRIAL_RULES.sceneShare ? 2 : 1;
    for (let visit = 0; visit < visits; visit++) {
      const queue = dailyQueue(k, isoOf(day + visit * 0.05), o.config, dayOf).slice(0, o.visit);
      queue.forEach((card, i) => {
        const at = day + visit * 0.05 + i * 0.001, question = pick(pools.get(card.id)!), right = random() < learner.right(thing(card.id, question), at);
        n += 1;
        // after a miss Kiur plays the lesson's short form (core_17 rule 6), which is another question than the one missed
        learner.practise([thing(card.id, right ? question : 'short form')], at);
        k = reviewCard(k, card.id, { at: isoOf(at), firstTry: right, hint: false, latencyMs: 2000 }, o.config, o.credit ? { credit: o.credit } : {}).knowledge;
      });
    }
    asked.push({ day, n });
    if (o.piece) {
      const { items, firstTry } = RECALL_TRIAL_RULES.piece, credited = o.piece.credits === 'all' || came <= TIMES_READ;
      k = addEvidence(k, [{ at: isoOf(day + 0.2), topics: [...o.piece.topics], source: 'piece', ref: 'piece', items, firstTry }], KNOWLEDGE_CAP, undefined, credited ? o.credit : undefined);
    }
    // a lesson is taken when the pace asks for it, on the next day the student comes
    while (taken < cards.length && taken < ((day + 1) * o.pace) / 7) {
      const card = cards[taken]!;
      for (let i = 0; i < RECALL_TRIAL_RULES.lessonAsks; i++) learner.practise([thing(card.id, pick(pools.get(card.id)!))], day + 0.3 + i * 0.0001);
      k = addCards(k, [{ ...card, fsrs: newSchedule(isoOf(day + o.config.firstReviewDays)) }]);
      taken += 1;
    }
  }
  const end = o.days;
  const late = asked.filter((a) => a.day >= (2 * o.days) / 3);
  return {
    right: mean(cards.slice(0, taken).map((c) => mean([...new Set(pools.get(c.id)!)].map((q) => learner.right(thing(c.id, q), end))))),
    cards: asked.reduce((sum, a) => sum + a.n, 0) / Math.max(1, came),
    cardsLate: mean(late.map((a) => a.n)),
    waiting: (k.cards ?? []).filter((c) => dayOf(c.fsrs.due) <= dayOf(isoOf(end - 1))).length,
  };
}

/** The cards in the order their lessons are taken, lived through by a crowd of each theory. */
export function trialRecall(cards: readonly RecallCard[], options: RecallTrialOptions): ByTheory<RecallTrialRow> {
  const pools = new Map(cards.map((c) => [c.id, Array.from({ length: RECALL_TRIAL_RULES.drawn }, (_, i) => questionOf(recallItem(c, `trial-${i}`)))]));
  return byTheory((theory) => {
    const rows = Array.from({ length: options.learners }, (_, i) => student(cards, pools, theory, options.seed + i, options));
    const of = (value: (r: RecallTrialRow) => number) => mean(rows.map(value));
    return { right: of((r) => r.right), cards: of((r) => r.cards), cardsLate: of((r) => r.cardsLate), waiting: of((r) => r.waiting) };
  });
}
