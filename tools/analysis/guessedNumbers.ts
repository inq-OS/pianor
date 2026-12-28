/**
 * The register of the game's guessed numbers that a player's backup can check (core_24): each with its value read from the
 * code, what it was meant to bring about, and a pure reader of what it did. A number is here only when it changes what the
 * student is asked or paid; a new one joins with a planted test (`guessedNumbers.test.ts` holds every entry to it).
 * `AX-3 provisional:` every `meant`: the harder end where the axioms leave a choice (AX-1), never a losing game (AX-2).
 */
import { readFileSync } from 'node:fs';
import { readingBranches, recordItemsOf, riseLevel, seldomAsked } from '../../src/core/concepts';
import { LEVEL_RISE } from '../../src/core/concepts/studentLevel';
import { AUTOTRAIN_RULES } from '../../src/core/autotrain/rules';
import { EXCHANGE_RULES } from '../../src/core/exchange/answer';
import { DEFAULT_FOLLOW_RULES } from '../../src/core/judge/timing';
import { median } from '../../src/core/median';
import { DEFAULT_EVALUATION_RULES } from '../../src/core/curriculum/evaluate';
import { playResultsFromLog } from '../../src/core/curriculum/fromLog';
import { ENDING_RULES } from '../../src/core/ending/progress';
import { ACCURACY_RULES } from '../../src/core/learn/accuracy';
import { gateRows } from '../../src/core/learn/gateCheck';
import { NOTE_LOOP_RULES } from '../../src/core/learn/noteLoop';
import { learnPlan, type Hand } from '../../src/core/learn/plan';
import { DEFAULT_LEARN_SETTINGS, learnHands } from '../../src/core/learn/progress';
import { PULSE_RULES } from '../../src/core/learn/pulse';
import { SIDE_QUEST_RULES } from '../../src/core/learn/sideQuests';
import { learnRows, STUCK_RULES } from '../../src/core/learn/stepRows';
import { TEMPO_RULES } from '../../src/core/learn/tempo';
import { emptyKnowledge } from '../../src/core/knowledge/knowledge';
import { evidenceRung, loadLadderRules } from '../../src/core/knowledge/ladder';
import { marksRetained } from '../../src/core/knowledge/pieceEvidence';
import { MODE_RULES } from '../../src/core/mode/progress';
import { PLACING_RULES } from '../../src/core/placing/round';
import { shiftDay } from '../../src/core/plans/give';
import { HELPER_RULES, helpersOf, helperState } from '../../src/core/plans/helper';
import { coldBarsOf } from '../../src/core/progression/coldBars';
import { parseProgressionConfig } from '../../src/core/progression/config';
import type { BarPlay } from '../../src/core/progression/practiceLog';
import type { Round } from '../../src/core/progression/roundLog';
import { legacyPieceXp } from '../../src/core/progression/legacyPieceXp';
import { barRuns } from '../../src/core/progression/playRuns';
import { SESSION_GAP_MS } from '../../src/core/progression/practiceTime';
import { levelForXp } from '../../src/core/progression/xp';
import { EXERCISE_PAY, exerciseHistory, QUICK_MS } from '../../src/core/progression/exercisePay';
import { loadRecallConfig } from '../../src/core/recall/recall';
import { rightShare } from '../../src/core/sight/log';
import type { Stars } from '../../src/core/scoring/stars';
import { parseSightRules } from '../../src/core/sight/rules';
import { EXERCISE_RULES, SUGGEST_RULES, type Suggested } from '../../src/core/suggest';
import { accuracyOf, SESSION_RULES } from '../../src/core/trainer/session';
import type { PracticeRecord } from '../../src/core/trainer/noteBook';
import { emptyRecord, kindOf } from '../../src/core/trainer/practiceRecord';
import { TRANSPOSE_RULES } from '../../src/core/transpose/judge';
import { loadLadders } from '../piece/ladders';
import { pieceChart } from './labelledSet';
import type { Answer, GuessedNumber, RealPlay } from './realPlay';

const json = (file: string): unknown => JSON.parse(readFileSync(file, 'utf8'));
const LADDERS = loadLadders('content/ladders');
const TAUGHT = [...readingBranches(LADDERS), ...LADDERS.filter((l) => l.kind !== 'reading')];
const RECALL = loadRecallConfig(json('content/curriculum/recall.json'));
const LADDER = loadLadderRules(json('content/curriculum/knowledge.json'));
const SIGHT = parseSightRules(json('content/trainer/sight.json'));
const PROGRESSION = parseProgressionConfig(json('content/curriculum/progression.json'));

const percent = (share: number) => `${Math.round(100 * share)}%`;
const one = (answers: readonly Answer[]): ReadonlyMap<string, readonly Answer[]> => new Map([['', answers]]);
const yes = (on: string, right: boolean): Answer => ({ on, value: right ? 1 : 0 });

