import { describe, expect, it } from 'vitest';
import { circleLayout, HUB_REACH, onHub } from './circleOfFifths';
import { chordCellName, chordOnWheel, chordWheelHit, chordWheelLayout, onSeventh, type ChordWheelCell } from './chordWheel';

const AREA = { cx: 100, cy: 100, radius: 90 };
const framed = (fifths: number, mode: 'major' | 'minor') =>
  chordWheelLayout(AREA, { fifths, mode }).cells.filter((c) => c.role === 'window')
    .sort((a, b) => a.chord!.degree - b.chord!.degree)
    .map((c) => `${c.numeral}:${chordCellName(c, 'B')}@${c.kind}${c.offset}`);
const at = (cells: readonly ChordWheelCell[], kind: ChordWheelCell['kind'], offset: number) => cells.find((c) => c.kind === kind && c.offset === offset)!;

describe('chordWheelLayout (ft_1_48.AC1)', () => {
  it('turns the key to the top and frames its chords as a pyramid: IV I V inside, ii iii vi over them, vii° on the rim', () => {
    expect(framed(0, 'major')).toEqual(['I:C@major0', 'ii:d@minor-1', 'iii:e@minor0', 'IV:F@major-2', 'V:G@major2', 'vi:a@minor1', 'vii°:b°@dim0']);
    expect(framed(2, 'major')).toEqual(['I:D@major0', 'ii:e@minor-1', 'iii:f#@minor0', 'IV:G@major-2', 'V:A@major2', 'vi:b@minor1', 'vii°:c#°@dim0']);
    expect(framed(-5, 'major')[0]).toBe('I:Db@major0');
  });

  it('frames a minor key in its relative major\'s cells, named from its own tonic', () => {
    expect(framed(0, 'minor')).toEqual(['i:a@minor1', 'ii°:b°@dim0', 'III:C@major0', 'iv:d@minor-1', 'v:e@minor0', 'VI:F@major-2', 'VII:G@major2']);
  });

  it('has twelve majors, twenty-four minors (each minor twice: a key\'s iii over it, its vi between it and its dominant) and twelve diminished', () => {
    const cells = chordWheelLayout(AREA, { fifths: 0, mode: 'major' }).cells;
    expect(cells.filter((c) => c.kind === 'major')).toHaveLength(12);
    expect(cells.filter((c) => c.kind === 'minor')).toHaveLength(24);
    expect(cells.filter((c) => c.kind === 'dim')).toHaveLength(12);
    // over G: its iii, b; between G and D: G's vi, e
    expect(chordCellName(at(cells, 'minor', 2), 'B')).toBe('b');
    expect(chordCellName(at(cells, 'minor', 3), 'B')).toBe('e');
    expect(at(cells, 'major', 2).angle).toBeCloseTo(Math.PI / 6);
  });

  it('marks the secondary dominants of a major key outside the frame: II (V of V) and III (V of vi), as major chords', () => {
    const cells = chordWheelLayout(AREA, { fifths: 0, mode: 'major' }).cells.filter((c) => c.role === 'secondary');
    expect(cells.map((c) => `${c.numeral}:${chordCellName(c, 'B')}:${c.chord!.notes.map((n) => n.step + (n.alter > 0 ? '#' : '')).join(' ')}`))
      .toEqual(['II:D:D F# A', 'III:E:E G# B']);
    expect(chordWheelLayout(AREA, { fifths: 0, mode: 'minor' }).cells.filter((c) => c.role === 'secondary').map((c) => c.numeral)).toEqual(['V']);
  });

  it('gives a cell outside the frame the key it turns the wheel to: a major its major key, a minor its minor key, a diminished none', () => {
    const cells = chordWheelLayout(AREA, { fifths: 0, mode: 'major' }).cells;
    expect(at(cells, 'major', -6).key).toEqual({ fifths: -3, mode: 'major' });
    expect(at(cells, 'minor', 5).key).toEqual({ fifths: 2, mode: 'minor' });
    expect(at(cells, 'minor', 4).key).toEqual({ fifths: 3, mode: 'minor' });
    expect(at(cells, 'dim', 6).key).toBeNull();
  });
});

