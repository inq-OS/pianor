// Covers ft_1_68.AC10 (the bars mixed up: what may be mixed, how it lies, and what a wrong key says).
import { describe, expect, it } from 'vitest';
import { chartFromAbc } from '../../../tests/helpers/charts';
import { chartSchema, type Chart } from '../chart';
import { isSign, type MixStep } from './mendProgress';
import { mendSteps } from './mendQuest';
import { liesNow, mixCount, mixedChart, mixRound, partHeardMs, partOf, partPlayed, type MixRound } from './mixQuest';

const four = chartFromAbc('C2 G2 | A2 E2 | F2 D2 | G4 |]');
const seeds = Array.from({ length: 60 }, (_, i) => `s${i}`);
const rounds = (chart: Chart, step: MixStep): MixRound[] => seeds.flatMap((seed) => mixRound(chart, step, seed) ?? []);
/** The keys as they stand on the staff, bar by bar. */
const page = (chart: Chart) => chart.bars.map((_, bar) => chart.notes.filter((n) => n.bar === bar).sort((a, b) => a.tick - b.tick).map((n) => n.midi));
const note = (r: MixRound, part: number, k = 0) => r.written.notes.findIndex((n, i) => partOf(r, i) === part && r.written.notes.filter((o, j) => partOf(r, j) === part && o.tick < n.tick).length === k);

describe('a round of the mixed-up bars (ft_1_68 rule 6)', () => {
  it('ft_1_68.AC10 sounds four bars as written and lays every one of them somewhere else', () => {
    const lain = new Set<string>();
    for (const r of rounds(four, 'order')) {
      expect(page(r.written)).toEqual([[60, 67], [69, 64], [65, 62], [67]]);
      expect([...r.lies].sort()).toEqual([0, 1, 2, 3]);
      expect(r.lies.every((part, place) => part !== place)).toBe(true);
      expect(page(mixedChart(r.written, r.parts, r.lies))).toEqual(r.lies.map((part) => page(r.written)[part]));
      lain.add(r.lies.join());
    }
    // all nine orders in which nothing is in its place
    expect(lain.size).toBe(9);
  });

  it('ft_1_68.AC10 each part played moves to its place, the others keep the order they lay in, and the last leaves the page as written', () => {
    const round = { ...mixRound(four, 'order', 's')!, lies: [2, 3, 1, 0] };
    expect([0, 1, 2, 3].map((placed) => liesNow(round, placed))).toEqual([[2, 3, 1, 0], [0, 2, 3, 1], [0, 1, 2, 3], [0, 1, 2, 3]]);
    expect(mixedChart(round.written, round.parts, liesNow(round, 4))).toEqual(round.written);
  });

  it('ft_1_68.AC10 every note keeps its index, so the judge and the staff agree, and the page is a sound chart', () => {
    const chart = chartFromAbc('(C2 G2 | A2) (E G) | z2 D2 | (3G2A2B2 |]');
    const { written, parts } = mixRound(chart, 'order', 's')!, mixed = mixedChart(written, parts, [2, 0, 3, 1]);
    expect(mixed.notes.map((n) => n.midi)).toEqual(written.notes.map((n) => n.midi));
    expect(chartSchema.safeParse({ ...mixed, notes: [...mixed.notes].sort((a, b) => a.tick - b.tick) }).success).toBe(true);
    // a slur into the next bar would point the way; one inside its bar moves with it
    expect([written.slurs?.length, mixed.slurs?.length]).toEqual([2, 1]);
    expect(mixed.tuplets).toHaveLength(1);
  });

  it('core_09.AC88 a word goes along with the bar it stands in, also on its first beat', () => {
    const { written, parts } = mixRound(chartFromAbc('"^dolce"C2 G2 | "^cantabile"A2 "^simile"E2 | F2 D2 | G4 |]'), 'order', 's')!;
    const bar = 1920, said = mixedChart(written, parts, [2, 0, 3, 1]).directions!.map((d) => [d.text, d.startTick]);
    expect(said).toEqual([['dolce', bar], ['cantabile', 3 * bar], ['simile', 3 * bar + 960]]);
  });

  it.each([
    ['two bars are the same', 'C2 G2 | A2 E2 | C2 G2 | G4 |]'],
    ['two bars have the same keys in another rhythm', 'C2 G2 | A2 E2 | C3 G | G4 |]'],
    ['one bar goes on where another ends', 'C2 G2 | A2 E2 | F2 D2 | C4 |]'],
    ['a note is tied into the next bar', 'C2 G2- | G2 E2 | F2 D2 | G4 |]'],
    ['a bar has nothing to play', 'C2 G2 | A2 E2 | z4 | G4 |]'],
    ['all but one bar are one long note', 'C4 | D4 | E4 | F2 G2 |]'],
    ['a bar only repeats a key after a rest', 'C2 G2 | A2 E2 | F2 D2 | z E E E |]'],
    ['a bar is a run no ear can order', 'C2 G2 | A2 E2 | C/8D/8E/8F/8G/8A/8B/8c/8 G3 | F2 D2 |]'],
    ['a bar begins with a chord', 'C2 G2 | [CE]2 E2 | F2 D2 | G4 |]'],
    ['the key changes on the way', 'C2 G2 | A2 E2 |\nK:G\nF2 D2 | G4 |]'],
  ])('ft_1_68.AC10 leaves four bars whole when %s', (_, abc) => {
    expect(mixCount(chartFromAbc(abc), 'order')).toBe(0);
  });

  it('ft_1_68.AC10 the last step mixes the halves of two bars that follow each other and leaves the other two standing', () => {
    for (const r of rounds(chartFromAbc('C2 G G | A A E2 | F2 D2 | G4 |]'), 'halves')) {
      expect(r.parts).toHaveLength(4);
      const mixed = page(mixedChart(r.written, r.parts, r.lies)), first = r.written.bars.findIndex((b) => b.startTick === r.parts[0]!.from);
      mixed.forEach((bar, i) => { if (i < first || i > first + 1) expect(bar).toEqual(page(r.written)[i]); });
      expect(mixed.slice(first, first + 2).flat()).toEqual(r.lies.flatMap((part) => r.written.notes.filter((_, i) => partOf(r, i) === part).map((n) => n.midi)));
    }
    // a half held over the middle, one alike, or one out of the key
    for (const abc of ['C4 | A4 | F4 | G4 |]', 'C2 G2 | C2 G2 | C2 G2 | C2 G2 |]', 'C2 ^F2 | A2 ^C2 | F2 ^D2 | G2 ^G2 |]']) expect(mixCount(chartFromAbc(abc), 'halves')).toBe(0);
  });

  it('ft_1_68.AC10 a bar of three beats has no halves, and a piece with no four bars to mix has none either', () => {
    // each half with notes of its own: only the odd number of beats leaves them out
    expect(mixCount(chartFromAbc('C C/ E/ E | F F/ G/ G | A A/ B/ B | D3 |]', { meter: '3/4' }), 'halves')).toBe(0);
    const halves = 'C C E E | F F G G | A A B B | D4 |]';
    expect(mixCount(chartFromAbc(halves), 'halves')).toBeGreaterThan(0);
    // the first bar twice: no four bars that differ
    expect(mixCount(chartFromAbc('C C E E | F F G G | C C E E | F F G G |]'), 'halves')).toBe(0);
  });

  it('ft_1_68.AC10 the keys count once the first part was heard', () => {
    const r = mixRound(four, 'order', 's')!;
    expect(partHeardMs(r, 0)).toBe(3000); // four beats at 80
    expect(partHeardMs(mixRound(chartFromAbc('C2 G G | A A E2 | F2 D2 | G4 |]'), 'halves', 's')!, 0) % 1500).toBe(0);
  });

  it('is the same for the same seed, and takes another phrase than the round before while there is one', () => {
    const chart = chartFromAbc('C2 G2 | A2 E2 | F2 D2 | G4 | E2 C2 |]');
    let last = mixRound(chart, 'order', 'a')!.gap;
    for (const seed of seeds) {
      const round = mixRound(chart, 'order', seed, last)!;
      expect(round.gap).not.toBe(last);
      expect(mixRound(chart, 'order', seed, last)).toEqual(round);
      last = round.gap;
    }
    expect(mixRound(four, 'order', 'b', mixRound(four, 'order', 'a')!.gap)).not.toBeNull();
  });
});

