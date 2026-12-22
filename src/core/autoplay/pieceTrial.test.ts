import { describe, expect, it } from 'vitest';
import numbersJson from '../../../content/dev/learners.json';
import { learnPlan } from '../learn/plan';
import { currentRun, START_PROGRESS, type LearnProgress } from '../learn/progress';
import { compilePiece } from '../piece/compile';
import { coldBarsOf } from '../progression/coldBars';
import { LEARNER_THEORIES, loadLearnerNumbers, type LearnerNumbers } from './learner';
import { costsForNothing, learnPiece, PIECE_TRIAL_RULES, pieceTrialOf, trialGate, withinGate, type PieceJourneyOptions, type PieceTrialRow } from './pieceTrial';
import { byTheory } from './trial';

const meta = JSON.stringify({ id: 't', title: 'T', level: 1, status: 'draft', hands: ['RH'], phrases: [], source: 'test', license: 'CC0-1.0', generator: { kind: 'manual' } });
const pieceOf = (abc: string) => compilePiece({ abc: `X:1\nT:t\nM:4/4\nL:1/4\nQ:1/4=100\nK:C\n${abc}|]\n`, meta }).chart!;
const piece = pieceOf('C D E F|G F E D|C E D F|E D C2|G F E D|C D E F|E G F D|C4');
const plan = learnPlan(piece);
const shipped = loadLearnerNumbers(numbersJson);
/** The shipped learners with some numbers changed; everyone starts alike. */
const having = (changes: Partial<Record<keyof LearnerNumbers['numbers'], number>>): LearnerNumbers => ({
  ...shipped,
  numbers: Object.fromEntries(Object.entries({ ...shipped.numbers }).map(([key, n]) => [key, { ...n, value: { startSpread: 0, speedSpread: 0, ...changes }[key] ?? n.value }])) as LearnerNumbers['numbers'],
});
const flawless = having({ slipShare: 0, startRight: 1, spreadMsNew: 20, spreadMsKnown: 20, thinkShareNew: 0, thinkShareKnown: 0 });
const options = (more: Partial<PieceJourneyOptions> = {}): PieceJourneyOptions => ({ pieceId: 'p', numbers: having({}), theory: 'fading', seed: 1, gate: 'perfect', days: 30, ...more });
const dayOf = (iso: string) => iso.slice(0, 10);