/** Answers sorted into named parts. */
function parted<T>(items: readonly T[], partOf: (item: T) => string, answer: (item: T) => Answer): Map<string, Answer[]> {
  const parts = new Map<string, Answer[]>();
  for (const item of items) parts.set(partOf(item), [...(parts.get(partOf(item)) ?? []), answer(item)]);
  return parts;
}

/** The record as it stood at the end of `day`. */
function recordOn(record: PracticeRecord, day: string): PracticeRecord {
  const upTo = <T>(days: Readonly<Record<string, T>>) => Object.fromEntries(Object.entries(days).filter(([d]) => d <= day));
  const items = Object.entries(record.items).map(([key, s]) => [key, { ...s, days: upTo(s.days), times: s.times.filter(([d]) => d <= day), lates: s.lates.filter(([d]) => d <= day) }] as const);
  return { items: Object.fromEntries(items), drill: [] };
}

/** The first answers of a day on what a level adds, on the days after the level rule passed it (one it passed over was never judged): today's rule, played again over the record. */
function coldAfterLevel(record: PracticeRecord): Map<string, Answer[]> {
  const days = [...new Set(Object.values(record.items).flatMap((s) => Object.keys(s.days)))].sort();
  const held = new Map(TAUGHT.map((l) => [l.id, 0]));
  const passed = new Map<string, string>();
  for (const day of days) {
    const then = recordOn(record, day);
    for (const ladder of TAUGHT) {
      const from = held.get(ladder.id)!, to = riseLevel(ladder, then, from, LADDERS);
      const added = ladder.levels.filter(({ level }) => level > from && level <= to && !seldomAsked(ladder, then, level)).flatMap(({ rule }) => recordItemsOf(rule));
      for (const key of added.map((item) => `${ladder.kind} ${item}`)) passed.set(key, passed.get(key) ?? day);
      held.set(ladder.id, to);
    }
  }
  const cold = [...passed].flatMap(([key, on]) => {
    const [kind, item] = key.split(' ') as [string, string];
    return Object.entries(record.items[item]?.cold ?? {}).filter(([day]) => day > on).map(([day, [right]]) => ({ kind, day, right: right === 1 }));
  });
  return parted(cold, (c) => c.kind, (c) => yes(c.day, c.right));
}

/** The placing round is read on each thing's first `days` days with an answer, within `within` days after it: later ones tell what was learned since. */
const PLACED = { days: 5, within: 14 };

/** The first answers of a day on what the levels the placing round found add, soon after the round. */
function coldAfterPlacing({ profile, knowledge }: RealPlay): Answer[] {
  const last = profile.placing?.last;
  if (!last) return [];
  const until = shiftDay(last.day, PLACED.within);
  const added = TAUGHT.flatMap((ladder) => ladder.levels.filter(({ level }) => level === last.levels[ladder.id]).flatMap(({ rule }) => recordItemsOf(rule)));
  return [...new Set(added)].flatMap((item) => Object.entries(knowledge.record?.items[item]?.cold ?? {}).filter(([day]) => day > last.day && day <= until)
    .sort(([a], [b]) => a.localeCompare(b)).slice(0, PLACED.days).map(([day, [right]]) => yes(day, right === 1)));
}

/**
 * Whether a play of a bar had the notes of `hands` at `tick` (from the bar's start) right at once; null when it never came to
 * them: the run stopped at a wrong key before, or a hand that plays them rested. The other hand's miss there is not theirs.
 */
function rightAt(play: BarPlay, tick: number, hands: ReadonlyMap<string, Hand>): boolean | null {
  if (play.misses.some((miss) => miss.tick === tick && hands.has(miss.track))) return false;
  if (play.hands && [...hands.values()].some((hand) => play.hands![hand] === undefined)) return null;
  const whole = play.firstTry + play.misses.length >= play.notes;
  return whole || play.misses.some((miss) => miss.tick > tick) ? true : null;
}

/** After each loop of a missed note, whether that note was right when a play next came to it; a loop from before the log's oldest bar of the piece says nothing. */
function afterLoops({ profile, log, dayOf }: RealPlay): Answer[] {
  return (profile.rounds ?? []).filter((round) => round.kind === 'note-loop').flatMap((round) => {
    const played = log.bars.filter((play) => play.pieceId === round.piece), [tick, alone] = (round.asked ?? '').split(' '), at = Number(tick);
    const chart = round.piece === undefined ? null : pieceChart(round.piece), bar = chart?.bars.find((b) => at >= b.startTick && at < b.endTick);
    if (!chart || !bar || !played[0] || played[0].at >= round.at) return [];
    const tracks = new Set(chart.notes.filter((note) => note.tick === at).map((note) => note.track));
    const hands = new Map(chart.tracks.flatMap(({ id, hand }) => (tracks.has(id) && (hand === 'LH' || hand === 'RH') && (alone === undefined || hand === alone) ? [[id, hand] as const] : [])));
    const next = played.filter((play) => play.bar === bar.index && play.at > round.at).map((play) => rightAt(play, at - bar.startTick, hands)).find((right) => right !== null);
    return next === undefined ? [] : [yes(dayOf(round.at), next)];
  });
}

