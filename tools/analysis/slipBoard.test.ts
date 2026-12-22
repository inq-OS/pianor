// Covers the slip board of core_19 rule 7: its counts, its hidden controls, and that it never comes out short.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import type { Chart } from '../../src/core/chart';
import { spellingToMidi } from '../../src/core/chart/pitch';
import { compilePiece } from '../../src/core/piece/compile';
import { listPieceFolders } from '../piece/folder';
import { BOARD_CONTROLS, BOARD_SLIPS, controlSwaps, slipBoard } from './slipBoard';

let charts: Chart[] = [];
beforeAll(() => {
  charts = listPieceFolders('content/pieces').flatMap((id) => {
    const read = (file: string) => readFileSync(join('content/pieces', id, file), 'utf-8');
    return compilePiece({ abc: read('piece.abc'), meta: read('piece.meta.json') }).chart ?? [];
  });
});

describe('the slip board (core_19 rule 7)', () => {
  it.each(['sign', 'scale'] as const)('core_19.AC16 holds twenty %s slips and four controls, told apart in the key only', (by) => {
    const { sheet, key } = slipBoard(charts, by, 'slip-1');
    expect(key.filter((e) => e.control)).toHaveLength(BOARD_CONTROLS);
    expect(key.filter((e) => !e.control)).toHaveLength(BOARD_SLIPS);
    expect(sheet.match(/^== s\d\d ==$/gm)).toHaveLength(BOARD_SLIPS + BOARD_CONTROLS);
    expect(sheet).not.toMatch(/control/i);
    expect(slipBoard(charts, by, 'slip-1')).toEqual({ sheet, key });
  });

  it('a control swaps a note for another of the plain chord its bar makes', () => {
    const swaps = charts.flatMap((chart) => controlSwaps({ chart, bars: { from: 0, to: chart.bars.length - 1 } }, 'scale').map((c) => ({ chart, c })));
    expect(swaps.length).toBeGreaterThan(0);
    for (const { chart, c } of swaps) {
      const chord = new Set(chart.notes.filter((n) => n.bar === c.note.bar).map((n) => n.midi % 12));
      expect(chord.size).toBe(3);
      expect(chord).toContain(spellingToMidi(c.heard) % 12);
      expect(spellingToMidi(c.heard) % 12).not.toBe(c.note.midi % 12);
    }
  });

  it('says so when the pieces cannot fill it', () => {
    expect(() => slipBoard(charts.slice(0, 2), 'scale', 'slip-1')).toThrow(/only \d+ slips/);
  });
});
