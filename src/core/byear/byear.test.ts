// Covers ft_1_92.AC1 to AC4: what is missing in each step, which tune comes, the way to a missing note, and what clears a step.
import { describe, expect, it } from 'vitest';
import { chartFromAbc } from '../../../tests/helpers/charts';
import { afterStepRound } from '../learn/rowQuest';
import { roundKey, transposeCounts, type TransposeTune } from '../transpose';
import { BY_EAR_RULES, BY_EAR_STEP_IDS, BY_EAR_STEPS, byEarProgressSchema, nextByEarRound, START_BY_EAR, wayFrom, wayTo, type ByEarRound, type ByEarStep } from './index.ts';

const chart = (abc: string, id: string) => ({ ...chartFromAbc(abc), id });
const LEARNED = chart('C2 G2 | A2 E G | F2 A2 | G4 | C2 G E | A F E2 | D2 G2 | C4 |]', 'learned');
const OTHER = chart('E2 D2 | C2 E G | F2 D2 | E4 |]', 'other');
// a round is drawn from three tunes that serve it, so with three learned ones no other comes in
const learned: TransposeTune[] = ['a', 'b', 'c'].map((id) => ({ chart: { ...LEARNED, id }, learned: true, level: 9 }));
const tunes: TransposeTune[] = [{ chart: LEARNED, learned: true, level: 9 }, { chart: OTHER, learned: false, level: 1 }];
const who = { level: 1, inHand: null };
const seeds = Array.from({ length: 40 }, (_, i) => `s${i}`);
const rounds = (step: ByEarStep, over = tunes): ByEarRound[] => seeds.map((seed) => nextByEarRound(over, who, step, seed)!);
const [way, one, two, bar] = BY_EAR_STEPS as [ByEarStep, ByEarStep, ByEarStep, ByEarStep];

describe('a round of notes by ear (ft_1_92 rules 2 to 4)', () => {
  it('ft_1_92.AC1 lacks one note, then two, then every note of a bar, and one always stands before the first', () => {
    for (const step of [way, one]) for (const { missing } of rounds(step)) expect(missing).toHaveLength(1);
    for (const { missing } of rounds(two)) expect(missing).toHaveLength(2);
    for (const { missing, written } of rounds(bar)) {
      const at = written.notes[missing[0]!]!.bar;
      expect(missing).toEqual(written.notes.flatMap((n, i) => (n.bar === at ? [i] : [])));
    }
    for (const step of BY_EAR_STEPS) for (const { missing } of rounds(step)) expect(Math.min(...missing)).toBeGreaterThan(0);
  });

  it('ft_1_92.AC2 comes from a learned tune, never the piece in hand, and never the same bars twice running where there are others', () => {
    for (const step of BY_EAR_STEPS) {
      expect(new Set(rounds(step, [tunes[1]!, ...learned]).map((r) => r.piece))).toEqual(new Set(['a', 'b', 'c']));
      expect(nextByEarRound(tunes, { ...who, inHand: 'learned' }, step, 's')!.piece).toBe('other');
      for (const seed of seeds) {
        const last = roundKey(nextByEarRound(tunes, who, step, seed)!);
        expect(roundKey(nextByEarRound(tunes, { ...who, last }, step, `${seed}+`)!)).not.toBe(last);
      }
    }
    // the only bars there are come again rather than none
    expect(nextByEarRound([tunes[1]!], { ...who, last: 'other:0' }, one, 's')).toMatchObject({ piece: 'other', bars: { from: 0 } });
    expect(nextByEarRound([], who, one, 's')).toBeNull();
  });

  it('ft_1_92.AC3 the way to a missing note is told from the note before it, and after wrong keys from the key played', () => {
    const { written } = rounds(way, [tunes[1]!])[0]!;
    // E D | C E G | F D | E
    expect([1, 3, 4, 5].map((i) => wayTo({ written }, i))).toEqual([{ up: false, far: false }, { up: true, far: true }, { up: true, far: true }, { up: false, far: false }]);
    expect([60, 62, 63, 64, 67].map((key) => wayFrom({ written }, 0, key))).toEqual([{ up: true, far: true }, { up: true, far: false }, { up: true, far: false }, null, { up: false, far: true }]);
  });

  it('ft_1_92.AC3 the way is told from the melody, not from a second voice that enters between', () => {
    const { written } = rounds(way, [{ chart: chart('c2 A2 & z F3 | G2 c2 | A2 F2 | G4 |]', 'two-voices'), learned: true, level: 1 }])[0]!;
    const missing = written.notes.findIndex((n) => n.tick === 960 && n.midi === 69);
    expect(wayTo({ written }, missing)).toEqual({ up: false, far: true });
  });

  it('ft_1_92.AC4 a round of one or two notes counts when each is right at the first key, a bar of four lets one off; three in a row clear a step', () => {
    const counts = (asked: number, missed: number) => transposeCounts(Array.from({ length: asked }, (_, i) => i), new Set(Array.from({ length: missed }, (_, i) => i)), BY_EAR_RULES);
    expect([counts(1, 0), counts(1, 1), counts(2, 1), counts(3, 1), counts(4, 1), counts(4, 2)]).toEqual([true, false, false, false, true, false]);
    let progress = START_BY_EAR;
    for (const [at, counted] of [true, true, false, true, true, true].entries()) progress = afterStepRound(progress, 'way', counted, `r${at}`, BY_EAR_RULES.row);
    expect(progress).toMatchObject({ cleared: ['way'], row: 0, rounds: 6 });
    expect(byEarProgressSchema.parse(progress)).toEqual(progress);
    expect(BY_EAR_STEPS.map((s) => s.id)).toEqual([...BY_EAR_STEP_IDS]);
  });
});
