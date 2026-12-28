// Covers ft_1_91.AC1 to AC4: which tunes each step takes and how it marks them, the chopped tune, what a round played was, and the count.
import { describe, expect, it } from 'vitest';
import { chartSchema, type Chart } from '../chart';
import type { NoteEvent } from '../judge';
import { WaitMode } from '../judge/wait';
import { afterStepRound, stepNow } from '../learn/rowQuest';
import { compilePiece } from '../piece/compile';
import { TouchWatch } from '../trainer/touchWatch';
import { JOINED_RULES, JOINED_STEP_IDS, JOINED_STEPS, joinedProgressSchema, joinedRoundOf, joinedRun, nextJoinedRound, START_JOINED, type JoinedRound, type JoinedStep, type JoinedStepId } from './index';

const WHOLE = { from: 0, to: 3 };
const step = (id: JoinedStepId): JoinedStep => JOINED_STEPS.find((s) => s.id === id)!;

function tune(abc: string, id = 't'): Chart {
  const meta = JSON.stringify({ id, title: 'T', level: 7, status: 'draft', hands: abc.includes('V:LH') ? ['RH', 'LH'] : ['RH'], phrases: [], source: 'test', license: 'CC0-1.0', generator: { kind: 'manual' } });
  const r = compilePiece({ abc: `X:1\nT:T\nM:4/4\nL:1/4\nK:C\n${abc}`, meta });
  if (!r.chart) throw new Error(JSON.stringify(r.diagnostics));
  return r.chart;
}
const walk = tune('C D E F | G F E2 | F E D E | D2 C2 |]', 'walk');
const leaps = tune('C G E c | G E C2 | F A G E | D2 C2 |]', 'leaps');
const repeats = tune('C C C C | D D D D | E E E E | C C C2 |]', 'repeats');
const long = tune('C2 E2 | G2 E2 | D2 F2 | C4 |]', 'long');
const own = tune('.C .D .E .F | (G F E2) | F E D E | D2 C2 |]', 'own');
const held = tune('C D E F | G F !fermata!E2 | F E D E | D2 C2 |]', 'held');
const tied = tune('C D E F | G F E2- | E D E D | D2 C2 |]', 'tied');
const both = tune('V:RH clef=treble\nC D E F | G F E2 | F E D E | D2 C2 |]\nV:LH clef=bass\nC, E, G, E, | C, E, G,2 | D, F, G, F, | G,2 C,2 |]', 'both');

const round = (chart: Chart, id: JoinedStepId, seed = 's'): JoinedRound => joinedRoundOf(chart, WHOLE, step(id), seed)!;

/** The round of `r` played in Wait mode at `beatMs` a beat, each key held for `share(i)` of the time to the end of its note; a wrong key before the notes of `wrong`. */
function played(r: JoinedRound, s: JoinedStep, share: (i: number) => number, { beatMs = 600, wrong = [] as readonly number[] } = {}) {
  const mode = new WaitMode(r.tune), watch = new TouchWatch(r.tune), ms = (ticks: number) => 1000 + (ticks / 480) * beatMs;
  const events: NoteEvent[] = r.tune.notes.flatMap((n, i) => [
    ...(wrong.includes(i) ? [{ kind: 'on' as const, midi: 100, velocity: 80, timeMs: ms(n.tick) - 60, source: 'test' }] : []),
    { kind: 'on' as const, midi: n.midi, velocity: 80, timeMs: ms(n.tick), source: 'test' },
    { kind: 'off' as const, midi: n.midi, velocity: 0, timeMs: ms(n.tick + n.dur * share(i)), source: 'test' },
  ]).sort((a, b) => a.timeMs - b.timeMs);
  let over = false;
  for (const event of events) {
    if (over) break;
    watch.key(event);
    const judged = mode.handle(event);
    watch.judged(judged);
    over = judged.some((e) => e.type === 'PieceCompleted');
  }
  return joinedRun(r, watch.touches(r.asked), new Set(wrong), over, s);
}
/** Each note held as its mark asks: a joined one a little into the next, a short one for under half its time. */
const asWritten = (r: JoinedRound) => (i: number) => (r.asked[i] === 'staccato' ? 0.4 : r.asked[i] === 'legato' ? 1.05 : 0.9);

