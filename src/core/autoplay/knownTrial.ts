/**
 * How well the game tells what a student knows (core_12, core_14), on simulated learners whose true knowledge is known
 * (`learner.ts`, ft_1_71): when a piece is called retained and a topic practised, is it so on the next day, how long does the
 * call lag, and how far is a skill axis's share from the truth. It runs the game's own rules (`isRetained`, `evidenceRung`,
 * `skillValues`), so a change to their numbers is tried here first. Pure and seeded; read it only where the three theories
 * of memory agree.
 */
import { isRetained, type EvaluationRules } from '../curriculum/evaluate';
import type { Evidence } from '../knowledge/evidence';
import { addEvidence, emptyKnowledge, KNOWLEDGE_CAP } from '../knowledge/knowledge';
import { evidenceRung, type LadderRules } from '../knowledge/ladder';
import { skillValues, type SkillTable } from '../knowledge/skills';
import { median } from '../median';
import { mulberry32 } from '../random';
import { Learner, type LearnerNumbers, type LearnerTheory } from './learner';
import { byTheory, type ByTheory } from './trial';

/** `AX-3 provisional:` invented: how the simulated students live. */
export const KNOWN_TRIAL_RULES = {
  /** Steps of a piece, whole plays on a day at most, what else is practised of it that day, and days in a hundred played. */
  piece: { steps: [16, 40, 100], playsADay: 4, rehearsals: [0, 4, 12], dayShare: [0.45, 0.9], days: 130, hardBars: 0.2 },
  /** A bad or good day moves every share right by this much (standard deviation); one play in so many is spoiled by this much (someone at the door). */
  luck: { day: 0.03, spoiledShare: 0.04, spoiledBy: 0.25 },
  /** Things in a topic, rounds a day at most, and answers a round. */
  topic: { things: [4, 8, 16], roundsADay: 3, answers: [8, 21], days: 150, hardThings: 0.15 },
  /** Days away in the middle, and when they begin. */
  away: { from: 50, days: 42 },
  /** A call is wrong when the student is this many points under the line on the next day. */
  margin: 5,
} as const;

/** How a call held up in a crowd. */
export interface CallRow {
  /** Students called, and of those the share wrongly so, on the next day's true level. */
  readonly called: number;
  readonly wrong: number;
  /** From the first time it was true to the call, in plays (a piece) or answers (a topic): the middle student and nine in ten. A student never called counts to the end. */
  readonly late: number;
  readonly lateMost: number;
  /** Of the plays or rounds where the student is over the line, those after which the game does not say so. */
  readonly missed: number;
}

export interface KnownTrialOptions {
  readonly numbers: LearnerNumbers;
  readonly learners: number;
  readonly seed: number;
}

interface Moment {
  /** The next day's true level, 0 to 100. */
  readonly truth: number;
  readonly says: boolean;
  /** Plays or answers this moment adds. */
  readonly size: number;
}

const mean = (values: readonly number[]) => values.reduce((sum, v) => sum + v, 0) / Math.max(1, values.length);
const pick = <T>(all: readonly T[], random: () => number): T => all[Math.floor(random() * all.length)]!;
const isAway = (day: number) => day >= KNOWN_TRIAL_RULES.away.from && day < KNOWN_TRIAL_RULES.away.from + KNOWN_TRIAL_RULES.away.days;

function callRow(students: readonly (readonly Moment[])[], line: number): CallRow {
  let called = 0, wrong = 0, over = 0, missed = 0;
  const late: number[] = [];
  for (const moments of students) {
    const first = moments.findIndex((m) => m.says), there = moments.findIndex((m) => m.truth >= line);
    if (first >= 0) {
      called += 1;
      if (moments[first]!.truth < line - KNOWN_TRIAL_RULES.margin) wrong += 1;
    }
    if (there >= 0) late.push(moments.slice(there + 1, first < 0 ? undefined : first + 1).reduce((n, m) => n + m.size, 0));
    for (const m of moments) {
      if (m.truth < line + 1) continue;
      over += 1;
      if (!m.says) missed += 1;
    }
  }
  late.sort((a, b) => a - b);
  return { called, wrong: wrong / Math.max(1, called), late: median(late) ?? 0, lateMost: late[Math.floor(late.length * 0.9)] ?? 0, missed: missed / Math.max(1, over) };
}

