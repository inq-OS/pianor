// Covers ft_1_78.AC1 to AC5: a round's bars, what a tap is judged by, the bars that come back, the level's rise, the round's pay and record.
import { describe, expect, it } from 'vitest';
import { askOf, RHYTHM_BARS, tap, VALUES, type Tapping } from '../../../tests/helpers/rhythm';
import { chartSchema, meterName, pulseTicks, ticksPerBar } from '../chart';
import { RELEASES } from '../judge/timing';
import { itemOfThing } from '../concepts';
import { ExerciseSitting } from '../progression/exercisePay';
import { roundSchema } from '../progression/roundLog';
import { Random } from '../random';
import { emptyRecord } from '../trainer/noteDrill';
import { keepAnswers } from '../trainer/practiceRecord';
import {
  afterRhythmRound, askBar, askedLevels, atTempo, barsIn, bpmOf, lengthsOf, lessonAt, levelToAsk, metersAt, numbersStand, placeFrom, phraseOf, placesOf, RHYTHM_LENGTHS, RHYTHM_METERS, RHYTHM_TRAINER, rhythmProgressSchema, RhythmRound, RhythmRun, roundBars, START_RHYTHM, thingsAt,
  type RhythmQuestion, type RhythmStep,
} from './index';

const LEVELS = askedLevels(RHYTHM_BARS);
/** A bar as the books' names write it, asked at `step`. */
const bar = (id: string, step: RhythmStep = 'read'): RhythmQuestion => {
  const found = RHYTHM_BARS.find((b) => b.id === id);
  if (!found) throw new Error(`no bar ${id}`);
  return askBar(step, found, 'RH', 60, placeFrom(60), new Random(id));
};
const tapped = (question: RhythmQuestion, how?: Tapping): RhythmRun => {
  const run = new RhythmRun(question);
  tap(run, how);
  return run;
};
const play = (round: RhythmRound, how: (at: number, returned: boolean) => Tapping = () => ({})): void => {
  while (!round.over) {
    tap(round.run, how(round.at!, round.returned));
    round.keep();
    round.next(60);
  }
};

/** Measures of quarters asked as one bar, as a lesson asks them (ft_1_39.AC13). */
const measures = (count: number, more: { meter?: { num: number; den: number }; pickup?: number; clicked?: number } = {}, step: RhythmStep = 'read'): RhythmRun =>
  new RhythmRun(askBar(step, { id: 'own', meter: { num: 4, den: 4 }, level: 1, weight: 1, lengths: Array.from({ length: count * (more.meter?.num ?? 4) }, () => ({ ticks: 480, rest: false })), ...more }, 'RH', 60, [], new Random('own')));

describe('a bar of several measures, or of another meter (ft_1_39.AC13)', () => {
  it('counts in one measure of its own meter, and ends after its last', () => {
    const run = measures(2, { meter: { num: 3, den: 4 } });
    run.key({ kind: 'on', midi: 60, velocity: 80, timeMs: 0, source: 'test' });
    expect(run.transport.timeOfTick(0)).toBe(3000);
    expect(run.metronome()).toMatchObject({ beatsPerBar: 3 });
    expect(run.metronome()!.beats).toBeUndefined();
    run.advance(8999);
    expect(run.over).toBe(false);
    run.advance(9000);
    expect(run.over).toBe(true);
  });

  it('every measure is asked: one tapped alone does not count, both do', () => {
    const run = measures(2, { meter: { num: 3, den: 4 } });
    tap(run, {});
    expect(run.counts).toBe(true);
    const half = measures(2, { meter: { num: 3, den: 4 } });
    tap(half, { late: (i) => (i < 3 ? 0 : null) });
    expect([half.counts, half.marks()]).toEqual([false, ['right', 'right', 'right', 'missed', 'missed', 'missed']]);
  });

  it('the click falls silent after its measures, for the game\'s playing as for the student\'s', () => {
    for (const step of ['hear', 'read'] as const) {
      const run = measures(3, { clicked: 1 }, step);
      expect([run.metronome(), [0, 1919, 1920, 5000].map((tick) => run.silentAt(tick))]).toEqual([null, [false, false, true, true]]);
      run.key({ kind: 'on', midi: 60, velocity: 80, timeMs: 0, source: 'test' });
      expect(run.metronome()!.beats).toBe(8);
    }
    expect(measures(2).silentAt(3000)).toBe(false);
  });

  it('counts in a pick-up from a downbeat, and the game plays it on the beats it has there', () => {
    const start = { kind: 'on', midi: 60, velocity: 80, timeMs: 0, source: 'test' } as const;
    const read = measures(2, { pickup: 480 }), hear = measures(2, { pickup: 480 }, 'hear');
    read.key(start);
    hear.key(start);
    expect(read.question.chart.bars.map((b) => b.endTick)).toEqual([480, 2400, 3840]);
    // one two three four, one two three
    expect([read.transport.timeOfTick(0), read.metronome()!.beatsPerBar]).toEqual([7000, 4]);
    expect([hear.heardAt()[0]!.fromMs, hear.transport.timeOfTick(0)]).toEqual([7000, 15000]);
    expect([6900, 7000, 14900, 15000].map((ms) => hear.playing(ms))).toEqual([false, true, true, false]);
    expect(read.playing(7000)).toBe(false);
  });

  it('a meter of two beats is counted in for two measures, for one with a pick-up, and a silent click still falls silent in its place', () => {
    const start = { kind: 'on', midi: 60, velocity: 80, timeMs: 0, source: 'test' } as const, meter = { num: 2, den: 4 };
    const run = measures(3, { meter, clicked: 2 }), pickup = measures(2, { meter, pickup: 480 });
    run.key(start);
    pickup.key(start);
    // one two, one two; one two, one
    expect([run.transport.timeOfTick(0), pickup.transport.timeOfTick(0)]).toEqual([4000, 3000]);
    expect([run.metronome()!.beats, run.silentAt(1919), run.silentAt(1920)]).toEqual([8, false, true]);
  });

  it('the game plays every measure before the student\'s first', () => {
    const run = measures(2, {}, 'hear');
    run.key({ kind: 'on', midi: 60, velocity: 80, timeMs: 0, source: 'test' });
    expect([run.transport.timeOfTick(0), run.heardAt()[0]!.fromMs, run.heardAt().at(-1)!.toMs]).toEqual([12000, 4000, 12000]);
  });
});

