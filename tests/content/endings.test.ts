// The shipped pieces give the endings trainer sound rounds at every step (ft_1_75 rules 2 to 5).
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { tunePieces } from '../../src/game/pieceList';
import { chartSchema } from '../../src/core/chart';
import { spellingToMidi, type Spelling } from '../../src/core/chart/pitch';
import { endedTune, endingAnswer, ENDING_STEPS, nextEndingRound, openPlaces } from '../../src/core/ending';
import { compilePiece } from '../../src/core/piece/compile';
import { Random } from '../../src/core/random';
import { roundKey, type TransposeTune } from '../../src/core/transpose';
import { keyNote } from '../../src/core/variation';
import { listPieceFolders } from '../../tools/piece/folder';

const tunes: TransposeTune[] = listPieceFolders('content/pieces').flatMap((id) => {
  const read = (file: string) => readFileSync(join('content/pieces', id, file), 'utf-8');
  const { chart, meta } = compilePiece({ abc: read('piece.abc'), meta: read('piece.meta.json') });
  return chart && meta?.status === 'approved' && tunePieces([meta]).length > 0 ? [{ chart, learned: false, level: chart.level }] : [];
});
const ROUNDS = 25;

describe('endings over the shipped pieces', () => {
  it.each(ENDING_STEPS.map((s) => [s.id, s] as const))('ft_1_75.AC3 ft_1_75.AC5 step %s: a new student at any level gets rounds that any of their right keys brings home, and every other key is named', (_id, step) => {
    for (const level of [1, 3, 6]) {
      let last: string | undefined;
      for (let i = 0; i < ROUNDS; i++) {
        const round = nextEndingRound(tunes, { level, inHand: null, last }, step, `${level}-${i}`)!;
        const where = `${step.id} level ${level} round ${i}: ${round?.piece}`;
        expect(round, where).not.toBeNull();
        expect(roundKey(round), where).not.toBe(last);
        last = roundKey(round);
        const { fifths } = round.written.keyMap[0]!, random = new Random(where), placed: Spelling[] = [];
        while (placed.length < round.missing.length) {
          const right = openPlaces(round, placed).map((p) => keyNote(fifths, p)), keys = new Set(right.map(spellingToMidi));
          expect(right.length, where).toBeGreaterThan(0);
          for (let midi = 36; midi <= 96; midi++) expect(endingAnswer(round, placed, midi).right, `${where}, key ${midi}`).toBe(keys.has(midi));
          placed.push(random.pick(right));
        }
        const ended = endedTune(round, placed);
        expect(chartSchema.safeParse(ended).error?.issues, where).toBeUndefined();
        expect(placed.at(-1)!.step, where).toBe(round.written.notes[round.missing.at(-1)!]!.spelling.step);
      }
    }
  }, 60_000);
});
