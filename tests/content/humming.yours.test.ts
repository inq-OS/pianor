// The student's tunes among the characters' (ft_1_82.AC17): how the shipped pieces fit over the shipped music.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import type { Piece } from '../../src/game/pieceList';
import { Random } from '../../src/core/random';
import { tunesFileSchema } from '../../src/core/sound/music';
import { planVoices, startVoices, type SceneVoice } from '../../src/core/sound/sceneVoices';
import { SCENE_VOICES, shippedDials, shippedHum, toldOf, yourLines, comingLines } from '../../src/game/humming';
import { checkPieceFolder } from '../../tools/piece/folder';
import { loadLevelsFile } from '../../tools/piece/levels';

const root = join(import.meta.dirname, '../..');
const { tunes } = tunesFileSchema.parse(JSON.parse(readFileSync(join(root, 'content/music/tunes.json'), 'utf8')));
const { levels } = loadLevelsFile(join(root, 'content/curriculum/levels.json'));
const FIRST_TUNES = ['twinkle-twinkle', 'mary-had-a-little-lamb', 'brother-john', 'aunt-rhody', 'ode-to-joy-in-f'];
const pieces = FIRST_TUNES.map((id) => ({ chart: checkPieceFolder(join(root, 'content/pieces'), id, levels).compiled!.chart })) as unknown as Piece[];
const learned = Object.fromEntries(FIRST_TUNES.map((id, i) => [id, { learnedAt: `2000-01-0${i + 1}T10:00:00.000Z` }]));

/** What one character alone plays through the island's music, by the tunes of its phrases. */
function phrases(voice: SceneVoice, hum = shippedHum(undefined, () => yourLines(pieces, [], learned)), dials = undefined as ReturnType<typeof shippedDials>): string[] {
  const random = new Random(`yours ${voice.character}`);
  return tunes.flatMap((tune) => {
    const state = startVoices();
    let at = 0;
    return Array.from({ length: 12 }, (_, i) => {
      const { seconds, turn } = planVoices(tune, i, at, [voice.character], SCENE_VOICES, state, () => random.next(), { hum, dials });
      at += seconds;
      return turn?.tune ?? '';
    }).filter((t) => t !== '');
  });
}

describe('the student\'s tunes on the island (ft_1_82.AC17)', () => {
  // one test a character: all of them in one took longer than a test may on a slow machine
  const tuneful = SCENE_VOICES.filter((v) => v.tunes !== undefined);
  const theirsBy = new Map<string, string[]>();

  it.each(tuneful)('ft_1_82.AC17 $character plays them now and then beside its own', (voice) => {
    const heard = phrases(voice);
    const theirs = heard.filter((tune) => toldOf(tune, pieces, [])?.as === 'hummedYours');
    theirsBy.set(voice.character, theirs);
    expect(theirs.length / heard.length).toBeGreaterThan(0.1);
    expect(theirs.length / heard.length).toBeLessThan(0.45);
  });

  it('ft_1_82.AC17 each of them goes round', () => {
    expect(theirsBy.size, 'the characters heard in the tests above').toBe(tuneful.length);
    expect(new Set([...theirsBy.values()].flat()).size).toBe(FIRST_TUNES.length);
  });

  it('ft_1_82.AC20 the piece a student is about to learn is heard from every character now and then, its notes always the piece\'s own', () => {
    for (const piece of pieces.slice(0, 2)) {
      const lines = comingLines([piece.chart], pieces, [], {}), ship = shippedHum(undefined, () => lines);
      for (const voice of SCENE_VOICES.filter((v) => v.tunes !== undefined)) {
        const said: { line: number; words: string }[] = [];
        const heard = phrases(voice, (who, request, rng) => {
          const own = ship(who, request, rng);
          if (own?.tune.startsWith('next:')) said.push({ line: own.line, words: own.said });
          return own;
        });
        const theirs = heard.filter((tune) => tune.startsWith('next:')).length / heard.length;
        expect(theirs, `${voice.character} ${piece.chart.id}`).toBeGreaterThan(0.02);
        expect(theirs, `${voice.character} ${piece.chart.id}`).toBeLessThan(0.45);
        for (const { line, words } of said) {
          const { notes } = lines.find((l) => l.line === line)!;
          expect(notes.map((n) => `${n.half - notes[0]!.half}:${n.len}`).join(' ').startsWith(words)).toBe(true);
        }
      }
    }
  });

  it('ft_1_82.AC17 a character tried by its dials (ft_1_82.AC14) plays its own only', () => {
    const voice = SCENE_VOICES.find((v) => v.tunes !== undefined)!;
    expect(phrases(voice, undefined, shippedDials(voice.character)).some((tune) => tune.startsWith('yours:'))).toBe(false);
  });
});