/** One student's whole plays of one piece in Wait mode: each play's score, and the true level a day later. */
function livePiece(numbers: LearnerNumbers, theory: LearnerTheory, seed: number): { score: number; truth: number }[] {
  const { piece, luck } = KNOWN_TRIAL_RULES, random = mulberry32(seed * 131 + 7);
  const normal = () => Math.sqrt(-2 * Math.log(1 - random())) * Math.cos(2 * Math.PI * random());
  const steps = Array.from({ length: pick(piece.steps, random) }, (_, i) => `${i}`);
  const playsADay = 1 + Math.floor(random() * piece.playsADay), rehearsals = pick(piece.rehearsals, random), dayShare = pick(piece.dayShare, random);
  const learner = new Learner(numbers, { theory, seed, skill: 'fingers', harder: (step) => (Math.floor(Number(step) / 6) % 5 === 0 ? piece.hardBars : 0) });
  const plays: { score: number; truth: number }[] = [];
  for (let day = 0; day < piece.days; day++) {
    if (isAway(day) || random() > dayShare) continue;
    const form = normal() * luck.day;
    for (let play = 0; play < playsADay; play++) {
      const at = day + play * 0.002, off = random() < luck.spoiledShare ? luck.spoiledBy : 0;
      const right = steps.filter((step) => random() < learner.right(step, at) + form - off).length;
      learner.practise(steps, at);
      if (play === 0) for (let i = 0; i < rehearsals; i++) learner.practise(steps, at + 0.0005);
      plays.push({ score: Math.round((100 * right) / steps.length), truth: 100 * mean(steps.map((step) => learner.right(step, day + 1))) });
    }
  }
  return plays;
}

/** Pieces called retained at an expected level (core_12.AC4). */
export function trialRetained(expected: number, rules: Pick<EvaluationRules, 'lastPlays' | 'retain' | 'minPlays'>, options: KnownTrialOptions): ByTheory<CallRow> {
  return byTheory((theory) => callRow(Array.from({ length: options.learners }, (_, i) => {
    const plays = livePiece(options.numbers, theory, options.seed + i), scores = plays.map((p) => p.score);
    return plays.map(({ truth }, n) => ({ truth, size: 1, says: n + 1 >= rules.minPlays && isRetained(scores.slice(0, n + 1), expected, rules) }));
  }), expected));
}

const TOPIC = 'B2';
const FIRST_DAY = Date.UTC(2000, 0, 1, 12);

export interface TopicTrialRow extends CallRow {
  /** How far the axis's share lies from the true one, in points, and to which side, once its full count is answered. */
  readonly axisOff: number;
  readonly axisBias: number;
}

/** A topic called practised by its answers (core_14 rule 3) at a true share of `line`, and an axis fed by it alone (rule 5). */
export function trialPractised(line: number, rules: LadderRules, recent: SkillTable['recent'], options: KnownTrialOptions): ByTheory<TopicTrialRow> {
  const { topic } = KNOWN_TRIAL_RULES, full = 200;
  const ladder = { rules, lessonTopics: {} };
  const skills: SkillTable = { schemaVersion: 1, recent, axes: [{ id: 'axis', feeds: [{ measure: 'share', sources: ['trainer'], topics: [TOPIC], full, weight: 1 }] }] };
  return byTheory((theory) => {
    const off: number[] = [];
    const students = Array.from({ length: options.learners }, (_, i): Moment[] => {
      const seed = options.seed + i, random = mulberry32(seed * 17 + 3);
      const things = Array.from({ length: pick(topic.things, random) }, (_, n) => `${n}`);
      const rounds = 1 + Math.floor(random() * topic.roundsADay), answers = topic.answers[0] + Math.floor(random() * (topic.answers[1] - topic.answers[0] + 1)), gap = 1 + Math.floor(random() * 3);
      const learner = new Learner(options.numbers, { theory, seed, harder: (thing) => (Number(thing) % 4 === 3 ? topic.hardThings : 0) });
      let knowledge = emptyKnowledge(), asked = 0;
      const moments: Moment[] = [];
      for (let day = 0; day < topic.days; day += gap) {
        if (isAway(day)) continue;
        for (let round = 0; round < rounds; round++) {
          let firstTry = 0;
          for (let n = 0; n < answers; n++) {
            const thing = pick(things, random), at = day + round * 0.01 + n * 0.0001;
            if (random() < learner.right(thing, at)) firstTry += 1;
            learner.practise([thing], at);
          }
          asked += answers;
          const record: Evidence = { at: new Date(FIRST_DAY + day * 86_400_000 + round * 60_000).toISOString(), topics: [TOPIC], source: 'trainer', ref: 'round', items: answers, firstTry };
          knowledge = addEvidence(knowledge, [record], KNOWLEDGE_CAP);
          const truth = 100 * mean(things.map((thing) => learner.right(thing, day + 1)));
          moments.push({ truth, size: answers, says: evidenceRung(knowledge, TOPIC, ladder) !== 'seen' });
          if (asked >= full) off.push(skillValues(knowledge, { ladder, skills, topics: [TOPIC] }).axis! - truth);
        }
      }
      return moments;
    });
    return { ...callRow(students, line), axisOff: mean(off.map(Math.abs)), axisBias: mean(off) };
  });
}