/** Whether a round is one its quest is won by: in Touch a run of the whole piece, not of a chunk that helps after misses. */
const winsQuest = ({ kind, piece, asked }: Round): boolean => kind !== 'touch' || (piece !== undefined && asked === `0-${(pieceChart(piece)?.bars.length ?? 0) - 1}`);

/** Everything beside pieces that pays XP and keeps its time: its XP a minute on each day. */
function paidDays({ profile, dayOf }: RealPlay): Map<string, Answer[]> {
  const rounds = profile.rounds ?? [], paying = new Set(rounds.filter((round) => round.xp !== undefined).map((round) => round.kind));
  const visits: { kind: string; at: string; ms?: number | undefined; xp?: number | undefined; left?: boolean | undefined }[] = [
    ...(profile.trainerSessions ?? []).map((s) => ({ ...s, kind: s.trainer })), ...rounds.filter((round) => paying.has(round.kind)),
    ...(profile.sight?.passages ?? []).map((p) => ({ ...p, kind: 'sight' })), ...(profile.exchanges ?? []).map((e) => ({ ...e, kind: 'exchange', left: e.outcome === 'left' })),
  ];
  const days = new Map<string, { kind: string; day: string; ms: number; xp: number }>();
  // one left open while the student was away would sink its day: over three times the usual one played to its end is left out
  const usual = new Map([...new Set(visits.map((v) => v.kind))].map((kind) => [kind, median(visits.flatMap((v) => (v.kind === kind && v.ms && !v.left ? [v.ms] : []))) ?? Infinity]));
  // what a round pays waits in a buffer for whole XP, so a single one tells little: a day's are taken together
  for (const { kind, at, ms, xp } of visits) {
    if (!ms || ms > 3 * usual.get(kind)!) continue;
    const day = dayOf(at), sum = days.get(`${kind} ${day}`) ?? { kind, day, ms: 0, xp: 0 };
    days.set(`${kind} ${day}`, { ...sum, ms: sum.ms + ms, xp: sum.xp + (xp ?? 0) });
  }
  return parted([...days.values()], (d) => d.kind, (d) => ({ on: d.day, value: d.xp / (d.ms / 60_000) }));
}

/**
 * XP a minute of whole plays of pieces: a pass's XP over the time from its first bar to its last, one bar's time added. Only
 * the run of bars that ends with the pass counts, so a start given up is no part of it; a run the log's cap has cut, or one
 * with a break in it, is left out. Null without half an hour of them.
 */
function practicePay({ profile, log }: RealPlay): number | null {
  const runs = new Map([...new Set(profile.attempts.map((a) => a.pieceId))].map((id) => [id, barRuns(log.bars, id, pieceChart(id)?.bars.length).map(({ bars }) => ({ first: bars[0]!.bar, times: bars.map((b) => Date.parse(b.at)) }))]));
  let xp = 0, minutes = 0;
  for (const attempt of profile.attempts) {
    const end = Date.parse(attempt.at);
    const run = runs.get(attempt.pieceId)!.filter(({ times }) => times.at(-1)! <= end).at(-1);
    if (!run || run.first !== 0 || run.times.length < 2) continue;
    const breaks = [...run.times.slice(1), end].some((time, i) => time - run.times[i]! > SESSION_GAP_MS);
    if (breaks) continue;
    xp += attempt.xp.total;
    minutes += ((run.times.at(-1)! - run.times[0]!) / 60_000) * (run.times.length / (run.times.length - 1));
  }
  return minutes < 30 || xp === 0 ? null : xp / minutes;
}

/** The suggestions with one that stood several days in a row counted once, by its last day. */
function suggestedOnce(log: readonly Suggested[]): Suggested[] {
  return log.filter((s, i) => s.taken || log[i + 1]?.piece !== s.piece);
}

/** What the game calls known is held against the first play or round of this many later days: after them, it tells what was learned or lost since. */
const CALLED_DAYS = 5;

/** The first of each later day's, `CALLED_DAYS` at most, after the one that made the call; none without a call. */
function laterDays<T>(all: readonly T[], called: number, dayOf: (one: T) => string): T[] {
  if (called < 0) return [];
  const later = all.slice(called + 1).filter((one) => dayOf(one) > dayOf(all[called]!));
  return later.filter((one, i) => i === 0 || dayOf(later[i - 1]!) !== dayOf(one)).slice(0, CALLED_DAYS);
}

