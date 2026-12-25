// Covers ft_1_32.AC28: the loop of a note missed again in the runs of a step.
import { describe, expect, it } from 'vitest';
import { chartFromAbc, chartWith } from '../../../tests/helpers/charts';
import { buildSteps } from '../judge/steps';
import { compilePiece } from '../piece/compile';
import { afterLap, afterMisses, loopChart, loopedRun, loopShown, loopSpan, NOTE_LOOP_RULES, type NoteLoop } from './noteLoop';
import { handChart, learnPlan, type LearnStep } from './plan';
import { afterRun, currentRun, learnProgressSchema, learnRewards, sitDown, START_PROGRESS, type LearnProgress } from './progress';

const abcs = import.meta.glob<string>('../../../content/pieces/*/piece.abc', { eager: true, query: '?raw', import: 'default' });
const metas = import.meta.glob<string>('../../../content/pieces/*/piece.meta.json', { eager: true, query: '?raw', import: 'default' });

const Q = 480;
/** Two bars of eight quarters. */
const piece = chartWith([60, 62, 64, 65, 67, 65, 64, 62].map((midi, i) => ({ tick: i * Q, dur: Q, midi })));
const plan = learnPlan(piece);
const bars = (firstBar: number, lastBar: number) => ({ firstBar, lastBar });
const DAY = '1998-11-22';

/** A run of the current step that did not count, with a wrong key at the written ticks `missed` and the notes at `right` right. */
const ended = (progress: LearnProgress, missed: number[], right: number[] = []): LearnProgress =>
  afterMisses(piece, currentRun(plan, progress)!, progress, afterRun(plan, progress, 'stopped', DAY), [
    ...missed.map((tick) => ({ bar: Math.floor(tick / (4 * Q)), tick, slip: 'notes' as const })), ...right.map((tick) => ({ bar: Math.floor(tick / (4 * Q)), tick, slip: null })),
  ]);
const stopped = (progress: LearnProgress, ...missed: number[]): LearnProgress => ended(progress, missed);
/** On the second step, bars 1 to 2. */
const second = afterRun(plan, START_PROGRESS, 'perfect', DAY);

describe('loopSpan', () => {
  it('is the note before, the beat of the note missed and its landing note', () => {
    expect(loopSpan(piece, bars(0, 1), 3 * Q)).toEqual({ from: 2 * Q, to: 4 * Q });
    const eighths = chartFromAbc('CDEF GABc|c4 z4|', { length: '1/8' });
    // the second eighth of beat 3: the beat's first note is the one before it
    expect(loopSpan(eighths, bars(0, 1), 5 * 240)).toEqual({ from: 4 * 240, to: 6 * 240 });
    // the first of beat 3: the note before, both of the beat, the landing note
    expect(loopSpan(eighths, bars(0, 1), 4 * 240)).toEqual({ from: 3 * 240, to: 6 * 240 });
  });

  it('stays inside the bars of the run: the last note has no landing, the first no note before', () => {
    expect(loopSpan(piece, bars(0, 1), 7 * Q)).toEqual({ from: 6 * Q, to: 7 * Q });
    expect(loopSpan(piece, bars(0, 0), 3 * Q)).toEqual({ from: 2 * Q, to: 3 * Q }); // bar 2 is not shown before its turn
    expect(loopSpan(piece, bars(0, 1), 0)).toEqual({ from: 0, to: Q });
  });

  it('is none where nothing would be left out, or at no note of the run', () => {
    const three = chartWith([0, 1, 2].map((i) => ({ tick: i * Q, dur: Q, midi: 60 + i })));
    expect(loopSpan(three, bars(0, 0), Q)).toBeNull();
    expect(loopSpan(piece, bars(0, 1), 17)).toBeNull();
    expect(loopSpan(piece, bars(1, 1), 0)).toBeNull();
  });

  it('counts the beats of a pick-up from the bar line it leads to', () => {
    const pickup = chartFromAbc('C D2|E2 F2 G2 A2|A2 G2 z|]', { length: '1/8' });
    const at = buildSteps(pickup).map((s) => s.tick);
    expect(loopSpan(pickup, bars(0, 1), at[1]!)).toEqual({ from: at[0], to: at[2] });
  });

  it('counts only the hand of a one-hand step', () => {
    const two = chartWith([...[0, 1, 2, 3].map((i) => ({ tick: i * Q, dur: Q, midi: 60 + i })), ...[0, 2].map((i) => ({ tick: i * Q, dur: 2 * Q, midi: 48 + i, track: 'lh' })), { tick: 4 * Q, dur: 4 * Q, midi: 48, track: 'lh' }]);
    expect(loopSpan(two, { ...bars(0, 1), hand: 'LH' }, 0)).toEqual({ from: 0, to: 2 * Q });
    expect(loopSpan(two, { ...bars(0, 1), hand: 'LH' }, Q)).toBeNull(); // the right hand's note
  });
});

