import type Phaser from 'phaser';
import { describe, expect, it } from 'vitest';
import { chartWith } from '../../../tests/helpers/charts';
import type { JudgeEvent } from '../../core/judge/types';
import type { ItemAnswer } from '../../core/trainer/noteBook';
import { EMPTY_PRACTICE_LOG, type BarPlay, type PracticeLog } from '../../core/progression';
import { barReader, notesReadInto, readAtOnce } from './notesRead';

const hints = { noteNames: false, fingers: false };
const MIDIS = [60, 62, 67];
const chart = chartWith(MIDIS.map((midi, i) => ({ tick: i * 480, dur: 480, midi })));
const judged = (i: number): JudgeEvent => ({ type: 'NoteJudged', v: 2, timeMs: i * 1000, verdict: 'correct', midi: MIDIS[i]!, noteIndex: i, stepIndex: i, bar: 0, firstTry: true, intervalErrorMs: 0, hints });
const done = { type: 'PieceCompleted' } as JudgeEvent;

/** What a run of the phrase leaves in the player's record. */
function kept(events: readonly JudgeEvent[], asked: boolean, barRead?: (bar: number) => boolean): string[] {
  const answers: ItemAnswer[] = [];
  const context = { profiles: { keepAnswers: (more: readonly ItemAnswer[]) => { answers.push(...more); return Promise.resolve(); } } };
  const read = notesReadInto({ registry: { get: () => context } } as unknown as Phaser.Scene, asked ? chart : undefined, barRead);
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

  it('ft_1_51.AC12 what one key told is read or not as it stood when it came, though its bar is logged before all of it is kept', () => {
    let plays = 1;
    const read = readAtOnce([judged(2), { type: 'BarCompleted' } as JudgeEvent], () => plays < 2);
    plays = 2;
    expect(read(judged(2))).toBe(true);
    expect(readAtOnce([judged(2)], () => plays < 2)(judged(2))).toBe(false);
    expect(readAtOnce([done], () => false)(done)).toBe(true);
  });

  it('ft_1_51.AC12 a phrase of a piece is read until its bar was played twice, then it leaves only what the hands do', () => {
    const at = (bar: number): BarPlay => ({ at: '2000-01-01T10:00:00.000Z', pieceId: 'p', bar, notes: 3, firstTry: 3, timing: null, mode: 'wait', tempoPercent: 100, section: null, misses: [] });
    let log: PracticeLog = EMPTY_PRACTICE_LOG;
    const read = barReader(() => log, 'p', chart, (bar) => bar + 4);
    const phrase = () => kept([judged(0), judged(1), judged(2), done], true, read).filter((i) => !i.startsWith('hands:'));
    const first = phrase();
    expect(first.length).toBeGreaterThan(MIDIS.length);
    log = { bars: [at(4), at(0), at(0)] };
    expect(phrase()).toEqual(first);
    log = { bars: [...log.bars, at(4)] };
    expect(phrase()).toEqual([]);
  });

  it('ft_1_51.AC12 a bar in which one hand rests or holds a note on is known by heart after two plays with both hands', () => {
    const both = chartWith([
      { tick: 0, dur: 1920, midi: 60 }, { tick: 0, dur: 1920, midi: 48, track: 'lh', tieNext: true },
      { tick: 1920, dur: 1920, midi: 62 }, { tick: 1920, dur: 1920, midi: 48, track: 'lh' },
      { tick: 3840, dur: 1920, midi: 64 },
    ]);
    const share = { notes: 1, firstTry: 1 };
    const play = (bar: number): BarPlay => ({
      at: '2000-01-01T10:00:00.000Z', pieceId: 'p', bar, notes: bar === 0 ? 2 : 1, firstTry: bar === 0 ? 2 : 1, timing: null, mode: 'wait', tempoPercent: 100, section: null, misses: [],
      hands: bar === 0 ? { LH: share, RH: share } : { RH: share },
    });
    const plays = (times: number): PracticeLog => ({ bars: Array.from({ length: times }, () => [0, 1, 2].map(play)).flat() });
    const read = (log: PracticeLog) => [0, 1, 2].map(barReader(() => log, 'p', both, (bar) => bar));
    expect(read(plays(1))).toEqual([true, true, true]);
    expect(read(plays(2))).toEqual([false, false, false]);
  });
});
