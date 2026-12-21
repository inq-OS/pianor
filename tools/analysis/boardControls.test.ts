// Covers core_21.AC35.
import { describe, expect, it } from 'vitest';
import { Random } from '../../src/core/random';
import { chartFromAbc } from '../../tests/helpers/charts';
import {
  boardAbc,
  tuneLike,
  boardKey,
  breakCadence,
  breakLeap,
  breakMeter,
  brokenControls,
  foundControls,
  hitRate,
  mixControls,
  parseBoardKey,
  parseBoardRecord,
  parseMarks,
  passesForMade,
  recordTally,
  tallyBoard,
  type BoardEntry,
} from './boardControls';

const TUNE = 'C D E F | G2 E2 | D E F D | C4 |';
const tune = (body = TUNE, key = 'C') => chartFromAbc(body, { key });
const entry = (from: string, level: number, control: BoardEntry['control'] = null, ladder = 'reading'): BoardEntry => ({ chart: tune(), hand: 'RH', ladder, level, adds: 'x', from, control });
const midis = (chart: ReturnType<typeof tune>) => chart.notes.map((n) => n.midi);

describe('the broken controls (core_21.AC35)', () => {
  it('core_21.AC35 a cadence that does not close ends a letter above the home note, spelled in the key', () => {
    const broken = breakCadence(tune('G A B c | d2 B2 | A B c A | G4 |', 'G'), 'RH')!;
    expect(broken.notes.at(-1)!.spelling).toEqual({ step: 'A', alter: 0, octave: 4 });
    const f = breakCadence(tune('E F G A | G2 F2 | E D C D | E4 |', 'F'), 'RH')!;
    // E a letter up in F major is F; B would be flat
    expect(f.notes.at(-1)!.spelling).toEqual({ step: 'F', alter: 0, octave: 4 });
  });

  it('core_21.AC35 a wide leap moves one middle note a tenth away and keeps the rest', () => {
    const before = tune();
    const broken = breakLeap(before, 'RH', new Random('t'))!;
    const moved = midis(broken).map((m, i) => m - midis(before)[i]!);
    expect(moved.filter((d) => d !== 0)).toHaveLength(1);
    expect(Math.abs(moved.find((d) => d !== 0)!)).toBeGreaterThanOrEqual(15);
    const at = moved.findIndex((d) => d !== 0);
    expect(at).toBeGreaterThan(0);
    expect(at).toBeLessThan(midis(before).length - 1);
  });

  it('core_21.AC35 a rhythm that ignores the meter starts every note after the first half a beat late, tied over the bar lines, and still writes', () => {
    const before = tune();
    const broken = breakMeter(before, 'RH')!;
    const onsets = broken.notes.filter((n, i, all) => !(i > 0 && all[i - 1]!.tieNext)).map((n) => n.tick);
    expect(onsets.slice(1).every((t) => t % 480 === 240)).toBe(true);
    expect(broken.notes.some((n) => n.tieNext)).toBe(true);
    expect(broken.notes.reduce((s, n) => s + n.dur, 0)).toBe(before.notes.reduce((s, n) => s + n.dur, 0));
    expect(boardAbc(broken)).toMatch(/-\s*\|/);
  });

  it('core_21.AC35 a tune already tied over is not broken by the meter, and each kind is drawn from the spare pairs', () => {
    expect(breakMeter(tune('C D E F- | F G E2 | D E F D | C4 |'), 'RH')).toBeNull();
    const controls = brokenControls([entry('a', 1), entry('b', 2), entry('c', 3)], 'seed');
    expect(controls.map((c) => c.control)).toEqual(['cadence', 'leap', 'meter']);
    expect(controls.every((c) => c.from.includes('broken'))).toBe(true);
    // a leap is never broken into a pair of the intervals ladder, where leaps are the point
    const intervals = ['a', 'b', 'c', 'd'].map((f, i) => entry(f, i + 1, null, 'intervals'));
    const leap = brokenControls([...intervals, entry('r', 5)], 'seed').find((c) => c.control === 'leap')!;
    expect(leap.ladder).toBe('reading');
  });
});