describe('afterMisses', () => {
  it('ft_1_32.AC28 loops a note at its second miss in a row, also when a run between stopped before it', () => {
    const once = stopped(second, 3 * Q);
    expect(once).toMatchObject({ missed: [{ tick: 3 * Q, runs: 1 }], misses: 1 });
    expect(once.loop).toBeUndefined();
    const other = stopped(once, 5 * Q); // a run that did not come to it says nothing of it
    expect(other.loop).toBeUndefined();
    const again = stopped(other, 3 * Q);
    expect(again.loop).toEqual({ tick: 3 * Q, from: 2 * Q, to: 4 * Q, clean: 0, laps: 0 });
    // its count starts again; the other note keeps its own
    expect(again.missed).toEqual([{ tick: 5 * Q, runs: 1 }]);
    expect(again.misses).toBe(3);
  });

  it('ft_1_32.AC28 loops nothing for a note that came right between its misses', () => {
    const right = ended(stopped(second, 3 * Q), [5 * Q], [3 * Q]);
    expect(right.missed).toEqual([{ tick: 5 * Q, runs: 1 }]);
    expect(stopped(right, 3 * Q).loop).toBeUndefined();
  });

  it('counts a note once a run, and loops one note a run: the one missed most, then the first', () => {
    expect(stopped(second, 3 * Q, 3 * Q).loop).toBeUndefined();
    const both = stopped(stopped(second, 5 * Q, 3 * Q), 5 * Q, 3 * Q);
    expect(both.loop?.tick).toBe(3 * Q);
    expect(both.missed).toEqual([{ tick: 5 * Q, runs: 2 }]);
    const rest = { ...both };
    delete rest.loop;
    expect(stopped(rest, 5 * Q, 3 * Q).loop?.tick).toBe(5 * Q);
  });

  it('forgets the notes when the step is done, and on a new day', () => {
    const once = stopped(second, 3 * Q);
    const done = afterMisses(piece, currentRun(plan, once)!, once, afterRun(plan, once, 'perfect', DAY), []);
    expect(done.step).toBe(once.step + 1);
    expect(done.missed).toBeUndefined();
    const looping = stopped(once, 3 * Q);
    const next = sitDown(plan, looping, '1998-11-23');
    expect(next.recall).toBe(true);
    expect(next.loop).toBeUndefined();
    expect(next.missed).toBeUndefined();
    expect(sitDown(plan, looping, DAY)).toBe(looping);
  });

  it('is kept in the save, and an older save without it reads the same', () => {
    const looping = stopped(stopped(second, 3 * Q, 5 * Q), 3 * Q);
    expect(learnProgressSchema.parse(JSON.parse(JSON.stringify(looping)))).toEqual(looping);
    expect(learnProgressSchema.parse(second)).toEqual(second);
  });
});

