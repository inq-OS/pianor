// How fair the trainers judged by time are (ft_1_77 rule 5, ft_1_96 rule 5, ft_1_91 rule 5, ft_1_78 rule 5), and Tempo mode (core_01 rule 4): players simulated with the unevenness that studies
// give for children and adults (docs/knowledge/research-library.md section 4), over rounds of the shipped pieces.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { pulseTicks, tickToMs, type Chart } from '../../src/core/chart';
import type { JudgeEvent, NoteEvent } from '../../src/core/judge';
import { JOINED_STEPS, joinedRun, nextJoinedRound, type JoinedRound, type JoinedStep } from '../../src/core/joined';
import { buildSteps } from '../../src/core/judge/steps';
import { TempoMode } from '../../src/core/judge/tempo';
import { WaitMode } from '../../src/core/judge/wait';
import { compilePiece } from '../../src/core/piece/compile';
import { Random } from '../../src/core/random';
import { nextSlowRound, SLOW_STEPS, slowRun } from '../../src/core/slow';
import { nextSteadyRound, STEADY_STEPS, steadyRun } from '../../src/core/steady';
import { TouchWatch } from '../../src/core/trainer/touchWatch';
import type { TransposeTune } from '../../src/core/transpose';
import { askedLevels, handRuns, RhythmRound } from '../../src/core/rhythm';
import { askOf, RHYTHM_BARS, tap } from '../helpers/rhythm';
import { Transport } from '../../src/core/transport';
import { listPieceFolders } from '../../tools/piece/folder';

const tunes: TransposeTune[] = listPieceFolders('content/pieces').flatMap((id) => {
  const read = (file: string) => readFileSync(join('content/pieces', id, file), 'utf-8');
  const { chart, meta } = compilePiece({ abc: read('piece.abc'), meta: read('piece.meta.json') });
  return chart && meta?.status === 'approved' ? [{ chart, learned: false, level: chart.level }] : [];
});
const ROUNDS = 150;

/** Chance around 0, 1 wide. */
const normalOf = (random: Random) => Math.sqrt(-2 * Math.log(1 - random.next())) * Math.cos(2 * Math.PI * random.next());

/** `tune` read without a wrong key, each gap off by `spread` of itself, and the whole `faster` at its end than at its start. */
function played(tune: Chart, random: Random, spread: number, faster: number): JudgeEvent[] {
  const mode = new WaitMode(tune), steps = buildSteps(tune);
  let written = 0, now = 1000;
  return steps.flatMap((step, i) => {
    const at = tickToMs(tune.tempoMap, step.tick, tune.ppq);
    if (i > 0) now += (at - written) * Math.max(0.2, 1 + spread * normalOf(random)) * (1 - (faster * i) / steps.length);
    written = at;
    return step.noteIndices.flatMap((n) => mode.handle({ kind: 'on', midi: tune.notes[n]!.midi, velocity: 80, timeMs: now, source: 'test' }));
  });
}

const who = (i: number) => ({ level: [1, 3, 6][i % 3]!, inHand: null });
const trainers = [
  ...STEADY_STEPS.map((step) => ({ name: `ft_1_77.AC3 steady ${step.id}`, round: (i: number) => nextSteadyRound(tunes, who(i), step, `${i}`), counts: (tune: Chart, events: JudgeEvent[]) => steadyRun(tune, events, step).counts })),
  ...SLOW_STEPS.map((step) => ({ name: `ft_1_96.AC3 slow ${step.id}`, round: (i: number) => nextSlowRound(tunes, who(i), step, `${i}`), counts: (tune: Chart, events: JudgeEvent[]) => slowRun({ tune }, events, step).counts })),
];

