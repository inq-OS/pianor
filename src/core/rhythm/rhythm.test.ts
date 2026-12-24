// Covers ft_1_78.AC1 to AC5: a round's bars, what a tap is judged by, the bars that come back, the level's rise, the round's pay and record.
import { describe, expect, it } from 'vitest';
import { askOf, RHYTHM_BARS, tap, VALUES, type Tapping } from '../../../tests/helpers/rhythm';
import { chartSchema } from '../chart';
import { itemOfThing } from '../concepts';
import { ExerciseSitting } from '../progression/exercisePay';
import { roundSchema } from '../progression/roundLog';
import { Random } from '../random';
import { emptyRecord } from '../trainer/noteDrill';
import { keepAnswers } from '../trainer/practiceRecord';
import {
  afterRhythmRound, askBar, askedLevels, atTempo, levelToAsk, numbersStand, placeFrom, placesOf, RHYTHM_TRAINER, rhythmProgressSchema, RhythmRound, RhythmRun, roundBars, START_RHYTHM, thingsAt,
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
  new RhythmRun(askBar(step, { id: 'own', level: 1, weight: 1, lengths: Array.from({ length: count * (more.meter?.num ?? 4) }, () => ({ ticks: 480, rest: false })), ...more }, 'RH', 60, [], new Random('own')));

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

describe('a bar tapped (ft_1_78 rules 3 to 5 and 8)', () => {
  const FOUR = '4-4-q-q-q-q', HALVES = '4-4-h-h';

  it('ft_1_78.AC2 any key is a tap, and two keys at once are one', () => {
    expect(tapped(bar(FOUR)).counts).toBe(true);
    const both = tapped(bar(FOUR), { keys: (i) => (i % 2 ? [40, 41] : [70]) });
    expect([both.counts, both.lane().length]).toEqual([true, 4]);
  });

  it.each([
    ['early', { late: (i: number) => (i === 1 ? -220 : 0) }, ['right', 'early', 'right', 'right']],
    ['late', { late: (i: number) => (i === 2 ? 220 : 0) }, ['right', 'right', 'late', 'right']],
    ['left out', { late: (i: number) => (i === 3 ? null : 0) }, ['right', 'right', 'right', 'missed']],
  ] as const)('ft_1_78.AC2 a tap %s keeps the bar from counting, and is told on its own note', (_name, how, marks) => {
    const run = tapped(bar(FOUR), how);
    expect([run.counts, run.marks()]).toEqual([false, marks]);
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
    run.advance(run.transport.timeOfTick(1920)! + 1);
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
    run.advance(run.transport.timeOfTick(1920)! + 1);
    expect([run.counts, run.marks()]).toEqual([true, ['right', 'right']]);
  });

  it('ft_1_78.AC2 the last note has its whole on-time band, and left out it is missed', () => {
    for (const b of RHYTHM_BARS) {
      for (const bpm of [60, 80, 120]) {
        const q = atTempo(bar(b.id), bpm), asked = new RhythmRun(q).asked(), last = asked.length - 1, gap = (1920 - asked[last]!.from) * (60_000 / bpm / 480);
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
    kept = afterRhythmRound(kept, 4, true);
    kept = afterRhythmRound(kept, 4, false);
    expect([numbersStand(kept, 4), kept.rounds]).toEqual([true, 2]);
    kept = afterRhythmRound(kept, 4, true);
    expect([numbersStand(kept, 4), numbersStand(kept, 5), RHYTHM_TRAINER.numbersFor]).toEqual([false, true, 2]);
    expect(rhythmProgressSchema.parse(kept)).toEqual(kept);
  });

  it('a new student begins at the first level with bars enough, one past them all stays at the top', () => {
    expect(levelToAsk(RHYTHM_BARS, VALUES, emptyRecord(), 0)).toBe(LEVELS[0]);
    expect(levelToAsk(RHYTHM_BARS, VALUES, emptyRecord(), 5)).toBe(LEVELS.find((l) => l > 5));
    expect(levelToAsk(RHYTHM_BARS, VALUES, emptyRecord(), 99)).toBe(LEVELS.at(-1));
  });
});