describe('ft_1_32.AC33 the hardest bar of a step that will not come', () => {
  /** Runs stopped one after the other, each at another note, so no note is missed twice in a row. */
  const wander = (from: LearnProgress, ticks: number[]) => ticks.reduce((p, tick, i) => ended(p, [tick], ticks.slice(0, i).filter((t) => t !== tick)), from);

  it('is asked alone after five runs in a row that did not count, up to the note it lands on', () => {
    const four = wander(second, [Q, 5 * Q, 2 * Q, 6 * Q]);
    expect(four.loop).toBeUndefined();
    expect(four.failed).toEqual({ runs: 4, bars: [{ bar: 0, runs: 2 }, { bar: 1, runs: 2 }] });
    const bar1 = ended(four, [3 * Q], [6 * Q]);
    expect(bar1.loop).toEqual({ tick: 0, from: 0, to: 4 * Q, clean: 0, laps: 0, bar: 0 });
    expect(bar1.failed).toBeUndefined();
    // the last bar of the run has nothing to land on
    expect(ended(four, [7 * Q], [2 * Q]).loop).toEqual({ tick: 4 * Q, from: 4 * Q, to: 7 * Q, clean: 0, laps: 0, bar: 1 });
    expect(learnProgressSchema.parse(JSON.parse(JSON.stringify(four)))).toEqual(four);
    expect(learnProgressSchema.parse(JSON.parse(JSON.stringify(bar1)))).toEqual(bar1);
  });

  it('a note missed twice is looped first, and the bar comes at the next run that does not count', () => {
    const due = ended(wander(second, [Q, 5 * Q, 2 * Q, 6 * Q]), [6 * Q]);
    expect(due.loop).toMatchObject({ tick: 6 * Q });
    expect(due.loop?.bar).toBeUndefined();
    const rest = { ...due };
    delete rest.loop;
    expect(ended(rest, [7 * Q], [2 * Q]).loop?.bar).toBe(1);
  });

  it('is asked after three failed plays where chunks are joined, for a play there is long', () => {
    const long = chartWith(Array.from({ length: 48 }, (_, i) => ({ tick: i * Q, dur: Q, midi: 60 + (i % 5) })));
    const steps = learnPlan(long), join = steps.findIndex((s) => s.kind === 'join');
    let progress: LearnProgress = { ...START_PROGRESS, step: join, lastDay: DAY };
    const play = (outcome: 'stopped' | 'unsteady', ...missed: number[]) => {
      progress = afterMisses(long, currentRun(steps, progress)!, progress, afterRun(steps, progress, outcome, DAY), Array.from({ length: 32 }, (_, i) => ({ bar: Math.floor(i / 4), tick: i * Q, slip: missed.includes(i) ? 'notes' as const : null })));
    };
    const fail = (...missed: number[]) => play('stopped', ...missed);
    fail(4, 21);
    fail(5, 12);
    expect(progress.loop).toBeUndefined();
    const two = progress;
    fail(6, 30);
    expect(progress.loop).toMatchObject({ bar: 1, from: 4 * Q, to: 8 * Q });
    // a play within its accuracy line that is asked again for its uneven pace moved nothing on either
    progress = two;
    play('unsteady', 6, 30);
    expect(progress.loop).toMatchObject({ bar: 1 });
  });

  it('is none for a run of one bar, nor for a play that counted, and is forgotten when the step is done or on a new day', () => {
    const one = wander(START_PROGRESS, [0, Q, 2 * Q, 0, Q, 2 * Q, 0]);
    expect(one.loop).toBeUndefined();
    const four = wander(second, [Q, 5 * Q, 2 * Q, 6 * Q]);
    expect(afterMisses(piece, currentRun(plan, four)!, four, afterRun(plan, four, 'perfect', DAY), []).failed).toBeUndefined();
    expect(sitDown(plan, four, '1998-11-23').failed).toBeUndefined();
    // a run asked again for its pace alone had no wrong key
    expect(afterMisses(piece, currentRun(plan, four)!, four, afterRun(plan, four, 'unsteady', DAY), []).failed).toEqual(four.failed);
    // the first plays of the whole piece count with their mistakes: none of them failed
    const whole = { ...START_PROGRESS, step: plan.length - 1, lastDay: DAY };
    expect(afterMisses(piece, currentRun(plan, whole)!, whole, afterRun(plan, whole, 'flawed', DAY), [{ bar: 0, tick: 0, slip: 'notes' }]).failed).toBeUndefined();
  });

  it('ends as a note\'s loop does, and leaves no note behind that would keep its own loop away', () => {
    let progress = ended(wander(second, [Q, 5 * Q, 2 * Q, 6 * Q]), [3 * Q], [6 * Q]);
    const missed = progress.missed;
    for (let lap = 0; lap < NOTE_LOOP_RULES.most; lap++) {
      expect(loopedRun(piece, currentRun(plan, progress)!, progress.loop)).toMatchObject({ kind: 'loop', firstBar: 0, lastBar: 1 });
      progress = afterLap(progress, 'stopped', DAY);
    }
    expect(progress.loop).toBeUndefined();
    expect(progress.missed).toEqual(missed);
    expect(progress.step).toBe(1);
  });
});

