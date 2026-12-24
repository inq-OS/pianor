// Covers ft_1_78.AC12: both hands at once, each on its own side of the keyboard: how they go together, what counts, and the next way.
import { describe, expect, it } from 'vitest';
import { askOf, RHYTHM_BARS, tap } from '../../../tests/helpers/rhythm';
import { chartSchema, meterName, pulseTicks } from '../chart';
import {
  afterRhythmRound, askedLevels, handAt, HandsRun, handsWays, handRuns, levelForBoth, metersAt, placesFor, placesOf, RHYTHM_TRAINER, rhythmItem, rhythmProgressSchema, RhythmRound, roundBars, runOf, START_RHYTHM, TAP_ZONES, zonesOf,
  type HandsWay, type RhythmQuestion,
} from './index';

const LEVELS = askedLevels(RHYTHM_BARS);
const round = (level: number, way: HandsWay, over: Parameters<typeof askOf>[1] = {}) => roundBars(RHYTHM_BARS, askOf(level, { hands: 'both', ways: [way, way], ...over }));
const other = ({ hand, hands }: RhythmQuestion) => hands![hand === 'RH' ? 'LH' : 'RH'];
const tapped = (q: RhythmQuestion, how?: Parameters<typeof tap>[1]) => {
  const run = runOf(q) as HandsRun;
  tap(run, how);
  return run;
};

describe('the zones of the keyboard (ft_1_78 rule 13)', () => {
  it('ft_1_78.AC12 below middle C is the left hand, middle C and above the right; a key in no zone is nobody\'s', () => {
    expect([36, 59, 60, 96].map((midi) => handAt(TAP_ZONES, midi))).toEqual(['LH', 'LH', 'RH', 'RH']);
    expect(handAt([{ from: 40, to: 43, hand: 'LH' }], 44)).toBeNull();
  });

  it('ft_1_78.AC12 played with its notes, each written key is in the zone of its own hand', () => {
    for (const level of LEVELS) {
      for (let i = 0; i < 20; i++) {
        for (const q of round(level, 'apart', { seed: `${i}` }).slice(4)) {
          for (const hand of ['RH', 'LH'] as const) for (const n of q.hands![hand].chart.notes) expect(handAt(zonesOf(q), n.midi)).toBe(hand);
        }
      }
    }
  });
});

describe('what the two hands have (ft_1_78 rule 13)', () => {
  it.each(LEVELS.flatMap((level) => metersAt(RHYTHM_BARS, level).map((meter) => [level, meter] as const)))(
    'ft_1_78.AC12 level %i in %s: both hands fill the same bars, nothing above the level, and the same seed gives the same round', (level, meter) => {
      for (const way of ['together', 'beat', 'apart'] as const) {
        for (let i = 0; i < 8; i++) {
          const over = { seed: `${i}`, meter }, asked = round(level, way, over);
          expect(round(level, way, over)).toEqual(asked);
          for (const q of asked) {
            const { RH, LH } = q.hands!;
            expect(chartSchema.safeParse(q.chart).error?.issues, q.bar.id).toBeUndefined();
            expect([RH.chart.bars, LH.chart.bars]).toEqual([q.chart.bars, q.chart.bars]);
            expect(meterName(LH.bar.meter)).toBe(meter);
            expect(Math.max(RH.bar.level, LH.bar.level)).toBeLessThanOrEqual(level);
            expect(q.chart.notes.length).toBe(RH.chart.notes.length + LH.chart.notes.length);
          }
        }
      }
    });

  it('ft_1_78.AC12 together both have the same rhythm; with the beat one keeps it; apart each strikes where the other does not', () => {
    for (const level of LEVELS) {
      let apart = 0, all = 0;
      for (let i = 0; i < 20; i++) {
        const over = { seed: `${i}` };
        for (const q of round(level, 'together', over)) expect(other(q).bar.id).toBe(q.bar.id);
        for (const q of round(level, 'beat', over)) {
          const pulse = pulseTicks(q.bar.meter), beats = other(q).bar.lengths.every((l) => !l.rest && l.ticks === pulse);
          // beside nothing but beats there is another rhythm
          expect(beats || q.bar.lengths.every((l) => l.ticks === pulse), q.bar.id).toBe(true);
          expect(other(q).bar.id).not.toBe(q.bar.id);
        }
        for (const q of round(level, 'apart', over)) {
          const [a, b] = handRuns(runOf(q)).map((r) => r.asked().map((s) => s.from)), alone = (x: typeof a, y: typeof a) => x!.some((at) => !y!.includes(at));
          all += 1;
          if (alone(a, b) && alone(b, a)) apart += 1;
        }
      }
      expect(apart / all, `level ${level}`).toBeGreaterThan(0.75);
    }
  });

  it('ft_1_78.AC12 the hand with the rhythm changes from one to the next', () => {
    const hands = round(8, 'beat').map((q) => q.hand);
    for (let i = 1; i < hands.length; i++) expect(hands[i]).not.toBe(hands[i - 1]);
  });

  it('ft_1_78.AC12 the hands play on the same notes an octave or more apart, where the student reads such places', () => {
    const letter = (q: RhythmQuestion, hand: 'RH' | 'LH') => new Set(q.hands![hand].chart.notes.map((n) => n.midi % 12));
    for (let i = 0; i < 20; i++) for (const q of round(8, 'together', { seed: `${i}` }).slice(4)) expect(letter(q, 'LH')).toEqual(letter(q, 'RH'));
    const none = { RH: placesFor('RH', () => false), LH: placesFor('LH', () => false) };
    expect(round(2, 'together', { places: none })[4]!.chart.range.low).toBeGreaterThanOrEqual(48);
  });
});

