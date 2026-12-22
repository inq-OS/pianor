// Every ladder in content/ladders reads and keeps the ladder rules (core_22.AC1): numbered 1, 2, 3 ..., each level adds
// something new, every source it names is listed. The reading ladder reaches every key of the keyboard (core_22.AC2). Each
// level's example, the one its sheet shows, holds everything the level adds and has exactly that level (core_22.AC8): a
// level means what its line says. The ear ladder holds everything the ear trainer asks (core_22.AC15).
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { PIECE_HIGH, PIECE_LOW } from '../../src/core/chart/pitch';
import { demandOf, findThings, furthestReading, judgeConcept, ladderProblems, levelItems, parseLadder, readingAllowed, readingBranches, thingsOf } from '../../src/core/concepts';
import { earItem } from '../../src/core/trainer/trainerItems';
import { earLevelsSchema } from '../../src/core/trainer/earLevels';
import earLevelsJson from '../../content/trainer/ear-levels.json';
import { compilePiece } from '../../src/core/piece/compile';
import { ladderExample } from '../../tools/analysis/ladderExamples';

const folder = join(import.meta.dirname, '../../content/ladders');
const files = readdirSync(folder).filter((name) => name.endsWith('.json'));
const ladders = files.map((name) => ({ name, ladder: parseLadder(JSON.parse(readFileSync(join(folder, name), 'utf8'))) }));

describe('the concept ladders in content/ladders (core_22.AC1)', () => {
  it('core_22.AC1 holds at least the reading ladder', () => {
    expect(files).toContain('reading-c4.json');
  });

  it.each(ladders)('core_22.AC1 $name keeps the ladder rules and is named for its id', ({ name, ladder }) => {
    expect(ladderProblems(ladder)).toEqual([]);
    expect(name).toBe(`${ladder.id}.json`);
  });
});

describe('the reading ladder in its branches (core_22.AC2, AC19)', () => {
  const branches = readingBranches(ladders.map((l) => l.ladder));
  const tops = Object.fromEntries(branches.map((l) => [l.id, l.levels.length]));

  it('core_22.AC2 at its top holds every key of the keyboard on some staff, and nothing beyond it', () => {
    const all = readingAllowed(branches, tops);
    const keys = new Set([...all.treble, ...all.bass]);
    for (let midi = PIECE_LOW; midi <= PIECE_HIGH; midi++) expect(keys.has(midi), `MIDI ${midi}`).toBe(true);
    for (const midi of keys) expect(midi >= PIECE_LOW && midi <= PIECE_HIGH, `MIDI ${midi}`).toBe(true);
    expect(all.bothStaves).toBe(true);
  });

  it('core_22.AC2 starts with the white keys around middle C on the treble staff, as the note trainer does', () => {
    expect([...readingAllowed(branches, { 'reading-c4': 4 }).treble]).toEqual([60, 62, 64, 65, 67]);
    expect(readingAllowed(branches, { 'reading-c4': 4 }).bass.size).toBe(0);
  });

  it('core_22.AC19 no note stands on two branches, the branches have a place each, and each grows from levels of the ones before it', () => {
    const things = branches.flatMap((l) => l.levels.flatMap((x) => thingsOf(x.rule)));
    expect(things.filter((x, i) => things.indexOf(x) !== i)).toEqual([]);
    expect(branches.map((l) => l.branch?.order)).toEqual(branches.map((_, i) => i + 1));
    branches.forEach((l, i) => {
      for (const [id, level] of Object.entries(l.branch!.after)) {
        const from = branches.findIndex((b) => b.id === id);
        expect(from >= 0 && from < i && level <= tops[id]!, `${l.id} after ${id} ${level}`).toBe(true);
      }
    });
  });
});

describe('each level finds its own example (core_22.AC8)', () => {
  // the ear ladder is asked by the ear trainer, never found in written music (core_22 rule 15): its sheet's examples only show it
  const cases = ladders.filter(({ ladder }) => ladder.kind !== 'ear').flatMap(({ ladder }) => ladder.levels.map((level) => ({ ladder, level, name: `${ladder.id} ${level.level}: ${level.adds}` })));

  it.each(cases)('core_22.AC8 $name', ({ ladder, level }) => {
    const { abc, hands } = ladderExample(ladder, level.level, ladders.map((l) => l.ladder));
    const compiled = compilePiece({ abc, meta: JSON.stringify({ id: 'example', title: 'Example', level: 1, status: 'draft', hands, phrases: [], source: 'made', license: 'NaN', generator: { kind: 'manual' } }) });
    expect(compiled.diagnostics.filter((d) => d.severity === 'error').map((d) => d.message)).toEqual([]);
    const example = compiled.chart!;
    // the ladder with the other branches of its kind (rule 19): the example's known notes may stand on them
    const report = demandOf(example, ladders.map((l) => l.ladder).filter((l) => l.kind === ladder.kind));
    expect(report.beyond).toEqual([]);
    expect(report.demand[ladder.id]).toBe(level.level);
    const found = new Set(findThings(example, ladder.kind).map((f) => f.thing));
    for (const thing of thingsOf(level.rule)) expect(found.has(thing), thing).toBe(true);
  });
});

describe('the ear ladder (core_22.AC15)', () => {
  const ear = ladders.find((l) => l.ladder.id === 'ear')!.ladder;
  const top = levelItems(ear, ear.levels.length);

  it('core_22.AC15 at its top holds every note and every interval, up and down, the ear trainer can ask', () => {
    const table = earLevelsSchema.parse(earLevelsJson);
    for (const row of table.levels) {
      for (const a of row.keys) {
        expect(top.has(earItem([a])), `ear:${a}`).toBe(true);
        if (row.mode === 'two') for (const b of row.keys) expect(top.has(earItem([a, b])), earItem([a, b])).toBe(true);
      }
    }
  });

  it('core_22.AC15 starts with the trainer\'s first notes, C4, E4 and G4', () => {
    expect([...levelItems(ear, 1)]).toEqual(['ear:60', 'ear:64', 'ear:67']);
  });

  it.each(ear.levels)('core_22.AC15 level $level has an example on the staff: $adds', (level) => {
    const { abc, hands } = ladderExample(ear, level.level);
    const compiled = compilePiece({ abc, meta: JSON.stringify({ id: 'example', title: 'Example', level: 1, status: 'draft', hands, phrases: [], source: 'made', license: 'NaN', generator: { kind: 'manual' } }) });
    expect(compiled.diagnostics.filter((d) => d.severity === 'error').map((d) => d.message)).toEqual([]);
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
    expect(furthestReading(ladders.map((l) => l.ladder), report.demand)).not.toBeNull();
    const rareSpelling = / ([A-G](##|bb)|E#|B#|Cb|Fb)\d$/;
    expect(report.beyond.filter((b) => b.ladder.startsWith('reading-') && !rareSpelling.test(b.thing)).map((b) => b.thing)).toEqual([]);
  });

  it.each(charts)('core_22.AC17 $folder: a level concept holds at its demand on each ladder and not one below', ({ chart }) => {
    const all = ladders.map((l) => l.ladder);
    const report = demandOf(chart, all);
    for (const ladder of all) {
      if (report.beyond.some((b) => all.find((l) => l.id === b.ladder)!.kind === ladder.kind)) continue;
      const top = report.demand[ladder.id] ?? 0;
      expect(judgeConcept({ level: { ladder: ladder.id, max: top } }, { chart, ladders: all }).holds).toBe(true);
      if (top > 0) expect(judgeConcept({ level: { ladder: ladder.id, max: top - 1 } }, { chart, ladders: all }).holds).toBe(false);
    }
  });
});
