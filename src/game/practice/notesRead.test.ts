import type Phaser from 'phaser';
import { describe, expect, it } from 'vitest';
import { chartWith } from '../../../tests/helpers/charts';
import type { JudgeEvent } from '../../core/judge/types';
import type { ItemAnswer } from '../../core/trainer/noteBook';
import { notesReadInto } from './notesRead';

const hints = { noteNames: false, fingers: false };
const MIDIS = [60, 62, 67];
const chart = chartWith(MIDIS.map((midi, i) => ({ tick: i * 480, dur: 480, midi })));
const judged = (i: number): JudgeEvent => ({ type: 'NoteJudged', v: 2, timeMs: i * 1000, verdict: 'correct', midi: MIDIS[i]!, noteIndex: i, stepIndex: i, bar: 0, firstTry: true, intervalErrorMs: 0, hints });
const done = { type: 'PieceCompleted' } as JudgeEvent;

/** What a run of the phrase leaves in the player's record. */
function kept(events: readonly JudgeEvent[], asked: boolean): string[] {
  const answers: ItemAnswer[] = [];
  const context = { profiles: { keepAnswers: (more: readonly ItemAnswer[]) => { answers.push(...more); return Promise.resolve(); } } };
  const read = notesReadInto({ registry: { get: () => context } } as unknown as Phaser.Scene, asked ? chart : undefined);
  for (const event of events) read([event]);
  return answers.map((a) => a.item);
}

describe('what a character\'s phrase leaves in the record (ft_1_51 rule 1, core_22 rule 16)', () => {
  it('core_22.AC16 an exchange\'s answer, judged with its chart, keeps its steps once beside its notes', () => {
    const items = kept([judged(0), judged(1), judged(2), done], true);
    expect(items.filter((i) => i.startsWith('step:'))).toEqual(['step:1', 'step:3']);
    expect(items.length).toBeGreaterThan(MIDIS.length);
  });

  it('a phrase judged without its chart keeps its notes only', () => {
    const items = kept([judged(0), judged(1), judged(2), done], false);
    expect(items).toHaveLength(MIDIS.length);
    expect(items.some((i) => i.startsWith('step:'))).toBe(false);
  });

  it('a phrase left halfway keeps nothing', () => {
    expect(kept([judged(0), judged(1)], true)).toEqual([]);
  });
});
