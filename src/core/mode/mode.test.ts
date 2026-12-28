// Covers ft_1_76.AC1 to AC5: the round in both colours, what each step leaves out and tells, what a wrong key missed, and the count.
import { describe, expect, it } from 'vitest';
import type { Chart } from '../chart';
import type { Spelling } from '../chart/pitch';
import { compilePiece } from '../piece/compile';
import { melodyIn } from '../transpose';
import { MODE_COLOURS } from '../variation';
import { colourFor, colourName, MODE_STEP_IDS, MODE_STEPS, modeCounts, modeMiss, modePage, modeRound, modeRounds, nextModeRound, type ModeRound, type ModeStep, type ModeStepId } from './index';

const WHOLE = { from: 0, to: 3 };
const { major, minor } = MODE_COLOURS;
const step = (id: ModeStepId): ModeStep => MODE_STEPS.find((s) => s.id === id)!;

function tune(abc: string, key = 'C', id = 't'): Chart {
  const meta = JSON.stringify({ id, title: 'T', level: 7, status: 'draft', hands: abc.includes('V:LH') ? ['RH', 'LH'] : ['RH'], phrases: [], source: 'test', license: 'CC0-1.0', generator: { kind: 'manual' } });
  const r = compilePiece({ abc: `X:1\nT:T\nM:4/4\nL:1/4\nK:${key}\n${abc}`, meta });
  if (!r.chart) throw new Error(JSON.stringify(r.diagnostics));
  return r.chart;
}
const name = (s: Spelling) => `${s.step}${['b', '', '#'][s.alter + 1]}`;
const names = (chart: Chart) => melodyIn(chart).map((n) => name(n.spelling)).join(' ');
const asked = (r: ModeRound) => r.asked.map((i) => name(r.turned.notes[i]!.spelling)).join(' ');
const round = (chart: Chart, id: ModeStepId, to: number = minor): ModeRound => {
  const made = modeRounds(chart, WHOLE, step(id), to, 's')[0];
  if (!made) throw new Error(`no round of ${id}`);
  return made;
};

const thirds = tune('C C C D | E2 D2 | C E D D | C4 |]');
const sixths = tune('C E G A | G2 E2 | A G E D | C4 |]');
const sevenths = tune('C E G A | G2 E2 | D C B, D | C4 |]');

describe('a tune in both colours (ft_1_76 rules 1 to 3)', () => {
  it('ft_1_76.AC1 company takes the bright tune to minor, cheering up the grey one to major, on one home note and with the same steps', () => {
    const grey = round(thirds, 'note', minor), bright = round(thirds, 'note', major);
    expect([names(grey.written), names(grey.turned)]).toEqual(['C C C D E D C E D D C', 'C C C D Eb D C Eb D D C']);
    expect([names(bright.written), names(bright.turned)]).toEqual([names(grey.turned), names(grey.written)]);
    expect([asked(grey), asked(bright)]).toEqual(['Eb', 'E']);
    expect([colourName(grey, 'written', 'B'), colourName(grey, 'turned', 'B'), colourName(bright, 'written', 'B'), colourName(bright, 'turned', 'B')]).toEqual(['C', 'Cm', 'Cm', 'C']);
  });

  it('ft_1_76.AC1 a tune written in minor serves both ways too', () => {
    const own = tune('A B c d | e ^G A2 | c4 | A4 |]', 'Am');
    expect(names(round(own, 'seventh', major).turned)).toBe('A B C# D E G# A C# A');
    expect(names(round(own, 'seventh', minor).turned)).toBe(names(own));
  });

  it('ft_1_76.AC2 the first steps change the third alone and keep the signature: one changed note missing, then each, then all but the first note', () => {
    expect(round(thirds, 'note').asked).toHaveLength(1);
    expect(asked(round(thirds, 'thirds'))).toBe('Eb Eb');
    expect(asked(round(thirds, 'line'))).toBe('C C D Eb D C Eb D D C');
    for (const id of ['note', 'thirds', 'line', 'ear', 'same'] as const) {
      expect([round(thirds, id).written.keyMap, round(thirds, id).turned.keyMap]).toEqual([thirds.keyMap, thirds.keyMap]);
      expect(modeRounds(sixths, WHOLE, step(id), minor, 's')).toEqual([]);
    }
  });

  it('ft_1_76.AC2 the later steps lower the sixth, keep the seventh that leads home, and stand under the minor\'s own signature', () => {
    const six = round(sixths, 'sixth'), seven = round(sevenths, 'seventh');
    expect(names(six.turned)).toBe('C Eb G Ab G Eb Ab G Eb D C');
    expect(names(seven.turned)).toBe('C Eb G Ab G Eb D C B D C');
    expect(six.turned.keyMap[0]).toMatchObject({ fifths: -3, mode: 'minor' });
    expect(modeRounds(thirds, WHOLE, step('sixth'), minor, 's')).toEqual([]);
    expect(modeRounds(sixths, WHOLE, step('seventh'), minor, 's')).toEqual([]);
  });

  it('ft_1_76.AC2 minor on white keys stands on A, wherever the tune was written', () => {
    const white = round(sixths, 'white');
    expect(names(white.turned)).toBe('A C E F E C F E C B A');
    expect(white.turned.keyMap[0]).toMatchObject({ fifths: 0, mode: 'minor' });
    expect(names(white.written)).toBe('A C# E F# E C# F# E C# B A');
  });

  it('ft_1_76.AC2 both hands turn at the step of both hands, and a tune for one hand gives none', () => {
    const two = tune('V:RH clef=treble\nV:LH clef=bass\nV:RH\nC E G A | G2 E2 | A G E D | C4 |]\nV:LH\nC,4 | C,2 G,2 | F,2 G,2 | C,4 |]');
    const both = round(two, 'hands');
    expect(new Set(both.asked.map((i) => both.turned.notes[i]!.track)).size).toBe(2);
    expect(modeRounds(sixths, WHOLE, step('hands'), minor, 's')).toEqual([]);
  });

  it('ft_1_76.AC2 the student plays the same back from one line, else reads both', () => {
    const same = round(thirds, 'same');
    expect(modePage(same, step('same'))).toEqual({ chart: same.turned, asked: same.asked, movedFrom: 0 });
    const page = modePage(round(thirds, 'thirds'), step('thirds'));
    expect([page.chart.bars.length, page.movedFrom, page.asked.length]).toEqual([8, thirds.notes.length, 2]);
  });

  it('ft_1_76.AC2 off the page every note is asked, the first too', () => {
    const off = round(sixths, 'page');
    expect(off.asked).toEqual(off.turned.notes.map((_, i) => i));
  });

  it('ft_1_76.AC8 the last steps change one note of a tune into the old mode beside the plain one, each line under its own signature', () => {
    const mix = round(tune('E G A B | c B G F | E D C2 | C4 |]'), 'lowSeventh', MODE_COLOURS.mixolydian);
    expect([names(mix.turned), mix.turned.keyMap[0]!.fifths, mix.written.keyMap[0]!.fifths]).toEqual(['E G A Bb C Bb G F E D C C', -1, 0]);
    expect([colourName(mix, 'written', 'B'), colourName(mix, 'turned', 'B')]).toEqual(['C', 'C mix']);
    const folk = tune('A c e f | e d c2 | B c A2 | A4 |]', 'Am'), dor = round(folk, 'highSixth', MODE_COLOURS.dorian), back = round(folk, 'highSixth', minor);
    expect([names(dor.turned), names(back.turned)]).toEqual(['A C E F# E D C B C A A', names(folk)]);
    expect([colourName(back, 'written', 'B'), colourName(back, 'turned', 'B')]).toEqual(['A dor', 'Am']);
    expect(modeRounds(sixths, WHOLE, step('lowSeventh'), MODE_COLOURS.mixolydian, 's')).toEqual([]);
    expect(modeRounds(tune('A c e f | e ^G A2 | c4 | A4 |]', 'Am'), WHOLE, step('highSixth'), MODE_COLOURS.dorian, 's')).toEqual([]);
  });

  it('ft_1_76.AC8 a colour a step has not is served by the nearer of its two', () => {
    expect([colourFor(step('line'), minor), colourFor(step('line'), major)]).toEqual([minor, major]);
    expect([colourFor(step('lowSeventh'), minor), colourFor(step('highSixth'), major)]).toEqual([MODE_COLOURS.mixolydian, MODE_COLOURS.dorian]);
  });

  it('ft_1_76.AC2 the steps stand in the order they are saved', () => {
    expect(MODE_STEPS.map((s) => s.id)).toEqual([...MODE_STEP_IDS]);
  });
});

