// Covers ft_1_35.AC2, ft_1_35.AC3, ft_1_35.AC4, ft_1_35.AC5, ft_1_35.AC6, ft_1_35.AC7, ft_1_35.AC8: the director's moves.
import { describe, expect, it } from 'vitest';
import { chartWith } from '../../../tests/helpers/charts';
import type { Chart } from '../chart';
import { DEFAULT_LEARN_SETTINGS, learnProgressSchema, learnSettingsSchema, relearn, START_PROGRESS, startOver, type LearnProgress } from '../learn/progress';
import {
  afterTempoRun, barHardness, DEFAULT_START_PERCENT, metronomeMark, nextTempoRun, startTempo, tempoRunEarns, tempoSitDown, tempoStartPercent, tempoStatus, tempoStop,
  type TempoContext, type TempoRun,
} from './director';
import { startTempoProgress, tempoProgressSchema, type TempoProgress } from './progress';
import { autotrainRulesFor, type AutotrainSettings } from './rules';
import type { PlayedBar, TempoVerdict } from './verdict';

const DAY = '2000-01-10';
const NEXT_DAY = '2000-01-11';

/** `bars` bars of four quarter notes at 120 BPM. */
const quarters = (bars: number): Chart => chartWith(Array.from({ length: bars * 4 }, (_, i) => ({ tick: i * 480, dur: 480, midi: [60, 62, 64, 65][i % 4]! })));

const piece = quarters(4);
const ctxOf = (autotrain?: AutotrainSettings, chart: Chart = piece): TempoContext => ({ piece: chart, rules: autotrainRulesFor(autotrain ? { autotrain } : undefined) });
const ctx = ctxOf();

/** A played bar of four steps with `verdict`: a wrong key at one step, one step off the beat, every step of a slow or rushed bar. */
function barOf(bar: number, verdict: TempoVerdict | null, done = true): PlayedBar {
  const off = verdict === 'uneven' || verdict === 'stop' ? 1 : verdict === 'slow' || verdict === 'rush' ? 4 : 0;
  return { bar, verdict, medal: verdict === 'clean' ? 'gold' : null, done, notes: 4, wrongNotes: verdict === 'wrong' ? 1 : 0, offNotes: off, stopped: verdict === 'stop' };
}

/** The bars of `run` played with `verdict(bar)` each (its landing note's bar too), every one done. */
function barsOf(run: TempoRun, verdict: (bar: number) => TempoVerdict = () => 'clean'): PlayedBar[] {
  const last = run.landing ? run.lastBar + 1 : run.lastBar;
  return Array.from({ length: last - run.firstBar + 1 }, (_, i) => barOf(run.firstBar + i, verdict(run.firstBar + i)));
}

/** Plays the next run with `verdict` per bar; gives the run and the progress after it. */
function play(c: TempoContext, p: TempoProgress, verdict?: (bar: number) => TempoVerdict, day = DAY): { run: TempoRun; p: TempoProgress } {
  const run = nextTempoRun(c, p)!;
  return { run, p: afterTempoRun(c, p, run, { bars: barsOf(run, verdict), complete: true }, day) };
}

/** Clean passes until the next run is not a pass at `percent`, at most `max`. */
function cleanPasses(c: TempoContext, p: TempoProgress, n: number): TempoProgress {
  let q = p;
  for (let i = 0; i < n; i++) q = play(c, q).p;
  return q;
}

const at = (percent: number): TempoProgress => startTempoProgress(4, percent);

