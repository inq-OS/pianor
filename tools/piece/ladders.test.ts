// Covers core_22.AC10.
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { loadLadders } from './ladders';

const dir = mkdtempSync(join(tmpdir(), 'ladders-'));
afterAll(() => rmSync(dir, { recursive: true, force: true }));

describe('loading the concept ladders for the tools (core_22.AC10)', () => {
  it('core_22.AC10 reads the shipped ladders, none from a missing folder, and names the file a refused ladder came from', () => {
    expect(loadLadders(join(import.meta.dirname, '../../content/ladders')).map((l) => l.id)).toEqual(['ear', 'hands', 'intervals', 'reading-across', 'reading-c2', 'reading-c3', 'reading-c4', 'reading-c5', 'reading-c6', 'reading-g2', 'reading-g4', 'values']);
    expect(loadLadders(join(dir, 'nope'))).toEqual([]);
    writeFileSync(join(dir, 'broken.json'), JSON.stringify({ schemaVersion: 2 }));
    expect(() => loadLadders(dir)).toThrow(/broken\.json/);
  });
});
