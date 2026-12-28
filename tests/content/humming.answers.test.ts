// What the student has just played is answered (ft_1_82.AC19): the shipped pieces' own phrases, as uneven hands play them.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { playbackNotes } from '../../src/core/chart';
import { Random } from '../../src/core/random';
import { tunesFileSchema } from '../../src/core/sound/music';
import { lastPhrase } from '../../src/core/voices';
import { SCENE_VOICES, shippedHum } from '../../src/game/humming';
import { checkPieceFolder } from '../../tools/piece/folder';
import { loadLevelsFile } from '../../tools/piece/levels';

const { tunes } = tunesFileSchema.parse(JSON.parse(readFileSync('content/music/tunes.json', 'utf8')));
const { levels } = loadLevelsFile('content/curriculum/levels.json');
const PIECES = ['twinkle-twinkle', 'mary-had-a-little-lamb', 'brother-john', 'aunt-rhody', 'ode-to-joy-in-f'];

/** The last phrase of a piece left after so many of its notes, played a third under its tempo by an uneven hand. */
function leftAfter(id: string, notes: number, random: Random) {
  const heard = playbackNotes(checkPieceFolder('content/pieces', id, levels).compiled!.chart!, { tempoScale: 0.66 }).slice(0, notes);
  return lastPhrase(heard.map(({ midi, startMs }) => ({ midi, atMs: startMs + random.next() * 60 })));
}

describe('an answer to the student (ft_1_82.AC19)', () => {
  it.each(SCENE_VOICES.filter((v) => v.tunes !== undefined).map((v) => [v.character, v] as const))('ft_1_82.AC19 %s answers most phrases of the first pieces at once, in their rhythm and on the chord', (_, voice) => {
    const random = new Random('answers'), hum = shippedHum();
    let asked = 0, answered = 0;
    for (const id of PIECES) for (const notes of [7, 14, 25]) {
      const phrase = leftAfter(id, notes, random);
      expect(phrase, `${id} ${notes}`).not.toBeNull();
      for (const tune of tunes) {
        const chord = tune.chords[1 + (asked % (tune.chords.length - 1))]!;
        const own = hum(voice, { chord, chords: tune.chords, alone: true, seconds: 6.5, heard: [], begun: [], after: undefined, answers: phrase!, asked: true, now: undefined }, () => random.next());
        asked++;
        if (!own?.answered) continue;
        answered++;
        // its words are the phrase's lengths, as many as it has time for
        const lengths = own.said.split(' ').map((n) => Number(n.split(':')[1]));
        expect(phrase!.map((n) => n.len).slice(0, lengths.length - 1)).toEqual(lengths.slice(0, -1));
      }
    }
    expect(answered / asked, voice.character).toBeGreaterThan(0.7);
  });
});