describe('the sevenths on the wheel (ft_1_48.AC5)', () => {
  it('gives each framed chord the key\'s own seventh and each marked chord its dominant seventh', () => {
    const cells = chordWheelLayout(AREA, { fifths: 0, mode: 'major' }).cells.filter((c) => c.chord);
    const name = (numeral: string) => cells.find((c) => c.numeral === numeral)!.chord!.seventh.suffix;
    expect(['I', 'ii', 'V', 'vii°', 'II', 'III'].map(name)).toEqual(['maj7', 'm7', '7', 'm7b5', '7', '7']);
  });

  it('puts a framed cell\'s seventh over its name and its numeral under it, inside its ring; a press on the seventh\'s label plays the seventh', () => {
    const layout = chordWheelLayout(AREA, { fifths: 0, mode: 'major' });
    for (const cell of layout.cells.filter((c) => c.role === 'window')) {
      expect(cell.seventhAt!.y).toBeLessThan(cell.nameAt.y);
      expect(cell.numeralAt!.y).toBeGreaterThan(cell.nameAt.y);
      expect(onSeventh(cell, cell.seventhAt!.x, cell.seventhAt!.y)).toBe(true);
      expect(onSeventh(cell, cell.nameAt.x, cell.nameAt.y)).toBe(false);
    }
    expect(layout.cells.filter((c) => c.role !== 'window').every((c) => c.seventhAt === null)).toBe(true);
    // a marked cell, to the side, has its name and numeral side by side
    const marked = layout.cells.find((c) => c.role === 'secondary')!;
    expect(marked.numeralAt!.y).toBe(marked.nameAt.y);
    expect(marked.numeralAt!.x).toBeGreaterThan(marked.nameAt.x);
  });

  it('finds a played seventh chord as well as its triad', () => {
    const cells = chordWheelLayout(AREA, { fifths: 0, mode: 'major' }).cells;
    expect(chordOnWheel(cells, [55, 59, 62, 65])).toMatchObject({ cell: { numeral: 'V' }, seventh: true });
    expect(chordOnWheel(cells, [55, 59, 62])).toMatchObject({ cell: { numeral: 'V' }, seventh: false });
  });
});

describe('the names outside the frame (ft_1_48.AC1)', () => {
  it('spell a step with fewer signs, and the bottom one on the key\'s side', () => {
    const names = (fifths: number) => chordWheelLayout(AREA, { fifths, mode: 'major' }).cells.filter((c) => c.kind === 'major' && !c.role).map((c) => chordCellName(c, 'B'));
    expect(names(-3)).toContain('B');
    expect(names(-3)).toContain('Gb');
    expect(names(-3)).not.toContain('Cb');
    expect(names(1)).toContain('F#');
  });

  it('spell a root that has a plain letter with it: F sharp major\'s vii° is f°, not e#°', () => {
    const dims = chordWheelLayout(AREA, { fifths: 1, mode: 'major' }).cells.filter((c) => c.kind === 'dim' && !c.role).map((c) => chordCellName(c, 'B'));
    expect(dims).toContain('f°');
    expect(dims.some((name) => /^(e#|b#|cb|fb)/.test(name))).toBe(false);
  });
});

describe('the hub on both wheels (ft_1_48.AC1)', () => {
  it('reaches a little past the boss on the circle and on the chord wheel alike, so a press that turns the chords on turns them off', () => {
    const circle = circleLayout(AREA, 'B');
    const chords = chordWheelLayout(AREA, { fifths: 0, mode: 'major' });
    const r = circle.radii.hub * 1.5;
    expect(HUB_REACH).toBeGreaterThan(1.5);
    expect(onHub(circle, 100, 100 - r)).toBe(true);
    expect(chordWheelHit(chords, 100, 100 - r)).toBe('hub');
    expect(chords.radii.hub * HUB_REACH).toBeLessThan(chords.radii.disc);
  });
});

describe('chordWheelHit (ft_1_48.AC4)', () => {
  it('finds the hub, a framed cell and a cell outside the frame', () => {
    const layout = chordWheelLayout(AREA, { fifths: 0, mode: 'major' });
    expect(chordWheelHit(layout, 100, 100)).toBe('hub');
    const { disc, major, minor, edge } = layout.radii;
    const top = (r: number) => chordWheelHit(layout, 100, 100 - r) as ChordWheelCell;
    expect(top((disc + major) / 2).numeral).toBe('I');
    expect(top((major + minor) / 2).numeral).toBe('iii');
    expect(top((minor + edge) / 2).numeral).toBe('vii°');
    expect(chordWheelHit(layout, 100, 100 + (disc + major) / 2)).toMatchObject({ kind: 'major', offset: 12 });
    expect(chordWheelHit(layout, 100, 300)).toBeNull();
  });
});

describe('chordOnWheel (ft_1_48.AC4)', () => {
  it('finds the framed or marked chord a set of played keys makes, in any inversion and octave', () => {
    const cells = chordWheelLayout(AREA, { fifths: 0, mode: 'major' }).cells;
    expect(chordOnWheel(cells, [47, 50, 55])?.cell.numeral).toBe('V');
    expect(chordOnWheel(cells, [62, 65, 69])?.cell.numeral).toBe('ii');
    expect(chordOnWheel(cells, [62, 66, 69])?.cell.numeral).toBe('II');
    expect(chordOnWheel(cells, [60, 64])).toBeNull();
    expect(chordOnWheel(cells, [61, 65, 68])).toBeNull();
  });
});