describe('a simulated learner through Learn\'s Notes stage (ft_1_71)', () => {
  it.each(LEARNER_THEORIES)('ft_1_71.AC8 who plays everything right goes through the plan once, each step as often as it asks (%s)', (theory) => {
    const journey = learnPiece(piece, options({ numbers: flawless, firstSight: 1, theory }));
    expect(journey.runsAt).toEqual(plan.map((step) => step.runs));
    expect(journey).toMatchObject({ learnedOn: 1, nextDay: 1, weekLater: 1 });
  });

  it('ft_1_71.AC8 who errs needs more runs than that and comes back on later days with the recall check, the same for the same seed', () => {
    const journey = learnPiece(piece, options({ firstSight: 0.6 }));
    const asked = plan.reduce((sum, step) => sum + step.runs, 0);
    expect(journey.learnedOn).toBeGreaterThan(1);
    expect(journey.runs).toBeGreaterThan(asked);
    // the recall checks are runs of no step of the plan
    expect(journey.runs).toBeGreaterThan(journey.runsAt.reduce((a, b) => a + b, 0));
    expect(journey.weekLater).toBeLessThan(journey.nextDay);
    expect(learnPiece(piece, options({ firstSight: 0.6 }))).toEqual(journey);
  });

  it('ft_1_71.AC8 writes the game\'s own practice record, marked as the auto-player\'s, that the reports of first plays read', () => {
    const { log, learnedOn } = learnPiece(piece, options());
    expect(log.every((play) => play.auto === true && play.pieceId === 'p' && play.mode === 'wait')).toBe(true);
    // a run stopped at a wrong key leaves the bar it stopped in, with its miss
    expect(log.some((play) => play.misses.length > 0 && play.section !== null)).toBe(true);
    const cold = coldBarsOf({ bars: [...log] }, 'p', dayOf, 'auto');
    // the day after, one play of the whole piece
    const last = [...new Set(cold.map((c) => dayOf(c.at)))].at(-1)!;
    expect(new Date(last).getTime() - Date.UTC(2000, 0, 1)).toBe(learnedOn! * 86_400_000);
    expect(cold.filter((c) => dayOf(c.at) === last).map((c) => c.bar)).toEqual(piece.bars.map((_, bar) => bar));
  });

  it('ft_1_32.AC28 loops a note missed twice as the game does: more is played, no lap is written down, and the piece is still learned', () => {
    const hard = options({ gate: 'long', harder: piece.bars.map((_, i) => (i === 2 ? 0.4 : 0)) });
    const without = learnPiece(piece, { ...hard, noteLoop: false }), looped = learnPiece(piece, hard);
    expect(looped).not.toEqual(without);
    expect(looped.learnedOn).not.toBeNull();
    // a lap asks a few notes of a bar; every play written down is of a whole bar
    const notes = new Map(without.log.map((p) => [p.bar, p.notes]));
    expect(looped.log.every((p) => p.notes === notes.get(p.bar))).toBe(true);
  });

  it('ft_1_71.AC8 names the first step with a bar that never comes right as the one that holds the crowd', () => {
    const never = { ...shipped, memories: { ...shipped.memories, fingers: { fading: { ...shipped.memories.fingers.fading, gain: { ...shipped.memories.fingers.fading.gain, value: 0 } }, 'two-store': { ...shipped.memories.fingers['two-store'], fastGain: { ...shipped.memories.fingers['two-store'].fastGain, value: 0 }, slowGain: { ...shipped.memories.fingers['two-store'].slowGain, value: 0 } }, 'known-or-not': { ...shipped.memories.fingers['known-or-not'], learnChance: { ...shipped.memories.fingers['known-or-not'].learnChance, value: 0 } } } }, numbers: flawless.numbers } as LearnerNumbers;
    const { rows, held } = trialGate(piece, 'perfect', { pieceId: 'p', numbers: never, firstSight: 1, learners: 2, seed: 1, days: 2, harder: piece.bars.map((_, bar) => (bar === 2 ? 1 : 0)) });
    for (const theory of LEARNER_THEORIES) expect(rows[theory]).toMatchObject({ gaveUp: 1, days: 2 });
    expect(held.map((h) => [h.firstBar, h.lastBar, h.holds])).toEqual([[0, 2, 'yes']]);
    expect(held[0]!.runs.fading).toBeGreaterThan(PIECE_TRIAL_RULES.heldRuns);
  });

  it('ft_1_71.AC8 a gate by the accuracy line lets a slip by where a perfect run starts again', () => {
    // twenty-four bars known from the start by someone who slips now and then: only luck stands between them and the end
    const long = pieceOf(Array.from({ length: 24 }, () => 'C D E F').join('|'));
    const slips = options({ numbers: having({ slipShare: 0.02 }), firstSight: 0.98 });
    const runsOfWhole = (gate: PieceJourneyOptions['gate']) => Array.from({ length: 12 }, (_, seed) => learnPiece(long, { ...slips, seed, gate }).runsAt.at(-1)!).reduce((a, b) => a + b, 0);
    expect(runsOfWhole('whole')).toBeLessThan(runsOfWhole('perfect') / 1.2);
    // the joins are the next to go by the line, then every step
    const runs = (gate: PieceJourneyOptions['gate']) => [1, 2, 3].map((seed) => learnPiece(long, { ...slips, seed, gate }).runs).reduce((a, b) => a + b, 0);
    expect(runs('long')).toBeLessThan(runs('whole'));
    expect(runs('every')).toBeLessThan(runs('long'));
  });

  it('ft_1_71.AC8 plays a repeat twice, as the game does, and writes both times down under the written bar', () => {
    const { log, runsAt } = learnPiece(pieceOf('C D E F|G F E D:|C E G E|C4'), options({ numbers: flawless, firstSight: 1 }));
    expect(runsAt).not.toContain(0);
    const last = log.at(-1)!.at;
    expect(log.filter((play) => play.at === last).map((play) => play.bar)).toEqual([0, 1, 0, 1, 2, 3]);
  });

  it('ft_1_71.AC8 the line reads the last play of the whole piece; the plays before it count with their mistakes, as in the game', () => {
    const last = plan.length - 1;
    const at = (step: number, wholeStreak = 0) => ({ ...START_PROGRESS, step, wholeStreak });
    const slipped = { state: 'flawed', slips: 1, steps: 28 } as const;
    const counts = (gate: PieceJourneyOptions['gate'], progress: LearnProgress, played: Parameters<typeof withinGate>[3] = slipped) => withinGate(gate, currentRun(plan, progress)!, progress, played);
    expect([0, 1, 2].map((streak) => counts('whole', at(last, streak)))).toEqual([false, false, true]);
    expect(counts('perfect', at(last, 2))).toBe(false);
    expect(counts('whole', at(last, 2), { ...slipped, slips: 5 })).toBe(false);
    expect(counts('whole', at(0))).toBe(false);
    expect(counts('every', at(0))).toBe(true);
    // the game's own gate
    expect([0, 1, 2].map((streak) => counts('long', at(last, streak)))).toEqual([false, false, true]);
    expect(counts('long', at(0))).toBe(false);
    expect(counts('perfect', at(0), { state: 'perfect', slips: 0, steps: 4 })).toBe(true);
  });

  it('ft_1_71.AC8 a gate costs days for nothing only where it takes longer and the piece goes no better the day after, by all three theories', () => {
    const row = (days: number, nextDay: number): PieceTrialRow => ({ days, slowDays: days, gaveUp: 0, unready: 0, runs: 100, nextDay, weekLater: nextDay });
    const all = (days: number, nextDay: number) => byTheory(() => row(days, nextDay));
    expect(costsForNothing(all(10, 0.95), all(6, 0.94))).toBe('yes');
    expect(costsForNothing(all(10, 0.95), all(9, 0.94))).toBe('no');
    expect(costsForNothing(all(10, 0.95), all(6, 0.9))).toBe('no');
    const gate = (rows: ReturnType<typeof all>) => ({ rows, held: [] });
    expect(pieceTrialOf(piece, 'p', { perfect: gate(all(10, 0.95)), whole: gate(all(9, 0.95)), long: gate(all(6, 0.95)), every: gate(all(5, 0.95)) })).toMatchObject({ bars: 8, costsForNothing: { whole: 'no', long: 'yes', every: 'yes' } });
    // most gave up by both: the days say nothing
    const lost = { ...row(30, 0.9), gaveUp: 0.8 };
    expect(costsForNothing({ ...all(30, 0.9), fading: lost }, { ...all(20, 0.9), fading: lost })).toBeNull();
    expect(costsForNothing({ ...all(10, 0.95), fading: row(6, 0.95) }, all(6, 0.94))).toBe('split');
  });
});