describe('rounds of players as uneven as people are', () => {
  it.each(trainers)('$name: who keeps the pace is counted most times, a child too, and who runs away is not', ({ round, counts }) => {
    const rounds = Array.from({ length: ROUNDS }, (_, i) => round(i)!.tune), random = new Random('evenness');
    const share = (spread: number, faster = 0) => rounds.filter((tune) => counts(tune, played(tune, random, spread, faster))).length / ROUNDS;
    expect(share(0.04), 'an adult').toBeGreaterThan(0.85);
    // the closest, `steady close`, is 0.66 over 3000 rounds; so few rounds scatter by 0.04 with every tune added
    expect(share(0.08), 'a child').toBeGreaterThan(0.6);
    expect(share(0.02, 0.3), 'an adult who gets faster').toBeLessThan(0.05);
    expect(share(0.08, 0.35), 'a child who gets faster').toBeLessThan(0.1);
  });
});

/** How a player holds the keys: the beat (ms) and its spread, how far a joined key reaches into the next (ms, below 0 a gap), how long a short one is down (share of its time), each with its spread. */
interface Holder { beat: number; spread: number; into: readonly [number, number]; short: readonly [number, number] }
const CHILD: Holder = { beat: 700, spread: 0.08, into: [50, 45], short: [0.4, 0.1] };

/** Whether a round read without a wrong key counts, its keys held as `who` holds them. */
function heldRound(round: JoinedRound, step: JoinedStep, random: Random, who: Holder): boolean {
  const { tune, asked } = round, mode = new WaitMode(tune), watch = new TouchWatch(tune), end = tune.bars.at(-1)!.endTick;
  const ticks = [...new Set([...tune.notes.flatMap((n) => [n.tick, n.tick + n.dur]), end])].sort((a, b) => a - b), at = new Map<number, number>();
  let now = 1000;
  ticks.forEach((tick, i) => {
    if (i > 0) now += ((tick - ticks[i - 1]!) / tune.ppq) * who.beat * Math.max(0.2, 1 + who.spread * normalOf(random));
    at.set(tick, now);
  });
  const key = (kind: 'on' | 'off', midi: number, timeMs: number): NoteEvent => ({ kind, midi, velocity: kind === 'on' ? 80 : 0, timeMs, source: 'synthetic' });
  const events = tune.notes.flatMap((n, i) => {
    const down = at.get(n.tick)!, next = at.get(n.tick + n.dur)!;
    const up = asked[i] === 'legato' ? next + who.into[0] + who.into[1] * normalOf(random) : down + (next - down) * (asked[i] === 'staccato' ? who.short[0] + who.short[1] * normalOf(random) : 0.9);
    return [key('on', n.midi, down), key('off', n.midi, Math.max(down + 30, up))];
  }).sort((a, b) => a.timeMs - b.timeMs);
  for (const event of events) {
    watch.key(event);
    const judged = mode.handle(event);
    watch.judged(judged);
    if (judged.some((e) => e.type === 'PieceCompleted')) break;
  }
  return joinedRun(round, watch.touches(asked), new Set(), true, step).counts;
}

describe('rounds of players who hold the keys as people do', () => {
  it.each(JOINED_STEPS.map((step) => ({ name: `ft_1_91.AC3 joined ${step.id}`, step })))('$name: joined and short as written it is counted most times, at a slow pace with quick taps too; with gaps or long short notes it is not', ({ step }) => {
    const rounds = Array.from({ length: ROUNDS }, (_, i) => nextJoinedRound(tunes, who(i), step, `${i}`)!), random = new Random('holds');
    const share = (how: Partial<Holder>) => rounds.filter((round) => heldRound(round, step, random, { ...CHILD, ...how })).length / ROUNDS;
    expect(share({}), 'a child').toBeGreaterThan(0.75);
    // over 1200 rounds 77 in 100 at the hardest step; the rounds change with the book, and 150 of them scatter by 3 or 4 in 100
    expect(share({ beat: 1200, short: [0.15, 0.03] }), 'quick taps in a slow tune').toBeGreaterThan(0.65);
    expect(share({ into: [-120, 30] }), 'a gap after every note').toBeLessThan(0.1);
    if (step.marks !== 'slurs') expect(share({ short: [0.75, 0.05] }), 'short notes held on').toBeLessThan(0.05);
  });
});

