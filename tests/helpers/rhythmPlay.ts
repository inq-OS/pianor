/**
 * `synthetic` rhythm plays (core_22 rule 16, program-concepts spike B.1): a written rhythm played by a modelled student, judged
 * by the code the game already has (the note-values gap rule and Pulse), never a new judge. Not recorded from a keyboard.
 */
import { buildSteps } from '../../src/core/judge/steps';
import type { JudgeEvent } from '../../src/core/judge/types';
import { WaitMode } from '../../src/core/judge/wait';
import { bandOf, pulseRun } from '../../src/core/learn/pulse';
import { compilePiece } from '../../src/core/piece/compile';
import { PieceLadderTally } from '../../src/core/trainer/ladderTally';
import { seeded } from './humanPlay';

/** How a student plays: onset jitter (share of a beat, standard deviation), pace drift over the phrase (largest share) and the dotted squaring. */
export interface PlayerModel {
  name: string;
  jitter: number;
  drift: number;
  /** A dotted pair played at this ratio (long to short) when it means to play dotted; 3 is exact. */
  dottedRatio: number;
}
export const CAREFUL: PlayerModel = { name: 'careful', jitter: 0.03, drift: 0, dottedRatio: 3 };
export const UNEVEN: PlayerModel = { name: 'uneven beginner', jitter: 0.12, drift: 0.1, dottedRatio: 2.4 };

/** The place of a written rhythm in its phrase and what a wrong play of it sounds like. */
export interface RhythmCase {
  name: string;
  abc: string;
  /** Items the gap rule asks of the rhythm (ladder items). */
  items: readonly string[];
  /** The target bar of the phrase (0-based). */
  bar: number;
  /** Played gaps (beats) that replace the written ones, by the index of the step the gap lands on; the right play of a dotted pair is squared by the player. */
  wrong: Readonly<Record<number, number>>;
  /** The right play's own changes (the dotted ratio of the player), by gap into step index, as a share of `span`. */
  dotted?: { first: number; span: number };
}

const HALVES = 'E2 F2 |';
const TAIL = '| A2 B2 |';
const phrase = (bar: string) => `${HALVES} ${bar} ${TAIL}`;

export const CASES = {
  dotted: { name: 'dotted pair', abc: phrase('C3/2 D/2 G2'), items: ['value:dottedQuarter', 'value:eighth'], bar: 1, wrong: { 3: 1, 4: 1 }, dotted: { first: 3, span: 2 } },
  even: { name: 'even pair', abc: phrase('C D G2'), items: ['value:quarter'], bar: 1, wrong: { 3: 1.5, 4: 0.5 } },
  triplet: { name: 'triplet', abc: phrase('(3C/D/E/ G G2'), items: ['value:triplet'], bar: 1, wrong: { 3: 0.5, 4: 0.5, 5: 0.5 } },
  eighths: { name: 'two eighths', abc: phrase('C/ D/ G G2'), items: ['value:eighth'], bar: 1, wrong: { 3: 2 / 3, 4: 1 / 3 } },
} satisfies Record<string, RhythmCase>;

const charts = new Map<string, ReturnType<typeof chartOf>>();
function chartOf(abc: string) {
  const meta = JSON.stringify({ id: 't', title: 'T', level: 1, status: 'draft', hands: ['RH'], phrases: [], source: 'test', license: 'CC0-1.0', generator: { kind: 'manual' } });
  const r = compilePiece({ abc: `X:1\nT:T\nM:4/4\nL:1/4\nQ:1/4=60\nK:C\n${abc}`, meta });
  if (!r.chart) throw new Error(JSON.stringify(r.diagnostics));
  return r.chart;
}
const chartFor = (abc: string) => charts.get(abc) ?? (charts.set(abc, chartOf(abc)), charts.get(abc)!);

/** A standard normal number from a uniform source. */
const normal = (random: () => number): number => Math.sqrt(-2 * Math.log(1 - random())) * Math.cos(2 * Math.PI * random());

