import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { musicXmlToChart } from '../../src/core/import/musicxml';
import { chartToAbc } from '../../src/core/import/toAbc';

/**
 * Regression guard on real MusicXML (ft_Y_04.AC3, AC41): the first eight bars of two sonatinas as engraved in MuseScore,
 * public domain (Clementi Sonatina No. 1; Diabelli Sonatina Op. 168 No. 1), CC0 / public domain mark in the PDMX dataset.
 * Cut to the bars, the page layout and the file's identity left out (`tests/fixtures/import/musicxml/`). The pieces are real
 * files, so what they hold (two parts on one piano, two staves in one part, staccato under slurs, a strong accent, grace-free
 * chords) is what a reader meets, not what a test author thought of.
 */
const DIR = join(__dirname, '../../tests/fixtures/import/musicxml');
const load = (name: string) => readFileSync(join(DIR, name), 'utf-8');
const count = (text: string, tag: string) => (text.match(new RegExp(`<${tag}[ />]`, 'g')) ?? []).length;
/** Pitched notes of the file that start a sound: not rests, not the second note of a tie. */
const SOUNDS = (text: string) => (text.match(/<note[ >](?:(?!<\/note>)[\s\S])*<\/note>/g) ?? []).filter((n) => !n.includes('<rest') && !n.includes('<tie type="stop"')).length;

describe('real MusicXML through the reader (ft_Y_04.AC3, AC41)', () => {
  for (const file of ['clementi-sonatina-1-bars-1-8.musicxml', 'diabelli-sonatina-op168-1-bars-1-8.musicxml']) {
    it(`ft_Y_04.AC41 ${file}: every note sounds once and every printed staccato lands on a note`, () => {
      const text = load(file);
      const result = musicXmlToChart(text, 'real');
      if (!result.ok) throw new Error(result.reason);
      expect(result.chart.bars).toHaveLength(8);
      expect(result.chart.notes).toHaveLength(SOUNDS(text));
      const staccato = result.chart.notes.filter((n) => n.articulations?.includes('staccato')).length;
      expect(staccato).toBeGreaterThanOrEqual(count(text, 'staccato'));
      expect(result.chart.tracks.length).toBeGreaterThanOrEqual(2);
    });
  }

  it('ft_Y_04.AC41 a strong printed accent of the Diabelli bars is on a note', () => {
    const result = musicXmlToChart(load('diabelli-sonatina-op168-1-bars-1-8.musicxml'), 'real');
    if (!result.ok) throw new Error(result.reason);
    expect(result.chart.notes.filter((n) => n.articulations?.includes('accent'))).toHaveLength(1);
  });
});

describe('a tuplet whose voice crosses to the other staff (Chopin Op. 66 bar 44)', () => {
  /**
   * Bar 44 of the Fantaisie-Impromptu as the Mutopia edition (public domain) writes it, read by ly2xml: the left hand's
   * eighth triplets run up to an A-flat written on the upper staff, in the same voice, inside one tuplet. The reader kept a
   * tuplet per staff, so the two notes after the crossing were a tuplet starting off the beat and the piece was refused.
   */
  it('ft_Y_04.AC69 imports with the left hand keeping its triplet after the crossing note', () => {
    const result = musicXmlToChart(load('chopin-op66-bar-44-cross-staff-tuplet.musicxml'), 'real');
    if (!result.ok) throw new Error(result.reason);
    const abc = chartToAbc(result.chart);
    if (!abc.ok) throw new Error(abc.problems.map((p) => `${p.bar}:${p.beat} ${p.what}`).join('; '));
    // the left hand still plays the F and the A-flat after the crossing, two thirds of a beat apart from beat 4
    const lowAfterCrossing = result.chart.notes.filter((n) => n.tick >= 3 * 480 + 160 && n.midi < 68).map((n) => [n.tick, n.midi]);
    expect(lowAfterCrossing).toEqual([[3 * 480 + 160, 65], [3 * 480 + 320, 56]]);
  });
});

describe('a run of grace notes before one note (Chopin Op. 66 bar 49)', () => {
  /** Bar 49 of the Mutopia edition: four thirty-second grace notes (C, D-flat, E-flat, D-flat) before the F; the reader kept only the last. */
  it('ft_Y_04.AC69 keeps the four grace notes in playing order and writes them as one group', () => {
    const result = musicXmlToChart(load('chopin-op66-bar-49-grace-group.musicxml'), 'real');
    if (!result.ok) throw new Error(result.reason);
    expect((result.chart.graces ?? []).map((g) => g.pitch.midi)).toEqual([72, 73, 75, 73]);
    const abc = chartToAbc(result.chart);
    if (!abc.ok) throw new Error(abc.problems.map((p) => `${p.bar}:${p.beat} ${p.hand} ${p.what}`).join('; '));
    expect(abc.abc).toContain("{cded}f3");
  });
});

describe('a trill sign (Chopin Op. 66 bar 43)', () => {
  /** Bar 43, the Moderato cantabile's first bar: a trill on the B-flat eighth after the half note; the reader left ornaments out. */
  it('ft_Y_04.AC69 keeps the trill on its note with the note above in the key, and writes it', () => {
    const result = musicXmlToChart(load('chopin-op66-bar-43-trill.musicxml'), 'real');
    if (!result.ok) throw new Error(result.reason);
    const trills = result.chart.ornaments ?? [];
    expect(trills).toHaveLength(1);
    const main = result.chart.notes.find((n) => n.tick === trills[0]!.tick && n.track === trills[0]!.track)!;
    expect(main.spelling).toEqual({ step: 'B', alter: -1, octave: 4 });
    // the note above B-flat in D-flat major is C
    expect(trills[0]).toMatchObject({ kind: 'trill', upper: { midi: 72, spelling: { step: 'C', alter: 0, octave: 5 } } });
    const abc = chartToAbc(result.chart);
    if (!abc.ok) throw new Error(abc.reason);
    expect(abc.abc).toContain('!trill!B');
  });
});