describe('the pass (ft_1_35 rules 3, 4, 9)', () => {
  it('ft_1_35.AC4 plays the whole piece with the click at the pass tempo, counted in by one bar', () => {
    expect(nextTempoRun(ctx, at(70))).toEqual({ kind: 'pass', firstBar: 0, lastBar: 3, landing: false, percent: 70, click: true, countIn: true, timed: true, clock: 'fixed', lane: false, lap: 0 });
  });

  it('ft_1_35.AC4 the first pass starts at the last counted Pulse run\'s share, else the Notes baseline, else the last tempo percent, never above the target', () => {
    const learn = (over: Partial<LearnProgress>) => ({ ...START_PROGRESS, ...over });
    expect(tempoStartPercent(piece, learn({ pulse: { step: 0, streak: 0, streakMedals: [], recall: false, uneven: 0, lastDay: null, units: [], chunks: [], bpm: 84 }, bpm: [60] }), 50)).toBe(70);
    expect(tempoStartPercent(piece, learn({ bpm: [60, 60, 60] }), 50)).toBe(50);
    expect(tempoStartPercent(piece, learn({}), 65)).toBe(65);
    // with no Pulse run, no Notes baseline and no last tempo, a modest start, never the written tempo
    expect(tempoStartPercent(piece, learn({}), null)).toBe(DEFAULT_START_PERCENT);
    expect(DEFAULT_START_PERCENT).toBeLessThan(100);
    expect(tempoStartPercent(piece, learn({ bpm: [150, 150, 150] }), null, 90)).toBe(90);
    expect(startTempo(piece, learn({}), 90, 85)).toMatchObject({ pass: 85, start: 85, target: 85 });
  });

  it('ft_1_35.AC4 the tempo rises one step after holdPasses counted passes in a row', () => {
    let p = play(ctx, at(70)).p;
    expect([p.pass, p.counted]).toEqual([70, 1]);
    expect(p.tests!.at(-1)).toMatchObject({ kind: 'pass', counts: true });
    p = play(ctx, p).p;
    expect(p.pass).toBe(75);
    expect(p.held).toEqual([70, 70, 70, 70]);
    expect(p.counted).toBeUndefined();
  });

  it('ft_1_35.AC4 a pass counts with slips within the accuracy line; a slipped bar is not held, and the gate counts the bars held', () => {
    // one bar uneven (one step off the beat in sixteen) is within the bronze line
    let p = play(ctx, at(70), (b) => (b === 3 ? 'uneven' : 'clean')).p;
    expect([p.pass, p.counted, p.held]).toEqual([70, 1, [70, 70, 70, 0]]);
    expect(tempoStatus(piece, p).numbers).toEqual([{ kind: 'bars', done: 3, of: 4 }, { kind: 'passTempo', bpm: 84 }]);
    p = play(ctx, p, (b) => (b === 3 ? 'uneven' : 'clean')).p;
    expect([p.pass, p.held]).toEqual([75, [70, 70, 70, 0]]);
  });

  it('ft_1_35.AC4 a pass past the accuracy line does not count and starts the row again', () => {
    let p = play(ctx, at(70)).p;
    // a slow bar alone (no walk) puts its four steps off the beat: past the bronze line of sixteen steps
    p = play(ctx, p, (b) => (b === 3 ? 'slow' : 'clean')).p;
    expect([p.pass, p.counted, p.missed]).toEqual([70, undefined, [3]]);
    p = play(ctx, p).p;
    expect([p.pass, p.counted]).toEqual([70, 1]);
    p = play(ctx, p).p;
    expect(p.pass).toBe(75);
  });

  it('ft_1_35.AC4 a long and a short piece with the same error rate climb alike, wrong keys and off-beat steps counted apart', () => {
    /** One complete pass of a piece of `bars` bars at 70%: a wrong key in each of `wrong` bars (each fixed), eight bars apart, `off` bars uneven, four apart. */
    const rate = (bars: number, wrong: number, off: number) => {
      const c = ctxOf(undefined, quarters(bars));
      const bad = (n: number, from: number, every: number) => (b: number) => b >= from && (b - from) % every === 0 && (b - from) / every < n;
      let p = startTempoProgress(bars, 70);
      for (let i = 0; i < 50; i++) {
        const fixed = p.current.fixed;
        const r = play(c, p, (b) => (bad(wrong, 0, 8)(b) && !fixed.includes(b) ? 'wrong' : bad(off, 2, 4)(b) ? 'uneven' : 'clean'));
        p = r.p;
        if (r.run.kind === 'pass' && p.tests!.at(-1)!.stop === undefined) break;
      }
      return p.counted ?? 0;
    };
    // 200 and 400 steps: bronze lines of 5 and 10 wrong keys (ACCURACY_RULES), one step in 20 off the beat
    expect([rate(50, 5, 10), rate(100, 10, 20)]).toEqual([1, 1]);
    expect([rate(50, 5, 0), rate(100, 0, 20)]).toEqual([1, 1]);
    expect([rate(50, 6, 0), rate(50, 0, 11), rate(100, 11, 0), rate(100, 0, 21)]).toEqual([0, 0, 0, 0]);
  });

  it('ft_1_35.AC4 a bar played twice in a pass (a repeat) holds only when every playing of it does', () => {
    const p = at(70);
    const run = nextTempoRun(ctx, p)!;
    const bars: PlayedBar[] = [0, 1, 1, 2, 3].map((bar, i) => ({ ...barOf(bar, i === 2 ? 'uneven' : 'clean'), medal: null }));
    const after = afterTempoRun(ctx, p, run, { bars, complete: true }, DAY);
    expect([after.counted, after.held]).toEqual([1, [70, 0, 70, 70]]);
  });

  it('ft_1_35.AC4 never rises above the target', () => {
    const p = cleanPasses(ctx, { ...at(95), target: 97 }, 2);
    expect(p.pass).toBe(97);
  });

  it('ft_1_35.AC4 a pass after a slower step is one step slower when it needed a walk in more than a third of its bars', () => {
    let p = at(80);
    p = play(ctx, p, (b) => (b === 0 || b === 1 ? 'uneven' : 'clean')).p;
    expect(p.state).toBe('walk');
    // the walk's laps come clean up to the pass tempo, then the pass goes on and ends
    while (p.state === 'walk') p = play(ctx, p).p;
    expect(nextTempoRun(ctx, p)).toMatchObject({ kind: 'pass', firstBar: 0 });
    p = play(ctx, p).p;
    expect(p.pass).toBe(80);
    let q = { ...at(80), start: 70 };
    q = play(ctx, q, (b) => (b === 0 || b === 1 ? 'uneven' : 'clean')).p;
    while (q.state === 'walk') q = play(ctx, q).p;
    q = play(ctx, q).p;
    expect(q.pass).toBe(75);
  });

  it('ft_1_35.AC4 a rushing bar asks the pass again from that bar, nothing lost, once a bar', () => {
    const p = at(70);
    const { run, p: after } = play(ctx, p, (b) => (b === 2 ? 'rush' : 'clean'));
    expect(run.kind).toBe('pass');
    expect(nextTempoRun(ctx, after)).toMatchObject({ kind: 'pass', firstBar: 2 });
    expect(after.current.bars).toEqual([true, true, null, null]);
    // the rushed bar played again rushes (noted, the pass goes on): its four steps off the beat, so the pass does not count
    const again = play(ctx, after, (b) => (b === 2 ? 'rush' : 'clean')).p;
    expect([again.counted, again.missed]).toEqual([undefined, [2]]);
  });
});