describe('the found controls (core_21.AC35)', () => {
  it('core_21.AC35 a found phrase stands among made pairs only with their length, meter and key, one line, at their tempo', () => {
    expect(passesForMade(tune())).toBe(true);
    expect(passesForMade(tune(`${TUNE} C4 |`))).toBe(false);
    expect(passesForMade(chartFromAbc(TUNE, { key: 'Eb' }))).toBe(false);
    expect(passesForMade(chartFromAbc('C D E F G E | D E F D E F | C D E F G E | C6 |', { meter: '6/8', length: '1/8' }))).toBe(false);
    expect(passesForMade(tune('[CE] D E F | G2 E2 | D E F D | C4 |'))).toBe(false);
    // held to what a made pair is: home at the end, an answer that is not the question again, no study in runs
    expect(passesForMade(tune('C D E F | G2 E2 | D E F D | E4 |'))).toBe(false);
    expect(passesForMade(tune('C D E F | G2 E2 | C D E F | G2 E2 |'))).toBe(false);
    expect(passesForMade(chartFromAbc('CDCDCDCDCDCDCDCD | EFEFEFEFEFEFEFEF | DEDEDEDEDEDEDEDE | C16 |', { length: '1/16' }))).toBe(false);
    expect(passesForMade(tune('A B c B | A2 E2 | F E D B, | A,4 |', 'Am'))).toBe(true);
    expect(boardAbc(tune())).toMatch(/Q:1\/4=72/);
    expect(boardAbc(tune())).not.toMatch(/^T:/m);
  });

  it('core_21.AC35 a found tune is like a made one only when it passes the tune checks of made pairs', () => {
    expect(tuneLike(tune())).toBe(true);
    expect(tuneLike(tune('C C C C | G2 E2 | D E F D | C4 |'))).toBe(false);
  });

  it('core_21.AC35 found controls come from different numbers, drawn by the seed, shown at the level the label gives', () => {
    const passages = ['a', 'a', 'b', 'c', 'd'].map((piece, i) => ({ piece, bars: [i, i + 3] as [number, number], chart: tune(), hand: 'RH' as const }));
    const found = foundControls(passages, () => ({ ladder: 'reading', level: 7, adds: 'x' }), 'seed');
    expect(found).toHaveLength(3);
    expect(new Set(found.map((f) => f.from.split(' ')[0])).size).toBe(3);
    expect(found.every((f) => f.control === 'found' && f.level === 7)).toBe(true);
    expect(foundControls(passages, () => ({ ladder: 'reading', level: 7, adds: 'x' }), 'seed').map((f) => f.from)).toEqual(found.map((f) => f.from));
  });
});

describe('the board key and its tally (core_21.AC35)', () => {
  const made = [entry('m1', 1, null, 'intervals'), entry('m2', 4), entry('m3', 9)];
  const controls = [entry('f1', 4, 'found'), entry('f2', 6, 'found'), entry('f3', 7, 'found'), entry('k1', 2, 'cadence', 'intervals'), entry('l1', 9, 'leap'), entry('t1', 9, 'meter')];
  const mixed = mixControls(made, controls, ['intervals', 'reading'], 'seed');
  const key = boardKey('b', mixed);

  it('core_21.AC35 orders the controls among the made pairs by ladder and level, and names every tune by its place', () => {
    expect(mixed.map((e) => `${e.ladder} ${e.level}`)).toEqual(['intervals 1', 'intervals 2', 'reading 4', 'reading 4', 'reading 6', 'reading 7', 'reading 9', 'reading 9', 'reading 9']);
    expect(key.pairs.map((p) => p.id)).toEqual(['p01', 'p02', 'p03', 'p04', 'p05', 'p06', 'p07', 'p08', 'p09']);
    expect(parseBoardKey(JSON.parse(JSON.stringify(key)))).toEqual(key);
  });

  it('core_21.AC35 reads a reviewer reply and the page picks, and counts a board only when every control is right', () => {
    const id = (from: string) => key.pairs.find((p) => p.from === from)!.id;
    const reply = [`BOARD b: 2/1/0`, `${id('m1')}: FINE, a tune`, `- ${id('m2')} — WEAK bar 2 stands still`, `${id('m3')} FINE`, `${id('f1')}: WEAK dull`, `${id('f2')}: FINE`, `${id('f3')}: FINE`, `${id('k1')}: REFUSE ends away`, `${id('l1')}: FINE`, `${id('t1')}: REFUSE`].join('\n');
    const marks = parseMarks(reply);
    expect(marks.get(id('m2'))).toBe('weak');
    const tally = tallyBoard(key, marks);
    expect(tally).toMatchObject({ right: 5, controls: 6, counts: false, fine: 2, weak: 1, refused: 0 });
    expect(tally.wrong).toEqual([{ id: id('l1'), control: 'leap', mark: 'fine' }]);
    const picks = JSON.stringify({ board: 'b', picks: key.pairs.map((p) => ({ id: p.id, pick: p.control && p.control !== 'found' ? 'refuse' : 'fine' })) });
    expect(tallyBoard(key, parseMarks(picks))).toMatchObject({ right: 6, counts: true, fine: 3 });
    // a board short of a control never counts, all its controls right or not
    const short = { ...key, pairs: key.pairs.filter((p) => p.control !== 'meter') };
    expect(tallyBoard(short, parseMarks(picks))).toMatchObject({ right: 5, controls: 5, counts: false });
  });

  it('core_21.AC35 keeps the hit rate across boards, a board marked again replacing its line', () => {
    const empty = parseBoardRecord({ schemaVersion: 1, boards: [] });
    const once = recordTally(empty, tallyBoard(key, new Map()), 'agent');
    const again = recordTally(once, tallyBoard(key, parseMarks(key.pairs.map((p) => `${p.id}: ${p.control && p.control !== 'found' ? 'REFUSE' : 'FINE'}`).join('\n'))), 'agent');
    expect(again.boards).toHaveLength(1);
    expect(hitRate(again, 'agent')).toEqual({ right: 6, controls: 6, boards: 1, counted: 1 });
    expect(hitRate(recordTally(again, tallyBoard({ ...key, board: 'c' }, new Map()), 'agent'), 'agent')).toEqual({ right: 6, controls: 12, boards: 2, counted: 1 });
    expect(() => parseBoardRecord({ schemaVersion: 2, boards: [] })).toThrow();
  });
});