describe('the bars of a round (ft_1_78 rules 1 and 2)', () => {
  it.each(LEVELS)('ft_1_78.AC1 level %i: the same seed gives the same round, two bars of each step, nothing above the level, no tapped bar twice', (level) => {
    for (let i = 0; i < 25; i++) {
      const ask = askOf(level, { seed: `${i}` }), round = roundBars(RHYTHM_BARS, ask), ids = round.map((q) => q.bar.id);
      expect(roundBars(RHYTHM_BARS, ask)).toEqual(round);
      expect(round.map((q) => q.step)).toEqual(['hear', 'hear', 'read', 'read', 'play', 'play']);
      expect(Math.max(...round.map((q) => q.bar.level))).toBeLessThanOrEqual(level);
      expect(new Set(ids.slice(0, 4)).size, ids.join(' ')).toBe(4);
      expect(new Set(ids.slice(4)).size, ids.join(' ')).toBe(2);
      // the bars read cold hold what is new
      const before = LEVELS.filter((l) => l < level).at(-1) ?? 0;
      for (const q of round.slice(2, 4)) expect(q.bar.level, q.bar.id).toBeGreaterThan(before);
      for (const q of round) expect(chartSchema.safeParse(q.chart).error?.issues, q.bar.id).toBeUndefined();
    }
  });

  it('ft_1_78.AC1 the step play keeps to steps and repeated notes inside five keys', () => {
    for (let i = 0; i < 200; i++) {
      for (const { chart } of roundBars(RHYTHM_BARS, askOf(12, { seed: `${i}` })).slice(4)) {
        const midis = placesOf(chart).sounds.map((s) => chart.notes[s.notes[0]!]!.midi);
        expect(Math.max(...midis) - Math.min(...midis)).toBeLessThanOrEqual(7);
        for (let n = 1; n < midis.length; n++) expect(Math.abs(midis[n]! - midis[n - 1]!)).toBeLessThanOrEqual(2);
      }
    }
  });

  it('ft_1_78.AC1 the hand follows the hand button: one of them, or one after the other', () => {
    const hands = (h: 'RH' | 'LH' | 'turns') => roundBars(RHYTHM_BARS, askOf(8, { hands: h })).map((q) => q.hand);
    expect(new Set(hands('LH'))).toEqual(new Set(['LH']));
    expect(new Set(hands('RH'))).toEqual(new Set(['RH']));
    const turns = hands('turns');
    for (let i = 1; i < turns.length; i++) expect(turns[i]).not.toBe(turns[i - 1]);
  });
});

