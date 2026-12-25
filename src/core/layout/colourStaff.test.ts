// Covers ft_1_61.AC10.
import { describe, expect, it } from 'vitest';
import handsTogether from '../../../tests/golden/hands-together.chart.json';
import { chartWith } from '../../../tests/helpers/charts';
import { chartSchema } from '../chart';
import { beatSide, COLOUR_STAFF, fadePlace, markPlace, noteBubbles, placeOfNote, printedStems, staffStripes, tintBands } from './colourStaff';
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

  it('ft_1_61.AC30 a note in time with a click says which side of the beat its key came, or that it was missed', () => {
    expect(beatSide({ verdict: 'early' }, false)).toBe('early');
    expect(beatSide({ verdict: 'late' }, false)).toBe('late');
    expect(beatSide({ verdict: 'on-time' }, false)).toBeNull();
    expect(beatSide(null, true)).toBe('missed');
    expect(beatSide(null, false)).toBeNull();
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

  it('ft_1_61.AC22 names a note by its clef and where it is written, the same place for every bubble there', () => {
    expect(fadePlace('treble', 0)).toBe('treble:E4');
    expect(fadePlace('bass', 0)).toBe('bass:G2');
    expect(placeOfNote(tune, 2)).toBe('treble:E4');
    expect(placeOfNote(tune, 99)).toBeUndefined();
    expect(noteBubbles(tune).map((b) => b.place)).toEqual(['treble:C4', 'treble:D4', 'treble:E4', 'treble:F4', 'treble:G4', 'treble:C5', 'treble:C5']);
  });

  it('ft_1_61.AC22 leaves the line or space of a note that needs no tint bare, the others tinted', () => {
    const all = tintBands(tune, 'used');
    const bare = tintBands(tune, 'used', (place) => place === 'treble:G4');
    expect(all.map((b) => b.letter)).toContain('G');
    expect(bare.map((b) => b.letter)).not.toContain('G');
    expect(bare).toEqual(all.filter((b) => b.letter !== 'G'));
  });

  it('ft_1_61.AC22 a beamed group with one real head shows its beam and every stem, the others none', () => {
    const layout = layoutStaff(chartWith([0, 240, 480, 960].map((tick, i) => ({ tick, dur: i < 2 ? 240 : 480, midi: 64 + i }))), view);
    expect(layout.beams.length).toBeGreaterThan(0);
    const { stems, beams } = printedStems(layout, (slot) => slot === 0);
    expect(beams.size).toBe(1);
    expect([...stems].sort()).toEqual([0, 1]);
    expect(printedStems(layout, () => false)).toEqual({ stems: new Set(), beams: new Set() });
    expect(printedStems(layout, (slot) => slot === 3).stems).toEqual(new Set([3]));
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

  it('ft_1_61.AC21 a note\'s stripe runs from its bubble to clear of the next, longer for a longer note, repeated notes too', () => {
    const chart = chartWith([[0, 240, 60], [240, 240, 60], [480, 480, 60], [960, 960, 60], [1920, 480, 64], [2400, 1440, 65]].map(([tick, dur, midi]) => ({ tick: tick!, dur: dur!, midi: midi! })));
    const layout = layoutStaff(chart, view);
    const stripes = staffStripes(layout, chart);
    const bubbles = noteBubbles(layout);
    const lengths = layout.notes.map((n, i) => {
      const { x1, x2 } = stripes.get(n.index)!;
      const next = bubbles[i + 1];
      expect(x1).toBe(n.x);
      if (next && layout.notes[i + 1]!.system === n.system) expect(x2, `note ${i}`).toBeLessThan(next.x - next.r);
      return x2 - x1;
    });
    expect(lengths[2]!).toBeGreaterThan(lengths[1]!);
    expect(lengths[3]!).toBeGreaterThan(1.8 * lengths[2]!);
  });

  it('ft_1_61.AC21 a long note\'s stripe runs on under shorter notes over it', () => {
    const one = chartWith([[0, 1920, 60], [0, 480, 67], [480, 480, 69], [960, 960, 67]].map(([tick, dur, midi]) => ({ tick: tick!, dur: dur!, midi: midi! })));
    const chart = { ...one, notes: one.notes.map((n) => (n.midi === 60 ? { ...n, voice: 2 } : n)) };
    const layout = layoutStaff(chart, view);
    const last = Math.max(...layout.notes.map((n) => n.x));
    expect(staffStripes(layout, chart).get(layout.notes.find((n) => chart.notes[n.index]!.midi === 60)!.index)!.x2).toBeGreaterThan(last);
  });

  it('ft_1_61.AC21 a stripe stays clear of a next chord whose second hangs left of its column', () => {
    // the stem goes down, so the lower head of the second stands left of it
    const chart = chartWith([[0, 240, 81], [240, 240, 81], [240, 240, 83], [480, 480, 81]].map(([tick, dur, midi]) => ({ tick: tick!, dur: dur!, midi: midi! })));
    const layout = layoutStaff(chart, view);
    const bubbles = noteBubbles(layout);
    const chord = bubbles.filter((b) => chart.notes[layout.notes[b.slot]!.index]!.tick === 240);
    expect(new Set(chord.map((b) => b.x)).size).toBe(2);
    const first = layout.notes.find((n) => chart.notes[n.index]!.tick === 0)!.index;
    expect(staffStripes(layout, chart).get(first)!.x2).toBeLessThanOrEqual(Math.min(...chord.map((b) => b.x - b.r)));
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
