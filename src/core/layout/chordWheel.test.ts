import { describe, expect, it } from 'vitest';
import { circleHit, circleLayout, onHub } from './circleOfFifths';
import { chordCellName, chordCellPlaces, chordOnWheel, chordWindow } from './chordWheel';

const cells = (fifths: number, mode: 'major' | 'minor') =>
  chordWindow({ fifths, mode }).map((cell) => `${cell.numeral}@${cell.step}${cell.ring === 'major' ? 'M' : 'm'}`);

describe('chordWindow (ft_1_43.AC1)', () => {
  it('lays the chords of C major on the circle: IV I V outside, ii vi iii inside, vii° one step further', () => {
    expect(cells(0, 'major')).toEqual(['I@0M', 'ii@11m', 'iii@1m', 'IV@11M', 'V@1M', 'vi@0m', 'vii°@2m']);
  });

  it('turns with the key: the same window round D major and round G flat major', () => {
    expect(cells(2, 'major')).toEqual(['I@2M', 'ii@1m', 'iii@3m', 'IV@1M', 'V@3M', 'vi@2m', 'vii°@4m']);
    expect(cells(-6, 'major')).toEqual(['I@6M', 'ii@5m', 'iii@7m', 'IV@5M', 'V@7M', 'vi@6m', 'vii°@8m']);
  });

  it('lays a minor key\'s chords in the same window round its step: i iv v inside, III VI VII outside', () => {
    expect(cells(0, 'minor')).toEqual(['i@0m', 'ii°@2m', 'III@0M', 'iv@11m', 'v@1m', 'VI@11M', 'VII@1M']);
  });
});

describe('chordOnWheel (ft_1_43.AC4)', () => {
  it('finds the chord of the key on a step and ring, or none outside the window', () => {
    const window = chordWindow({ fifths: 0, mode: 'major' });
    expect(chordOnWheel(window, { step: 1, ring: 'major' })?.numeral).toBe('V');
    expect(chordOnWheel(window, { step: 2, ring: 'minor' })?.numeral).toBe('vii°');
    expect(chordOnWheel(window, { step: 2, ring: 'major' })).toBeNull();
  });

  it('finds the chord a set of played keys makes, in any inversion and octave', () => {
    const window = chordWindow({ fifths: 0, mode: 'major' });
    // G B D as B D G, an octave down
    expect(chordOnWheel(window, [47, 50, 55])?.numeral).toBe('V');
    expect(chordOnWheel(window, [62, 65, 69])?.numeral).toBe('ii');
    expect(chordOnWheel(window, [60, 64])).toBeNull();
    expect(chordOnWheel(window, [61, 65, 68])).toBeNull();
  });
});

describe('the hub (ft_1_43.AC1)', () => {
  it('is the middle of the wheel, where no key is, and reaches a little past the boss but short of any name or numeral', () => {
    const layout = circleLayout({ cx: 100, cy: 100, radius: 90 }, 'B');
    expect(onHub(layout, 100, 100)).toBe(true);
    expect(circleHit(layout, 100, 100)).toBeNull();
    expect(onHub(layout, 100, 100 - layout.radii.hub - 2)).toBe(true);
    const numeral = chordCellPlaces(layout, { step: 0, ring: 'minor' }).numeral;
    expect(onHub(layout, numeral.x, numeral.y + 3)).toBe(false);
  });
});

describe('chordCellName (ft_1_43.AC1)', () => {
  it('writes a cell\'s chord as the circle writes keys, spelled from the key, in the B or H naming', () => {
    expect(chordWindow({ fifths: 0, mode: 'major' }).map((c) => chordCellName(c, 'B'))).toEqual(['C', 'd', 'e', 'F', 'G', 'a', 'b°']);
    expect(chordWindow({ fifths: -5, mode: 'major' }).map((c) => chordCellName(c, 'B'))).toEqual(['Db', 'eb', 'f', 'Gb', 'Ab', 'bb', 'c°']);
    expect(chordWindow({ fifths: 2, mode: 'major' }).map((c) => chordCellName(c, 'H'))).toEqual(['D', 'e', 'f#', 'G', 'A', 'h', 'c#°']);
  });
});

describe('chordCellPlaces (ft_1_43.AC1)', () => {
  it('stands a major cell\'s name over its numeral, and a minor cell\'s numeral nearer the hub than its name, inside the ring', () => {
    const layout = circleLayout({ cx: 100, cy: 100, radius: 90 }, 'B');
    const r = (p: { x: number; y: number }) => Math.hypot(p.x - 100, p.y - 100);
    for (let step = 0; step < 12; step++) {
      const major = chordCellPlaces(layout, { step, ring: 'major' });
      const minor = chordCellPlaces(layout, { step, ring: 'minor' });
      expect(major.numeral.y - major.name.y).toBe(8);
      expect(major.numeral.x).toBe(major.name.x);
      expect(r(minor.numeral)).toBeLessThan(r(minor.name));
      expect(r(minor.numeral)).toBeGreaterThan(layout.radii.hub);
      expect(r(minor.name)).toBeLessThan(layout.radii.minor);
    }
  });
});
