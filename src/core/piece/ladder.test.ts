// Covers ft_1_50.AC1, ft_1_50.AC2.
import { describe, expect, it } from 'vitest';
import ladderJson from '../../../content/challenge/ladder.json';
import { compilePiece } from './compile';
import { difficultyOf } from './difficulty';
import { fitsRung, parseLadder, placeOnLadder, skillsOf, type Ladder } from './ladder';

const ladder = parseLadder(ladderJson);

/** A chart from one line of music per hand, in C, quarters as the unit. */
function chartOf(rh: string, lh?: string) {
  const body = lh === undefined ? rh : `V:RH clef=treble\nV:LH clef=bass\nV:RH\n${rh}\nV:LH\n${lh}`;
  const abc = `X:1\nT:t\nM:4/4\nL:1/4\nQ:1/4=66\nK:C\n${body}\n`;
  const meta = JSON.stringify({ id: 't', title: 't', level: 5, status: 'draft', hands: lh === undefined ? ['RH'] : ['RH', 'LH'], phrases: [{ name: 'a', bars: [1, 4] }], source: 'synthetic', license: 'CC0-1.0', styles: ['original'], tags: [], generator: { kind: 'manual' } });
  const compiled = compilePiece({ abc, meta });
  if (!compiled.chart) throw new Error(compiled.diagnostics.map((d) => d.message).join('; '));
  return compiled.chart;
}

const steps = 'C D E F | E D C2 | D E F E | D2 C2 |]';
const skipping = 'C E D F | E C D2 | C/ D/ E G E | D2 C2 |]';
const held = 'C,4 | C,4 | G,4 | C,4 |]';
const moving = 'C, G, E, G, | C, G, E, G, | D, G, F, G, | C,4 |]';

const skills = (rh: string, lh?: string) => skillsOf(chartOf(rh, lh), difficultyOf(chartOf(rh, lh)));

const fit = (rung: number, rh: string, lh?: string) => {
  const chart = chartOf(rh, lh);
  return fitsRung(chart, difficultyOf(chart), ladder, rung);
};

describe('the ladder file (ft_1_50.AC1)', () => {
  const bad = (change: (l: Ladder) => void) => {
    const copy = structuredClone(ladderJson) as unknown as Ladder;
    change(copy);
    return () => parseLadder(copy);
  };

  it('loads five rungs that rise with gaps between them', () => {
    expect(ladder.rungs.map((r) => r.rung)).toEqual([1, 2, 3, 4, 5]);
  });

  it('is refused when two bands touch, overlap or do not rise', () => {
    expect(bad((l) => (l.rungs[1]!.min = l.rungs[0]!.max))).toThrow(/rung 2/);
    expect(bad((l) => (l.rungs[2]!.max = l.rungs[2]!.min))).toThrow(/rung 3/);
    expect(bad((l) => l.rungs.reverse())).toThrow(/rung/);
  });
});

describe('fitsRung (ft_1_50.AC2)', () => {
  it('reads the skills a piece asks for', () => {
    expect([...skills(steps)]).toEqual([]);
    expect(skills(skipping)).toEqual(new Set(['skips', 'eighths']));
    expect(skills(steps, held)).toEqual(new Set(['skips', 'handsTogether'])); // the left hand's C to G is a jump
    expect(skills(steps, moving)).toContain('movingHands');
  });

  it('hands that only take turns inside a bar do not move together', () => {
    const found = skills('C D z2 | E D z2 | D E z2 | C2 z2 |]', 'z2 C, D, | z2 E, D, | z2 D, E, | z2 C,2 |]');
    expect(found).not.toContain('movingHands');
    expect(found).not.toContain('independentHands');
  });

  it('a one-hand stepwise line fits rung 1', () => {
    expect(fit(1, steps)).toEqual({ fits: true });
  });

  it('refuses a score outside the band, saying which side', () => {
    expect(fit(3, steps)).toMatchObject({ fits: false, side: 'below' });
    expect(fit(1, steps, moving)).toMatchObject({ fits: false, side: 'above' });
  });

  it('refuses a missing new skill and a higher rung\'s skill, naming it', () => {
    const wide = { ...ladder, rungs: ladder.rungs.map((r) => ({ ...r, min: r.rung * 100 - 100, max: r.rung * 100 - 50 })) };
    const at = (rung: number, rh: string, lh?: string) => {
      const chart = chartOf(rh, lh);
      const d = difficultyOf(chart);
      const r = wide.rungs[rung - 1]!;
      const only = { ...wide, rungs: wide.rungs.map((x) => (x === r ? { ...x, min: 0, max: 99 } : x)) };
      return fitsRung(chart, d, only, rung);
    };
    expect(at(2, steps)).toMatchObject({ fits: false, why: [expect.stringContaining('new skill')] });
    expect(at(1, skipping)).toMatchObject({ fits: false, why: expect.arrayContaining([expect.stringContaining('skips')]) });
  });

  it('refuses a bar over the top and too few bars near the floor', () => {
    const chart = chartOf(steps);
    const d = difficultyOf(chart);
    const one = (min: number, max: number) => ({ ...ladder, rungs: [{ rung: 1, min, max, introduces: [], needs: [] }] });
    const spike = { ...d, score: 2, bars: d.bars.map((b, i) => ({ ...b, score: i === 0 ? 9 : 2 })) };
    expect(fitsRung(chart, spike, one(1, 3), 1)).toMatchObject({ fits: false, why: [expect.stringContaining('bar 1')] });
    const thin = { ...d, score: 10, bars: d.bars.map((b, i) => ({ ...b, score: i === 0 ? 10 : 1 })) };
    expect(fitsRung(chart, thin, one(8, 12), 1)).toMatchObject({ fits: false, why: [expect.stringContaining('half')] });
  });

  it('places a piece on its rung, or says between which it falls', () => {
    const on = chartOf(steps);
    expect(placeOnLadder(on, difficultyOf(on), ladder)).toBe('rung 1');
    const d = { ...difficultyOf(on), score: 3.5 };
    expect(placeOnLadder(on, d, ladder)).toBe('between rungs 1 and 2');
  });
});