describe('what a wrong key says (ft_1_68 rule 6)', () => {
  // bars 1 and 3 begin alike
  const r = { ...mixRound(chartFromAbc('C2 G2 | A2 E2 | C2 D2 | G4 |]'), 'order', 's')! };

  it('ft_1_68.AC10 the first key of a later bar is that bar played too soon; any other key is a slip', () => {
    expect(partPlayed(r, 0, note(r, 0), 69)).toBe(1);
    expect(partPlayed(r, 0, note(r, 0), 67)).toBe(3);
    expect(partPlayed(r, 0, note(r, 0), 61)).toBeNull();
    // a bar that was played already is not played too soon
    expect(partPlayed(r, 2, note(r, 2), 69)).toBeNull();
  });

  it('ft_1_68.AC10 two bars that begin alike are told apart where they part', () => {
    expect(partPlayed(r, 0, note(r, 0, 1), 62)).toBe(2);
    expect(partPlayed(r, 0, note(r, 0, 1), 64)).toBeNull();
  });
});

it('ft_1_68.AC9 the mixed bars are steps of the Mend quest between those of the fallen notes, where the piece has a phrase to mix', () => {
  expect(mendSteps(chartFromAbc('C2 G2 | A2 E G | F2 A2 | G4 | C2 G E | A F E2 | D2 G2 | C4 |]')).filter((s) => !isSign(s))).toEqual(['far', 'near', 'follow', 'heard', 'order', 'two', 'halves', 'bar']);
  expect(mendSteps(chartFromAbc('C2 G2 | C2 G2 | C2 G2 | C2 G2 |]'))).not.toContain('order');
});