describe('the fix (ft_1_35 rule 6)', () => {
  it('ft_1_35.AC2 a wrong key loops the bar with its landing note at the pass tempo until it is clean twice in a row; then the pass goes on from that bar', () => {
    let p = play(ctx, at(70), (b) => (b === 1 ? 'wrong' : 'clean')).p;
    expect(p.state).toBe('fix');
    expect(nextTempoRun(ctx, p)).toEqual({ kind: 'fix', firstBar: 1, lastBar: 1, landing: true, percent: 70, click: true, countIn: true, timed: true, clock: 'fixed', lane: false, lap: 1 });
    p = play(ctx, p).p;
    expect(p.fix?.clean).toBe(1);
    // an uneven lap breaks the row
    p = play(ctx, p, () => 'uneven').p;
    expect(p.fix?.clean).toBe(0);
    p = play(ctx, play(ctx, p).p).p;
    expect(p.state).toBe('pass');
    expect(nextTempoRun(ctx, p)).toMatchObject({ kind: 'pass', firstBar: 1, lastBar: 3 });
  });

  it('ft_1_35.AC2 after three laps with a wrong key one lap is played in Wait mode with no click, then the laps go on', () => {
    let p = play(ctx, at(70), (b) => (b === 2 ? 'wrong' : 'clean')).p;
    const before = { held: p.held, counted: p.counted, pass: p.pass };
    for (let i = 0; i < 3; i++) p = play(ctx, p, () => 'wrong').p;
    // a wrong key in a lap takes nothing away
    expect({ held: p.held, counted: p.counted, pass: p.pass }).toEqual(before);
    expect(nextTempoRun(ctx, p)).toMatchObject({ kind: 'fix', timed: false, click: false, countIn: false, lap: 4 });
    p = play(ctx, p, () => 'wrong').p;
    expect(nextTempoRun(ctx, p)).toMatchObject({ kind: 'fix', timed: true, click: true });
  });

  it('ft_1_35.AC2 the bar fixed is not clean in that pass, and the fix lap never counts toward a hold', () => {
    let p = play(ctx, at(70), (b) => (b === 0 ? 'wrong' : 'clean')).p;
    p = play(ctx, play(ctx, p).p).p;
    p = play(ctx, p).p;
    // the pass resumed from the fixed bar counts (one wrong key in sixteen steps), the fixed bar not held
    expect([p.counted, p.held]).toEqual([1, [0, 70, 70, 70]]);
  });

  it('ft_1_35.AC8 a lap with a lit key does not count toward the clean laps', () => {
    const p = play(ctx, at(70), (b) => (b === 1 ? 'wrong' : 'clean')).p;
    const run = nextTempoRun(ctx, p)!;
    const after = afterTempoRun(ctx, p, run, { bars: barsOf(run), complete: true, lit: true }, DAY);
    expect(after.fix?.clean).toBe(0);
  });

  it('ft_1_35.AC2 a fix of the last bar is the bar alone', () => {
    const p = play(ctx, at(70), (b) => (b === 3 ? 'wrong' : 'clean')).p;
    expect(nextTempoRun(ctx, p)).toMatchObject({ firstBar: 3, lastBar: 3, landing: false });
  });
});

