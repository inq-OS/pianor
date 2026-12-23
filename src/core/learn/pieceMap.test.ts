// Covers ft_1_62.AC1, ft_1_62.AC2, ft_1_62.AC3, ft_1_62.AC9, ft_1_68.AC1.
import { describe, expect, it } from 'vitest';
import { chartWith } from '../../../tests/helpers/charts';
import { learnPlan } from './plan';
import { afterRun, DEFAULT_LEARN_SETTINGS, START_PROGRESS, type LearnProgress } from './progress';
import { builtLayers, LEARN_LAYERS, notesStatus, pieceGates, pieceInHand, pieceQuests, sideQuestFits, takesInHand, type LayerId, type LayerStatus, type QuestStatus } from './pieceMap';

const bars = (n: number) => chartWith(Array.from({ length: n }, (_, bar) => ({ tick: bar * 1920, dur: 480, midi: 60 + bar })));
const eight = bars(8);
const plan = learnPlan(eight);
const perfect = (from: LearnProgress, runs: number, bpm = 84): LearnProgress =>
  Array.from({ length: runs }).reduce<LearnProgress>((p) => afterRun(plan, p, 'perfect', '1998-11-22', bpm), from);

const status = (medal: LayerStatus['medal'], started = medal !== null): LayerStatus => ({ medal, started, numbers: [] });
const all = (by: Partial<Record<LayerId, LayerStatus>>) => (layer: LayerId): LayerStatus => by[layer] ?? status(null);

describe('the piece in hand (ft_1_62 rule 1)', () => {
  const has = (id: string) => id !== 'gone';

  it('ft_1_62.AC1 is the student\'s own last choice, even over a week piece', () => {
    expect(pieceInHand({ chosen: 'ode', week: 'minuet', has })).toEqual({ piece: 'ode', from: 'chosen' });
  });

  it('ft_1_62.AC1 is the teacher\'s week piece before any choice, else none', () => {
    expect(pieceInHand({ week: 'minuet', has })).toEqual({ piece: 'minuet', from: 'week' });
    expect(pieceInHand({ has })).toBeNull();
  });

  it('ft_1_62.AC1 treats a piece gone from the library as none', () => {
    expect(pieceInHand({ chosen: 'gone', week: 'minuet', has })).toEqual({ piece: 'minuet', from: 'week' });
    expect(pieceInHand({ chosen: 'gone', week: 'gone', has })).toBeNull();
  });

  it('ft_1_62.AC1 is a plan\'s next piece before a suggested one, and the week piece before both', () => {
    expect(pieceInHand({ week: 'minuet', plan: 'ode', suggested: 'fern', has })).toEqual({ piece: 'minuet', from: 'week' });
    expect(pieceInHand({ plan: 'ode', suggested: 'fern', has })).toEqual({ piece: 'ode', from: 'plan' });
    expect(pieceInHand({ plan: 'gone', suggested: 'fern', has })).toEqual({ piece: 'fern', from: 'suggested' });
  });
});

describe('the gates of a piece (ft_1_62 rules 2 and 3)', () => {
  it('ft_1_62.AC2 has the layers in order, and a gate only for a built one', () => {
    expect(LEARN_LAYERS.filter((l) => l.kind === 'stage').map((l) => l.id)).toEqual(['notes', 'pulse', 'tempo', 'performance']);
    expect(builtLayers().map((l) => l.id)).toEqual(['notes', 'pulse', 'tempo', 'performance']);
    const gates = pieceGates(all({}));
    expect(gates.map((g) => [g.layer, g.n])).toEqual([['notes', 1], ['pulse', 2], ['tempo', 3], ['performance', 4]]);
  });

  it('ft_1_62.AC2 numbers the built gates in order and lights the first not won', () => {
    const layers = LEARN_LAYERS.map((l) => ({ ...l, built: l.id === 'notes' || l.id === 'pulse' || l.id === 'tempo' }));
    const gates = pieceGates(all({ notes: status('gold'), pulse: status(null, true) }), layers);
    expect(gates.map((g) => ({ layer: g.layer, n: g.n, state: g.state, next: g.next }))).toEqual([
      { layer: 'notes', n: 1, state: 'won', next: false },
      { layer: 'pulse', n: 2, state: 'started', next: true },
      { layer: 'tempo', n: 3, state: 'ahead', next: false },
    ]);
    expect(gates[0]!.medal).toBe('gold');
  });

  it('ft_1_67.AC6 a gate carries the mistakes counted under its stage, none when its status has none', () => {
    const gates = pieceGates(all({ notes: { ...status(null, true), mistakes: 4 }, tempo: { ...status('bronze'), mistakes: 1 } }));
    expect(gates.map((g) => [g.layer, g.mistakes])).toEqual([['notes', 4], ['pulse', 0], ['tempo', 1], ['performance', 0]]);
    // the pin never changes which gate is lit (ft_1_67 rule 10)
    expect(gates.map((g) => g.next)).toEqual([true, false, false, false]);
  });

  it('ft_1_62.AC2 lights nothing once every gate is won, and never locks one ahead of the next', () => {
    expect(pieceGates(all({ notes: status('bronze'), pulse: status('gold'), tempo: status('silver'), performance: status('bronze') })).some((g) => g.next)).toBe(false);
    const layers = LEARN_LAYERS.map((l) => ({ ...l, built: l.id === 'notes' || l.id === 'pulse' }));
    // a later gate won before an earlier one: the earlier is still the next, the later keeps its medal
    const gates = pieceGates(all({ pulse: status('silver') }), layers);
    expect(gates.map((g) => [g.state, g.next])).toEqual([['ahead', true], ['won', false]]);
  });
});

