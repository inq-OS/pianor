import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { musicXmlToChart } from '../../src/core/import/musicxml';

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
