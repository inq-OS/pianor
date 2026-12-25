// The player model is shared test infrastructure (ft_1_57, "Validating the player model"): its invariants over every bundled
// piece, and known answers that tie it to the judge.
import { describe, expect, it } from 'vitest';
import { compilePiece } from '../piece/compile';
import { handChart, handsOf } from '../learn/plan';
import { buildSteps, WaitMode, type JudgeEvent, type NoteEvent, type NoteJudged } from '../judge';
import { ABILITY_GRADES, abilityGrade, rollPlayer } from './grades';
import { cleanShare } from './player';
import { playPiece } from './run';
import { PUPIL_MISTAKES, wrongKey } from './wrongKey';

const abcs = import.meta.glob<string>('../../../content/pieces/*/piece.abc', { eager: true, query: '?raw', import: 'default' });
const metas = import.meta.glob<string>('../../../content/pieces/*/piece.meta.json', { eager: true, query: '?raw', import: 'default' });
const pieces = Object.entries(abcs).map(([path, abc]) => {
  const { chart } = compilePiece({ abc, meta: metas[path.replace('piece.abc', 'piece.meta.json')]! });
  return { id: path.split('/').at(-2)!, chart: chart! };
});

const judged = (events: JudgeEvent[]) => events.filter((e): e is NoteJudged => e.type === 'NoteJudged');
const faults = (events: JudgeEvent[]) => events.filter((e) => (e.type === 'NoteJudged' && e.verdict === 'wrong') || e.type === 'NoteMissed').length;

describe('the player model holds its invariants (ft_1_57.AC9)', () => {
  it('ft_1_57.AC9 every bundled piece compiles', () => {
    expect(pieces.filter((p) => !p.chart).map((p) => p.id)).toEqual([]);
  });

  for (const mode of ['wait', 'tempo'] as const) {
    it(`ft_1_57.AC9 grade 5 clears every bundled piece in ${mode} mode with no wrong or missed note, and no key stays down`, () => {
      const failed: string[] = [];
      for (const { id, chart } of pieces) {
        const run = playPiece(chart, abilityGrade(5), { seed: 11, mode });
        if (!run.completed || faults(run.events) > 0 || run.heldAtEnd.length > 0) failed.push(`${id}: completed ${run.completed}, faults ${faults(run.events)}, keys down ${run.heldAtEnd.join(' ')}`);
      }
      expect(failed).toEqual([]);
    });
  }

  it('ft_1_57.AC9 every grade finishes every bundled piece in Wait mode; each stray key is judged wrong with a reason, and only those', () => {
    const failed: string[] = [];
    for (const grade of ABILITY_GRADES) {
      for (const { id, chart } of pieces) {
        const run = playPiece(chart, grade, { seed: 3, mode: 'wait' });
        if (!run.completed) failed.push(`${id} at grade ${grade.grade} never completed`);
        if (run.heldAtEnd.length > 0) failed.push(`${id} at grade ${grade.grade}: keys left down`);
        const wrong = judged(run.events).filter((j) => j.verdict === 'wrong');
        if (wrong.length !== run.strays) failed.push(`${id} at grade ${grade.grade}: ${run.strays} stray keys, ${wrong.length} judged wrong`);
        if (wrong.some((j) => j.verdict === 'wrong' && !j.reason)) failed.push(`${id}: a wrong note with no reason`);
      }
    }
    expect(failed).toEqual([]);
  });

  it('ft_1_57.AC9 every grade gets through every bundled piece in Tempo mode on the clock, letting go of every key', () => {
    const failed: string[] = [];
    for (const grade of ABILITY_GRADES) {
      for (const { id, chart } of pieces) {
        const run = playPiece(chart, grade, { seed: 4, mode: 'tempo' });
        if (!run.completed) failed.push(`${id} at grade ${grade.grade} never completed`);
        if (run.heldAtEnd.length > 0) failed.push(`${id} at grade ${grade.grade}: keys left down`);
      }
    }
    expect(failed).toEqual([]);
  });

  it('ft_1_57.AC9 players the dice draws in every grade finish every bundled piece in Wait mode, each stray key judged wrong', () => {
    const failed: string[] = [];
    for (const grade of ABILITY_GRADES) {
      for (const seed of [101, 202, 303]) {
        const player = rollPlayer(grade.grade, seed);
        for (const { id, chart } of pieces) {
          const run = playPiece(chart, player, { seed, mode: 'wait' });
          const wrong = judged(run.events).filter((j) => j.verdict === 'wrong').length;
          if (!run.completed || run.heldAtEnd.length > 0 || wrong !== run.strays) failed.push(`${id}, grade ${grade.grade} seed ${seed}: completed ${run.completed}, ${run.strays} strays, ${wrong} wrong`);
        }
      }
    }
    expect(failed).toEqual([]);
  }, 180_000);

  it('ft_1_57.AC9 the same seed gives the same run, key for key', () => {
    const { chart } = pieces[0]!;
    for (const mode of ['wait', 'tempo'] as const) expect(playPiece(chart, abilityGrade(2), { seed: 5, mode })).toEqual(playPiece(chart, abilityGrade(2), { seed: 5, mode }));
  });

  it('ft_1_57.AC9 over every bundled piece, each grade is about as accurate as its number in Wait mode', () => {
    for (const grade of ABILITY_GRADES) {
      let steps = 0;
      let clean = 0;
      for (const { chart } of pieces) {
        for (const seed of [1, 2]) {
          const firstTry = judged(playPiece(chart, grade, { seed, mode: 'wait' }).events).filter((j) => j.verdict === 'correct');
          // a step is clean when its first key was right first time
          const byStep = new Map<number, boolean>();
          for (const j of firstTry) if (!byStep.has(j.stepIndex)) byStep.set(j.stepIndex, j.firstTry);
          steps += byStep.size;
          clean += [...byStep.values()].filter(Boolean).length;
        }
      }
      expect(Math.abs(clean / steps - cleanShare(grade))).toBeLessThan(0.05);
    }
  });
});