describe('the tunes and the steps (ft_1_91 rules 2 to 4)', () => {
  it('ft_1_91.AC1 each step takes the tunes it can mark: neighbours only first, none with too little to join, none with a tie or time of its own', () => {
    const takes = (id: JoinedStepId) => [walk, leaps, repeats, long, held, tied, both].filter((c) => joinedRoundOf(c, WHOLE, step(id), 's')).map((c) => c.id);
    expect(JOINED_STEP_IDS.map(takes)).toEqual([['walk', 'both'], ['walk', 'leaps', 'long', 'both'], ['walk', 'leaps', 'both'], ['walk', 'leaps', 'both'], ['both'], ['both']]);
  });

  it('ft_1_91.AC1 a slur runs over two bars, begins anew where a key comes again, and the piece\'s own marks are gone', () => {
    expect(round(own, 'leaps').tune).toEqual({ ...round(walk, 'leaps').tune, id: 'own#bars-1-4' });
    expect(round(walk, 'neighbours').tune.slurs).toMatchObject([{ startTick: 0, endTick: 6 * 480 }, { startTick: 8 * 480, endTick: 14 * 480 }]);
    const again = tune('C D D E | F E D2 | F E D E | D2 C2 |]');
    expect(round(again, 'leaps').tune.slurs!.slice(0, 2)).toMatchObject([{ startTick: 0, endTick: 480 }, { startTick: 960, endTick: 6 * 480 }]);
  });

  it('ft_1_91.AC2 joined and short stand side by side: two bars of each, or two notes of each; and in the last step one in each hand', () => {
    const of = (r: JoinedRound, bar: number) => new Set(r.asked.filter((a, i) => a !== null && r.tune.notes[i]!.bar === bar));
    const halves = round(walk, 'halves');
    expect([of(halves, 0), of(halves, 2)].map((s) => [...s]).sort()).toEqual([['legato'], ['staccato']]);
    expect(round(walk, 'pairs').asked.slice(0, 4)).toEqual(['legato', null, 'staccato', 'staccato']);
    const apart = round(both, 'apart'), touches = (hand: 'RH' | 'LH') => new Set(apart.asked.filter((a, i) => a !== null && apart.tune.tracks.find((t) => t.id === apart.tune.notes[i]!.track)!.hand === hand));
    expect([[...touches('RH')], [...touches('LH')]]).toEqual([['legato'], ['staccato']]);
  });

  it('ft_1_91.AC2 the tune sounds chopped first: the same keys at the same times, each let go long before the next', () => {
    for (const s of JOINED_STEPS) {
      const { tune: whole, chopped, asked } = joinedRoundOf(both, WHOLE, s, 's')!;
      expect(chartSchema.safeParse(whole).error?.issues, s.id).toBeUndefined();
      expect(chartSchema.safeParse(chopped).error?.issues, s.id).toBeUndefined();
      expect(chopped.notes.map((n) => [n.midi, n.tick])).toEqual(whole.notes.map((n) => [n.midi, n.tick]));
      expect(chopped.notes.every((n, i) => n.dur < whole.notes[i]!.dur / 2)).toBe(true);
      expect(asked).toHaveLength(whole.notes.length);
    }
  });

  it('ft_1_91.AC1 the next round is of a learned tune, never the piece in hand and never the bars just played where there are others', () => {
    const tunes = [{ chart: walk, learned: true, level: 1 }, { chart: both, learned: true, level: 1 }];
    const pieces = (who: { inHand: string | null; last?: string }) => new Set(Array.from({ length: 12 }, (_, i) => nextJoinedRound(tunes, { level: 1, ...who }, step('neighbours'), `${i}`)!.piece));
    expect(pieces({ inHand: 'both' })).toEqual(new Set(['walk']));
    expect(pieces({ inHand: null, last: 'walk:0' })).toEqual(new Set(['both']));
  });
});