describe('longer rhythms and other meters (ft_1_78 rule 2, slice 4)', () => {
  const at = (level: number, over: Parameters<typeof askOf>[1] = {}) => roundBars(RHYTHM_BARS, askOf(level, over));
  const inMeter = (q: RhythmQuestion) => meterName(q.bar.meter);

  it.each(LEVELS.flatMap((level) => metersAt(RHYTHM_BARS, level).flatMap((meter) => RHYTHM_LENGTHS.map((bars) => [level, meter, bars] as const))))(
    'ft_1_78.AC10 level %i in %s, %i bars: whole bars of the meter, nothing above the level, no rhythm asked twice', (level, meter, bars) => {
      for (let i = 0; i < 10; i++) {
        const round = at(level, { seed: `${i}`, meter, bars });
        expect(round.map((q) => q.step)).toEqual(['hear', 'hear', 'read', 'read', 'play', 'play']);
        // a rhythm of one bar may come tapped and played; a longer one is always another
        expect(new Set(round.slice(0, 4).map((q) => q.bar.id)).size).toBe(4);
        for (const q of round) {
          expect(inMeter(q)).toBe(meter);
          expect(q.bar.level).toBeLessThanOrEqual(level);
          const quick = q.bar.lengths.some((l) => l.ticks < 240), count = q.chart.bars.length;
          expect(count === bars || (bars === 4 && count === 2), `${q.bar.id}`).toBe(true);
          if (count === 4) expect(quick, q.bar.id).toBe(false);
          expect(chartSchema.safeParse(q.chart).error?.issues, q.bar.id).toBeUndefined();
          const size = ticksPerBar(q.bar.meter);
          for (const n of [...q.chart.notes, ...q.chart.rests]) expect(n.tick + n.dur, q.bar.id).toBeLessThanOrEqual((n.bar + 1) * size);
        }
      }
    });

  it('ft_1_78.AC10 left to the level, a step\'s first rhythm is one bar and its second grows from one to two and to four', () => {
    const lengths = (level: number) => at(level, { meter: '4/4' }).map((q) => q.chart.bars.length);
    expect([lengths(2), lengths(5), lengths(8)]).toEqual([[1, 1, 1, 1, 1, 1], [1, 2, 1, 2, 1, 2], [1, 4, 1, 4, 1, 4]]);
    // one bar of two beats is over before it is a rhythm
    expect([lengthsOf(4, { num: 2, den: 4 }, undefined), lengthsOf(10, { num: 6, den: 8 }, undefined)]).toEqual([[2, 2], [2, 4]]);
  });

  it('ft_1_78.AC10 left to the level, half the rounds are in another meter where the level has one, and a chosen meter it has no bars in is left out', () => {
    const meters = (level: number, over: Parameters<typeof askOf>[1] = {}) => Array.from({ length: 200 }, (_, i) => inMeter(at(level, { seed: `${i}`, ...over })[0]!));
    expect(new Set(meters(2))).toEqual(new Set(['4/4']));
    const later = meters(10);
    expect(new Set(later)).toEqual(new Set(metersAt(RHYTHM_BARS, 10)));
    const common = later.filter((m) => m === '4/4').length / 200;
    expect(common).toBeGreaterThan(0.4);
    expect(common).toBeLessThan(0.6);
    expect(metersAt(RHYTHM_BARS, 2)).toEqual(['4/4']);
    expect(new Set(meters(2, { meter: '6/8' }))).toEqual(new Set(['4/4']));
    for (const meter of RHYTHM_METERS) expect(LEVELS.some((level) => metersAt(RHYTHM_BARS, level).includes(meter)), meter).toBe(true);
  });

  it('ft_1_78.AC10 a rhythm of four bars says its new bar twice; one tied on into the next bar is struck once, and never before ties are known', () => {
    const known = barsIn(RHYTHM_BARS, '4/4').filter((b) => b.level <= 9), lead = known.find((b) => b.id === '4-4-q-q-h')!;
    let tied = 0;
    for (let i = 0; i < 60; i++) {
      const four = phraseOf(lead, 4, known, new Random(`${i}`)), starts = placesOf(askBar('read', four, 'RH', 60, [], new Random('')).chart).sounds;
      expect(four.id.split('-').slice(2).join('-').replaceAll('ht', 'h')).toMatch(/^q-q-h-.*q-q-h-/u);
      if (starts.some((s) => Math.floor(s.from / 1920) < Math.floor((s.to - 1) / 1920))) tied += 1;
      const early = phraseOf(lead, 4, known.filter((b) => b.level < 9), new Random(`${i}`));
      expect(early.lengths.some((l) => l.tie)).toBe(false);
    }
    expect(tied).toBeGreaterThan(5);
  });

  it.each(LEVELS.filter((level) => level > 2).flatMap((level) => metersAt(RHYTHM_BARS, level).map((meter) => [level, meter] as const)))(
    'ft_1_78.AC10 level %i in %s: a longer rhythm ends on a sound of a beat at least, and only one of its bars holds what is new', (level, meter) => {
      for (let i = 0; i < 20; i++) {
        for (const bars of [2, 4] as const) {
          for (const { bar: asked, chart } of at(level, { seed: `${i}`, meter, bars })) {
            const last = asked.lengths.at(-1)!, size = ticksPerBar(asked.meter);
            expect([last.rest, last.ticks >= pulseTicks(asked.meter)], asked.id).toEqual([false, true]);
            // each bar by itself, as the trainer's own bars name it; one tied on is not told apart
            const own = chart.bars.map((_, b) => { let tick = 0; return asked.lengths.filter((l) => { const here = Math.floor(tick / size) === b; tick += l.ticks; return here; }).map((l, n, all) => (n === all.length - 1 ? { ticks: l.ticks, rest: l.rest } : l)); });
            const levels = own.map((lengths) => RHYTHM_BARS.find((b) => meterName(b.meter) === meter && JSON.stringify(b.lengths) === JSON.stringify(lengths))?.level ?? 0);
            const top = Math.max(...levels), holders = new Set(own.filter((_, b) => levels[b] === top).map((lengths) => JSON.stringify(lengths)));
            // where no easier bar ends well and the new one does not either, another new one has to: 6/8 at its first level
            const lone = levels.at(-1) === top && meter === '6/8' && top === 10 && !own.slice(0, -1).some((lengths) => !lengths.at(-1)!.rest && lengths.at(-1)!.ticks >= 720);
            if (top > 2 && !lone) expect(holders.size, asked.id).toBe(1);
          }
        }
      }
    });

  it('ft_1_78.AC10 the tempo counts the meter\'s beats: 60 in 6/8 is a dotted quarter a second, with two bars of clicks before it', () => {
    const [heard, , read] = at(10, { meter: '6/8' }), start = (q: RhythmQuestion) => {
      const run = new RhythmRun(q);
      tap(run, {}, 0);
      return [run.transport.timeOfTick(0), run.transport.timeOfTick(pulseTicks(q.bar.meter))! - run.transport.timeOfTick(0)!];
    };
    expect(bpmOf(read!.chart)).toBe(60);
    expect(start(read!)).toEqual([4000, 1000]);
    // the game's two bars come after the clicks
    expect([heard!.chart.bars.length, ...start(heard!)]).toEqual([2, 8000, 1000]);
    const three = at(8, { meter: '3/4', bars: 1 });
    expect([start(three[2]!), start(three[0]!)]).toEqual([[3000, 1000], [6000, 1000]]);
  });

  it('ft_1_78.AC10 in 6/8 a note is held by its dotted beat: a quarter may be let go at will, a dotted half not', () => {
    const only = (id: string) => askBar('read', RHYTHM_BARS.find((b) => b.id === id)!, 'RH', 60, [], new Random(''));
    const quarters = RHYTHM_BARS.find((b) => meterName(b.meter) === '6/8' && b.lengths.map((l) => l.ticks).join() === '480,240,480,240')!;
    expect(tapped(only(quarters.id), { held: () => 0.2 }).counts).toBe(true);
    const long = phraseOf(RHYTHM_BARS.find((b) => b.id === quarters.id)!, 1, [], new Random(''));
    const held = { ...long, id: 'x', lengths: [{ ticks: 1440, rest: false }] }, run = (share: number) => tapped(askBar('read', held, 'RH', 60, [], new Random('')), { held: () => share }).marks();
    expect([run(0.5), run(0.8)]).toEqual([['short'], ['right']]);
  });

  it('ft_1_78.AC2 a short sound struck late and held as written left no rest out', () => {
    const cell = RHYTHM_BARS.find((b) => b.id === '2-4-er-e-sr-s-e')!, question = askBar('read', cell, 'RH', 120, [], new Random(''));
    expect(tapped(question, { late: (i) => (i === 0 ? 90 : 0) }).marks()).toEqual(['right', 'right', 'right']);
  });

  it('ft_1_78.AC2 a long note struck a little early may be let go as much earlier', () => {
    const whole = phraseOf(RHYTHM_BARS.find((b) => b.id === '4-4-w')!, 1, [], new Random('')), question = askBar('read', whole, 'RH', 120, [], new Random(''));
    // half a beat is 250 ms, a tenth of the note 200
    expect(tapped(question, { late: () => -80 }).marks()).toEqual(['right']);
    expect(tapped(question, { late: () => -80, held: () => 0.8 }).marks()).toEqual(['short']);
  });

  it('ft_1_78.AC11 a level whose value a lesson tells names it', () => {
    expect([2, 4, 5, 6, 8, 10, 13, 14].map((level) => lessonAt(VALUES, level))).toEqual(['note-values', 'rests', 'rests', 'dotted-notes', 'eighth-notes', 'dotted-notes', 'sixteenth-notes', 'sixteenth-notes']);
    expect([12, 15].map((level) => lessonAt(VALUES, level))).toEqual(['syncopation', 'triplets']);
  });
});

