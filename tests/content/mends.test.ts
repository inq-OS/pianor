// Every shipped piece with a Mend quest gives sound rounds at each of its steps (ft_1_68 rule 6).
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, it } from 'vitest';
import { chartSchema } from '../../src/core/chart';
import { spellingToMidi, type Step } from '../../src/core/chart/pitch';
import { isMix, isSign } from '../../src/core/learn/mendProgress';
import { gapCharts } from '../../src/core/learn/gaps';
import { fallenChart, mendQuestFits, mendRound, mendSteps } from '../../src/core/learn/mendQuest';
import { liesNow, mixedChart, mixRound } from '../../src/core/learn/mixQuest';
import { signAnswer, signPage, signRound } from '../../src/core/learn/signQuest';
import { compilePiece } from '../../src/core/piece/compile';
import { listPieceFolders } from '../../tools/piece/folder';

/** The least shipped pieces with a Mend quest; about three quarters of those it had when it was built. */
const LEAST_PIECES = 50;
const SEEDS = 8;

it('ft_1_68.AC7 ft_1_68.AC9 ft_1_68.AC10 ft_1_68.AC11 every step of every shipped piece with a Mend quest gives rounds whose missing notes stand among the notes that sound, and whose mixed bars go back as written, and whose wrong signature is mended by the keys that sounded', () => {
  let withQuest = 0;
  for (const id of listPieceFolders('content/pieces')) {
    const read = (file: string) => readFileSync(join('content/pieces', id, file), 'utf-8');
    const { chart } = compilePiece({ abc: read('piece.abc'), meta: read('piece.meta.json') });
    if (!chart || !mendQuestFits(chart)) continue;
    withQuest++;
    for (const step of mendSteps(chart)) {
      if (isMix(step)) {
        for (let seed = 0; seed < SEEDS; seed++) {
          const round = mixRound(chart, step, `${id}-${seed}`)!, where = `${id} ${step} ${seed}`;
          const { written, parts, lies } = round;
          expect(chartSchema.safeParse(written).success, where).toBe(true);
          const mixed = mixedChart(written, parts, lies);
          expect(chartSchema.safeParse({ ...mixed, notes: [...mixed.notes].sort((a, b) => a.tick - b.tick) }).error?.issues ?? [], where).toEqual([]);
          expect(mixedChart(written, parts, liesNow(round, parts.length)).notes, where).toEqual(written.notes);
        }
        continue;
      }
      if (isSign(step)) {
        for (let seed = 0; seed < SEEDS; seed++) {
          const round = signRound(chart, step, `${id}-${seed}`)!, where = `${id} ${step} ${seed}`;
          const { written, wrong } = round, mended = new Set<Step>();
          expect(chartSchema.safeParse(written).success, where).toBe(true);
          for (const { letter, note } of wrong) {
            const page = signPage(round, mended);
            expect(chartSchema.safeParse(page).error?.issues ?? [], where).toEqual([]);
            expect(page.notes[note]!.midi, where).not.toBe(written.notes[note]!.midi);
            // the key as the page has it is never the answer
            expect(signAnswer(round, mended, page.notes[note]!.midi), where).toBeNull();
            expect(signAnswer(round, mended, written.notes[note]!.midi), where).toBe(letter);
            mended.add(letter);
          }
          expect(signPage(round, mended), where).toBe(written);
        }
        continue;
      }
      const gaps = new Set<string>();
      let last: string | undefined;
      for (let seed = 0; seed < SEEDS; seed++) {
        const round = mendRound(chart, step, `${id}-${seed}`, { last })!;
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