/** The scores of the first whole play of the days after a piece was first called learned, by today's rule played again over the log. */
function afterRetained({ profile, log, curriculum, dayOf }: RealPlay): Answer[] {
  const pieces = new Set([...log.bars, ...(log.wholePlays ?? []), ...profile.attempts].map((play) => play.pieceId));
  return [...pieces].flatMap((piece) => {
    const bars = pieceChart(piece)?.bars.length;
    if (bars === undefined) return [];
    const plays = playResultsFromLog(log, piece, bars, dayOf, DEFAULT_EVALUATION_RULES);
    const called = plays.findIndex((_, n) => marksRetained(plays.slice(0, n + 1), piece, DEFAULT_EVALUATION_RULES, emptyKnowledge(), curriculum));
    return laterDays(plays, called, (play) => play.day).filter((play) => play.mode === plays[called]!.mode).map((play) => ({ on: piece, value: play.score, of: 100 }));
  });
}

/** The answers of the first round of the days after a topic was first called practised by its answers; one called so before the oldest record kept says nothing. */
function afterPractised({ knowledge, dayOf }: RealPlay): Answer[] {
  const sources: ReadonlySet<string> = new Set(LADDER.practised.answers.sources), ctx = { rules: LADDER, lessonTopics: {} };
  const answers = knowledge.evidence.filter((e) => sources.has(e.source) && e.items > 0);
  return [...new Set(answers.flatMap((e) => e.topics))].flatMap((topic) => {
    const own = answers.filter((e) => e.topics.includes(topic)), folded = knowledge.summaries[topic];
    const rungAfter = (records: number) => evidenceRung({ ...emptyKnowledge(), evidence: own.slice(0, records), summaries: folded ? { [topic]: folded } : {} }, topic, ctx);
    if (!['new', 'seen'].includes(rungAfter(0))) return [];
    const called = own.findIndex((_, n) => rungAfter(n + 1) === 'practised');
    return laterDays(own, called, (e) => dayOf(e.at)).map((e) => ({ on: topic, value: e.firstTry, of: e.items }));
  });
}