describe('afterLap', () => {
  const looping = stopped(stopped(second, 3 * Q), 3 * Q);

  it('ft_1_32.AC28 ends after two clean laps in a row, a wrong key starting the count again', () => {
    const one = afterLap(looping, 'perfect', DAY);
    expect(one.loop).toMatchObject({ clean: 1, laps: 1 });
    const slipped = afterLap(one, 'stopped', DAY);
    expect(slipped.loop).toMatchObject({ clean: 0, laps: 2 });
    expect(afterLap(afterLap(slipped, 'perfect', DAY), 'perfect', DAY).loop).toBeUndefined();
  });

  it('ft_1_32.AC28 moves no step, medal or miss on, however it goes', () => {
    const step = { ...looping };
    delete step.loop;
    const after = afterLap(afterLap(looping, 'perfect', DAY), 'perfect', DAY);
    expect(after).toEqual(step);
    expect(learnRewards(plan, after, piece)).toEqual(learnRewards(plan, step, piece));
  });

  it('ft_1_32.AC28 never holds a student: it ends after its most laps with none clean', () => {
    let progress = looping;
    let laps = 0;
    while (progress.loop && laps < 100) {
      progress = afterLap(progress, 'stopped', DAY);
      laps++;
    }
    expect(laps).toBe(NOTE_LOOP_RULES.most);
  });

  it('ft_1_32.AC28 a loop that did not help is not played again for its note until the note came right once', () => {
    let progress = looping;
    for (let lap = 0; lap < NOTE_LOOP_RULES.most; lap++) progress = afterLap(progress, 'stopped', DAY);
    expect(learnProgressSchema.parse(JSON.parse(JSON.stringify(progress)))).toEqual(progress);
    for (let run = 0; run < 5; run++) {
      progress = stopped(progress, 3 * Q);
      // the bar around it comes in its turn (AC33), never the note again
      expect(progress.loop && progress.loop.bar === undefined).toBeFalsy();
      delete progress.loop;
    }
    // another note still gets its loop
    expect(stopped(stopped(progress, 3 * Q, 5 * Q), 3 * Q, 5 * Q).loop?.tick).toBe(5 * Q);
    const right = ended(progress, [], [3 * Q]);
    expect(right.missed).toBeUndefined();
    expect(stopped(stopped(right, 3 * Q), 3 * Q).loop?.tick).toBe(3 * Q);
    expect(sitDown(plan, progress, '1998-11-23').missed).toBeUndefined();
  });

  it('counts no lap with the note names shown, and hides them for the next', () => {
    const named = afterLap(afterLap(looping, 'perfect', DAY), 'hinted', DAY);
    expect(named).toMatchObject({ confirm: true, loop: { clean: 0, laps: 2 } });
  });
});