describe('a bar tapped (ft_1_78 rules 3 to 5 and 8)', () => {
  const FOUR = '4-4-q-q-q-q', HALVES = '4-4-h-h';

  it('ft_1_78.AC2 any key is a tap, and two keys at once are one', () => {
    expect(tapped(bar(FOUR)).counts).toBe(true);
    const both = tapped(bar(FOUR), { keys: (i) => (i % 2 ? [40, 41] : [70]) });
    expect([both.counts, both.lane().length]).toEqual([true, 4]);
  });

  it.each([
    ['early', { late: (i: number) => (i === 1 ? -300 : 0) }, ['right', 'early', 'right', 'right']],
    ['late', { late: (i: number) => (i === 2 ? 300 : 0) }, ['right', 'right', 'late', 'right']],
    ['left out', { late: (i: number) => (i === 3 ? null : 0) }, ['right', 'right', 'right', 'missed']],
  ] as const)('ft_1_78.AC2 a tap %s keeps the bar from counting, and is told on its own note', (_name, how, marks) => {
    const run = tapped(bar(FOUR), how);
    expect([run.counts, run.marks()]).toEqual([false, marks]);
  });

  it('ft_1_78.AC2 a tap a fifth of a slow beat off is on time, for people stray by a share of the time they wait; at a quick tempo it is late', () => {
    const at = (bpm: number) => tapped(atTempo(bar(FOUR), bpm), { late: (i) => (i === 2 ? 200 : 0) }).marks()[2];
    expect([50, 60, 90, 120].map(at)).toEqual(['right', 'right', 'late', 'late']);
  });

  it('ft_1_78.AC2 a half note let go after a beat is short; let go a little soon it is held', () => {
    expect(tapped(bar(HALVES), { held: () => 0.5 }).marks()).toEqual(['short', 'short']);
    expect(tapped(bar(HALVES), { held: () => 0.8 }).counts).toBe(true);
  });

  it('ft_1_78.AC2 notes of a beat and shorter may be let go as the student likes', () => {
    expect(tapped(bar(FOUR), { held: () => 0.2 }).counts).toBe(true);
  });

  it('ft_1_78.AC2 a key held on over a rest left the rest out', () => {
    const rested = RHYTHM_BARS.find((b) => b.lengths.map((l) => (l.rest ? 'r' : 'n') + l.ticks).join() === 'n480,r480,n480,r480')!;
    expect(tapped(bar(rested.id)).counts).toBe(true);
    const held = tapped(bar(rested.id), { held: () => 1.9 });
    expect([held.counts, held.marks()]).toEqual([false, ['long', 'long']]);
    expect(held.answers().filter((a) => a.item.startsWith('rest:')).map((a) => a.firstTry)).toEqual([false, false]);
  });

  it('ft_Y_25.AC5 a piano heard through a microphone tells no release, so no sound is too short or too long', () => {
    const rested = RHYTHM_BARS.find((b) => b.lengths.map((l) => (l.rest ? 'r' : 'n') + l.ticks).join() === 'n480,r480,n480,r480')!;
    const runs = () => [tapped(bar(HALVES), { held: () => 0.3 }), tapped(bar(rested.id), { held: () => 1.9 })];
    expect(runs().map((run) => run.counts)).toEqual([false, false]);
    RELEASES.told = false;
    try {
      expect(runs().map((run) => run.counts)).toEqual([true, true]);
    } finally {
      RELEASES.told = true;
    }
  });

  it('ft_1_78.AC2 a tap where nothing stands is one too many, and it ends the note it falls in', () => {
    const run = tapped(bar(HALVES), { extra: [1] });
    expect([run.counts, run.lane().map((p) => p.mark)]).toEqual([false, ['short', 'extra', 'right']]);
  });

  it('ft_1_78.AC2 taps along with the count before the bar are free, and so is the key that starts it', () => {
    expect(tapped(bar(FOUR), { extra: [-4, -3, -2, -1] }).counts).toBe(true);
    // the count's "and" of four too, at any tempo
    for (const bpm of [50, 60, 90, 120]) {
      const run = tapped(atTempo(bar(FOUR), bpm), { extra: [-1, -0.5] });
      expect([run.counts, run.lane().length], `${bpm}`).toEqual([true, 4]);
    }
  });

  it('ft_1_78.AC2 a key sent twice by the keyboard is one tap, and fingers that overlap are two', () => {
    const run = new RhythmRun(bar(FOUR)), key = (kind: 'on' | 'off', midi: number, timeMs: number) => run.key({ kind, midi, timeMs, velocity: 80, source: 'usb' });
    key('on', 60, 0);
    for (let beat = 0; beat < 4; beat++) {
      const at = run.transport.timeOfTick(beat * 480)!;
      key('on', 60 + beat, at);
      key('off', 60 + beat, at + 30);
      key('on', 60 + beat, at + 60);
      if (beat > 0) key('off', 59 + beat, at + 100);
    }
    run.advance(run.transport.timeOfTick(run.length)! + 1);
    expect([run.counts, run.lane().length]).toEqual([true, 4]);
  });

  it('ft_1_78.AC2 quick notes tapped a little unevenly are each a tap, on one key too', () => {
    // sixteenths at 120 are 125 ms apart: one 30 ms late, the next 35 ms early
    for (const keys of [undefined, () => [60]]) {
      const run = tapped(atTempo(bar('4-4-s-s-s-s-s-s-s-s-h'), 120), { late: (i) => [0, 30, -35, 0][i % 4]!, ...(keys ? { keys } : {}) });
      expect([run.counts, run.lane().length]).toEqual([true, 9]);
    }
  });

  it.each(['read', 'play'] as const)('ft_1_78.AC2 a long note whose key bounces as it is struck is held on (%s)', (step) => {
    const q = bar(HALVES, step), run = new RhythmRun(q), key = (kind: 'on' | 'off', midi: number, timeMs: number) => run.key({ kind, midi, timeMs, velocity: 80, source: 'usb' });
    key('on', 48, 0);
    q.chart.notes.forEach((n) => {
      const at = run.transport.timeOfTick(n.tick)!;
      key('on', n.midi, at);
      key('off', n.midi, at + 20);
      key('on', n.midi, at + 45);
      key('off', n.midi, at + 1900);
    });
    run.advance(run.transport.timeOfTick(run.length)! + 1);
    expect([run.counts, run.marks()]).toEqual([true, ['right', 'right']]);
  });

  it('ft_1_78.AC2 the last note has its whole on-time band, and left out it is missed', () => {
    for (const b of RHYTHM_BARS) {
      for (const bpm of [60, 80, 120]) {
        const q = atTempo(bar(b.id), bpm), asked = new RhythmRun(q).asked(), last = asked.length - 1, gap = (new RhythmRun(q).length - asked[last]!.from) * (60_000 / q.chart.tempoMap[0]!.bpm / 480);
        const held = (i: number) => (asked[i]!.to - asked[i]!.from > 480 ? 0.95 : 0.2);
        expect(tapped(q, { late: (i) => (i === last ? null : 0) }).marks()[last], `${b.id} at ${bpm}`).toBe('missed');
        // a sound a sixteenth before the bar's end at a quick tempo has less than the band left in the bar
        if (gap > 150) expect(tapped(q, { late: (i) => (i === last ? 145 : 0), held }).marks()[last], `${b.id} at ${bpm}, late`).toBe('right');
      }
    }
  });

  it('ft_1_78.AC2 played with its notes, a wrong key keeps the bar from counting and says nothing of the rhythm', () => {
    const q = bar(FOUR, 'play'), run = tapped(q, { keys: (i) => [i === 1 ? 96 : q.chart.notes[i]!.midi] });
    expect(run.counts).toBe(false);
    expect(run.answers().map((a) => a.firstTry)).toEqual([true, true, true]);
  });

  it.each([-120, -30, 30, 120])('ft_1_78.AC2 a wrong key struck %i ms off its time is no miss of the rhythm, nor of the sound or the rest before it', (off) => {
    for (const id of [FOUR, HALVES, '4-4-q-qr-q-qr']) {
      const q = bar(id, 'play'), own = tapped(q).asked().map(({ from }) => q.chart.notes.find((n) => n.tick === from)!.midi);
      const run = tapped(q, { keys: (i) => [i === 1 ? 96 : own[i]!], late: (i) => (i === 1 ? off : 0) });
      expect(run.counts, id).toBe(false);
      expect(run.answers().filter((a) => !a.firstTry), id).toEqual([]);
    }
  });

  it('ft_1_78.AC2 a rest a wrong key was struck in is no rest read: it tells nothing', () => {
    const q = bar('4-4-q-qr-q-qr', 'play'), own = tapped(q).asked().map(({ from }) => q.chart.notes.find((n) => n.tick === from)!.midi);
    const rests = (off: number) => tapped(q, { keys: (i) => [i === 1 ? 96 : own[i]!], late: (i) => (i === 1 ? off : 0) }).answers().filter((a) => a.item === 'rest:quarter');
    // early it falls in the first rest, late in the note's own time: the second rest was kept each time
    expect(rests(-120)).toEqual([{ item: 'rest:quarter', firstTry: true }]);
    expect(rests(30)).toHaveLength(2);
  });

  it('ft_1_78.AC2 a key struck where nothing stands is still a miss of the rest it fell in, a wrong one too', () => {
    const q = bar('4-4-q-qr-q-qr', 'play');
    expect(tapped(q, { extra: [1.1] }).answers()).toContainEqual({ item: 'rest:quarter', firstTry: false });
  });

  it('ft_1_78.AC2 in hear the game plays the bar in the second bar of the count, and the student has the next', () => {
    const run = new RhythmRun(bar(HALVES, 'hear'));
    expect(run.heardAt()).toEqual([]);
    tap(run, {}, 0);
    expect(run.heardAt().map((h) => [h.fromMs, h.toMs])).toEqual([[4000, 6000], [6000, 8000]]);
    expect(run.transport.timeOfTick(0)).toBe(8000);
  });

  it.each(LEVELS)('ft_1_78.AC2 level %i: every bar tapped as written counts at each tempo, the last note held to its end', (level) => {
    for (const b of RHYTHM_BARS.filter((x) => x.level === level)) {
      for (const bpm of [50, 120]) expect(tapped(atTempo(bar(b.id), bpm), { held: () => 1 }).counts, `${b.id} at ${bpm}`).toBe(true);
    }
  });

  it('a bar no key was struck in tells nothing', () => {
    expect(tapped(bar(FOUR), { late: () => null }).answers()).toEqual([]);
  });
});

