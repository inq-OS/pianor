// Covers ft_1_64.AC12, ft_1_62.AC2.
import { afterEach, describe, expect, it } from 'vitest';
import { chartWith } from '../../../tests/helpers/charts';
import type { Chart } from '../chart';
import { learnPlan, type LearnHands } from './plan';
import { pieceGates, type LayerStatus } from './pieceMap';
import { DEFAULT_LEARN_SETTINGS, START_PROGRESS, type LearnProgress } from './progress';
import { PULSE_RULES, pulsePlan, START_PULSE, type PulseProgress, type PulseTest } from './pulse';
import { layerAfterRun, pulseDue } from './stageOrder';

const TODAY = '2000-01-05';
/** `bars` bars of quarter notes: 16 are four chunks, two joins of two chunks, then the whole. */
const quarters = (bars: number): Chart => chartWith(Array.from({ length: bars * 4 }, (_, i) => ({ tick: i * 480, dur: 480, midi: [60, 62, 64, 65][i % 4]! })));
const piece = quarters(16);
const plan = learnPlan(piece);

/** The learning progress with Notes at `step` and Pulse at `pulse` of their plans. */
const at = (step: number, pulse = 0, more: Partial<PulseProgress> = {}): LearnProgress => ({ ...START_PROGRESS, step, lastDay: TODAY, ...(pulse > 0 || Object.keys(more).length > 0 ? { pulse: { ...START_PULSE, step: pulse, lastDay: TODAY, ...more } } : {}) });
const due = (progress: LearnProgress, today = TODAY) => pulseDue(piece, progress, DEFAULT_LEARN_SETTINGS, today);
/** The Notes steps by name, "4-7 confirm", and the index after one. */
const after = (name: string) => plan.findIndex((s) => `${s.firstUnit}-${s.lastUnit} ${s.kind}` === name) + 1;
const test = (counts: boolean, day = TODAY): PulseTest => ({ day, step: 0, kind: 'confirm', firstBar: 0, bpm: 100, spread: 30, drift: 0, stops: 0, counts, bars: [] });

const TRIES = PULSE_RULES.chunkTries;
afterEach(() => { PULSE_RULES.chunkTries = TRIES; });

describe('a Pulse step opens as soon as its Notes are confirmed (ft_1_64 rule 17)', () => {
  it('ft_1_64.AC12 is due once Notes has confirmed its bars, not while they still grow', () => {
    expect(due(START_PROGRESS)).toBe(false);
    expect(due(at(after('0-3 grow')))).toBe(false);
    expect(due(at(after('0-3 confirm')))).toBe(true);
    // the chunk counted in Pulse: the next one waits for its own Notes
    expect(due(at(after('0-3 confirm'), 1))).toBe(false);
    expect(due(at(after('4-7 confirm'), 1))).toBe(true);
  });

  it('ft_1_64.AC12 a join waits for the join in Notes, and the whole piece for the Notes gate won', () => {
    expect(pulsePlan(piece).slice(0, 4).map((s) => `${s.firstUnit}-${s.lastUnit} ${s.kind}`)).toEqual(['0-3 confirm', '4-7 confirm', '0-7 join', '8-11 confirm']);
    expect(due(at(after('4-7 confirm'), 2))).toBe(false);
    expect(due(at(after('0-7 join'), 2))).toBe(true);
    // Notes learned: the gates' own order lights Pulse, nothing is due inside Notes
    expect(due(at(plan.length, 2))).toBe(false);
  });

  it('ft_1_64.AC12 a chunk confirmed by one hand alone opens nothing', () => {
    const both = chartWith(Array.from({ length: 32 }, (_, i) => ({ tick: i * 480, dur: 480, midi: [60, 62, 64, 65][i % 4]! })).flatMap((n) => [n, { ...n, midi: n.midi - 24, track: 'lh' }]));
    const hands = (mode: LearnHands) => {
      const steps = learnPlan(both, 1, mode);
      const alone = steps.findIndex((s) => s.kind === 'confirm' && s.hand !== undefined) + 1;
      return { alone, together: steps.findIndex((s) => s.kind === 'confirm' && s.hand === undefined) + 1 };
    };
    const { alone, together } = hands('line');
    expect(alone).toBeGreaterThan(0);
    const dueAt = (step: number, mode: LearnHands) => pulseDue(both, { ...at(step), hands: mode }, DEFAULT_LEARN_SETTINGS, TODAY);
    expect([dueAt(alone, 'line'), dueAt(together, 'line')]).toEqual([false, true]);
    expect(dueAt(hands('RH').alone, 'RH')).toBe(false);
  });

  it('ft_1_64.AC12 gives way for the day after its tries in a row that did not count, so Pulse never holds up Notes', () => {
    const here = after('0-3 confirm');
    const tried = (tests: PulseTest[]) => at(here, 0, { tests });
    const missed = (n: number, day = TODAY) => Array.from({ length: n }, () => test(false, day));
    expect(due(tried(missed(TRIES - 1)))).toBe(true);
    expect(due(tried(missed(TRIES)))).toBe(false);
    // the next day it is asked again, and a run that counted starts the count anew
    expect(due(tried(missed(TRIES)), '2000-01-06')).toBe(true);
    expect(due(tried([...missed(TRIES - 1), test(true), test(false)]))).toBe(true);
    // set to 0 on the System config page, Pulse comes after the whole of Notes
    PULSE_RULES.chunkTries = 0;
    expect(due(at(here))).toBe(false);
  });

  it('ft_1_64.AC12 a finished confirmation in Notes goes on to Pulse, and a Pulse step done back to Notes', () => {
    const next = (layer: 'notes' | 'pulse', before: LearnProgress, now: LearnProgress) => layerAfterRun(layer, piece, before, now, DEFAULT_LEARN_SETTINGS, TODAY);
    const confirm = after('0-3 confirm');
    expect(next('notes', at(confirm - 1), at(confirm))).toBe('pulse');
    // asked again, or a growing step: Notes goes on
    expect(next('notes', at(confirm - 1), at(confirm - 1))).toBe('notes');
    expect(next('notes', at(confirm - 2), at(confirm - 1))).toBe('notes');
    expect(next('notes', at(confirm), at(confirm + 1))).toBe('notes');
    expect(next('pulse', at(confirm), at(confirm, 0, { uneven: 1, tests: [test(false)] }))).toBe('pulse');
    expect(next('pulse', at(confirm), at(confirm, 1))).toBe('notes');
    // Pulse opened from its gate ahead of Notes stays in Pulse
    expect(next('pulse', at(2), at(2, 1))).toBe('pulse');
    // the last play of Notes learns the piece: its end is its own
    expect(next('notes', at(plan.length - 1), at(plan.length))).toBe('notes');
  });

  it('ft_1_62.AC2 a due Pulse step lights the Pulse gate before Notes is won', () => {
    const none: LayerStatus = { medal: null, started: false, numbers: [] };
    const lit = (isDue: boolean) => pieceGates((layer) => (layer === 'pulse' ? { ...none, due: isDue } : none)).find((g) => g.next)!.layer;
    expect([lit(true), lit(false)]).toEqual(['pulse', 'notes']);
  });
});