describe('a round played (ft_1_91 rule 5)', () => {
  it('ft_1_91.AC3 held as written it counts at any step and any pace', () => {
    for (const beatMs of [400, 700, 1300]) for (const s of JOINED_STEPS) {
      const r = joinedRoundOf(both, WHOLE, s, 's')!;
      expect(played(r, s, asWritten(r), { beatMs }), `${s.id} at ${beatMs}`).toMatchObject({ off: 0, counts: true });
    }
  });

  it('ft_1_91.AC3 played as it first sounded, or all joined where short notes stand, it does not count', () => {
    for (const s of JOINED_STEPS) {
      const r = joinedRoundOf(both, WHOLE, s, 's')!;
      expect(played(r, s, () => 0.3).counts, `${s.id} chopped`).toBe(false);
      if (s.marks !== 'slurs') expect(played(r, s, () => 1.05).counts, `${s.id} joined`).toBe(false);
    }
  });

  it('ft_1_91.AC3 a hold that slips, and a note found after a wrong key, are off; the step lets few of them off', () => {
    const s = step('leaps'), r = round(walk, 'leaps'), right = asWritten(r);
    const { of, allowed } = played(r, s, right);
    expect([of, allowed]).toEqual([11, 1]);
    expect(played(r, s, (i) => (i === 2 ? 0.4 : right(i)))).toMatchObject({ off: 1, right: of - 1, counts: true });
    expect(played(r, s, (i) => (i === 2 ? 0.4 : right(i)), { wrong: [5] })).toMatchObject({ off: 2, counts: false });
  });

  it('ft_1_91.AC3 a round that begins fast and goes on slowly, every note joined, holds at every key and counts', () => {
    const s = step('leaps'), r = round(walk, 'leaps'), mode = new WaitMode(r.tune), watch = new TouchWatch(r.tune);
    const at = (tick: number) => { const beat = tick / 480; return 1000 + (beat <= 3 ? beat * 400 : 1200 + (beat - 3) * 1100); };
    const events: NoteEvent[] = r.tune.notes.flatMap((n) => [
      { kind: 'on' as const, midi: n.midi, velocity: 80, timeMs: at(n.tick), source: 'test' }, { kind: 'off' as const, midi: n.midi, velocity: 0, timeMs: at(n.tick + n.dur) + 20, source: 'test' },
    ]).sort((a, b) => a.timeMs - b.timeMs);
    let run = joinedRun(r, [], new Set(), false, s), over = false;
    for (const event of events) {
      if (over) break;
      watch.key(event);
      const judged = mode.handle(event);
      watch.judged(judged);
      over = judged.some((e) => e.type === 'PieceCompleted');
      run = joinedRun(r, watch.touches(r.asked), new Set(), over, s);
      expect(run.holds, `at ${event.timeMs}`).toBe(true);
    }
    expect(run.counts).toBe(true);
  });

  it('ft_1_91.AC3 on the way a round holds until it lost more notes than it may', () => {
    const s = step('leaps'), r = round(walk, 'leaps');
    expect(joinedRun(r, [], new Set(), false, s)).toMatchObject({ off: 0, holds: true, counts: false });
    expect(joinedRun(r, [], new Set([1, 2]), false, s)).toMatchObject({ holds: false, counts: false });
    // at the end a hold nobody could tell is none
    expect(joinedRun(r, [], new Set(), true, s)).toMatchObject({ right: 0, counts: false });
  });
});

it('ft_1_91.AC4 three counted rounds in a row clear a step; one that did not count starts the row again', () => {
  let at = START_JOINED;
  for (const counted of [true, false, true, true, true]) at = afterStepRound(at, stepNow(JOINED_STEP_IDS, at), counted, 'x:0', JOINED_RULES.row);
  expect(at).toMatchObject({ cleared: ['neighbours'], row: 0, rounds: 5 });
  expect(joinedProgressSchema.parse(JSON.parse(JSON.stringify(at)))).toEqual(at);
});
