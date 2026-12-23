// Covers ft_1_68.AC4 (what counts, a pause out) and ft_1_68 rule 3's help on the practice screen's session.
import { describe, expect, it } from 'vitest';
import { chartFromAbc } from '../../../tests/helpers/charts';
import { unrollRepeats } from '../../core/chart/repeats';
import { WaitMode } from '../../core/judge/wait';
import { buildSteps } from '../../core/judge/steps';
import type { NoteEvent } from '../../core/judge/types';
import { DEFAULT_LEARN_SETTINGS, START_PROGRESS, type LearnProgress } from '../../core/learn/progress';
import { SIDE_QUEST_RULES } from '../../core/learn/sideQuests';
import type { TouchProgress } from '../../core/learn/touchQuest';
import { TouchWatch } from '../../core/trainer/touchWatch';
import type { LearnProfile } from './LearnSession';
import { TouchSession } from './TouchSession';

const DAY = '2000-01-10';
/** Eight bars of quarter notes, up and down: two chunks. */
const piece = chartFromAbc('C D E F | G F E D | C D E F | G F E D | C D E F | G F E D | C D E F | G F E D |');

function open(touch?: TouchProgress, chart = piece) {
  const kept: { progress: LearnProgress } = { progress: { ...START_PROGRESS, ...(touch ? { touch } : {}) } };
  const rounds: unknown[] = [];
  const profile: LearnProfile = {
    logRound: (round) => { rounds.push(round); return Promise.resolve(true); },
    learnSettings: DEFAULT_LEARN_SETTINGS, learnProgressOf: () => kept.progress, practiceFor: () => [], recordFor: () => undefined,
    saveLearnProgress: (_, progress) => { kept.progress = progress; return Promise.resolve(true); },
  };
  return { kept, rounds, session: () => TouchSession.open(profile, chart, DAY)! };
}

/** Play the run at 500 ms a quarter, each key held `share` of its slot (`shares` by step), with a wrong key before step `wrongBefore`, and finish it as the screen does. */
async function play(s: TouchSession, share: number, o: { shares?: Record<number, number>; wrongBefore?: number } = {}): Promise<void> {
  const run = unrollRepeats(s.chart);
  const mode = new WaitMode(run.chart), watch = new TouchWatch(run.chart);
  const steps = buildSteps(run.chart);
  const keys: NoteEvent[] = [];
  steps.forEach((step, i) => {
    const at = 1000 + (step.tick / 480) * 500, slot = ((steps[i + 1]?.tick ?? step.tick + 480) - step.tick) / 480 * 500;
    if (i === o.wrongBefore) keys.push({ kind: 'on', midi: 100, velocity: 80, timeMs: at - 20, source: 'test' });
    for (const n of step.noteIndices) {
      const midi = run.chart.notes[n]!.midi;
      keys.push({ kind: 'on', midi, velocity: 80, timeMs: at, source: 'test' }, { kind: 'off', midi, velocity: 0, timeMs: at + slot * (o.shares?.[i] ?? share), source: 'test' });
    }
  });
  for (const key of keys.sort((a, b) => a.timeMs - b.timeMs)) {
    watch.key(key);
    const events = mode.handle(key);
    watch.judged(events);
    s.push(events, run.chart);
  }
  s.notes = watch.touches(run.writtenNote.map((w) => s.asked[w] ?? null)).map((touch, i) => ({ written: run.writtenNote[i]!, touch }));
  await s.finish(s.outcomeOf(run.chart, false).outcome);
}

describe('TouchSession', () => {
  it('ft_1_68.AC4 the piece played portato twice wins the quest, which is kept by its day', async () => {
    const { kept, rounds, session } = open({ asked: 'portato', counted: 0, missed: 0 });
    const first = session();
    expect(first.tempoRun).toMatchObject({ kind: 'touch', firstBar: 0, lastBar: 7, landing: false, click: false });
    expect(first.wholePiece).toBe(true);
    await play(first, 0.72);
    expect(first.result).toMatchObject({ right: 31, asked: 31, counts: true, medal: 'gold' }); // not the last note
    // core_24.AC6: the run is kept, from its first key to its last
    expect(rounds).toEqual([{ kind: 'touch', step: 'portato', piece: piece.id, asked: '0-7', of: 31, right: 31, wrong: 0, counted: true, ms: 15_500 }]);
    expect(first.learned).toBe(false);
    const second = session();
    await play(second, 0.72);
    expect(second.learned).toBe(true);
    expect(kept.progress.quests).toEqual({ touch: DAY });
    // a run after the win goes on: it can raise the medal, never win again
    const third = session();
    await play(third, 0.72);
    expect(third.learned).toBe(false);
  });

  it('ft_1_68.AC4 a wrong key or too many notes let go early and the run does not count', async () => {
    const { kept, session } = open({ asked: 'portato', counted: 0, missed: 0 });
    const wrong = session();
    await play(wrong, 0.72, { wrongBefore: 6 });
    expect(wrong.result?.counts).toBe(false);
    expect(wrong.wrongKeyBars).toEqual([1]);
    await play(session(), 0.4);
    expect(kept.progress.touch).toMatchObject({ counted: 0, missed: 2 });
  });

  it('ft_1_68 rule 3: after the runs that did not count only the chunk with the slips is played, on to its landing note, then the whole piece', async () => {
    const early = Object.fromEntries([17, 18, 19, 20].map((i) => [i, 0.4]));
    const { kept, session } = open({ asked: 'portato', counted: 0, missed: SIDE_QUEST_RULES.touchHelpAfter - 1 });
    await play(session(), 0.72, { shares: early });
    const chunk = session();
    expect(chunk.tempoRun).toMatchObject({ firstBar: 4, lastBar: 7 });
    expect(chunk.wholePiece).toBe(false);
    await play(chunk, 0.72);
    expect(chunk.result?.counts).toBe(true);
    expect(kept.progress.touch).toMatchObject({ counted: 0, missed: 0 });
    expect(session().wholePiece).toBe(true);
  });

  it('a chunk before the last asks its last note against the landing note, and the landing note nothing', async () => {
    const { session } = open({ asked: 'legato', counted: 0, missed: 0, chunks: [{ firstBar: 0, lastBar: 3 }] });
    const s = session();
    expect(s.chart.notes).toHaveLength(17);
    expect(s.asked).toHaveLength(16);
    expect(s.asked.every((t) => t === 'legato')).toBe(true);
    await play(s, 1.05);
    expect(s.result).toMatchObject({ right: 16, asked: 16 });
  });

  it('ft_1_68.AC3 as marked asks the marked notes alone; another touch chosen is saved and asked of every note', async () => {
    const { kept, session } = open(undefined, chartFromAbc('.C .D .E F | (.G .F .E) D | C D E F |'));
    const s = session();
    expect(s.every).toBeNull();
    expect(s.asked.filter((t) => t !== null)).toEqual(['staccato', 'staccato', 'staccato', 'portato', 'portato', 'portato']);
    await s.ask('legato');
    expect(kept.progress.touch).toMatchObject({ asked: 'legato' });
    expect(session().asked.filter((t) => t === 'legato')).toHaveLength(11);
  });

  it('ft_1_68 rule 3: a repeated piece is judged on both passes', async () => {
    const { session } = open({ asked: 'portato', counted: 0, missed: 0 }, chartFromAbc('|: C D E F | G F E D :|'));
    const s = session();
    await play(s, 0.72);
    expect(s.result).toMatchObject({ right: 14, asked: 14, counts: true });
  });
});
