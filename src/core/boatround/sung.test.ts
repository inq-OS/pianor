import { describe, expect, it } from 'vitest';
import file from '../../../content/music/rounds.json';
import { SHIPPED_LADDERS } from '../../../tests/helpers/ladders';
import { sungAsked, sungNext, sungPages, suitsStudent } from './sung';
import { rubs } from './tune';
import { aloneChart, barsALine, BOAT_STEPS, boatNotes, boatRoundOf, clicksOf, countAt, enoughOf, linesOf, pageChart, paceOf, phraseTicks, roundPhrases, roundTicks, studentChart, type BoatStep } from './voyage';

const sung = sungPages(file), row = sung.find((s) => s.id === 'row-your-boat')!, john = sung.find((s) => s.id === 'brother-john')!, evening = sung.find((s) => s.id === 'lovely-evening')!;
const [waits, behind, hands] = ['waits', 'behind', 'both-hands'].map((id) => BOAT_STEPS.find((s) => s.id === id)!) as [BoatStep, BoatStep, BoatStep];
const all = Object.fromEntries(SHIPPED_LADDERS.map((l) => [l.id, 99]));
const kept = (asked: string) => ({ kind: 'boat-round', asked });

describe('the rounds people sing (ft_1_86.AC12)', () => {
  it('reads the shipped ones: phrases of whole bars, all as long, on white keys the staff can show', () => {
    expect(sung.length).toBeGreaterThanOrEqual(2);
    for (const page of sung) {
      const chart = pageChart(page, 60);
      expect(chart.bars).toHaveLength(page === evening ? 18 : 8);
      expect(chart.notes.at(-1)!.midi % 12).toBe(((page.fifths ?? 0) * 7) % 12);
      expect(Math.min(...chart.notes.map((n) => n.midi))).toBeGreaterThanOrEqual(60);
    }
  });

  it('refuses phrases of different lengths, a black key, a key the signature raises, a phrase that is not whole bars and any number of phrases but three or four', () => {
    const read = (first: string, fifths = 0, others = Array<string>(3).fill('G4:6 G4:6')) => () => sungPages({ ...file, rounds: [{ ...file.rounds[0], fifths, phrases: [first, ...others] }] });
    expect(read('G4:6 F4:6')).not.toThrow();
    expect(read('C4:6')).toThrow();
    expect(read('F#4:6 C4:6')).toThrow();
    expect(read('G4:6 F4:6', 1)).toThrow();
    expect(read('G4:6 B4:6', -1)).toThrow();
    expect(read('G4:4 G4:4', 0, Array<string>(3).fill('G4:4 G4:4'))).toThrow();
    expect(read('G4:6 F4:6', 0, Array<string>(2).fill('G4:6 G4:6'))).not.toThrow();
    expect(read('G4:6 F4:6', 0, ['G4:6 G4:6'])).toThrow();
    expect(read('G4:6 F4:6', 0, Array<string>(4).fill('G4:6 G4:6'))).toThrow();
  });

  it.each(sung.map((s) => [s.id, s] as const))('%s: the second voice comes a phrase later and never rubs where a bar begins', (_, page) => {
    for (const step of [waits, behind]) {
      const student = studentChart(page, step, 60), boat = boatNotes(page, step), bar = student.bars[0]!.endTick;
      const degree = (midi: number) => [0, 2, 4, 5, 7, 9, 11].indexOf(midi % 12);
      for (let tick = 0; tick < roundTicks(page, step); tick += bar) {
        const mine = student.notes.find((n) => n.tick <= tick && tick < n.tick + n.dur), his = boat.find((n) => n.tick <= tick && tick < n.end);
        if (mine && his) expect(rubs(degree(mine.midi), degree(his.midi))).toBe(false);
      }
    }
  });

  it('counts 6/8 in its two beats', () => {
    expect(phraseTicks(row)).toBe(2 * 1440);
    expect([0, 1439, 1440, 2160, 2879, 2880].map((tick) => countAt(row, behind, tick))).toEqual([0, 0, 1, 2, 2, null]);
    expect(clicksOf(row, behind)).toEqual({ beats: 6, silent: [2, 3] });
    // a beat slower than a second and a half is no beat to a child: 6/8 goes a little faster than the made tunes
    const slow = [{ tick: 0, timeMs: 0 }, { tick: 720, timeMs: 9000 }];
    expect([paceOf(slow, row), paceOf(slow, john)]).toEqual([60, 50]);
    expect(aloneChart(row, waits, 60)).toMatchObject({ title: 'Row, Row, Row Your Boat', meterMap: [{ num: 6, den: 8 }] });
  });

  it('is asked only of who reads all its keys and note values, and for both hands only where they never want one key or cross', () => {
    expect(sung.some((page) => suitsStudent(page, waits, SHIPPED_LADDERS, {}))).toBe(false);
    expect(sung.every((page) => suitsStudent(page, waits, SHIPPED_LADDERS, all))).toBe(true);
    // Row, row, row your boat has dotted quarters, Brother John has none but goes to E5
    const eighths = { ...all, values: 9 }, toD5 = { ...all, 'reading-c5': 2 };
    expect([row, john].map((page) => suitsStudent(page, waits, SHIPPED_LADDERS, eighths))).toEqual([false, true]);
    expect([row, john].map((page) => suitsStudent(page, waits, SHIPPED_LADDERS, toD5))).toEqual([true, false]);
    expect([row, john].map((page) => suitsStudent(page, hands, SHIPPED_LADDERS, all))).toEqual([true, false]);
    expect(suitsStudent(row, hands, SHIPPED_LADDERS, { ...all, 'reading-c3': 0 })).toBe(false);
  });

  it('has one for a beginner: quarters, halves and dotted halves up to A4, a phrase a line, five of its six phrases to move on', () => {
    const chart = pageChart(evening, 60);
    expect([Math.max(...chart.notes.map((n) => n.midi)), barsALine(evening), linesOf(evening), barsALine(row), linesOf(row), linesOf(john)]).toEqual([69, 6, 3, 4, 2, 2]);
    expect([roundPhrases(evening), enoughOf(6), enoughOf(8)]).toEqual([6, 5, 6]);
    expect([[1], [1, 4]].map((amiss) => boatRoundOf(waits, 6, new Set(amiss), 0, false).counted)).toEqual([true, false]);
    const beginner = { ...all, 'reading-c5': 0, 'reading-g4': 1, values: 6 };
    expect(sung.filter((page) => suitsStudent(page, waits, SHIPPED_LADDERS, beginner))).toEqual([evening]);
    // three lines of two staves would be too small to read from the keys
    expect(suitsStudent(evening, hands, SHIPPED_LADDERS, all)).toBe(false);
  });

  it('rests for two rounds when it is the only one that suits, where made tunes are played too', () => {
    const next = (...since: string[]) => sungNext([kept(sungAsked(evening)), ...since.map(kept)], [evening], waits, SHIPPED_LADDERS, all)?.id ?? null;
    expect([next('fisherman|1'), next('fisherman|1', 'fisherman|2')]).toEqual([null, evening.id]);
  });

  it('comes by turns with the made tunes, never first, the one played longest ago', () => {
    const next = (rounds: Parameters<typeof sungNext>[0]) => sungNext(rounds, sung, waits, SHIPPED_LADDERS, all)?.id ?? null;
    expect(next([])).toBeNull();
    expect(next([kept('fisherman|1')])).toBe(sung[0]!.id);
    expect(next([kept('fisherman|1'), kept(sungAsked(sung[0]!))])).toBeNull();
    expect(next([kept(sungAsked(sung[0]!)), kept('fisherman|2')])).toBe(sung[1]!.id);
    expect(next([kept(sungAsked(sung[0]!)), kept(sungAsked(sung[1]!)), kept('fisherman|3')])).toBe(sung[2]!.id);
    expect(next([kept(sungAsked(sung[0]!)), kept(sungAsked(sung[1]!)), kept(sungAsked(sung[2]!)), kept('fisherman|3')])).toBe(sung[0]!.id);
    expect(next([kept('fisherman|1'), { kind: 'last-word', asked: sungAsked(sung[0]!) }])).toBe(sung[0]!.id);
    expect(sungNext([kept('fisherman|1')], sung, waits, SHIPPED_LADDERS, {})).toBeNull();
  });

  it('comes every time with a character who knows no made ones, never the same twice running while another suits', () => {
    const next = (rounds: Parameters<typeof sungNext>[0], levels = all) => sungNext(rounds, sung, waits, SHIPPED_LADDERS, levels, 'sung')?.id ?? null;
    expect([next([]), next([kept(sungAsked(sung[0]!))]), next(sung.map((s) => kept(sungAsked(s))))]).toEqual([sung[0]!.id, sung[1]!.id, sung[0]!.id]);
    expect(next([], {})).toBeNull();
  });

  it('never comes with a character who plays only tunes nobody has seen', () => {
    for (const rounds of [[], [kept('fisherman|1')], [kept(sungAsked(sung[0]!)), kept('scholar|2')]]) expect(sungNext(rounds, sung, waits, SHIPPED_LADDERS, all, 'made')).toBeNull();
  });
});
