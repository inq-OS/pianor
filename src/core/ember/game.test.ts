import { describe, expect, it } from 'vitest';
import { Random } from '../random';
import type { RoundTune } from '../boatround';
import { EMBER_BAR, EMBER_BARS, EMBER_COINS, EMBER_RULES, EMBER_STEPS, emberPage, emberRoundOf, emberStepAfter, emberTuneInSteps, suitsEmber, glowAfter, othersRound, paceAfter, pageNotes, isStudents, shownAsStudents, studentNotes, studentRound, togetherChart, togetherOthers, whoPlays } from './game';

function made(seed: number): RoundTune {
  const steps = emberTuneInSteps({ low: 0, high: 7, eighths: true }, Random.derive('ember', seed));
  for (;;) { const { done, value } = steps.next(); if (done) return value; }
}
const tune = made(1);

describe('whose bar it is (ft_1_87.AC1)', () => {
  it('is the student\'s in two bars of three, every bar of the page as often, and never at the very beginning or before the end', () => {
    const played = Array.from({ length: EMBER_BARS }, () => 0);
    for (let round = 0; round < EMBER_RULES.rounds; round++) for (let bar = 0; bar < EMBER_BARS; bar++) if (isStudents(bar, round)) played[bar]! += 1;
    expect(new Set(played)).toEqual(new Set([(EMBER_RULES.rounds * 2) / 3]));
    expect(isStudents(0, 0)).toBe(false);
    // while a character plays the last bar of the last round the student reads the end
    expect(isStudents(EMBER_BARS - 1, EMBER_RULES.rounds - 1)).toBe(false);
  });

  it('goes to everybody who sits there', () => {
    for (const characters of [1, 2, 3]) {
      const who = new Set<number>();
      for (let round = 0; round < EMBER_RULES.rounds; round++) for (let bar = 0; bar < EMBER_BARS; bar++) if (!isStudents(bar, round)) who.add(whoPlays(bar, round, characters));
      expect([...who].sort()).toEqual(Array.from({ length: characters }, (_, i) => i));
    }
  });

  it('shows the bars behind the ember as the next round has them, but in the last round as they were played', () => {
    expect([0, 1, 2, 3].map((bar) => shownAsStudents(bar, 2, 0))).toEqual([isStudents(0, 1), isStudents(1, 1), isStudents(2, 0), isStudents(3, 0)]);
    expect(shownAsStudents(0, 5, EMBER_RULES.rounds - 1)).toBe(isStudents(0, EMBER_RULES.rounds - 1));
  });

  it('gives every note of the page to one of them', () => {
    const page = emberPage(tune, 60);
    for (let round = 0; round < 3; round++) {
      const mine = studentRound(tune, round, 60), others = othersRound(tune, round);
      expect(mine.notes.length + others.length).toBe(page.notes.length);
      expect(studentNotes(tune, round).map((i) => [page.notes[i]!.tick, page.notes[i]!.midi])).toEqual(mine.notes.map((n) => [n.tick, n.midi]));
      expect(mine.bars).toHaveLength(EMBER_BARS);
    }
  });
});

describe('the end together (ft_1_87.AC2)', () => {
  it('is the last bar three times, the others an octave under the student, on a bar worth it', () => {
    const end = togetherChart(tune, 80), last = pageNotes(tune).filter((n) => n.bar === EMBER_BARS - 1);
    expect(end.notes).toHaveLength(EMBER_RULES.together * last.length);
    expect(end.bars.at(-1)!.endTick).toBe(EMBER_RULES.together * EMBER_BAR);
    expect(togetherOthers(tune, 80).map((n) => n.midi + 12)).toEqual(end.notes.map((n) => n.midi));
    expect([1, 2, 3, 4].map(made).every(suitsEmber)).toBe(true);
  });
});

describe('the pace, the glow and what counts (ft_1_87.AC3)', () => {
  it('goes faster after a clean round, stays after one bar amiss, goes back after more, never under the first pace', () => {
    expect(paceAfter(60, 0)).toBeCloseTo(64.8);
    expect(paceAfter(70, 1)).toBe(70);
    expect(paceAfter(70, 2)).toBeCloseTo(64.8, 1);
    expect(paceAfter(60, 4)).toBe(60);
  });

  it('feeds the ember with a clean bar and dims it with another, and never lets it go out', () => {
    expect([glowAfter(2, true), glowAfter(5, true), glowAfter(2, false), glowAfter(1, false)]).toEqual([3, 5, 1, 1]);
  });

  it('moves on after five coins of seven, never back, and a game left early does not count', () => {
    const [whole, own, byEar] = EMBER_STEPS as [typeof EMBER_STEPS[number], typeof EMBER_STEPS[number], typeof EMBER_STEPS[number]];
    const good = emberRoundOf(whole, [true, true, false, true, true, false, true], 4, false);
    expect(good).toEqual({ kind: 'pass-the-ember', step: 'whole', of: EMBER_COINS, right: 5, wrong: 4, counted: true });
    expect(emberRoundOf(whole, [true, true, true, true, true], 0, true)).toMatchObject({ counted: false, left: true });
    expect(emberStepAfter([])).toBe(whole);
    expect(emberStepAfter([good, { ...good, step: 'own', counted: false }])).toBe(own);
    expect(emberStepAfter([{ ...good, step: 'by-ear' }, { ...good, kind: 'boat-round', step: 'waits' }])).toBe(byEar);
  });
});
