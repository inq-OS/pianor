// Covers core_13.AC1, core_13.AC2.
import { describe, expect, it } from 'vitest';
import littleSteps from '../../../tests/fixtures/charts/little-steps.v2.json';
import { chartWith } from '../../../tests/helpers/charts';
import { chartSchema, type Chart } from '../chart';
import { barFlash, beatLine, FLASH, flashLight, flashSystem, frameOf } from './beatHelpers';
import { laneDots } from './beatLane';
import { layoutStaff, type StaffLayout } from './staff';

const chart = chartSchema.parse(littleSteps); // four bars of 4/4 with quarters, halves and a whole note
const wide = layoutStaff(chart, { viewport: { width: 1366, height: 600 } });
const lines = layoutStaff(chart, { viewport: { width: 700, height: 300 }, barsPerLine: 2, linesPerPage: 1 });
// sharps in the middle of a bar push its notes apart, two hands with different notes
const uneven = chartWith([
  ...[60, 61, 63, 64, 65, 66, 67, 68].map((midi, i) => ({ tick: i * 240, dur: 240, midi })),
  ...[60, 66, 67, 70].map((midi, i) => ({ tick: 1920 + i * 480, dur: 480, midi })),
  ...[0, 960, 1920, 2880].map((tick) => ({ tick, dur: 960, midi: 48, track: 'lh' })),
]);
const unevenWide = layoutStaff(uneven, { viewport: { width: 1366, height: 700 } });
const spaced = layoutStaff(uneven, { viewport: { width: 4000, height: 2000 }, staffSpace: 10, spacing: uneven.bars.map((_, b) => ({ columns: [0, 240, 480, 960, 1440].map((tick, i) => ({ tick, width: 3 + ((i * 3 + b) % 5) })) })) });

/** The line at each `step` ticks through the piece. */
function walk(layout: StaffLayout, piece: Chart, step = 10) {
  const line = beatLine(layout, piece);
  const end = piece.bars.at(-1)!.endTick;
  return Array.from({ length: Math.floor(end / step) }, (_, i) => ({ tick: i * step, ...line(i * step)! }));
}

describe('the line (core_13 rule 3)', () => {
  it.each([['even', wide, chart], ['with sharps', unevenWide, uneven], ['wide as its columns', spaced, uneven]] as const)('core_13.AC1 runs to the right without a jump or a stop through bars drawn %s', (_name, layout, piece) => {
    const S = layout.staffSpace;
    const at = walk(layout, piece);
    for (let i = 1; i < at.length; i++) {
      if (at[i]!.system !== at[i - 1]!.system) continue;
      const step = at[i]!.x - at[i - 1]!.x;
      expect(step, `tick ${at[i]!.tick}`).toBeGreaterThan(0);
      expect(step, `tick ${at[i]!.tick}`).toBeLessThan(0.6 * S); // 10 ticks: a 48th of a quarter
    }
  });

  it('core_13.AC1 stands on each note as it sounds, and on the lane\'s beat dots where the wave is', () => {
    for (const [layout, piece] of [[wide, chart], [unevenWide, uneven], [spaced, uneven]] as const) {
      const line = beatLine(layout, piece);
      for (const dot of laneDots(layout, piece, 'above')) {
        if (dot.kind === 'ghost' && !(dot.note && dot.grid)) continue;
        expect(line(dot.tick)!.x, `tick ${dot.tick}`).toBeCloseTo(dot.x, 6);
        expect(line(dot.tick)!.system).toBe(dot.system);
      }
    }
  });

  it('core_13.AC1 reaches the end of a line as its time ends and goes on at the first note of the next', () => {
    const line = beatLine(lines, chart);
    const last = lines.bars[1]!;
    const turn = chart.bars[2]!.startTick;
    expect(line(turn - 1)!.x).toBeGreaterThan(last.x + last.width - 0.1 * lines.staffSpace);
    expect(line(turn - 1)!.x).toBeLessThanOrEqual(last.x + last.width);
    const next = line(turn)!;
    expect([next.system, next.page]).toEqual([1, 1]);
    expect(next.x).toBeCloseTo(lines.notes.find((n) => chart.notes[n.index]!.tick === turn)!.column, 6);
  });

  it('core_13.AC1 is not there while the bar is counted in, as the lane\'s wave, and waits at the last bar line after the piece', () => {
    const line = beatLine(wide, chart);
    expect(line(-1)).toBeNull();
    const last = wide.bars.at(-1)!;
    expect(line(999_999)!.x).toBeCloseTo(last.x + last.width, 6);
  });

  it('core_13.AC1 spans the line of music from its first staff to its last', () => {
    const { y1, y2 } = beatLine(unevenWide, uneven)(0)!;
    const s = unevenWide.systems[0]!;
    expect(y1).toBeLessThan(s.topLineY);
    expect(y2).toBeGreaterThan(s.bottomLineY);
  });
});

