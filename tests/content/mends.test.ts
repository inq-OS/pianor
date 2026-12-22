// Every shipped piece with a Mend quest gives sound rounds at each of its steps (ft_1_68 rule 6).
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, it } from 'vitest';
import { chartSchema } from '../../src/core/chart';
import { spellingToMidi } from '../../src/core/chart/pitch';
import { gapCharts } from '../../src/core/learn/gaps';
import { fallenChart, mendQuestFits, mendRound, mendSteps } from '../../src/core/learn/mendQuest';
import { compilePiece } from '../../src/core/piece/compile';
import { listPieceFolders } from '../../tools/piece/folder';

/** The least shipped pieces with a Mend quest; about three quarters of those it had when it was built. */
const LEAST_PIECES = 50;
const SEEDS = 8;

it('ft_1_68.AC7 ft_1_68.AC9 every step of every shipped piece with a Mend quest gives rounds whose missing notes stand among the notes that sound', () => {
  let withQuest = 0;
  for (const id of listPieceFolders('content/pieces')) {
    const read = (file: string) => readFileSync(join('content/pieces', id, file), 'utf-8');
    const { chart } = compilePiece({ abc: read('piece.abc'), meta: read('piece.meta.json') });
    if (!chart || !mendQuestFits(chart)) continue;
    withQuest++;
    for (const step of mendSteps(chart)) {
      const gaps = new Set<string>();
      let last: string | undefined;
      for (let seed = 0; seed < SEEDS; seed++) {
        const round = mendRound(chart, step, `${id}-${seed}`, last)!;
        const where = `${id} ${step} ${seed}`;
        expect(round, where).not.toBeNull();
        expect(round.gap, where).not.toBe(last);
        last = round.gap;
        gaps.add(round.gap);
        const { written, missing, fallen, play } = round;
        expect(chartSchema.safeParse(written).success, where).toBe(true);
        const { judged, shown } = gapCharts(written, missing);
        expect(chartSchema.safeParse(judged).success, where).toBe(true);
        expect(shown.notes.slice(0, missing.length), where).toEqual(judged.notes);
        // a note stands before the first gap, for the ear to start from, and each gap is one key
        const ticks = missing.map((i) => written.notes[i]!.tick);
        expect(Math.min(...written.notes.map((n) => n.tick)), where).toBeLessThan(ticks[0]!);
        expect(new Set(ticks).size, where).toBe(missing.length);
        expect(missing.every((i) => written.notes[i]!.bar >= play.from && written.notes[i]!.bar <= play.to), where).toBe(true);
        if (fallen.length > 0) {
          const keys = fallen.map(spellingToMidi), own = written.notes[missing[0]!]!.midi;
          expect(keys.filter((k) => k % 12 === own % 12), where).toEqual([own]);
          for (const spelling of fallen) expect(chartSchema.safeParse(fallenChart(round, spelling)).success, where).toBe(true);
        }
      }
      expect(gaps.size, `${id} ${step}`).toBeGreaterThan(1);
    }
  }
  expect(withQuest).toBeGreaterThanOrEqual(LEAST_PIECES);
}, 60_000);