describe('what a wrong key missed, and the count (ft_1_76 rules 5 and 6)', () => {
  it('ft_1_76.AC3 the letter in the wrong colour shows the note\'s sign, any other key the way and how far', () => {
    const grey = round(thirds, 'thirds'), i = grey.asked[0]!;
    expect(modeMiss(grey, i, 63)).toBeNull();
    expect(modeMiss(grey, i, 64)).toEqual({ miss: 'sign', alter: -1 });
    expect(modeMiss(grey, i, 62)).toEqual({ miss: 'away', up: true, letters: 1 });
    expect(modeMiss(grey, i, 67)).toEqual({ miss: 'away', up: false, letters: 2 });
    expect(modeMiss(grey, i, 65)).toEqual({ miss: 'away', up: false, letters: 1 });
    const kept = round(sevenths, 'seventh'), b = kept.asked.find((n) => kept.turned.notes[n]!.spelling.step === 'B')!;
    expect(modeMiss(kept, b, 58)).toEqual({ miss: 'sign', alter: 0 });
    const bright = round(thirds, 'thirds', major);
    expect(modeMiss(bright, i, 63)).toEqual({ miss: 'sign', alter: 0 });
    expect(modeMiss(bright, i, 65)).toEqual({ miss: 'away', up: false, letters: 1 });
  });

  it('ft_1_76.AC4 a round counts with every changed note right at the first key and nine in ten of the others', () => {
    const line = { changed: [4, 7], asked: Array.from({ length: 12 }, (_, i) => i + 1) };
    expect(modeCounts(line, new Set())).toBe(true);
    expect(modeCounts(line, new Set([1]))).toBe(true);
    expect(modeCounts(line, new Set([1, 2]))).toBe(false);
    expect(modeCounts(line, new Set([4]))).toBe(false);
    expect(modeCounts({ changed: [4, 7], asked: [4, 7] }, new Set())).toBe(true);
  });
});

describe('which tune comes (ft_1_76 rule 4)', () => {
  it('ft_1_76.AC5 the same seed gives the same round; the piece in hand is left out, and none comes where no tune serves', () => {
    const tunes = [{ chart: thirds, learned: true, level: 1 }], who = { level: 1, inHand: null, last: undefined };
    const one = () => nextModeRound(tunes, who, step('line'), minor, 'seed');
    expect(one()).toEqual(one());
    expect(one()?.piece).toBe('t');
    expect(nextModeRound(tunes, { ...who, inHand: 't' }, step('line'), minor, 'seed')).toBeNull();
    expect(nextModeRound(tunes, who, step('sixth'), minor, 'seed')).toBeNull();
    expect(modeRound(thirds, [], step('line'), minor, 'seed')).toBeNull();
  });
});