describe('a round (ft_1_78 rules 8 to 10)', () => {
  it('ft_1_78.AC3 a bar that does not count comes back once, after the others, and the round then ends', () => {
    const round = new RhythmRound(RHYTHM_BARS, askOf(4)), asked: number[] = [];
    play(round, (at) => {
      asked.push(at);
      return at === 1 || at === 3 ? { late: () => null } : {};
    });
    expect(asked).toEqual([0, 1, 2, 3, 4, 5, 1, 3]);
    expect(round.boxes()).toEqual(['right', 'lost', 'right', 'lost', 'right', 'right']);
    expect([round.over, round.clean, round.counted]).toEqual([true, false, false]);
  });

  it('ft_1_78.AC3 the box of a missed bar waits, then shows it right on its return', () => {
    const round = new RhythmRound(RHYTHM_BARS, askOf(4));
    tap(round.run, { extra: [0.5] });
    round.keep();
    expect(round.boxes().slice(0, 2)).toEqual(['back', 'now']);
    round.next(60);
    play(round);
    expect(round.boxes()[0]).toBe('returned');
    expect(round.counted).toBe(true);
  });

  it('ft_1_78.AC4 only the first tries of read and play answer for the level', () => {
    const round = new RhythmRound(RHYTHM_BARS, askOf(4)), kept: number[] = [];
    play(round, () => {
      kept.push(round.takeAnswers().length);
      return { late: () => 400 };
    });
    kept.push(round.takeAnswers().length);
    expect(kept.map((n) => n > 0)).toEqual([false, false, false, true, true, true, true, ...Array(6).fill(false)]);
  });

  it('ft_1_78.AC14 played notes answer for reading: a wrong key is a miss of its note, a late one was read, one not struck tells nothing', () => {
    const run = new RhythmRun(roundBars(RHYTHM_BARS, askOf(8, { hands: 'RH', bars: 1, seed: 'n' })).at(-1)!), midis = run.asked().map(({ from }) => run.question.chart.notes.find((n) => n.tick === from)!.midi);
    expect(midis.length).toBeGreaterThan(2);
    const read = (how: Parameters<typeof tap>[1]) => { const again = new RhythmRun(run.question); tap(again, how); return again.notesRead(); };
    const once = [...new Set(midis)].map((midi) => ({ midi, firstTry: true }));
    expect([read({}), read({ late: () => 60 }), read({ late: () => null })]).toEqual([once, once, []]);
    expect(read({ keys: (i) => [midis[i]! + (i === 0 ? 1 : 0)] })).toContainEqual({ midi: midis[0], firstTry: false });
    // the next note's own key struck on this one's beat is misread too
    const at = midis.findIndex((midi, i) => midis[i + 1] !== undefined && midis[i + 1] !== midi);
    expect(read({ keys: (i) => [midis[i === at ? i + 1 : i]!] })).toContainEqual({ midi: midis[at], firstTry: false });
  });

  it('ft_1_78.AC14 the right keys, all too late or too early, are a fault of the rhythm and no misread note', () => {
    for (let seed = 0; seed < 12; seed++) {
      for (const level of [4, 8]) {
        const run = new RhythmRun(roundBars(RHYTHM_BARS, askOf(level, { hands: 'RH', bars: 1, seed: `${seed}` })).at(-1)!);
        for (const off of [300, 600, -200]) {
          const again = new RhythmRun(run.question);
          tap(again, { late: () => off });
          expect(again.notesRead().filter((n) => !n.firstTry), `${run.question.bar.id} ${off}`).toEqual([]);
        }
      }
    }
  });

  it('ft_1_78.AC14 only the first try of play tells of its notes, in a round of both hands too', () => {
    for (const hands of ['RH', 'both'] as const) {
      const round = new RhythmRound(RHYTHM_BARS, askOf(8, { hands })), kept: number[] = [];
      while (!round.over) { tap(round.run, { keys: round.run.question.step === 'play' ? undefined : () => [90] } as Tapping); round.keep(); kept.push(round.takeNotes().length); round.next(60); }
      expect(kept.slice(0, 6).map((n) => n > 0)).toEqual([false, false, false, false, true, true]);
      expect(kept.slice(6).every((n) => n === 0)).toBe(true);
    }
  });

  it('ft_1_78.AC4 each level adds only values its own bars hold, so its answers can pass it', () => {
    for (const level of LEVELS) {
      const own = new Set(RHYTHM_BARS.filter((b) => b.level === level).flatMap((b) => { const p = placesOf(bar(b.id).chart); return [...p.sounds, ...p.rests].flatMap((s) => s.items); }));
      for (const thing of thingsAt(VALUES, level)) expect(own.has(itemOfThing(thing)!), `${level}: ${thing}`).toBe(true);
    }
  });

  it('ft_1_78.AC4 a student who taps all right comes to the top level on those answers, one who misses every fourth sound stays', () => {
    const asked = (every: number) => {
      let record = emptyRecord(), sound = 0;
      const seen: number[] = [];
      for (let day = 0; day < 60; day++) {
        const at = new Date(Date.UTC(2000, 0, 1 + day)).toISOString();
        for (let i = 0; i < 3; i++) {
          const level = levelToAsk(RHYTHM_BARS, VALUES, record, 0), round = new RhythmRound(RHYTHM_BARS, askOf(level, { seed: `${day}/${i}` }));
          seen.push(level);
          play(round, () => ({ late: () => (++sound % every === 0 ? null : 0) }));
          record = keepAnswers(record, round.takeAnswers(), at, (iso) => iso.slice(0, 10));
        }
      }
      return seen;
    };
    const right = asked(Infinity), missing = asked(4);
    expect(new Set(right)).toEqual(new Set(LEVELS));
    expect(new Set(missing)).toEqual(new Set([LEVELS[0]]));
  });

  it('ft_1_78.AC5 the round pays by its level and the bars that counted, and a round all missed still pays', () => {
    const paid = (how: Tapping, on: number) => {
      const round = new RhythmRound(RHYTHM_BARS, askOf(4));
      play(round, (at, returned) => (!returned && at < on ? how : {}));
      const answer = round.payAnswer(false);
      return [answer.how, answer.share, new ExerciseSitting('2000-01-01').answer('rhythm:4', answer, null, emptyRecord()) * answer.full];
    };
    expect(paid({}, 0)).toEqual(['right', 1, 2]);
    expect(paid({ late: () => null }, 1)).toEqual(['right', 5.5 / 6, expect.closeTo(2 * 5.5 / 6)]);
    expect(paid({ late: () => null }, 2)[0]).toBe('missed');
    // every bar missed at the first try, right on its return; and missed both times
    expect(paid({ late: () => null }, 6)).toEqual(['missed', 0.5, expect.closeTo(1)]);
    const lost = new RhythmRound(RHYTHM_BARS, askOf(4));
    play(lost, () => ({ late: () => null }));
    expect(lost.payAnswer(false)).toMatchObject({ how: 'missed', share: 0.5 / 6 });
  });

  it('ft_1_78.AC5 the round leaves one record: its bars, and each press as its time and how long it was held', () => {
    const round = new RhythmRound(RHYTHM_BARS, askOf(2));
    play(round);
    const logged = round.logged();
    expect(roundSchema.safeParse({ at: '2000-01-01T10:00:00.000Z', ...logged }).success).toBe(true);
    expect([logged.kind, logged.step, logged.counted, logged.right === logged.of]).toEqual(['rhythm', '2', true, true]);
    const parts = logged.asked!.split('; ');
    expect(parts).toHaveLength(6);
    expect(parts[0]).toMatch(/^hear \S+@60 0\/\d+/u);
  });
});