describe('the lap', () => {
  const looping = stopped(stopped(second, 3 * Q), 3 * Q);
  const run = loopedRun(piece, currentRun(plan, looping)!, looping.loop);

  it('asks only the loop\'s notes, over a bar line, and the staff keeps the whole piece with them first', () => {
    expect(run).toMatchObject({ kind: 'loop', firstBar: 0, lastBar: 1 });
    const chart = loopChart(piece, run);
    expect(chart.notes.map((n) => [n.tick, n.midi])).toEqual([[2 * Q, 64], [3 * Q, 65], [4 * Q, 67]]);
    const shown = loopShown(piece, run);
    expect(shown.chart.notes).toHaveLength(piece.notes.length);
    expect(shown.chart.notes.slice(0, 3).map((n) => n.midi)).toEqual([64, 65, 67]);
    expect(shown).toMatchObject({ faint: [], offset: 0, only: { from: 2 * Q, to: 4 * Q } });
  });

  it('is the step\'s own run when the piece no longer has the loop\'s notes', () => {
    const plain = currentRun(plan, looping)!;
    expect(loopedRun(piece, plain, { ...looping.loop!, to: 17 })).toBe(plain);
  });

  it('cuts a tie at the loop\'s edges, so no key is asked that the piece does not ask', () => {
    const tied = chartWith([
      { tick: 0, dur: Q, midi: 60 }, { tick: Q, dur: Q, midi: 62 }, { tick: 2 * Q, dur: Q, midi: 64 }, { tick: 3 * Q, dur: Q, midi: 65, tieNext: true },
      { tick: 4 * Q, dur: Q, midi: 65 }, { tick: 5 * Q, dur: Q, midi: 67 }, { tick: 6 * Q, dur: Q, midi: 69 },
    ]);
    const step = learnPlan(tied).find((s) => s.lastBar === 1)!;
    const lap = (missed: number) => {
      const loop: NoteLoop = { tick: missed, ...loopSpan(tied, step, missed)!, clean: 0, laps: 0 };
      return loopChart(tied, loopedRun(tied, { kind: 'step', firstBar: 0, lastBar: 1, step, noteNames: 'allowed' }, loop));
    };
    expect(buildSteps(lap(2 * Q)).map((s) => s.tick)).toEqual([Q, 2 * Q, 3 * Q]);
    expect(buildSteps(lap(5 * Q)).map((s) => s.tick)).toEqual([3 * Q, 5 * Q, 6 * Q]);
  });

  // both hands at every loop; one hand alone, which is slower to make, at the loops near a grace or a sign (it may be the
  // resting hand's) and one in 32 of the others
  it.each([
    ['both hands', 'odd'], ['both hands', 'even'], ['RH', 'odd'], ['RH', 'even'], ['LH', 'odd'], ['LH', 'even'],
  ] as const)('asks the piece\'s own steps at any note of every bundled piece, in the order the staff has them: %s, the %s pieces', (hands, half) => {
    // in two halves, so that each stays far from the time limit as the book grows
    const charts = Object.keys(abcs).filter((_, i) => i % 2 === (half === 'odd' ? 1 : 0)).flatMap((path) => compilePiece({ abc: abcs[path]!, meta: metas[path.replace('piece.abc', 'piece.meta.json')]! }).chart ?? []);
    expect(charts.length).toBeGreaterThan(50);
    for (const chart of charts) {
      const last = learnPlan(chart).at(-1);
      if (!last || (hands !== 'both hands' && chart.tracks.length < 2)) continue;
      const step: LearnStep = { ...last };
      delete step.hand;
      if (hands !== 'both hands') step.hand = hands;
      const steps = buildSteps(handChart(chart, step.hand)).filter((s) => s.bar >= step.firstBar && s.bar <= step.lastBar);
      const signs = [...(chart.graces ?? []), ...(chart.ornaments ?? [])].map((g) => g.tick);
      const signed = (span: { from: number; to: number }) => signs.some((t) => t >= span.from && t <= span.to);
      const spans = new Set<string>();
      for (const [i, { tick }] of steps.entries()) {
        const near = { from: steps[Math.max(0, i - 4)]!.tick, to: steps[Math.min(steps.length - 1, i + 4)]!.tick };
        if (step.hand && i % 32 !== 0 && !signed(near)) continue;
        const span = loopSpan(chart, step, tick);
        if (!span || spans.has(`${span.from}-${span.to}`)) continue;
        spans.add(`${span.from}-${span.to}`);
        const lap = loopedRun(chart, { kind: 'step', firstBar: step.firstBar, lastBar: step.lastBar, step, noteNames: 'allowed' }, { tick, ...span, clean: 0, laps: 0 });
        const asked = loopChart(chart, lap);
        const { offset, chart: staff } = loopShown(chart, lap);
        expect(buildSteps(asked).map((s) => s.tick + offset), `${chart.id} at ${tick}`).toEqual(steps.filter((s) => s.tick >= span.from && s.tick <= span.to).map((s) => s.tick));
        expect(asked.notes.map((n) => [n.tick + offset, n.midi, n.track]), `${chart.id} at ${tick}`).toEqual(staff.notes.slice(0, asked.notes.length).map((n) => [n.tick, n.midi, n.track]));
      }
    }
  });
});
