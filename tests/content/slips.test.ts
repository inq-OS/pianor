// Every shipped piece with an Ear quest gives sound rounds at each of its steps (ft_1_68 rule 4).
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, it } from 'vitest';
import { chartSchema } from '../../src/core/chart';
import { slipQuestFits, slipRound, slipSteps } from '../../src/core/learn/slipQuest';
import { compilePiece } from '../../src/core/piece/compile';
import { listPieceFolders } from '../../tools/piece/folder';

/** The least shipped pieces with an Ear quest; about three quarters of the 39 it had when it was built. */
const LEAST_PIECES = 30;
const SEEDS = 8;

it('ft_1_68.AC5 ft_1_68.AC6 every step of every shipped piece with an Ear quest gives rounds with one note changed, in the bar asked for', () => {
  let withQuest = 0;
  for (const id of listPieceFolders('content/pieces')) {
    const read = (file: string) => readFileSync(join('content/pieces', id, file), 'utf-8');
    const { chart } = compilePiece({ abc: read('piece.abc'), meta: read('piece.meta.json') });
    if (!chart || !slipQuestFits(chart)) continue;
    withQuest++;
    for (const step of slipSteps(chart)) {
      const places = new Set<number>();
      for (let seed = 0; seed < SEEDS; seed++) {
        const round = slipRound(chart, step, `${id}-${seed}`)!;
        const where = `${id} ${step} ${seed}`;
        expect(round, where).not.toBeNull();
        const { written, heard, note, places: four, place, midi } = round;
        expect(four, where).toHaveLength(4);
        // the chart that sounds is a sound chart, and holds the same notes but for one key
        expect(chartSchema.safeParse(heard).success, where).toBe(true);
        const sounding = written.notes.flatMap((n, i) => (round.lights.includes(i) ? [n] : []));
        expect(heard.notes.map((n) => `${n.tick}/${n.dur}`), where).toEqual(sounding.map((n) => `${n.tick}/${n.dur}`));
        expect(heard.notes.filter((n, i) => n.midi !== sounding[i]!.midi).map((n) => n.midi), where).toEqual([midi]);
        const slip = written.notes[note]!;
        expect(slip.midi, where).not.toBe(midi);
        expect(slip.bar >= four[place]!.from && slip.bar <= four[place]!.to, where).toBe(true);
        places.add(place);
      }
      // the bar is not always the same one
      expect(places.size, `${id} ${step}`).toBeGreaterThan(1);
    }
  }
  expect(withQuest).toBeGreaterThanOrEqual(LEAST_PIECES);
}, 60_000);