describe('both hands tapped (ft_1_78 rule 13)', () => {
  const questions = round(8, 'apart', { seed: 'tap' }), read = questions[2]!;

  it.each(['together', 'beat', 'apart'] as const)('ft_1_78.AC12 %s: tapped as written on both sides it counts, in every step', (way) => {
    for (const level of LEVELS) for (const q of round(level, way)) expect(tapped(q).counts, `${level} ${q.step} ${q.bar.id}`).toBe(true);
  });

  it('ft_1_78.AC12 one hand alone does not count, nor both rhythms on one side', () => {
    const silent = { late: () => null };
    expect(tapped(read, { RH: {}, LH: silent }).counts).toBe(false);
    expect(tapped(read, { RH: silent, LH: {} }).counts).toBe(false);
    const run = tapped(round(8, 'together')[2]!, { RH: {}, LH: { keys: () => [100] } });
    expect([run.runs.RH.counts, run.runs.LH.touched]).toEqual([true, false]);
  });

  it('ft_1_78.AC12 a late left hand is told on its own notes, the right hand\'s stay right', () => {
    const run = tapped(read, { RH: {}, LH: { late: (i) => (i === 0 ? 180 : 0) } }), first = read.chart.notes.findIndex((n) => n.track === 'LH');
    expect(run.runs.RH.marks().every((m) => m === 'right')).toBe(true);
    expect(run.noteMarks()[first]).toBe('late');
    expect(run.noteMarks().filter((m) => m !== 'right')).toHaveLength(1);
  });

  it('ft_1_78.AC12 a key of either side begins the count, the lowest ones too, and is no tap', () => {
    for (const midi of [36, 38, 90]) {
      const run = runOf(read);
      run.key({ kind: 'on', midi, velocity: 80, timeMs: 0, source: 'test' });
      expect([run.transport.started, run.touched]).toEqual([true, false]);
    }
  });

  it('ft_1_78.AC12 heard first, the game sounds both hands on two keys', () => {
    const run = tapped(questions[0]!), heard = run.heardAt();
    expect(new Set(heard.map((h) => h.midi)).size).toBe(2);
    expect(heard).toHaveLength(placesOf(questions[0]!.hands!.RH.chart).sounds.length + placesOf(questions[0]!.hands!.LH.chart).sounds.length);
    expect(heard.map((h) => h.fromMs)).toEqual(heard.map((h) => h.fromMs).sort((a, b) => a - b));
  });

  it('ft_1_78.AC12 what is awaited comes hand by hand, each key held its own length', () => {
    const q = round(8, 'beat', { seed: 'w', bars: 1 })[2]!, run = runOf(q);
    run.key({ kind: 'on', midi: 48, velocity: 80, timeMs: 0, source: 'test' });
    const step = run.awaited('x')!;
    expect(step.keyHands).toEqual(q.chart.notes.filter((n) => n.tick === 0).map((n) => n.track));
    expect(step.keyHoldMs).toEqual(q.chart.notes.filter((n) => n.tick === 0).map((n) => n.dur / 480 * 1000));
    // one of the two struck: the same step goes on with the other
    run.key({ kind: 'on', midi: 72, velocity: 80, timeMs: step.dueAtMs!, source: 'test' });
    expect(run.awaited('x')).toMatchObject({ id: step.id, keyHands: ['LH'] });
  });
});

describe('what a round of both hands leaves (ft_1_78 rule 13)', () => {
  it('ft_1_78.AC12 it says nothing of the values, is an exercise of its own, and logs both hands', () => {
    const ask = askOf(4, { hands: 'both' }), one = new RhythmRound(RHYTHM_BARS, ask);
    while (!one.over) {
      tap(one.run);
      one.keep();
      one.next(60);
    }
    expect([one.takeAnswers(), one.counted, rhythmItem(ask), rhythmItem(askOf(4))]).toEqual([[], true, 'rhythm:4:both', 'rhythm:4']);
    expect(one.logged().asked!.split('; ')[0]).toMatch(/^RH hear \S+@60 .* \+ LH hear \S+@60 /u);
  });

  it('ft_1_78.AC12 rounds that counted bring the next way, and the first rhythm of a step keeps the way before', () => {
    let kept = { ...START_RHYTHM, level: 9 };
    const ways = [handsWays(kept)], play = (counted: boolean, hands: 'both' | 'RH' = 'both') => { kept = { ...kept, ...afterRhythmRound(kept, { level: 8, clean: false, counted, own: true, hands }) }; };
    for (let i = 0; i < 3 * RHYTHM_TRAINER.nextWay; i++) {
      play(false);
      play(true);
      if ((i + 1) % RHYTHM_TRAINER.nextWay === 0) ways.push(handsWays(kept));
    }
    expect(ways).toEqual([['together', 'together'], ['together', 'beat'], ['beat', 'apart'], ['beat', 'apart']]);
    // the level the other rounds ask stays
    expect(kept.level).toBe(9);
    play(true, 'RH');
    expect([kept.level, kept.both]).toEqual([8, 6]);
    expect(rhythmProgressSchema.parse(kept)).toEqual(kept);
  });

  it('ft_1_78.AC12 both hands ask the level below, whose values are known', () => {
    expect([2, 4, 8].map((level) => levelForBoth(RHYTHM_BARS, level))).toEqual([2, 2, LEVELS[LEVELS.indexOf(8) - 1]]);
  });
});
