/**
 * Simulated learners (`learner.ts`, ft_1_71) living weeks with the rhythm trainer (ft_1_78 rule 9): whether the level it asks rises
 * with what they know, and never far ahead of it nor behind. A question is answered only where the three theories of memory
 * agree. Pure and seeded.
 */
import { PPQ, pulseTicks } from '../chart';
import { itemOfThing, riseLevel, type Ladder } from '../concepts';
import { mulberry32 } from '../random';
import { askedLevels, bpmOf, levelToAsk, placesFor, placesOf, RHYTHM_TRAINER, RhythmRound, thingsAt, type RhythmBar } from '../rhythm';
import { emptyRecord, keepAnswers } from '../trainer/practiceRecord';
import { Learner, type LearnerNumbers } from './learner';
import { tap, type Tapping } from './rhythmTaps';
import { byTheory, verdict, type ByTheory, type Verdict } from './trial';

export interface RhythmTrialOptions {
  readonly numbers: LearnerNumbers;
  readonly learners: number;
  readonly seed: number;
  readonly days: number;
  /** Rounds a day. */
  readonly rounds: number;
  /** Days with no practice before the last two weeks, on top of `days`: a holiday. */
  readonly away?: number;
}

/** What the trainer did to a crowd of one theory. Levels are places among the levels a round can ask, the lowest 1. */
export interface RhythmTrialRow {
  /** The level asked over the last two weeks, and the first one the learner does not know yet on those days. */
  readonly asked: number;
  readonly due: number;
  /** The share of those days on which a learner is asked two or more levels above, and below, the one due. */
  readonly farOver: number;
  readonly farUnder: number;
  /** How many levels' values a learner still knows a week after the last round. */
  readonly known: number;
  /** How often a learner was sent back to a lower level. */
  readonly backs: number;
  /** Sounds met right at the first try, in the first week and the last. */
  readonly rightFirst: number;
  readonly rightLast: number;
  /** Rounds that counted for their pay, in the last week. */
  readonly counted: number;
}

export interface RhythmTrial {
  readonly levels: number;
  readonly rows: ByTheory<RhythmTrialRow>;
  readonly rises: Verdict;
  readonly tooHigh: Verdict;
  readonly heldBack: Verdict;
}

/** `AX-3 provisional:` the lines the trial's questions are answered by, in levels. */
const RHYTHM_TRIAL_RULES = { rises: 2, tooHigh: 1, heldBack: 2 } as const;
const WEEK = 7;
/** Levels are read over so many of the last days: one day of one learner is mostly luck. */
const LEVEL_DAYS = 14;
const FIRST_DAY = Date.UTC(2000, 0, 1, 12);
const isoOf = (day: number) => new Date(FIRST_DAY + day * 86_400_000).toISOString();
const dayOf = (iso: string) => iso.slice(0, 10);
const mean = (values: readonly number[]) => values.reduce((sum, v) => sum + v, 0) / Math.max(1, values.length);

/**
 * How the learner taps the bar: a length not known comes too soon or too late, or is let go too soon, a rest not known is struck,
 * and every tap strays as far as the learner is unsteady in its values. In `hear` the ear tells the lengths.
 */
function tappingOf(round: RhythmRound, learner: Learner, day: number, random: () => number): Tapping {
  const { chart, step } = round.run.question, { sounds, rests } = placesOf(chart), beat = pulseTicks(chart.meterMap[0]!), beatMs = 60_000 / bpmOf(chart);
  const knows = (items: readonly string[]) => random() < learner.player(items, day).rightShare;
  const ways = sounds.map(({ items, from, to }) => {
    const stray = (random() * 2 - 1) * learner.player(items, day).spreadMs, known = step === 'hear' || knows(items);
    const short = !known && to - from > beat && random() < 0.5;
    return { late: known || short ? stray : stray + (random() < 0.5 ? -1 : 1) * beatMs / 2, held: short ? beat / (to - from) : 0.9 };
  });
  const struck = rests.filter(({ items, from, to }) => to - from >= beat && step !== 'hear' && !knows(items));
  return { late: (i) => ways[i]!.late, held: (i) => ways[i]!.held, extra: struck.map((rest) => rest.from / PPQ) };
}

