// Every ladder in content/ladders reads and keeps the ladder rules (core_22.AC1): numbered 1, 2, 3 ..., each level adds
// something new, every source it names is listed. The reading ladder reaches every key of the keyboard (core_22.AC2). Each
// level's rule finds its own example and gives it exactly that level (core_22.AC8): a level means what its line says.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { PIECE_HIGH, PIECE_LOW, abcPitch, parseNoteName } from '../../src/core/chart/pitch';
import { NOTE_TICKS, PPQ, type NoteLength } from '../../src/core/chart/time';
import type { Chart } from '../../src/core/chart';
import { demandOf, findThings, ladderProblems, parseLadder, readingAllowed, thingsOf } from '../../src/core/concepts';
import { compilePiece } from '../../src/core/piece/compile';
import { chartFromAbc, chartWith } from '../helpers/charts';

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

type Rule = ReturnType<typeof parseLadder>['levels'][number]['rule'];
const BAR = 4 * PPQ;
const abcNote = (note: string) => {
  const s = parseNoteName(note);
  return `${s.alter === 1 ? '^' : s.alter === -1 ? '_' : ''}${abcPitch(s.step, s.octave)}`;
};
/** The white key `steps` lines and spaces above C4. */
const whiteAbove = (steps: number) => 60 + 12 * Math.floor(steps / 7) + [0, 2, 4, 5, 7, 9, 11][steps % 7]!;
const noteOf = (length: NoteLength, tick = 0) => ({ tick, dur: NOTE_TICKS[length], midi: 60 });

/** A tiny passage made from one level's rule: everything the level adds and, where it needs one, a note before it. */
function exampleOf(rule: Rule): Chart {
  switch (rule.kind) {
    case 'reading': {
      if (rule.bothStaves === true) return chartFromAbc('V:RH\nC4 |\nV:LH\nC4 |');
      const body = rule.notes!.map((note) => `${abcNote(note)}4 |`).join(' ');
      return rule.clef === 'bass' ? chartFromAbc(`V:LH\n${body}`, { hands: ['LH'] }) : chartFromAbc(body);
    }
    case 'values': {
      const notes = (rule.notes ?? []).map((length, i) => noteOf(length, i * BAR));
      const rests = (rule.rests ?? []).map((length, i) => ({ tick: (notes.length + i) * BAR + (length === 'whole' ? 0 : PPQ), dur: length === 'whole' ? BAR : NOTE_TICKS[length], track: 'rh', voice: 1, bar: notes.length + i }));
      const marks = rule.marks ?? [];
      const at = (notes.length + rests.length) * BAR;
      const marked = marks.flatMap((mark, i) => {
        const t = at + i * BAR;
        if (mark === 'tie') return [{ tick: t, dur: PPQ, midi: 60, tieNext: true }, { tick: t + PPQ, dur: PPQ, midi: 60 }];
        if (mark === 'triplet') return [0, 1, 2].map((k) => ({ tick: t + (k * PPQ) / 3, dur: PPQ / 3, midi: 60 }));
        return [{ tick: t, dur: PPQ / 2, midi: 60 }, { tick: t + PPQ / 2, dur: PPQ, midi: 62 }];
      });
      const lead = rests.length > 0 && notes.length === 0 ? [noteOf('quarter', 0)] : [];
      const tuplets = marks.flatMap((mark, i) => (mark === 'triplet' ? [{ track: 'rh', voice: 1, startTick: at + i * BAR, endTick: at + i * BAR + (2 * PPQ) / 3, actual: 3, normal: 2 }] : []));
      const all = [...lead, ...notes, ...marked];
      const end = Math.max(...all.map((n) => n.tick + n.dur), ...rests.map((r) => r.tick + r.dur));
      return chartWith(all, { rests, tuplets, bars: Array.from({ length: Math.ceil(end / BAR) }, (_, i) => ({ index: i, startTick: i * BAR, endTick: (i + 1) * BAR })) });
    }
    case 'intervals':
      return chartWith(rule.steps.flatMap((steps, i) => [{ tick: i * BAR, dur: PPQ, midi: 60 }, { tick: i * BAR + PPQ, dur: PPQ, midi: whiteAbove(steps) }]));
  }
}

describe('each level finds its own example (core_22.AC8)', () => {
  const cases = ladders.flatMap(({ ladder }) => ladder.levels.map((level) => ({ ladder, level, name: `${ladder.id} ${level.level}: ${level.adds}` })));

  it.each(cases)('core_22.AC8 $name', ({ ladder, level }) => {
    const example = exampleOf(level.rule);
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