describe('a beginner goes wrong as young pupils do (ft_1_57.AC21)', () => {
  const tunes = pieces.map(({ chart }) => chart).filter((chart) => handsOf(chart).includes('RH')).map((chart) => handChart(chart, 'RH'));

  it('ft_1_57.AC21 over every bundled tune about three wrong notes in four lie on the side of the last note where the right one does', () => {
    let kept = 0;
    let wrong = 0;
    for (const [i, chart] of tunes.entries()) {
      // a tune's shape goes from one note to the next: a chord has no one place above or below the last
      const single = buildSteps(chart).map((s) => (s.noteIndices.length === 1 ? chart.notes[s.noteIndices[0]!]!.midi : undefined));
      for (const j of judged(playPiece(chart, abilityGrade(1), { seed: 3000 + i, mode: 'wait' }).events)) {
        const [last, right] = [single[j.stepIndex - 1], single[j.stepIndex]];
        if (j.verdict !== 'wrong' || last === undefined || right === undefined || j.midi === last) continue;
        wrong++;
        if (Math.sign(j.midi - last) === Math.sign(right - last)) kept++;
      }
    }
    expect(Math.abs(kept / wrong - PUPIL_MISTAKES.shapeKept)).toBeLessThan(0.05);
  });
});

describe('known answers tie the model to the judge (ft_1_57.AC9)', () => {
  // a hand-written key log on a two-note chart: the judge's verdicts are written out, not computed
  const chart = pieces.find((p) => p.id === 'little-steps')?.chart ?? pieces[0]!.chart;
  const first = chart.notes[0]!.midi;
  const key = (kind: 'on' | 'off', midi: number, timeMs: number): NoteEvent => ({ kind, midi, velocity: 80, timeMs, source: 'autoplay' });

  it('ft_1_57.AC9 the model\'s wrong key of each kind is the key a person would press, and the judge gives it that reason', () => {
    expect([wrongKey('neighbour-key', [60]), wrongKey('wrong-octave', [60]), wrongKey('wrong-letter', [60])]).toEqual([61, 72, 67]);
    for (const [kind, wrong] of [['neighbour-key', first + 1], ['wrong-octave', first + 12], ['wrong-letter', first + 7]] as const) {
      const mode = new WaitMode(chart);
      const events = [...mode.handle(key('on', wrong, 0)), ...mode.handle(key('off', wrong, 100)), ...mode.handle(key('on', first, 400))];
      const verdicts = judged(events).map((j) => (j.verdict === 'wrong' ? `wrong ${j.reason}` : `correct ${j.firstTry ? 'first' : 'retry'}`));
      expect(verdicts).toEqual([`wrong ${kind}`, 'correct retry']);
    }
  });
});