export function trialRhythm(bars: readonly RhythmBar[], ladder: Ladder, options: RhythmTrialOptions): RhythmTrial {
  const { numbers, days, rounds, seed } = options, levels = askedLevels(bars), { away = 0 } = options;
  // what each asked level adds; a level no round asks alone (the whole note, in one bar) holds nobody
  const added = levels.map((level) => thingsAt(ladder, level).flatMap((thing) => itemOfThing(thing) ?? []));
  const places = { RH: placesFor('RH', () => false), LH: placesFor('LH', () => false) };
  const live = (learner: Learner, born: number) => {
    const random = mulberry32(born * 104_729 + 7);
    let record = emptyRecord(), last = 0, held = 0, backs = 0;
    const lived = Array.from({ length: days }, (_, practised) => {
      const day = practised + (practised >= days - LEVEL_DAYS ? away : 0);
      let asked = 0, of = 0, right = 0, counted = 0;
      for (let r = 0; r < rounds; r++) {
        // the profile's level on the ladder, never lowered
        held = riseLevel(ladder, record, held);
        const level = levelToAsk(bars, ladder, record, held, last);
        if (level < last) backs++;
        last = level;
        const round = new RhythmRound(bars, { level, hands: 'RH', bpm: RHYTHM_TRAINER.bpm, seed: `${born}/${day}/${r}`, places });
        asked = levels.indexOf(level) + 1;
        while (!round.over) {
          const { run, returned } = round, met = placesOf(run.question.chart);
          tap(run, tappingOf(round, learner, day, random));
          const told = run.tally();
          if (!returned) [of, right] = [of + told.of, right + told.right];
          learner.practise([...met.sounds, ...met.rests].flatMap((p) => p.items), day);
          round.keep();
          round.next(RHYTHM_TRAINER.bpm);
        }
        record = keepAnswers(record, round.takeAnswers(), isoOf(day), dayOf);
        if (round.counted) counted++;
      }
      const unknown = added.findIndex((items) => !items.every((item) => learner.knows(item, day)));
      return { asked, due: unknown < 0 ? levels.length : unknown + 1, right: right / of, counted: counted / rounds };
    });
    return { lived, backs, known: added.filter((items) => items.every((item) => learner.knows(item, days - 1 + away + WEEK))).length };
  };
  const rows = byTheory((theory): RhythmTrialRow => {
    const lives = Array.from({ length: options.learners }, (_, i) => live(new Learner(numbers, { theory, seed: seed + i }), seed + i));
    const last = lives.flatMap(({ lived }) => lived.slice(-LEVEL_DAYS)), over = (by: number) => mean(last.map((d) => ((d.asked - d.due) * Math.sign(by) >= Math.abs(by) ? 1 : 0)));
    return {
      asked: mean(last.map((d) => d.asked)), due: mean(last.map((d) => d.due)), farOver: over(2), farUnder: over(-2), known: mean(lives.map((life) => life.known)), backs: mean(lives.map((life) => life.backs)),
      rightFirst: mean(lives.flatMap(({ lived }) => lived.slice(0, WEEK).map((d) => d.right))), rightLast: mean(lives.flatMap(({ lived }) => lived.slice(-WEEK).map((d) => d.right))),
      counted: mean(lives.flatMap(({ lived }) => lived.slice(-WEEK).map((d) => d.counted))),
    };
  });
  const say = (question: (row: RhythmTrialRow) => boolean) => verdict(byTheory((theory) => question(rows[theory])));
  return {
    levels: levels.length, rows,
    rises: say((r) => r.asked >= 1 + RHYTHM_TRIAL_RULES.rises),
    tooHigh: say((r) => r.asked - r.due >= RHYTHM_TRIAL_RULES.tooHigh),
    heldBack: say((r) => r.due - r.asked >= RHYTHM_TRIAL_RULES.heldBack),
  };
}
