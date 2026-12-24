import { describe, expect, it } from 'vitest';
import { chartWith } from '../../../tests/helpers/charts';
import { JOBS } from '../band/tune';
import { bandPageLayout, rollDashes, rollX } from './bandPage';

const AREA = { width: 384, rows: 194, top: 21 };
const inside = (inner: { x: number; y: number; w: number; h: number }, outer: { x: number; y: number; w: number; h: number }) =>
  inner.x >= outer.x && inner.y >= outer.y && inner.x + inner.w <= outer.x + outer.w + 1e-6 && inner.y + inner.h <= outer.y + outer.h + 1e-6;

describe("the page of the student's band (ft_1_83, slice 2)", () => {
  it('has a line for each job, all on the card, none over another, each with its button beside its notes', () => {
    const { card, lines } = bandPageLayout(AREA, 0);
    expect(lines.map((l) => l.job)).toEqual([...JOBS]);
    expect(card.y).toBeGreaterThanOrEqual(AREA.top);
    lines.forEach(({ who, roll }, i) => {
      expect(inside(who, card) && inside(roll, card)).toBe(true);
      expect(who.x + who.w).toBeLessThan(roll.x);
      const next = lines[i + 1];
      if (next) expect(roll.y + roll.h).toBeLessThan(next.roll.y);
    });
  });

  it('draws every note on its line, later further right, higher further up, however wide or narrow the part', () => {
    const { roll } = bandPageLayout(AREA, 0).lines[0]!;
    for (const midis of [[60, 62, 64, 60], [40, 52, 64, 88]]) {
      const chart = chartWith(midis.map((midi, i) => ({ tick: i * 480, dur: 480, midi })));
      const dashes = rollDashes(chart, roll);
      expect(dashes).toHaveLength(4);
      for (const dash of dashes) expect(inside(dash, roll)).toBe(true);
      expect(dashes[1]!.x).toBeGreaterThan(dashes[0]!.x + dashes[0]!.w);
      expect(dashes[2]!.y).toBeLessThan(dashes[1]!.y);
      // the play line meets the note as it begins
      expect(rollX(chart, 480, roll)).toBeCloseTo(dashes[1]!.x);
    }
  });

  it('a part of two neighbour keys lies in the middle of its line, a small step apart', () => {
    const { roll } = bandPageLayout(AREA, 0).lines[3]!, [one, two] = rollDashes(chartWith([{ tick: 0, dur: 480, midi: 48 }, { tick: 480, dur: 480, midi: 49 }]), roll);
    expect(one!.y - two!.y).toBeLessThan(roll.h / 6);
    expect(Math.abs((one!.y + two!.y + one!.h) / 2 - (roll.y + roll.h / 2))).toBeLessThan(1);
  });

  it('ft_1_83.AC6 the rounds stand at the end of every line under one another, and the notes give way to them', () => {
    const { card, lines } = bandPageLayout(AREA, 2, 3);
    for (const { roll, rounds } of lines) {
      expect(rounds).toHaveLength(3);
      expect(rounds[0]!.x).toBeGreaterThan(roll.x + roll.w);
      rounds.forEach((cell, i) => {
        expect(inside(cell, card)).toBe(true);
        expect(cell.x).toBe(lines[0]!.rounds[i]!.x);
        if (i > 0) expect(cell.x).toBeGreaterThan(rounds[i - 1]!.x + rounds[i - 1]!.w);
      });
    }
    expect(bandPageLayout(AREA, 0).lines.every((l) => l.rounds.length === 0)).toBe(true);
  });

  it('those who rest stand side by side under the lines, however many they are', () => {
    expect(bandPageLayout(AREA, 0).resting).toEqual([]);
    for (const n of [1, 3, 7]) {
      const { card, lines, resting } = bandPageLayout(AREA, n), last = lines.at(-1)!.roll;
      expect(resting).toHaveLength(n);
      resting.forEach((place, i) => {
        expect(inside(place, card)).toBe(true);
        expect(place.y).toBeGreaterThan(last.y + last.h);
        if (i > 0) expect(place.x).toBeGreaterThan(resting[i - 1]!.x + resting[i - 1]!.w);
      });
    }
  });
});