describe('the walk (ft_1_35 rule 8)', () => {
  it('ft_1_35.AC3 two uneven or slow bars within four start a walk with the click and the beat lane from walkStart of the pass tempo', () => {
    let p = play(ctx, at(70), (b) => (b === 1 ? 'uneven' : b === 2 ? 'slow' : 'clean')).p;
    expect(p.state).toBe('walk');
    expect(nextTempoRun(ctx, p)).toEqual({ kind: 'walk', firstBar: 1, lastBar: 2, landing: true, percent: 56, click: true, countIn: true, timed: true, clock: 'fixed', lane: true, lap: 1 });
    p = play(ctx, p, () => 'uneven').p;
    expect(p.walk?.percent).toBe(56);
    p = play(ctx, p).p;
    expect(p.walk?.percent).toBe(61);
    while (p.state === 'walk') p = play(ctx, p).p;
    // the lane goes back to the player's own setting, the pass resumes at the section's first bar
    expect(nextTempoRun(ctx, p)).toMatchObject({ kind: 'pass', firstBar: 1, lane: false });
  });

  it('ft_1_35.AC3 a stop starts a walk at once; one uneven bar alone does not', () => {
    expect(play(ctx, at(70), (b) => (b === 0 ? 'stop' : 'clean')).p.walk).toMatchObject({ firstBar: 0, lastBar: 0 });
    expect(play(ctx, at(70), (b) => (b === 0 ? 'uneven' : 'clean')).p.state).toBe('pass');
  });

  it('ft_1_35.AC3 the pass stops at the end of the bar, not before it is done', () => {
    const p = at(70);
    const run = nextTempoRun(ctx, p)!;
    const bars: PlayedBar[] = [barOf(0, 'uneven'), barOf(1, 'uneven', false)];
    expect(tempoStop(ctx, p, run, bars)).toBeNull();
    expect(tempoStop(ctx, p, run, bars.map((b) => ({ ...b, done: true })))).toEqual({ kind: 'walk', firstBar: 0, lastBar: 1, at: 1 });
  });

  it('ft_1_35.AC3 bars walked once in a pass are not walked again in it', () => {
    let p = play(ctx, at(70), (b) => (b < 2 ? 'uneven' : 'clean')).p;
    while (p.state === 'walk') p = play(ctx, p).p;
    p = play(ctx, p, (b) => (b < 2 ? 'uneven' : 'clean')).p;
    expect(p.state).toBe('pass');
    expect([p.counted, p.missed]).toEqual([undefined, [0, 1]]);
  });

  it('ft_1_35.AC3 when the struggling bars span more than four written bars, the hardest are walked', () => {
    const long = quarters(8);
    const c = { ...ctxOf(undefined, long), hardness: [0, 5, 0, 0, 0, 0, 1, 0] };
    const p = startTempoProgress(8, 70);
    const run = nextTempoRun(c, p)!;
    const bars: PlayedBar[] = [1, 6, 7].map((bar) => barOf(bar, 'uneven'));
    expect(tempoStop(c, p, { ...run, firstBar: 0 }, bars)).toMatchObject({ kind: 'walk', firstBar: 1, lastBar: 1 });
    expect(barHardness({ measured: true, bars: [{ bar: 0, gap: 0.2, prior: 9 }, { bar: 1, gap: null, prior: 9 }] })).toEqual([0.2, -1]);
  });
});

