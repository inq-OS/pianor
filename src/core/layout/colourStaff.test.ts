// Covers ft_1_61.AC10.
import { describe, expect, it } from 'vitest';
import handsTogether from '../../../tests/golden/hands-together.chart.json';
import { chartWith } from '../../../tests/helpers/charts';
import { chartSchema } from '../chart';
import { COLOUR_STAFF, markPlace, noteBubbles, staffStripes, tintBands } from './colourStaff';
import { layoutStaff } from './staff';

const view = { viewport: { width: 1366, height: 768 } };
// C4 D4 E4 F4 | G4 C#5 C5 (the sharp keeps its letter's colour)
const tune = layoutStaff(chartWith([60, 62, 64, 65, 67, 73, 72].map((midi, i) => ({ tick: i * 480, dur: 480, midi }))), view);

describe('the young player\'s colour staff (ft_1_61 rule 10)', () => {
  it('ft_1_61.AC10 gives each note a bubble of its written letter where the note is written', () => {
    const bubbles = noteBubbles(tune);
    expect(bubbles.map((b) => b.letter)).toEqual(['C', 'D', 'E', 'F', 'G', 'C', 'C']);
    bubbles.forEach((b, slot) => {
      expect([b.x, b.y]).toEqual([tune.notes[slot]!.x, tune.notes[slot]!.y]);
      expect(b.r).toBeCloseTo(COLOUR_STAFF.bubble * tune.staffSpace);
    });
  });

  it('ft_1_61.AC10 tints the lines and spaces of a treble staff E on the bottom line to F on the top, one band each, touching', () => {
    const bands = tintBands(tune).filter((b) => b.system === 0);
    expect(bands.map((b) => b.letter).join('')).toBe('DEFGABCDEFG');
    // from the space under the bottom line upward, each band ends where the next begins
    for (let i = 1; i < bands.length; i++) expect(bands[i]!.top + bands[i]!.height).toBeCloseTo(bands[i - 1]!.top);
    const staff = tune.systems[0]!.staves[0]!;
    const bottomLine = bands[1]!;
    expect(bottomLine.top + bottomLine.height / 2).toBeCloseTo(staff.bottomLineY);
    expect(bottomLine.height).toBeLessThan(bands[0]!.height);
  });

  it('ft_1_61.AC10 tints only the lines and spaces the piece writes a note on, on every line of music', () => {
    const bands = tintBands(tune, 'used');
    // C4 lies under the staff's tints; D E F G and the C above are written
    expect(bands.filter((b) => b.system === 0).map((b) => b.letter).join('')).toBe('DEFGC');
    expect(new Set(bands.map((b) => b.system)).size).toBe(tune.systems.length);
  });

  it('ft_1_61.AC10 tints a bass staff by its own clef and leaves a resting staff plain', () => {
    const both = layoutStaff(chartSchema.parse(handsTogether), view);
    const bass = tintBands(both).filter((b) => b.system === 0 && b.staff === 1);
    expect(bass.map((b) => b.letter).join('')).toBe('FGABCDEFGAB');
    // the left hand rests (a hand step of learning): drawn for reading, not played
    const chart = chartSchema.parse(handsTogether);
    const restingLeft = { ...chart, tracks: chart.tracks.map((t) => (t.id === 'lh' ? { ...t, role: 'accompaniment' as const } : t)) };
    const resting = layoutStaff(restingLeft, { ...view, restingTracks: ['lh'] });
    expect(resting.systems[0]!.staves.some((s) => s.resting)).toBe(true);
    expect(tintBands(resting).some((b) => b.staff === 1)).toBe(false);
  });

  it('ft_1_61.AC10 puts a played note\'s mark under its column, where the awaited note\'s arrow stands', () => {
    const place = markPlace(tune, 2)!;
    const staff = tune.systems[0]!.staves[0]!;
    expect(place.x).toBe(tune.notes[2]!.column);
    expect(place.y).toBeGreaterThan(staff.bottomLineY);
    expect(markPlace(tune, 99)).toBeNull();
  });

  it('ft_1_61.AC10 keeps the bubbles of a chord apart, seconds and thirds, and a single note\'s at its full size', () => {
    const S = 20;
    // C E G, then C D E (a second on each side of the stem), then a lone C
    const chords = layoutStaff(chartWith([[0, 60], [0, 64], [0, 67], [960, 60], [960, 62], [960, 64], [1920, 60]].map(([tick, midi]) => ({ tick: tick!, dur: 960, midi: midi! }))), { ...view, staffSpace: S });
    const bubbles = noteBubbles(chords);
    for (const a of bubbles) for (const b of bubbles) if (a.slot < b.slot) expect(Math.hypot(a.x - b.x, a.y - b.y), `${a.letter} ${b.letter}`).toBeGreaterThanOrEqual(a.r + b.r - 1e-6);
    expect(bubbles.at(-1)!.r).toBeCloseTo(COLOUR_STAFF.bubble * S);
  });

  it('ft_1_61.AC21 a note\'s stripe runs from its bubble to just before the next, longer for a longer note', () => {
    const chart = chartWith([[0, 480, 60], [480, 480, 62], [960, 960, 64]].map(([tick, dur, midi]) => ({ tick: tick!, dur: dur!, midi: midi! })));
    const layout = layoutStaff(chart, view);
    const [a, b, c] = layout.notes;
    const stripes = staffStripes(layout, chart);
    expect(stripes.get(a!.index)!.x1).toBe(a!.x);
    expect(stripes.get(a!.index)!.x2).toBeLessThan(b!.x);
    expect(stripes.get(b!.index)!.x2).toBeLessThan(c!.x);
    const long = stripes.get(c!.index)!, short = stripes.get(b!.index)!;
    expect(long.x2 - long.x1).toBeGreaterThan(1.8 * (short.x2 - short.x1));
  });

  it('ft_1_61.AC21 a note that fills its bar stands at the start of its stripe, not in the middle of the bar', () => {
    const chart = chartWith([{ tick: 0, dur: 1920, midi: 60 }]);
    const layout = layoutStaff(chart, { ...view, fullNotesAtStart: true });
    const [whole] = layout.notes;
    const plain = layoutStaff(chart, view).notes[0]!;
    expect(whole!.x).toBeLessThan(plain.x);
    expect(staffStripes(layout, chart).get(whole!.index)!.x1).toBe(whole!.x);
  });
});
