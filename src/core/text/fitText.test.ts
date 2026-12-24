import { describe, expect, it } from 'vitest';
import { boxRow, boxRows, centredOffset, fitScale, noteLines, SMALLEST_BUTTON_SCALE, SMALLEST_SCALE } from './fitText';

const chars = (line: string) => line.length * 6;

describe('fitting sharp text to its room', () => {
  it('a value that fits is drawn full size', () => {
    expect(fitScale(100, 100)).toBe(1);
    expect(fitScale(40, 100)).toBe(1);
  });

  it('a value that is too wide is drawn smaller, as small as its room asks, never under the least', () => {
    expect(fitScale(120, 100)).toBeCloseTo(100 / 120);
    expect(fitScale(400, 100)).toBe(SMALLEST_SCALE);
    expect(fitScale(400, 100, SMALLEST_BUTTON_SCALE)).toBe(SMALLEST_BUTTON_SCALE);
  });

  it('a note is broken into lines that fit at its smaller size', () => {
    const { lines, scale } = noteLines('one two three four five six seven eight nine ten', 60, chars);
    expect(scale).toBe(SMALLEST_SCALE);
    expect(lines.length).toBeGreaterThan(1);
    for (const line of lines) expect(chars(line) * scale).toBeLessThanOrEqual(60);
  });

  it('a smaller text keeps the middle of its capitals', () => {
    expect(centredOffset(1)).toBe(0);
    expect(centredOffset(0.8)).toBeCloseTo(0.7);
  });
});

describe('a row of choices in boxes', () => {
  const end = (r: { widths: number[]; gap: number }) => r.widths.reduce((a, b) => a + b, 0) + r.gap * (r.widths.length - 1);
  it('gives short words boxes of one size, well apart', () => {
    expect(boxRow([12, 8], 150)).toEqual({ widths: [28, 28], gap: 6 });
  });

  it('narrows the boxes and the gaps to the room, each word still whole in its box, and never passes the room', () => {
    for (const words of [[30, 30, 30], [40, 38, 30, 20], [60, 60, 60, 60]]) {
      const row = boxRow(words, 150);
      expect(end(row)).toBeLessThanOrEqual(150);
      if (words.reduce((a, b) => a + b, 0) < 130) row.widths.forEach((w, i) => expect(w).toBeGreaterThanOrEqual(words[i]! + 4));
    }
    expect(boxRow([], 150)).toEqual({ widths: [], gap: 6 });
  });
});

describe('boxRows: more choices than one row holds', () => {
  const end = (row: { widths: number[]; gap: number }) => row.widths.reduce((a, b) => a + b, 0) + row.gap * (row.widths.length - 1);

  it('keeps one row while every word stands whole in it', () => {
    expect(boxRows([30, 30, 30], 150)).toEqual([boxRow([30, 30, 30], 150)]);
    expect(boxRows([], 150)).toEqual([]);
  });

  it('takes as few rows as leave every word whole, in their order, however many there are', () => {
    for (let count = 1; count <= 24; count++) {
      const words = Array.from({ length: count }, (_, i) => 24 + ((i * 17) % 30));
      const rows = boxRows(words, 160);
      const widths = rows.flatMap((row) => row.widths);
      expect(widths).toHaveLength(count);
      widths.forEach((w, i) => expect(w).toBeGreaterThanOrEqual(words[i]! + 4));
      for (const row of rows) expect(end(row)).toBeLessThanOrEqual(160);
      expect(rows.length).toBeLessThanOrEqual(Math.ceil(words.reduce((a, b) => a + b + 6, 0) / 160) + 1);
    }
  });
});