describe('the plateau and the floor (ft_1_35 rules 10, 11)', () => {
  const sore = (b: number): TempoVerdict => (b === 1 || b === 2 ? 'wrong' : 'clean');
  /** Passes with bars 1 and 2 always wrong (four wrong keys in sixteen steps: past the line) and every fix ending without a clean lap. */
  function stuck(c: TempoContext, p0: TempoProgress, day = DAY): TempoProgress {
    let p = p0;
    for (let i = 0; i < 200 && p.state !== 'plateau'; i++) p = play(c, p, p.state === 'fix' ? () => 'wrong' : sore, day).p;
    return p;
  }

  it('ft_1_35.AC5 three complete passes at one tempo with none counted stop the session with the bars missed in them kept as sore bars', () => {
    const p = stuck(ctx, { ...at(80), start: 70 });
    expect(p.state).toBe('plateau');
    expect(p.sore).toEqual([1, 2]);
    expect(nextTempoRun(ctx, p)).toBeNull();
    expect(p.tests!.filter((t) => t.kind === 'pass' && t.firstBar === 0).length).toBe(3);
  });

  it('ft_1_35.AC5 the next session is one step slower, at most one step a day, never below the first start', () => {
    let p = stuck(ctx, { ...at(80), start: 70 });
    p = tempoSitDown(ctx, p, DAY);
    expect(p.pass).toBe(75);
    p = tempoSitDown(ctx, stuck(ctx, p), DAY);
    expect(p.pass).toBe(75);
    expect(p.state).toBe('pass');
    p = tempoSitDown(ctx, stuck(ctx, p), NEXT_DAY);
    expect(p.pass).toBe(70);
    p = tempoSitDown(ctx, stuck(ctx, p, NEXT_DAY), '2000-01-12');
    expect(p.pass).toBe(70);
  });

  it('ft_1_35.AC5 a sore bar is kept until a counted pass has it clean', () => {
    let p = tempoSitDown(ctx, stuck(ctx, { ...at(80), start: 70 }), DAY);
    p = play(ctx, p, (b) => (b === 2 ? 'uneven' : 'clean')).p;
    expect([p.counted, p.sore]).toEqual([1, [2]]);
    p = cleanPasses(ctx, p, 1);
    expect(p.sore).toEqual([]);
  });
});

