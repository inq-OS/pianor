// How fair the trainers judged by time are (ft_1_77 rule 5, ft_1_96 rule 5): players simulated with the unevenness that studies
// give for children and adults (docs/knowledge/research-library.md section 4), over rounds of the shipped pieces.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { tickToMs, type Chart } from '../../src/core/chart';
import type { JudgeEvent } from '../../src/core/judge';
import { buildSteps } from '../../src/core/judge/steps';
import { WaitMode } from '../../src/core/judge/wait';
import { compilePiece } from '../../src/core/piece/compile';
import { Random } from '../../src/core/random';
import { nextSlowRound, SLOW_STEPS, slowRun } from '../../src/core/slow';
import { nextSteadyRound, STEADY_STEPS, steadyRun } from '../../src/core/steady';
import type { TransposeTune } from '../../src/core/transpose';
import { listPieceFolders } from '../../tools/piece/folder';

const tunes: TransposeTune[] = listPieceFolders('content/pieces').flatMap((id) => {
  const read = (file: string) => readFileSync(join('content/pieces', id, file), 'utf-8');
  const { chart, meta } = compilePiece({ abc: read('piece.abc'), meta: read('piece.meta.json') });
  return chart && meta?.status === 'approved' ? [{ chart, learned: false, level: chart.level }] : [];
});
const ROUNDS = 150;

/** `tune` read without a wrong key, each gap off by `spread` of itself, and the whole `faster` at its end than at its start. */
function played(tune: Chart, random: Random, spread: number, faster: number): JudgeEvent[] {
  const mode = new WaitMode(tune), steps = buildSteps(tune), normal = () => Math.sqrt(-2 * Math.log(1 - random.next())) * Math.cos(2 * Math.PI * random.next());
  let written = 0, now = 1000;
  return steps.flatMap((step, i) => {
    const at = tickToMs(tune.tempoMap, step.tick, tune.ppq);
    if (i > 0) now += (at - written) * Math.max(0.2, 1 + spread * normal()) * (1 - (faster * i) / steps.length);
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
    expect(share(0.08), 'a child').toBeGreaterThan(0.65);
    expect(share(0.02, 0.3), 'an adult who gets faster').toBeLessThan(0.05);
    expect(share(0.08, 0.35), 'a child who gets faster').toBeLessThan(0.1);
  });
});
