// Every ladder in content/ladders reads and keeps the ladder rules (core_22.AC1): numbered 1, 2, 3 ..., each level adds
// something new, every source it names is listed. The reading ladder reaches every key of the keyboard (core_22.AC2). Each
// level's example, the one its sheet shows, holds everything the level adds and has exactly that level (core_22.AC8): a
// level means what its line says.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { PIECE_HIGH, PIECE_LOW } from '../../src/core/chart/pitch';
import { demandOf, findThings, ladderProblems, parseLadder, readingAllowed, thingsOf } from '../../src/core/concepts';
import { compilePiece } from '../../src/core/piece/compile';
import { ladderExample } from '../../tools/analysis/ladderExamples';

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

describe('each level finds its own example (core_22.AC8)', () => {
  const cases = ladders.flatMap(({ ladder }) => ladder.levels.map((level) => ({ ladder, level, name: `${ladder.id} ${level.level}: ${level.adds}` })));

  it.each(cases)('core_22.AC8 $name', ({ ladder, level }) => {
    const { abc, hands } = ladderExample(ladder, level.level);
    const compiled = compilePiece({ abc, meta: JSON.stringify({ id: 'example', title: 'Example', level: 1, status: 'draft', hands, phrases: [], source: 'made', license: 'NaN', generator: { kind: 'manual' } }) });
    expect(compiled.diagnostics.filter((d) => d.severity === 'error').map((d) => d.message)).toEqual([]);
    const example = compiled.chart!;
    const report = demandOf(example, [ladder]);
    expect(report.beyond).toEqual([]);
    expect(report.demand[ladder.id]).toBe(level.level);
    const found = new Set(findThings(example, ladder.kind).map((f) => f.thing));
    for (const thing of thingsOf(level.rule)) expect(found.has(thing), thing).toBe(true);
  });
});

describe('the demand of the shipped pieces (core_22.AC4)', () => {
  const pieces = join(import.meta.dirname, '../../content/pieces');
  const charts = readdirSync(pieces, { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => e.name).flatMap((folder) => {
    const chart = compilePiece({ abc: readFileSync(join(pieces, folder, 'piece.abc'), 'utf8'), meta: readFileSync(join(pieces, folder, 'piece.meta.json'), 'utf8') }).chart;
    return chart ? [{ folder, chart }] : [];
  });

  it.each(charts)('core_22.AC4 $folder gets a level on each ladder, and every note it reads is on the reading ladder', ({ chart }) => {
    const report = demandOf(chart, ladders.map((l) => l.ladder));
    for (const { ladder } of ladders) expect(Object.keys(report.demand)).toContain(ladder.id);
    expect(report.demand.reading).toBeGreaterThan(0);
    const rareSpelling = / ([A-G](##|bb)|E#|B#|Cb|Fb)\d$/;
    expect(report.beyond.filter((b) => b.ladder === 'reading' && !rareSpelling.test(b.thing)).map((b) => b.thing)).toEqual([]);
  });
});