describe('rhythms tapped by people', () => {
  /** The share of a level's sounds met right by a player who taps every rhythm as written, each sound off by `spread` of the shorter gap beside it, a beat at most. */
  const right = (level: number, bpm: number, spread: number): number => {
    const random = new Random(`taps#${level}`);
    let of = 0, met = 0;
    for (let seed = 0; seed < 12; seed++) {
      const round = new RhythmRound(RHYTHM_BARS, askOf(level, { bpm, seed: `${seed}` }));
      while (!round.over) {
        const [run] = handRuns(round.run), sounds = run!.asked(), at = (tick: number) => (tick * 60_000) / (bpm * run!.question.chart.ppq);
        tap(round.run, { late: (i) => spread * Math.min(at(run!.question.chart.ppq), ...[sounds[i - 1], sounds[i + 1]].flatMap((s) => (s ? [at(Math.abs(s.from - sounds[i]!.from))] : []))) * normalOf(random) });
        const told = round.run.tally();
        of += told.of;
        met += told.right;
        round.keep();
        round.next(bpm);
      }
    }
    return met / of;
  };

  it.each(askedLevels(RHYTHM_BARS))('ft_1_78.AC2 level %i: who taps every rhythm right, as unevenly as a child, is told so, at a slow pace as at a quicker one', (level) => {
    for (const bpm of [50, 60, 90]) {
      expect(right(level, bpm, 0.04), `an adult at ${bpm}`).toBeGreaterThan(0.98);
      expect(right(level, bpm, 0.08), `a child at ${bpm}`).toBeGreaterThan(0.95);
    }
  });
});

describe('Tempo mode', () => {
  /** The share of the notes on time, over the shipped pieces at so many beats a minute, each step off by `spread` of the shorter gap beside it, a beat at most. */
  const onTime = (bpm: number, spread: number): number => {
    const random = new Random('tempo');
    let of = 0, met = 0;
    for (const { chart } of tunes.filter((_, i) => i % 5 === 0)) {
      const beat = pulseTicks(chart.meterMap[0]!, chart.ppq), beatMs = 60_000 / bpm;
      const transport = new Transport(chart, { countInBars: 0, tempoPercent: (100 * tickToMs(chart.tempoMap, beat, chart.ppq)) / beatMs }), mode = new TempoMode(chart, transport, { gradeHold: false, start: 'firstNote' });
      const steps = buildSteps(chart), key = (n: number, timeMs: number): NoteEvent => ({ kind: 'on', midi: chart.notes[n]!.midi, velocity: 80, timeMs, source: 'synthetic' });
      steps.forEach((step, i) => {
        if (i === 0) for (const n of step.noteIndices) mode.handle(key(n, 1000));
        else {
          const at = transport.timeOfTick(step.tick)!, gaps = [steps[i - 1], steps[i + 1]].flatMap((s) => (s ? [Math.abs(transport.timeOfTick(s.tick)! - at)] : []));
          const pressed = at + spread * Math.min(beatMs, ...gaps) * normalOf(random);
          for (const event of step.noteIndices.flatMap((n) => mode.handle(key(n, pressed)))) {
            if (event.type !== 'NoteJudged' || event.verdict !== 'correct') continue;
            of += 1;
            if (event.timing?.verdict === 'on-time') met += 1;
          }
        }
      });
    }
    return met / of;
  };

  it('core_01.AC2 a child as uneven as studies find is on time as often in a slow tempo as in a quicker one, so a slower one is easier and never harder', () => {
    for (const bpm of [40, 50, 60, 90]) {
      expect(onTime(bpm, 0.04), `an adult at ${bpm}`).toBeGreaterThan(0.98);
      expect(onTime(bpm, 0.08), `a child at ${bpm}`).toBeGreaterThan(0.95);
    }
  });
});