describe('what is kept (ft_1_78 rules 7 and 9)', () => {
  it('the numbers go once two rounds of the level had no miss', () => {
    let kept = START_RHYTHM;
    kept = afterRhythmRound(kept, { level: 4, clean: true, counted: true, own: true, hands: 'RH' });
    kept = afterRhythmRound(kept, { level: 4, clean: false, counted: false, own: true, hands: 'RH' });
    expect([numbersStand(kept, '4'), kept.rounds]).toEqual([true, 2]);
    kept = afterRhythmRound(kept, { level: 4, clean: true, counted: true, own: true, hands: 'RH' });
    expect([afterRhythmRound(kept, { level: 8, clean: true, counted: true, own: false, hands: 'RH' }).level, afterRhythmRound(kept, { level: 8, clean: true, counted: true, own: true, hands: 'RH' }).level]).toEqual([4, 8]);
    expect([numbersStand(kept, '4'), numbersStand(kept, '5'), RHYTHM_TRAINER.numbersFor]).toEqual([false, true, 2]);
    expect(rhythmProgressSchema.parse(kept)).toEqual(kept);
  });

  it('a new student begins at the first level with bars enough, one past them all stays at the top', () => {
    expect(levelToAsk(RHYTHM_BARS, VALUES, emptyRecord(), 0)).toBe(LEVELS[0]);
    expect(levelToAsk(RHYTHM_BARS, VALUES, emptyRecord(), 5)).toBe(LEVELS.find((l) => l > 5));
    expect(levelToAsk(RHYTHM_BARS, VALUES, emptyRecord(), 99)).toBe(LEVELS.at(-1));
  });

  it('ft_1_78.AC10 where old values were missed the level goes back one at a time, and rises again at once with them', () => {
    const back = (last: number) => levelToAsk(RHYTHM_BARS, VALUES, emptyRecord(), 0, last);
    expect([back(12), back(11), back(4), back(2), back(0)]).toEqual([11, 10, 2, 2, 2]);
    expect(levelToAsk(RHYTHM_BARS, VALUES, emptyRecord(), 12, 5)).toBe(13);
  });

  it('ft_1_78.AC4 a few slips on old values keep the level, an old value really lost brings the round one level back, and a level passed brings the next', () => {
    const items = ['value:quarter', ...LEVELS.filter((l) => l <= 8).flatMap((l) => thingsAt(VALUES, l).map((thing) => itemOfThing(thing)!))];
    /** Thirty answers on each value up to the eighth, on two days, so many of them missed. */
    const record = (missed: Readonly<Record<string, number>>) => [1, 2].reduce((kept, day) => keepAnswers(kept, items.flatMap((item) => Array.from({ length: 15 }, (_, i) =>
      ({ item, firstTry: i >= (missed[item] ?? 0) / 2 }))), `2000-01-0${day}T10:00:00.000Z`, (iso) => iso.slice(0, 10)), emptyRecord());
    const asked = (missed: Readonly<Record<string, number>>) => levelToAsk(RHYTHM_BARS, VALUES, record(missed), 0, 8), learning = { 'value:eighth': 10 };
    // two slips in thirty on each of two old values are more than the rise allows, and yet the student stays at the eighth
    const slips = { ...learning, 'value:quarter': 2, 'value:half': 2 };
    expect([levelToAsk(RHYTHM_BARS, VALUES, record(learning), 0), levelToAsk(RHYTHM_BARS, VALUES, record(slips), 0)]).toEqual([8, 2]);
    expect([asked(slips), asked({ ...learning, 'value:half': 6 }), asked({})]).toEqual([8, 6, 9]);
  });

  it('ft_1_78.AC4 a level just passed is not lost for the misses made while its value was learned', () => {
    const answers = (item: string, count: number, missed: number) => Array.from({ length: count }, (_, i) => ({ item, firstTry: i >= missed }));
    // the half note: 15 of 20 missed on the first day, then right all along
    const record = [15, 0, 0].reduce((kept, missed, day) => keepAnswers(kept, [...answers('value:quarter', 20, 0), ...answers('value:half', day === 0 ? 20 : 10, missed)], `2000-01-0${day + 1}T10:00:00.000Z`, (iso) => iso.slice(0, 10)), emptyRecord());
    const next = levelToAsk(RHYTHM_BARS, VALUES, record, 0, LEVELS[0]);
    expect([next, levelToAsk(RHYTHM_BARS, VALUES, record, 0, next)]).toEqual([LEVELS[1], LEVELS[1]]);
  });
});
