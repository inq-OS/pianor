// What the shipped characters hum over the shipped music (ft_1_82): each voice's lines are what its tunes give, its call is
// one of them, and over every chord of every tune it finds something to say, in time to be played.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { Random } from '../../src/core/random';
import { tunesFileSchema } from '../../src/core/sound/music';
import { makeFigure, sceneScale } from '../../src/core/voices';
import { buildSayings } from '../../tools/voices/build';
import { loadHumming, loadVoices, voiceIds, voiceTunes } from '../../tools/voices/files';

const read = (path: string): unknown => JSON.parse(readFileSync(join(import.meta.dirname, '../..', path), 'utf8'));
const tunes = tunesFileSchema.parse(read('content/music/tunes.json')).tunes;
const packs = loadVoices();
/** As wide as a harmonica or a small harp. */
const range = { low: 60, high: 86 };

describe('the characters\' humming (ft_1_82)', () => {
  it('ft_1_82.AC1 every voice\'s lines are what its tunes give (npm run voices:build), its call among them', () => {
    for (const id of voiceIds()) {
      expect(read(`content/voices/${id}/sayings.json`), id).toEqual(buildSayings(id, voiceTunes(id)));
      const { sayings, manner } = loadHumming(id);
      expect(sayings.lines.some((l) => l.tune === manner.call && l.line === 0), id).toBe(true);
    }
  });

  it('ft_1_82.AC2 every chord of the music has a scale of seven notes', () => {
    for (const { id, chords } of tunes) for (const chord of chords) expect(sceneScale({ chord, chords, range: { low: 60, high: 71 } }), id).toHaveLength(7);
  });

  it('ft_1_82.AC2 every character finds figures over every chord, most of them different; alone it says more (ft_1_82.AC5)', () => {
    for (const id of voiceIds()) {
      const humming = { ...loadHumming(id), moves: packs.get(id)!.moves, range, rings: id === 'oak-spirit', seconds: 7 };
      const notes = [true, false].map((alone) => {
        const heard: string[] = [];
        const sizes = tunes.flatMap((tune) => tune.chords.map((chord, i) => {
          const figure = makeFigure({ ...humming, moment: { alone }, chord, chords: tune.chords, heard }, new Random(`${id} ${tune.id} ${i}`));
          expect(figure, `${id} over ${tune.id} ${i}`).not.toBeNull();
          heard.push(figure!.said);
          // the notes of the tune, without what strings pick under it
          return figure!.said.split(' ').length;
        }));
        expect(new Set(heard).size / heard.length, id).toBeGreaterThan(0.5);
        return sizes.reduce((a, b) => a + b, 0) / sizes.length;
      });
      expect(notes[0], id).toBeGreaterThan(notes[1]! + 0.5);
    }
  });
});