export const GUESSED_NUMBERS: readonly GuessedNumber[] = [
  {
    id: 'levels.rise', doc: 'core_22', by: 'share', unit: '%', least: 40,
    today: () => `LEVEL_RISE: ${LEVEL_RISE.newAnswers} answers on the new notes, ${percent(LEVEL_RISE.newFirstTry)} right`,
    measures: 'of what a level added, right at the first try on a later day', meant: () => [LEVEL_RISE.newFirstTry, 1],
    under: 'levels pass too early: raise LEVEL_RISE.newAnswers', over: '',
    read: ({ knowledge }) => coldAfterLevel(knowledge.record ?? emptyRecord()),
  },
  {
    id: 'placing.held', doc: 'ft_1_74', by: 'share', unit: '%', least: 20,
    today: () => `PLACING_RULES: a level is given when it is ${percent(PLACING_RULES.sure)} sure`,
    measures: 'of what the highest levels the placing round found add, right at the first try in the two weeks after it', meant: () => [LEVEL_RISE.newFirstTry, 1],
    under: 'the round places too high: raise PLACING_RULES.sure', over: '',
    read: (play) => one(coldAfterPlacing(play)),
  },
  {
    id: 'learn.steps', doc: 'ft_1_32', by: 'share', unit: '%', least: 40,
    today: () => `perfect runs of a chunk, ${percent(ACCURACY_RULES.silver)} right for joins and the whole piece`,
    measures: 'bars a step of Learn passed that are all right when first played on a later day', meant: () => [0.75, 0.97],
    under: 'the step is asked too little', over: 'the step is asked longer than it needs',
    read: ({ profile, log, dayOf }) => parted(Object.entries(profile.learning ?? {}).flatMap(([id, progress]) => {
      const chart = pieceChart(id);
      if (!chart) return [];
      const plan = learnPlan(chart, progress.stepBars ?? 1, learnHands(progress, DEFAULT_LEARN_SETTINGS));
      return coldBarsOf(log, id, dayOf).flatMap((cold) => gateRows(chart, plan, progress, [cold], dayOf).map((row) => ({ kind: row.kind, day: dayOf(cold.at), right: row.right === 1 })));
    }), (c) => c.kind, (c) => yes(c.day, c.right)),
  },
  {
    id: 'learn.tries', doc: 'ft_1_71', by: 'middle', unit: 'times', least: 20,
    today: () => `perfect runs of a chunk; stuck from STUCK_RULES.runs: ${STUCK_RULES.runs}`,
    measures: 'runs in a row that did not count, at the steps of Learn missed at least once', meant: () => [0, STUCK_RULES.runs],
    under: '', over: "a missed step usually leaves the student stuck: let a chunk's run slip by the accuracy line too, or give easier pieces",
    read: ({ profile }) => parted(Object.values(profile.learning ?? {}).flatMap((progress) => {
      const { notes, pulse } = learnRows(progress);
      return [...notes.map((row) => ({ layer: 'notes', row })), ...pulse.map((row) => ({ layer: 'pulse', row }))];
    }), (r) => r.layer, (r) => ({ on: r.row.day, value: r.row.most })),
  },
  {
    id: 'learn.loop', doc: 'ft_1_32', by: 'share', unit: '%', least: 20,
    today: () => `NOTE_LOOP_RULES: after ${NOTE_LOOP_RULES.after} misses, until ${NOTE_LOOP_RULES.clean} clean laps, ${NOTE_LOOP_RULES.most} at most`,
    measures: 'of looped notes, those right when a play next comes to them', meant: () => [0.7, 0.95],
    under: 'the loop ends before the note is learned: raise NOTE_LOOP_RULES.clean', over: 'the loop asks more than the note needs: lower NOTE_LOOP_RULES.clean or raise after',
    read: (play) => one(afterLoops(play)),
  },
  {
    id: 'learn.even', doc: 'ft_1_32', by: 'share', unit: '%', least: 30,
    today: () => `TEMPO_RULES: a gap even within ${percent(TEMPO_RULES.tolerance)}, asked again ${TEMPO_RULES.asks} time`,
    measures: "of Learn's measured runs, even enough not to be asked again", meant: () => [0.5, 0.9],
    under: 'runs are repeated for the beat more often than not: widen TEMPO_RULES.tolerance', over: 'the rule never asks anything: tighten TEMPO_RULES.tolerance',
    read: ({ profile }) => one(Object.values(profile.learning ?? {}).flatMap((p) => (p.tests ?? []).map((t) => yes(t.day, t.steady)))),
  },
  {
    id: 'learn.pulse', doc: 'ft_1_64', by: 'share', unit: '%', least: 30,
    today: () => `PULSE_RULES: within ${percent(PULSE_RULES.bandBronze)} of a beat`,
    measures: 'of Pulse runs, those that count', meant: () => [0.3, 0.8],
    under: 'the bands are too narrow: widen PULSE_RULES.bandBronze', over: 'the bands ask too little: narrow PULSE_RULES.bandBronze',
    read: ({ profile }) => one(Object.values(profile.learning ?? {}).flatMap((p) => (p.pulse?.tests ?? []).map((t) => yes(t.day, t.counts)))),
  },
  {
    id: 'learn.tempo-step', doc: 'ft_1_35', by: 'middle', unit: 'days', least: 10, groups: 3,
    today: () => `AUTOTRAIN_RULES: ${AUTOTRAIN_RULES.holdPasses} passes held, then ${AUTOTRAIN_RULES.tempoStep}% faster`,
    measures: 'days of play at one tempo before it rises', meant: () => [1, 2],
    under: '', over: 'the climb stalls: lower AUTOTRAIN_RULES.holdPasses or tempoStep',
    read: ({ profile }) => one(Object.entries(profile.learning ?? {}).flatMap(([piece, p]) => {
      const passes = (p.tempo?.tests ?? []).filter((t) => t.kind === 'pass');
      const stays: { percent: number; days: Set<string> }[] = [];
      for (const pass of passes) {
        if (stays.at(-1)?.percent !== pass.percent) stays.push({ percent: pass.percent, days: new Set() });
        stays.at(-1)!.days.add(pass.day);
      }
      return stays.filter((stay, i) => (stays[i + 1]?.percent ?? 0) > stay.percent).map((stay) => ({ on: piece, value: stay.days.size }));
    })),
  },
  {
    id: 'learn.performance', doc: 'ft_1_67', by: 'share', unit: '%', least: 20,
    today: () => `ACCURACY_RULES: bronze ${percent(ACCURACY_RULES.bronze)}, silver ${percent(ACCURACY_RULES.silver)}, gold ${ACCURACY_RULES.gold * 100}% right`,
    measures: 'of Performance runs played to the end, those that count', meant: () => [0.2, 0.7],
    under: 'the lines are out of reach: lower ACCURACY_RULES.silver', over: 'the lines ask too little: raise ACCURACY_RULES.silver',
    read: ({ profile }) => one(Object.values(profile.learning ?? {}).flatMap((p) => (p.performance?.tests ?? []).filter((t) => t.ended !== false).map((t) => yes(t.day, t.counts)))),
  },
  {
    id: 'tempo.follow', doc: 'core_01', by: 'share', unit: '%', least: 30,
    today: () => `DEFAULT_FOLLOW_RULES: gain ${DEFAULT_FOLLOW_RULES.gain}, band ${percent(DEFAULT_FOLLOW_RULES.band)}`,
    measures: 'of plays with the following clock, those as slow as the clock may go', meant: () => [0, 0.3],
    under: '', over: 'the student is slower than the clock follows: widen DEFAULT_FOLLOW_RULES.band',
    read: ({ profile, dayOf }) => one(profile.attempts.flatMap(({ at, play }) => (play.pacePercent === undefined ? [] : [yes(dayOf(at), play.pacePercent <= Math.round(play.tempoPercent * (1 - DEFAULT_FOLLOW_RULES.band)))]))),
  },
  {
    id: 'exchange.won', doc: 'architect/program-concepts', by: 'share', unit: '%', least: 20,
    today: () => `EXCHANGE_RULES: ${EXCHANGE_RULES.tokensToWin} right answers win, ${EXCHANGE_RULES.wrongToLose} wrong keys crack one`,
    measures: 'of exchanges played to the end, those won', meant: () => [0.6, 0.9],
    under: 'lost too often: raise EXCHANGE_RULES.wrongToLose', over: 'won without effort: raise EXCHANGE_RULES.tokensToWin',
    read: ({ profile, dayOf }) => one((profile.exchanges ?? []).filter((e) => e.outcome !== 'left').map((e) => yes(dayOf(e.at), e.outcome === 'won'))),
  },
  {
    id: 'exchange.made', doc: 'ft_1_52', by: 'share', unit: '%', least: 60,
    today: () => `the character's madeQuestions, one of them a level up; levels rise at ${percent(LEVEL_RISE.firstTry)} right`,
    measures: 'notes of the made questions, those a level up among them, right at the first key', meant: () => [0.8, 0.95],
    under: 'made questions are too hard: hold them to a narrower band (core_21 rule 25) or ask none a level up', over: 'made questions teach nothing new: serve the next level more often',
    read: ({ profile, dayOf }) => parted((profile.exchanges ?? []).flatMap((e) => e.turns.flatMap((t) => (t.made && t.notes > 0 ? [{ ...t, ladder: t.made.ladder, day: dayOf(e.at) }] : []))), (t) => t.ladder, (t) => ({ on: t.day, value: t.firstTry, of: t.notes })),
  },
  {
    id: 'recall.due', doc: 'core_15', by: 'share', unit: '%', least: 60,
    today: () => `recall.json: aims at ${percent(RECALL.retention)}`,
    measures: 'cards right when they come back on a later day', meant: () => [RECALL.retention - 0.05, RECALL.retention + 0.05],
    under: 'cards come back too late: fit sooner (fit.minReviews) or count less credit (credit.sameTopic)', over: 'cards come back sooner than they need',
    read: ({ knowledge, dayOf }) => {
      const last = new Map<string, string>();
      return one([...(knowledge.reviews ?? [])].sort((a, b) => a.at.localeCompare(b.at)).flatMap((review) => {
        const before = last.get(review.card), day = dayOf(review.at);
        last.set(review.card, day);
        return before === undefined || before === day ? [] : [yes(day, review.rating > 1)];
      }));
    },
  },
  {
    id: 'rounds.counted', doc: 'ft_1_68', by: 'share', unit: '%', least: 20,
    today: () => `in a row clear a step: ear ${SIDE_QUEST_RULES.slipRow}, mend ${SIDE_QUEST_RULES.mendRow} (${percent(SIDE_QUEST_RULES.mendRight)} right), transpose ${TRANSPOSE_RULES.row} (${percent(TRANSPOSE_RULES.firstTry)}), major and minor ${MODE_RULES.row} (${percent(MODE_RULES.firstTry)}), endings ${ENDING_RULES.row}; touch wins at ${SIDE_QUEST_RULES.touchWins} (${percent(SIDE_QUEST_RULES.touchCount)})`,
    measures: 'of the rounds of a quest or trainer played to their end, those that count', meant: () => [0.6, 0.9],
    under: 'its rounds are too hard: lower the share it asks right, or make its first steps easier', over: 'its rounds ask too little: raise the share it asks right, or its rounds in a row',
    // a step has its own line once it has the answers, so an easy first step hides no hard last one
    read: ({ profile, dayOf }) => {
      const rounds = (profile.rounds ?? []).filter((round) => round.kind !== 'note-loop' && round.kind !== 'bar-loop' && round.kind !== 'pulse-loop' && !round.left && winsQuest(round));
      const answer = (round: (typeof rounds)[number]) => yes(dayOf(round.at), round.counted);
      const kinds = parted(rounds, (round) => round.kind, answer);
      const steps = [...parted(rounds, (round) => `${round.kind}, ${round.step}`, answer)].filter(([part, answers]) => answers.length >= 20 && answers.length < kinds.get(part.split(',')[0]!)!.length);
      return new Map([...kinds, ...steps]);
    },
  },
  {
    id: 'sight.staircase', doc: 'ft_1_49', by: 'middle', unit: '%', least: 20,
    today: () => `sight.json: up at ${percent(SIGHT.up.rightOnTime)} in ${SIGHT.up.need} of ${SIGHT.up.of}, down under ${percent(SIGHT.down.rightOnTime)}`,
    measures: 'of a First sight passage, right and on time', meant: () => [0.7, SIGHT.up.rightOnTime],
    under: 'the staircase climbs past the student: raise up.need or down.rightOnTime', over: 'the staircase lags behind the student: lower up.need',
    read: ({ profile }) => one((profile.sight?.passages ?? []).map((p) => ({ on: p.day, value: rightShare(p) }))),
  },
  {
    id: 'xp.trainers', doc: 'ft_0_10', by: 'middle', unit: 'times', least: 10,
    today: () => `EXERCISE_PAY: a note holds ${EXERCISE_PAY.full} XP`,
    measures: "a trainer's, quest's or exchange's XP a minute over a day it paid on, in times of the XP a minute of practising pieces", meant: () => [0.5, 1.25],
    under: 'it pays too little to be worth it: raise its pay', over: 'it pays better than pieces: lower its pay (EXERCISE_PAY.full for the trainers, SHAPE_REWARD.perScore for scales)',
    read: (play) => {
      const pay = practicePay(play);
      return pay === null ? new Map() : new Map([...paidDays(play)].map(([kind, days]) => [kind, days.filter((d) => d.value > 0).map((d) => ({ ...d, value: d.value / pay }))]));
    },
  },
  {
    id: 'xp.quick', doc: 'ft_0_10', by: 'middle', unit: 'times', least: 20,
    today: () => `QUICK_MS: ${Object.entries(QUICK_MS).map(([kind, ms]) => `${kind} ${ms} ms`).join(', ')}`,
    measures: 'the answer time of what has been right first on three later days in a row, in times of the time that counts as quick', meant: () => [0.4, 1],
    under: 'one who half knows it is quick too: lower QUICK_MS', over: 'one who knows it is not quick enough to be paid at once: raise QUICK_MS',
    read: ({ knowledge, today }) => {
      const record = knowledge.record ?? emptyRecord();
      const times = Object.entries(record.items).flatMap(([item, { times }]) => {
        const kind = item.startsWith('ear:up') || item.startsWith('ear:down') ? 'earTwo' : kindOf(item);
        if (!(kind in QUICK_MS) || exerciseHistory(record, item, shiftDay(today, 1)).daysRight < EXERCISE_PAY.days) return [];
        return times.map(([on, ms]) => ({ kind, on, value: ms / QUICK_MS[kind as keyof typeof QUICK_MS] }));
      });
      return parted(times, (t) => t.kind, ({ on, value }) => ({ on, value }));
    },
  },
  {
    id: 'trainer.summary', doc: 'ft_0_10', by: 'middle', unit: '%', least: 15,
    today: () => `SESSION_RULES: no arrow within ${percent(SESSION_RULES.same)}`,
    measures: "how far a session's share right lies from the usual one, up or down", meant: () => [0, 2 * SESSION_RULES.same],
    under: '', over: 'the arrows show chance, not progress: raise SESSION_RULES.same',
    read: ({ profile, dayOf }) => {
      const usual = new Map<string, number[]>();
      const off = (profile.trainerSessions ?? []).flatMap((s) => {
        const past = (usual.get(s.trainer) ?? []).slice(-SESSION_RULES.window);
        usual.set(s.trainer, [...past, accuracyOf(s)]);
        return past.length < SESSION_RULES.minPast ? [] : [{ trainer: s.trainer, on: dayOf(s.at), value: Math.abs(accuracyOf(s) / Math.max(1, past.reduce((a, b) => a + b, 0) / past.length) - 1) }];
      });
      return parted(off, (o) => o.trainer, ({ on, value }) => ({ on, value }));
    },
  },
  {
    id: 'piece.levels', doc: 'ft_1_13', by: 'middle', unit: '', least: 8, groups: 3,
    today: () => `progression.json: pieceLevels ${PROGRESSION.pieceLevels.slice(1, 5).join(', ')}, ...`,
    measures: 'plays of a piece from one of its levels to the next, from level 2 on', meant: () => [4, 10],
    under: 'a piece levels up too fast: raise pieceLevels', over: 'a piece levels up too slowly: lower pieceLevels',
    read: ({ profile }) => {
      return one([...new Set(profile.attempts.map((a) => a.pieceId))].flatMap((piece) => {
        let xp = 0, bestStars: 0 | Stars = 0;
        const levels = profile.attempts.filter((a) => a.pieceId === piece).map((a, completions) => {
          xp += a.pieceXp ?? legacyPieceXp(a, { completions, bestStars });
          bestStars = Math.max(bestStars, a.stars) as Stars;
          return levelForXp(xp, PROGRESSION.pieceLevels).level;
        });
        const ups = levels.flatMap((level, n) => (level > (levels[n - 1] ?? 1) ? [{ n, level }] : []));
        return ups.slice(1).map((up, i) => ({ on: piece, value: (up.n - ups[i]!.n) / (up.level - ups[i]!.level) }));
      }));
    },
  },
  {
    id: 'piece.retained', doc: 'core_12', by: 'share', unit: '%', least: 1000, groups: 3,
    today: () => {
      const { lastPlays, retain } = DEFAULT_EVALUATION_RULES;
      return `evaluation.json: of the last ${lastPlays} plays ${retain.atLeast} reach the level, ${retain.belowAtMost} at most fall below it, none by more than ${retain.byAtMost} points`;
    },
    measures: `the score of a learned piece's first whole play on each of the ${CALLED_DAYS} days of play after it was called learned`, meant: () => [DEFAULT_EVALUATION_RULES.base / 100, 1],
    under: 'pieces are called learned too early: lower retain.belowAtMost or byAtMost', over: '',
    read: (play) => one(afterRetained(play)),
  },
  {
    id: 'topic.practised', doc: 'core_14', by: 'share', unit: '%', least: 60,
    today: () => {
      const { firstTry, share, last } = LADDER.practised.answers;
      return `knowledge.json: ${firstTry} first tries at ${percent(share)} of the newest ${last} answers`;
    },
    measures: `answers right at the first try in a topic's first round on each of the ${CALLED_DAYS} days of play after it was called practised`, meant: () => [0.8, 1],
    under: 'topics are called practised too early: raise practised.answers.share', over: '',
    read: (play) => one(afterPractised(play)),
  },
  {
    id: 'helper.done', doc: 'ft_1_55', by: 'share', unit: '%', least: 10,
    today: () => `HELPER_RULES: ${HELPER_RULES.playsDefault} plays in ${HELPER_RULES.daysDefault} days when the teacher says nothing else`,
    measures: 'helpers sent with the default plays and days whose plays were all made before they went home', meant: () => [0.6, 0.85],
    under: 'they ask too much: lower HELPER_RULES.playsDefault or raise daysDefault', over: 'they ask too little: raise HELPER_RULES.playsDefault',
    read: ({ profile, curriculum, today }) => one(helpersOf(curriculum, profile.id).filter((h) => h.plays === HELPER_RULES.playsDefault && h.due === shiftDay(h.opens, HELPER_RULES.daysDefault)).flatMap((h) => {
      const state = helperState(h, today);
      return state === 'done' || state === 'home' ? [yes(h.opens, state === 'done')] : [];
    })),
  },
  {
    id: 'suggest.taken', doc: 'core_26', by: 'share', unit: '%', least: 15,
    today: () => `SUGGEST_RULES: shown ${SUGGEST_RULES.restAfter} days, then resting ${SUGGEST_RULES.restDays}`,
    measures: 'of the pieces suggested to play next, those the student took up', meant: () => [0.4, 1],
    under: "the suggestions are passed by: look in the backup's list at which were (big steps or small), then lower SUGGEST_RULES.nothingNew or restAfter", over: '',
    // the last one may still be taken
    read: ({ profile }) => one(suggestedOnce(profile.suggested ?? []).filter((s, i, all) => s.taken || i < all.length - 1).map((s) => yes(s.day, s.taken === true))),
  },
  {
    id: 'suggest.step', doc: 'core_26', by: 'share', unit: '%', least: 60,
    today: () => `SUGGEST_RULES: a piece with nothing new counts as a step of ${SUGGEST_RULES.nothingNew}, a new skill comes ${SUGGEST_RULES.waitsEach} levels nearer with every piece, ${SUGGEST_RULES.waitsMost} at most`,
    measures: "of a suggested piece's notes, right at the first key when each bar is first played after it was taken up", meant: () => [0.6, 0.9],
    under: 'the steps are too big: lower SUGGEST_RULES.nothingNew', over: 'the steps are too small: raise SUGGEST_RULES.nothingNew',
    read: ({ profile, log, dayOf }) => one((profile.suggested ?? []).filter((s) => s.taken && !s.again).flatMap(({ piece, day }) => {
      const met = new Map<number, Answer>();
      for (const bar of log.bars) if (bar.pieceId === piece && dayOf(bar.at) >= day && bar.notes > 0 && !met.has(bar.bar)) met.set(bar.bar, { on: piece, value: bar.firstTry, of: bar.notes });
      return [...met.values()];
    })),
  },
  {
    id: 'suggest.exercise', doc: 'core_26', by: 'share', unit: '%', least: 15,
    today: () => `EXERCISE_RULES: reading ${EXERCISE_RULES.readingLag} levels behind the pieces, the ear ${EXERCISE_RULES.earLag} behind the reading`,
    measures: 'of the days an exercise was suggested beside a piece, those it was done on', meant: () => [0.3, 1],
    under: 'the exercises are passed by: raise EXERCISE_RULES.readingLag and earLag, so they come only for a wider gap', over: '',
    // the last one may still be done
    read: ({ profile }) => one((profile.suggestedExercises ?? []).filter((s, i, all) => s.taken || i < all.length - 1).map((s) => yes(s.day, s.taken === true))),
  },
];