/** What was played: the written rhythm as it stands (`right`) or the other one (`wrong`). */
export type Played = 'right' | 'wrong';

export interface Verdicts {
  /** The gap rule (core_22 rule 16): every answer on the rhythm's items was right, and there was at least one. */
  gap: boolean;
  /** Pulse (ft_1_64): no note of the target bar, or the first note after it, was out of time or stopped. */
  pulse: boolean;
}

/** One synthetic play of `rhythm`, written as `case`, judged by both measures. */
export function judgePlay(rhythm: RhythmCase, player: PlayerModel, played: Played, random: () => number): Verdicts {
  const chart = chartFor(rhythm.abc);
  const steps = buildSteps(chart);
  const written = steps.map((s) => s.tick / 480);
  const bpm = 60 + random() * 50;
  const beatMs = 60000 / bpm;
  const gaps = written.map((t, k) => (k === 0 ? 0 : t - written[k - 1]!));
  if (played === 'wrong') for (const [k, g] of Object.entries(rhythm.wrong)) gaps[Number(k)] = g;
  else if (rhythm.dotted) {
    const { first, span } = rhythm.dotted;
    gaps[first] = (span * player.dottedRatio) / (player.dottedRatio + 1);
    gaps[first + 1] = span - gaps[first];
  }
  // pace drifts linearly over the phrase by up to `drift` either way; every onset has its own jitter
  const slope = (random() * 2 - 1) * player.drift;
  const total = written.at(-1)! || 1;
  let beat = 0;
  const times = gaps.map((g, k) => {
    beat += g;
    const pace = 1 + slope * ((written[k]! / total) - 0.5);
    return 1000 + beat * beatMs * pace + normal(random) * player.jitter * beatMs;
  });
  const mode = new WaitMode(chart);
  const events: JudgeEvent[] = steps.flatMap((step, i) => step.noteIndices.flatMap((n) => mode.handle({ kind: 'on', midi: chart.notes[n]!.midi, velocity: 80, timeMs: times[i]!, source: 'synthetic' })));
  const tally = new PieceLadderTally(chart);
  for (const e of events) tally.judged(e);
  const answers = tally.take().filter((a) => rhythm.items.includes(a.item));
  const run = pulseRun(chart, events, bpm);
  const bar = steps.filter((s) => s.bar === rhythm.bar).map((s) => steps.indexOf(s));
  const last = (bar.at(-1) ?? 0) + 1;
  const inBar = run.notes.filter((n) => n.step >= bar[0]! && n.step <= last);
  const quarterMs = beatMs;
  return {
    gap: answers.length > 0 && answers.every((a) => a.firstTry),
    pulse: inBar.length > 0 && inBar.every((n) => n.deviation !== null && bandOf(n.deviation, quarterMs) !== 'out'),
  };
}

export interface Cell { rightAccepted: number; wrongRejected: number }

/** `plays` seeded plays each of the right and the wrong rhythm: the shares the right was accepted and the wrong refused, per measure. */
export function measureCell(written: RhythmCase, player: PlayerModel, plays: number, seed: number): { gap: Cell; pulse: Cell } {
  const random = seeded(seed);
  const out = { gap: { rightAccepted: 0, wrongRejected: 0 }, pulse: { rightAccepted: 0, wrongRejected: 0 } };
  for (let i = 0; i < plays; i++) {
    const r = judgePlay(written, player, 'right', random);
    const w = judgePlay(written, player, 'wrong', random);
    if (r.gap) out.gap.rightAccepted++;
    if (r.pulse) out.pulse.rightAccepted++;
    if (!w.gap) out.gap.wrongRejected++;
    if (!w.pulse) out.pulse.wrongRejected++;
  }
  for (const m of [out.gap, out.pulse]) { m.rightAccepted /= plays; m.wrongRejected /= plays; }
  return out;
}