describe('the final pass and the medal (ft_1_35 rules 5, 12, 13)', () => {
  const won = (target = 100) => cleanPasses(ctx, { ...at(target), target }, 2);

  it('ft_1_35.AC6 once every bar holds at the target the final pass plays with the click silent after its count-in, on the clock locked on', () => {
    const p = won();
    expect(p.state).toBe('final');
    expect(nextTempoRun(ctx, p)).toEqual({ kind: 'final', firstBar: 0, lastBar: 3, landing: false, percent: 100, click: false, countIn: true, timed: true, clock: 'lock', lane: false, lap: 0 });
  });

  it('ft_1_35.AC6 a counted final pass wins the layer with the lower medal of the share and the accuracy, and a medal is never lowered', () => {
    let p = won(90);
    const run = nextTempoRun(ctx, p)!;
    p = afterTempoRun(ctx, p, run, { bars: barsOf(run), complete: true }, DAY);
    expect(p.medal).toBe('silver');
    expect(tempoStatus(piece, p).medal).toBe('silver');
    expect(metronomeMark(piece, p)).toEqual({ bpm: 108, medal: 'silver' });
    // three wrong keys in sixteen steps: bronze by accuracy, the medal kept
    const bronze = afterTempoRun(ctx, p, run, { bars: barsOf(run, (b) => (b < 3 ? 'wrong' : 'clean')), complete: true }, DAY);
    expect([bronze.wonAt, bronze.medal]).toEqual([90, 'silver']);
    // at the written tempo one wrong key in sixteen is silver, an off-beat step too
    const at100 = won(100);
    const r100 = nextTempoRun(ctx, at100)!;
    expect(afterTempoRun(ctx, at100, r100, { bars: barsOf(r100, (b) => (b === 1 ? 'wrong' : 'clean')), complete: true }, DAY).medal).toBe('silver');
    expect(afterTempoRun(ctx, at100, r100, { bars: barsOf(r100, (b) => (b === 1 ? 'uneven' : 'clean')), complete: true }, DAY).medal).toBe('silver');
    expect(afterTempoRun(ctx, at100, r100, { bars: barsOf(r100), complete: true }, DAY).medal).toBe('gold');
  });

  it('ft_1_35.AC6 the final pass counts by error rate: a long and a short piece with the same rate pass alike', () => {
    const rate = (bars: number, wrong: number, off: number) => {
      const c = ctxOf(undefined, quarters(bars));
      const p = cleanPasses(c, startTempoProgress(bars, 100), 2);
      const run = nextTempoRun(c, p)!;
      const played = barsOf(run).map((b) => ({ ...b, wrongNotes: b.bar < wrong ? 1 : 0, offNotes: b.bar >= bars - off ? 1 : 0 }));
      return afterTempoRun(c, p, run, { bars: played, complete: true }, DAY).wonAt;
    };
    // 200 and 400 steps: bronze lines of 5 and 10 wrong keys, one step in 20 off the beat; a short piece keeps the floor of 3
    expect([rate(50, 5, 10), rate(100, 10, 20), rate(4, 3, 3)]).toEqual([100, 100, 100]);
    expect([rate(50, 6, 0), rate(50, 0, 11), rate(100, 11, 0), rate(4, 4, 0), rate(4, 0, 4)]).toEqual([undefined, undefined, undefined, undefined, undefined]);
  });

  it('ft_1_35.AC6 a stop fails the final pass whatever the rate', () => {
    const long = quarters(25);
    const c = ctxOf(undefined, long);
    const p = cleanPasses(c, startTempoProgress(25, 100), 2);
    const run = nextTempoRun(c, p)!;
    const stopped = barsOf(run).map((b) => (b.bar === 3 ? barOf(3, 'stop') : b));
    expect(afterTempoRun(c, p, run, { bars: stopped, complete: true }, DAY).wonAt).toBeUndefined();
    // two wrong keys in a hundred steps: within silver's line
    const slipped = barsOf(run, (b) => (b === 3 || b === 9 ? 'wrong' : 'clean'));
    const won = afterTempoRun(c, p, run, { bars: slipped, complete: true }, DAY);
    expect([won.wonAt, won.medal]).toEqual([100, 'silver']);
  });

  it('ft_1_35.AC6 a final pass that does not count loses nothing: one pass with the click at the target, then the final pass again', () => {
    let p = won();
    p = play(ctx, p, (b) => (b === 1 ? 'slow' : 'clean')).p;
    expect(p.medal).toBeUndefined();
    expect(nextTempoRun(ctx, p)).toMatchObject({ kind: 'pass', percent: 100, click: true });
    p = play(ctx, p).p;
    expect(nextTempoRun(ctx, p)?.kind).toBe('final');
  });

  it('ft_1_35.AC6 a raise of the target on the day the piece was won opens the climb again at once', () => {
    const p = play(ctx, won(90)).p;
    expect(p.wonAt).toBe(90);
    const raised = tempoSitDown(ctx, { ...p, target: 100 }, DAY);
    expect(nextTempoRun(ctx, raised)).toMatchObject({ kind: 'pass', percent: 90 });
    expect(tempoSitDown(ctx, raised, DAY)).toEqual(raised);
  });

  it('ft_1_35.AC6 after a failed final pass the pass with the click comes first, even with the teacher\'s click of passes off', () => {
    const c = ctxOf({ aids: { passClick: false } });
    const p = play(c, cleanPasses(c, at(100), 2), (b) => (b === 1 ? 'slow' : 'clean')).p;
    expect(p.clickFirst).toBe(true);
    expect(nextTempoRun(c, p)).toMatchObject({ kind: 'pass', percent: 100, click: true, countIn: true, clock: 'fixed' });
    const after = play(c, p).p;
    expect(after.clickFirst).toBeUndefined();
  });

  it('ft_1_35.AC6 a failed final pass on a won piece adds no sore bars', () => {
    let p = tempoSitDown(ctx, play(ctx, won()).p, NEXT_DAY);
    for (let i = 0; i < 20 && p.state !== 'plateau'; i++) p = play(ctx, p, (b) => (b === 1 ? 'slow' : 'clean'), NEXT_DAY).p;
    expect(p.sore).toEqual([]);
  });

  it('ft_1_35.AC7 sitting down twice in a day changes nothing: a won piece\'s failed final pass is followed by its pass with the click', () => {
    let p = tempoSitDown(ctx, play(ctx, won()).p, NEXT_DAY);
    p = play(ctx, p, (b) => (b === 1 ? 'slow' : 'clean'), NEXT_DAY).p;
    expect(nextTempoRun(ctx, tempoSitDown(ctx, p, NEXT_DAY))).toMatchObject({ kind: 'pass', click: true });
    const recall = tempoSitDown(ctx, play(ctx, at(80)).p, NEXT_DAY);
    expect(tempoSitDown(ctx, recall, NEXT_DAY)).toEqual(recall);
    const plateau = tempoSitDown(ctx, { ...at(80), start: 70, state: 'plateau' }, DAY);
    expect(tempoSitDown(ctx, plateau, DAY)).toEqual(plateau);
  });

  it('ft_1_35.AC6 a later raise of the target opens the climb again', () => {
    let p = play(ctx, won(90)).p;
    expect(p.wonAt).toBe(90);
    // the climb goes on from the pass tempo, never below the first start
    p = tempoSitDown(ctx, { ...p, target: 100 }, NEXT_DAY);
    expect(nextTempoRun(ctx, p)).toMatchObject({ kind: 'pass', percent: 90 });
  });

  it('ft_1_35.AC6 a won piece offers its final pass again on a later day, which can raise its medal', () => {
    const p = tempoSitDown(ctx, play(ctx, won(90)).p, NEXT_DAY);
    expect(nextTempoRun(ctx, p)?.kind).toBe('final');
  });
});

