// Covers core_09.AC116: a printed bar cut in two by a repeat sign, and a pick-up in one part only.
import { describe, expect, it } from 'vitest';
import { chartFromAbc } from '../../../tests/helpers/charts';
import { hasBacking } from '../backing/songBacking';
import { findThings } from '../concepts';
import { chartToAbc } from '../import/toAbc';
import { parseAbc } from '../piece/abc';
import { barLeads, barsNumbered, misfitBars, partedBars, printedNumbers } from './shortBars';
import { unrollRepeats } from './repeats';

const chart = (abc: string) => chartFromAbc(abc, { meter: '3/4', length: '1/4' });
const beats = (abc: string) => chart(abc).bars.map((b) => (b.endTick - b.startTick) / 480);
const heard = (abc: string) => unrollRepeats(chart(abc)).chart.notes.map((n) => n.spelling.step).join('');
const errors = (abc: string) => parseAbc(`X:1\nT:x\nM:3/4\nL:1/4\nQ:1/4=60\nK:C\n${abc}\n`).diagnostics.filter((d) => d.severity === 'error').map((d) => d.message);

const MINUET = '|: G | C3 | D2 :|: A | E3 | F2 :|';
const LATE = '|: C3 | D3 :|: A | E3 | F2 :|';
const EARLY = '|: G | C3 | D2 :|: A3 | E3 :|';