describe('the side quests of a piece (ft_1_68 rule 1)', () => {
  const quest = (won: boolean, done = 0): QuestStatus => ({ won, numbers: [{ kind: 'count', done, of: 10 }] });
  const fitsAll = () => true;

  it('ft_1_68.AC1 lists each built side quest beside its stage, First sight beside Notes, and none of them as a gate', () => {
    expect(LEARN_LAYERS.find((l) => l.id === 'firstSight')).toMatchObject({ kind: 'sideQuest', beside: 'notes', built: true });
    expect(LEARN_LAYERS.filter((l) => l.kind === 'sideQuest').every((l) => l.beside !== undefined)).toBe(true);
    const numbers = [{ kind: 'count', done: 3, of: 10 }];
    expect(pieceQuests(() => quest(false, 3), fitsAll)).toEqual([{ layer: 'firstSight', beside: 'notes', prize: 'eye', won: false, numbers }, { layer: 'touch', beside: 'pulse', prize: 'touch', won: false, numbers }, { layer: 'ear', beside: 'tempo', prize: 'ear', won: false, numbers }, { layer: 'mend', beside: 'performance', prize: 'mend', won: false, numbers }]);
    // a side quest never becomes a gate, so never the lit next one
    expect(pieceGates(all({})).map((g) => g.layer)).not.toContain('firstSight');
  });

  it('ft_1_68.AC1 shows a side quest only on a piece it fits, and only beside a stage that has a gate', () => {
    expect(pieceQuests(() => quest(false), (layer) => layer !== 'firstSight').map((q) => q.layer)).toEqual(['touch', 'ear', 'mend']);
    const noNotes = LEARN_LAYERS.map((l) => (l.id === 'notes' ? { ...l, built: false } : l));
    expect(pieceQuests(() => quest(false), fitsAll, noNotes).map((q) => q.layer)).toEqual(['touch', 'ear', 'mend']);
    // First sight fits every piece; Touch one with touches marked or one chosen for it (`touchQuest.test.ts`)
    expect(sideQuestFits('firstSight', eight)).toBe(true);
    expect(sideQuestFits('touch', eight)).toBe(false);
    // and Ear and Mend one that serves two of their own steps (`slipQuest.test.ts`, `mendQuest.test.ts`)
    expect([sideQuestFits('ear', eight), sideQuestFits('mend', eight)]).toEqual([false, true]);
    expect(sideQuestFits('touch', eight, { touch: { asked: 'portato', counted: 0, missed: 0 } })).toBe(true);
  });

  it('ft_1_68.AC1 leaves the gates and the lit next one as they are whether the quest is won or not', () => {
    const stages = all({ notes: status('gold') });
    expect(pieceQuests(() => quest(true, 10), fitsAll)[0]!.won).toBe(true);
    expect(pieceGates(stages).map((g) => [g.layer, g.next])).toEqual([['notes', false], ['pulse', true], ['tempo', false], ['performance', false]]);
  });
});

describe('the Notes gate (ft_1_62 rule 4)', () => {
  it('ft_1_62.AC3 counts no bars and no tempo before the first run, and is not started', () => {
    expect(notesStatus(eight, START_PROGRESS, DEFAULT_LEARN_SETTINGS, [])).toEqual({ medal: null, started: false, numbers: [{ kind: 'bars', done: 0, of: 8 }] });
  });

  it('ft_1_62.AC3 counts the bars secured and shows the measured tempo', () => {
    // four bars grown and their chunk confirmed (a measured run at 84)
    const half = perfect(START_PROGRESS, 5);
    const notes = notesStatus(eight, half, DEFAULT_LEARN_SETTINGS, []);
    expect(notes.started).toBe(true);
    expect(notes.medal).toBeNull();
    expect(notes.numbers).toEqual([{ kind: 'bars', done: 4, of: 8 }, { kind: 'tempo', bpm: 80 }]);
  });

  it('ft_1_62.AC3 is won with the clef\'s medal once the piece is learned', () => {
    const learned = perfect(START_PROGRESS, plan.length + 2);
    const notes = notesStatus(eight, learned, DEFAULT_LEARN_SETTINGS, []);
    expect(notes.medal).toBe('gold');
    expect(notes.numbers[0]).toEqual({ kind: 'bars', done: 8, of: 8 });
  });
});

describe('what a learning opened takes into the hand (ft_1_62 rule 1)', () => {
  it('ft_1_62.AC9 a one-off learning from Kiur\'s board leaves the piece in hand as it is; the strip, the map and the empty sheet take the piece', () => {
    expect(takesInHand('oneOff')).toBe(false);
    expect(takesInHand('character')).toBe(false);
    expect(takesInHand('inHand')).toBe(true);
  });
});