describe('what is kept (ft_1_35 rules 2, 14, 17)', () => {
  it('ft_1_35.AC7 the progress mid-fix reads back from the save as it was, and the next run is the same', () => {
    const p = play(ctx, play(ctx, at(70), (b) => (b === 1 ? 'wrong' : 'clean')).p).p;
    const back = learnProgressSchema.parse(JSON.parse(JSON.stringify({ ...START_PROGRESS, tempo: p }))).tempo!;
    expect(back).toEqual(p);
    expect(tempoProgressSchema.parse(back)).toEqual(p);
    expect(nextTempoRun(ctx, tempoSitDown(ctx, back, DAY))).toEqual(nextTempoRun(ctx, p));
  });

  it('ft_1_35.AC7 a save from before the climb by error rate keeps its holds and tempo, its per-bar streaks dropped', () => {
    const old = { ...at(75), held: [70, 70, 70, 70], streak: [1, 2, 0, 1], passes: 3, bestHeld: 2 };
    const back = tempoProgressSchema.parse(JSON.parse(JSON.stringify(old)));
    expect(back).toEqual({ ...at(75), held: [70, 70, 70, 70] });
    expect(nextTempoRun(ctx, back)).toMatchObject({ kind: 'pass', percent: 75 });
  });

  it('ft_1_35.AC7 a target or a won tempo above the written tempo is not read back', () => {
    expect(tempoProgressSchema.safeParse({ ...at(70), target: 101 }).success).toBe(false);
    expect(tempoProgressSchema.safeParse({ ...at(70), wonAt: 120 }).success).toBe(false);
    expect(tempoProgressSchema.safeParse({ ...at(70), target: 100, wonAt: 100 }).success).toBe(true);
  });

  it('ft_1_35.AC7 starting Notes over or learning the piece again keeps the Tempo progress', () => {
    const tempo = play(ctx, at(70)).p;
    const progress: LearnProgress = { ...START_PROGRESS, step: 3, lastDay: DAY, tempo };
    expect(startOver(progress, DEFAULT_LEARN_SETTINGS, NEXT_DAY).tempo).toEqual(tempo);
    expect(relearn(progress, 'gold', DEFAULT_LEARN_SETTINGS, NEXT_DAY).tempo).toEqual(tempo);
  });

  it('ft_1_35.AC7 on a later day the first pass is one step below and must hold before the climb goes on', () => {
    let p = cleanPasses(ctx, { ...at(75), start: 60 }, 2);
    p = play(ctx, p).p;
    expect([p.pass, p.counted]).toEqual([80, 1]);
    p = tempoSitDown(ctx, p, NEXT_DAY);
    expect([p.pass, p.counted]).toEqual([75, undefined]);
    p = play(ctx, p, undefined, NEXT_DAY).p;
    expect(p.pass).toBe(75);
  });

  it('ft_1_35.AC7 a run left before its end changes nothing', () => {
    const p = at(70);
    const run = nextTempoRun(ctx, p)!;
    expect(afterTempoRun(ctx, p, run, { bars: barsOf(run).slice(0, 2), complete: false }, DAY)).toEqual(p);
  });
});