describe('core_09.AC116 a printed bar cut in two by a repeat sign', () => {
  it('is two short bars, the second played as the last beats of the bar', () => {
    expect(beats(MINUET)).toEqual([1, 3, 2, 1, 3, 2]);
    expect(barLeads(chart(MINUET)).map((l) => l / 480)).toEqual([2, 0, 0, 2, 0, 0]);
    expect(heard(MINUET)).toBe('GCDGCDAEFAEF');
  });

  it('has one number, and the bars after it are numbered as in the print', () => {
    expect(printedNumbers(chart(MINUET))).toEqual([0, 1, 2, 2, 3, 4]);
    expect(barsNumbered([0, 1, 2, 2, 3, 4], 1, 2)).toEqual({ first: 1, last: 2 });
    expect(barsNumbered([0, 1, 2, 2, 3, 4], 3, 4)).toEqual({ first: 3, last: 5 });
    expect(barsNumbered([0, 1, 2, 2, 3, 4], 0, 4)).toEqual({ first: 0, last: 5 });
    expect(barsNumbered([0, 1, 2], 1, 3)).toBeUndefined();
  });

  it('may have a pick-up in the second part only, or in the first only', () => {
    expect([beats(LATE), printedNumbers(chart(LATE)), heard(LATE)]).toEqual([[3, 3, 1, 3, 2], [1, 2, 2, 3, 4], 'CDCDAEFAEF']);
    expect([beats(EARLY), printedNumbers(chart(EARLY)), heard(EARLY)]).toEqual([[1, 3, 2, 3, 3], [0, 1, 2, 3, 4], 'GCDGCDAEAE']);
  });

  it('may end both endings of a repeat before the next part\'s pick-up, and stand at a Fine with no repeat', () => {
    expect(beats('|: G | C3 |1 D2 :|2 E2 |: A | E3 | F2 :|')).toEqual([1, 3, 2, 2, 1, 3, 2]);
    expect(printedNumbers(chart('|: G | C3 |1 D2 :|2 E2 |: A | E3 | F2 :|'))).toEqual([0, 1, 2, 3, 3, 4, 5]);
    expect(beats('G | C3 | D2 !fine! | A | E3 | F2 !D.C.alfine! |]')).toEqual([1, 3, 2, 1, 3, 2]);
  });

  it('refuses a short bar that makes no whole one, with its place', () => {
    expect(errors('G | C3 | D2 | E | F3 | A2 |]')).toEqual([expect.stringMatching(/^bar 2 has 2 beats/), expect.stringMatching(/^bar 3 has 1 beat/)]);
    expect(errors('|: C3 | D2 :|: E3 | F3 :|')).toEqual([expect.stringMatching(/^bar 2 has 2 beats/)]);
    expect(errors('|: C3 | D3 :|: A | E3 | F3 :|')).toEqual([expect.stringMatching(/bar \d has 1 beat/)]);
    // half a beat would be left over between the parts
    expect(errors('|: C3 | D3 :|: A/ | E3 | F2 G/ :|').join()).toMatch(/^bar \d has 0.5 beats/);
  });

  it('is written back as it was read', () => {
    for (const abc of [MINUET, LATE, EARLY, '|: G | C3 |1 D2 :|2 E2 |: A | E3 | F2 :|', 'G | C3 | D2 !fine! | A | E3 | F2 !D.C.alfine! |]']) {
      const from = chart(abc), made = chartToAbc(from);
      if (!made.ok) throw new Error(made.reason);
      expect(made.warnings).toEqual([]);
      const again = parseAbc(made.abc), voice = again.voices.find((v) => v.items.length > 0)!;
      expect(again.diagnostics).toEqual([]);
      expect(voice.barLengths).toEqual(from.bars.map((b) => b.endTick - b.startTick));
      expect(voice.repeats).toEqual(from.repeats ?? []);
    }
  });

  it('takes a pick-up that stands before the repeat it belongs to', () => {
    expect(beats('G |: C3 | D3 |1 E3 :|2 F2 || A | E3 | F3 |]')).toEqual([1, 3, 3, 3, 2, 1, 3, 3]);
  });

  it('has no backing track, whose round is whole bars', () => {
    expect([MINUET, LATE, EARLY].map((abc) => hasBacking(chart(abc)))).toEqual([false, false, false]);
    expect(hasBacking(chart('G | C3 | D3 | F2 |]'))).toBe(true);
  });

  it('counts an off-beat pick-up of the second part back from the bar line, so its notes are no syncopation', () => {
    const things = findThings(chart('|: G/ A | C3 | D3/2 :|: A/ B | E3 | F3/2 :|'), 'values').map((f) => f.thing);
    expect(things).toContain('note eighth');
    expect(things).not.toContain('syncopation');
  });

  it('finds nothing wrong with a piece whose pick-up and last bar make one', () => {
    expect(misfitBars(partedBars(chart('G/ | C3 | D3 :| E3 | F5/2 |]')))).toEqual([]);
  });

  it('takes a whole last bar that a D.S. leads back to the bar after the pick-up, when the Fine leaves the pick-up its beat', () => {
    const DAL_SEGNO = 'G | !segno! C3 | D2 !fine! A | E3 | F3 !D.S.alfine! |';
    expect(errors(DAL_SEGNO)).toEqual([]);
    expect(heard(DAL_SEGNO)).toBe('GCDAEFCD');
    expect(errors('G | !segno! C3 | D3 !fine! | E3 | F3 !D.S.alfine! |')).not.toEqual([]);
  });

  it('takes the D.S. of a two-hand piece whose signs only the right hand writes', () => {
    const { diagnostics } = parseAbc('X:1\nT:x\nM:3/4\nL:1/4\nQ:1/4=60\nK:C\nV:RH\nG | !segno! C3 | D2 !fine! A | E3 | F3 !D.S.alfine! |\nV:LH clef=bass\nz | C,3 | D,2 z | E,3 | F,3 |\n');
    expect(diagnostics.filter((d) => d.severity === 'error')).toEqual([]);
  });

  it('cuts a bar at a segno inside it, on the same line of text or the next', () => {
    for (const gap of [' ', '\n']) {
      const INTRO = `C3 | D2 |${gap}!segno! G | E3 | F2 !fine! | A | B3 | c2 !D.S.alfine! |`;
      expect(errors(INTRO)).toEqual([]);
      expect(beats(INTRO)).toEqual([3, 2, 1, 3, 2, 1, 3, 2]);
      expect(printedNumbers(chart(INTRO))).toEqual([1, 2, 2, 3, 4, 4, 5, 6]);
      expect(heard(INTRO)).toBe('CDGEFABCGEF');
    }
  });

  it('refuses a whole last bar that goes back into a pick-up, in the second part as in the first', () => {
    for (const abc of ['|: G | C3 | D3 :|', '|: G | C3 | D2 :|: A | E3 | F3 :|']) expect(errors(abc).length, abc).toBeGreaterThan(0);
  });
});