describe('the first-beat flash (core_13 rule 5)', () => {
  it('core_13.AC1 lights on a bar\'s first beat and on no other beat', () => {
    expect(barFlash(null, { beatInBar: 1, atMs: 500 })).toBeNull();
    expect(barFlash(null, { beatInBar: 0, atMs: 0 })).toBe(0);
    expect(barFlash(0, { beatInBar: 3, atMs: 1500 })).toBe(0); // the last one stays the last
    expect(barFlash(0, { beatInBar: 0, atMs: 2000 })).toBe(2000);
    expect(barFlash(2000, null)).toBe(2000);
  });

  it.each([[2000, 2000], [600, 600], [500, 500], [400, 800], [240, 720], [120, 600]])('core_13.AC1 with bars of %i ms it lights every %i ms: bars are skipped so it never lights more than twice a second', (barMs, apart) => {
    let last: number | null = null;
    const lit: number[] = [];
    for (let bar = 0; bar < 40; bar++) {
      const next = barFlash(last, { beatInBar: 0, atMs: bar * barMs });
      if (next !== last) lit.push(next!);
      last = next;
    }
    expect(lit[1]! - lit[0]!).toBe(apart);
    for (let i = 1; i < lit.length; i++) expect(lit[i]! - lit[i - 1]!).toBeGreaterThanOrEqual(FLASH.apartMs);
  });

  it('core_13.AC1 is one soft pulse: up, then down, dark again before the next may come', () => {
    expect(flashLight(null, 100)).toBe(0);
    expect(flashLight(1000, 999)).toBe(0);
    expect(flashLight(1000, 1000)).toBe(0);
    expect(flashLight(1000, 1000 + FLASH.riseMs)).toBeCloseTo(1, 6);
    const light = Array.from({ length: 100 }, (_, i) => flashLight(1000, 1000 + i * 5));
    const top = light.indexOf(Math.max(...light));
    for (let i = 1; i < light.length; i++) {
      if (i <= top) expect(light[i]!).toBeGreaterThanOrEqual(light[i - 1]!);
      else expect(light[i]!).toBeLessThanOrEqual(light[i - 1]!);
      expect(Math.abs(light[i]! - light[i - 1]!)).toBeLessThan(0.2); // no hard edge
    }
    expect(flashLight(1000, 1000 + FLASH.riseMs + FLASH.fadeMs)).toBe(0);
    expect(FLASH.riseMs + FLASH.fadeMs).toBeLessThan(FLASH.apartMs);
  });

  it('core_13.AC1 frames the line of music being played, inside the sheet', () => {
    expect(flashSystem(lines, chart, 0)).toBe(0);
    expect(flashSystem(lines, chart, -500)).toBe(0);
    expect(flashSystem(lines, chart, chart.bars[2]!.startTick)).toBe(1);
    const s = unevenWide.systems[0]!;
    const frame = frameOf(unevenWide, 0);
    expect(frame.x).toBeLessThan(s.left);
    expect(frame.x).toBeGreaterThanOrEqual(0);
    expect(frame.x + frame.w).toBeGreaterThan(s.right);
    expect(frame.y).toBeGreaterThanOrEqual(0);
    expect(frame.y).toBeLessThan(s.topLineY);
    expect(frame.y + frame.h).toBeGreaterThan(s.bottomLineY);
    // no note stands outside it, however high or low
    for (const n of unevenWide.notes.filter((g) => g.system === 0)) {
      expect(n.y - n.headRy).toBeGreaterThan(frame.y);
      expect(n.y + n.headRy).toBeLessThan(frame.y + frame.h);
    }
  });
});