describe('the teacher\'s aids per player (ft_1_35 rule 18)', () => {
  it('ft_1_35.AC8 with the walk off a struggle is noted and the pass goes on', () => {
    const off = ctxOf({ aids: { walk: false } });
    expect(play(off, at(70), (b) => (b < 2 ? 'uneven' : 'clean')).p.state).toBe('pass');
    expect(play(ctx, at(70), (b) => (b < 2 ? 'uneven' : 'clean')).p.state).toBe('walk');
  });

  it('ft_1_35.AC8 with the click off the passes play with no click on the clock locked on; with the lane off the walk has none', () => {
    expect(nextTempoRun(ctxOf({ aids: { passClick: false } }), at(70))).toMatchObject({ click: false, countIn: false, clock: 'lock' });
    const noLane = ctxOf({ aids: { walkLane: false } });
    expect(nextTempoRun(noLane, play(noLane, at(70), (b) => (b < 2 ? 'uneven' : 'clean')).p)).toMatchObject({ kind: 'walk', lane: false });
  });

  it('ft_1_35.AC8 with the Wait lap off a fix goes on with the click; with the final pass\'s silence off it keeps the click', () => {
    const c = ctxOf({ aids: { waitLap: false, finalSilent: false } });
    let p = play(c, at(70), (b) => (b === 2 ? 'wrong' : 'clean')).p;
    for (let i = 0; i < 3; i++) p = play(c, p, () => 'wrong').p;
    expect(nextTempoRun(c, p)).toMatchObject({ kind: 'fix', timed: true, click: true });
    expect(nextTempoRun(c, cleanPasses(c, at(100), 2))).toMatchObject({ kind: 'final', click: true, clock: 'fixed' });
  });

  it('ft_1_35.AC8 the teacher\'s numbers are read from the player\'s settings', () => {
    const settings = learnSettingsSchema.parse({ ...DEFAULT_LEARN_SETTINGS, autotrain: { numbers: { holdPasses: 1 }, aids: { walk: false } } });
    const c: TempoContext = { piece, rules: autotrainRulesFor(settings) };
    expect(play(c, at(70)).p.pass).toBe(75);
  });
});

describe('XP (ft_1_35 rule 16)', () => {
  it('only an unbroken pass from the first bar to the end earns', () => {
    const run = nextTempoRun(ctx, at(70))!;
    expect(tempoRunEarns(run, { complete: true })).toBe(true);
    expect(tempoRunEarns(run, { complete: false })).toBe(false);
    expect(tempoRunEarns({ ...run, firstBar: 2 }, { complete: true })).toBe(false);
    expect(tempoRunEarns({ ...run, kind: 'fix' }, { complete: true })).toBe(false);
  });
});
