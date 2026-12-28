import type Phaser from 'phaser';
import { describe, expect, it } from 'vitest';
import { prizeColumn } from '../../core/layout/learnPrizes';
import { performancePrizeColumn } from '../../core/layout/performancePrizes';
import { pulsePrizeColumn } from '../../core/layout/pulsePrizes';
import { tempoPrizeColumn } from '../../core/layout/tempoPrizes';
import { drawPerformancePrizes, drawPrizes, drawPulsePrizes, drawTempoPrizes } from './prizeGlyphs';

const S = 20;
const AT = { x: 0, y: 0 };

/** A scene whose graphics only note where the soft boxes behind the lit prizes are drawn (their top edges). */
function boxesOf(draw: (scene: Phaser.Scene) => unknown): number[] {
  const tops: number[] = [];
  const pen: object = new Proxy({}, { get: (_, name) => (...args: number[]) => {
    if (name === 'fillRoundedRect') tops.push(args[1]!);
    return pen;
  } });
  draw({ add: { graphics: () => pen } } as unknown as Phaser.Scene);
  return tops;
}

describe('a stage\'s won prize lifted off the column', () => {
  const quarters = { units: 4, quarters: [], merged: null };
  const notes = prizeColumn(S, 400, { chunks: [quarters], piece: 'gold' }, { bars: [0], chunks: [], chunk: 0, clef: true });
  const pulse = pulsePrizeColumn(S, 400, { units: [null, null, null, null], chunks: [{ units: 4, rest: 'whole', medal: null }], signature: { num: 4, den: 4, medal: 'gold' } }, { units: [0], chunks: [], chunk: 0, signature: true });
  const tempo = tempoPrizeColumn(S, 400, { mark: { bpm: 70, medal: 'gold', won: true }, bars: [] }, { mark: true, bars: [] });
  const performance = performancePrizeColumn(S, 400, { barline: { medal: 'gold' } }, { barline: true });

  it('takes its lit box with it on every stage, so no empty box covers it or stands in its place', () => {
    const cases = [
      { top: notes.glyphs[0]!.box.y, draw: (lifted: boolean) => boxesOf((scene) => drawPrizes(scene, notes, AT, S, { withoutClef: lifted })) },
      { top: pulse[0]!.box.y, draw: (lifted: boolean) => boxesOf((scene) => drawPulsePrizes(scene, pulse, AT, S, { withoutSignature: lifted })) },
      { top: tempo.mark.box.y, draw: (lifted: boolean) => boxesOf((scene) => drawTempoPrizes(scene, tempo, AT, S, { withoutMark: lifted })) },
      { top: performance.barline.box.y, draw: (lifted: boolean) => boxesOf((scene) => drawPerformancePrizes(scene, performance, AT, S, { withoutBarline: lifted })) },
    ];
    for (const { top, draw } of cases) {
      expect(draw(false)).toContain(top);
      expect(draw(true)).not.toContain(top);
    }
    // the lit bar's own box stays
    expect(cases[0]!.draw(true)).toHaveLength(1);
  });
});
