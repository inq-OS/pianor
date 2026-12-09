// Every ladder in content/ladders reads and keeps the ladder rules (core_22.AC1): numbered 1, 2, 3 ..., each level adds
// something new, every source it names is listed. The reading ladder reaches every key of the keyboard (core_22.AC2).
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { PIECE_HIGH, PIECE_LOW } from '../../src/core/chart/pitch';
import { ladderProblems, parseLadder, readingAllowed } from '../../src/core/concepts';

const folder = join(import.meta.dirname, '../../content/ladders');
const files = readdirSync(folder).filter((name) => name.endsWith('.json'));
const ladders = files.map((name) => ({ name, ladder: parseLadder(JSON.parse(readFileSync(join(folder, name), 'utf8'))) }));

describe('the concept ladders in content/ladders (core_22.AC1)', () => {
  it('core_22.AC1 holds at least the reading ladder', () => {
    expect(files).toContain('reading.json');
  });

  it.each(ladders)('core_22.AC1 $name keeps the ladder rules and is named for its id', ({ name, ladder }) => {
    expect(ladderProblems(ladder)).toEqual([]);
    expect(name).toBe(`${ladder.id}.json`);
  });
});

describe('the reading ladder (core_22.AC2)', () => {
  const reading = ladders.find((l) => l.ladder.id === 'reading')!.ladder;
  const top = reading.levels.length;

  it('core_22.AC2 at its top holds every key of the keyboard on some staff, and nothing beyond it', () => {
    const all = readingAllowed(reading, top);
    const keys = new Set([...all.treble, ...all.bass]);
    for (let midi = PIECE_LOW; midi <= PIECE_HIGH; midi++) expect(keys.has(midi), `MIDI ${midi}`).toBe(true);
    for (const midi of keys) expect(midi >= PIECE_LOW && midi <= PIECE_HIGH, `MIDI ${midi}`).toBe(true);
    expect(all.bothStaves).toBe(true);
  });

  it('core_22.AC2 starts with the white keys around middle C on the treble staff, as the note trainer does', () => {
    expect([...readingAllowed(reading, 4).treble]).toEqual([60, 62, 64, 65, 67]);
    expect(readingAllowed(reading, 4).bass.size).toBe(0);
  });
});
