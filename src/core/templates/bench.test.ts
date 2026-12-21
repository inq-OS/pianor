// The generator workbench's knobs, pins and marks (ft_1_69).
import { describe, expect, it } from 'vitest';
import levelsJson from '../../../content/curriculum/levels.json';
import stylesJson from '../../../content/pieces/styles.json';
import tonalJson from '../../../content/bank/tonal-model.json';
import cellsJson from '../../../content/templates/rhythm-cells.json';
import figuresJson from '../../../content/templates/figures.json';
import beatJson from '../../../content/templates/beat-figures.json';
import formsJson from '../../../content/templates/forms.json';
import cadencesJson from '../../../content/templates/cadences.json';
import handCellsJson from '../../../content/templates/rhythm-cells-by-hand.json';
import { levelsFileSchema } from '../chart';
import { compilePiece } from '../piece/compile';
import { parseStyleList } from '../properties/styles';
import { shippedLadders } from '../../../tests/helpers/ladders';
import {
  BENCH_MARKS_SCHEMA_VERSION, DEFAULT_SWITCHES, REMAKE_KINDS, turnContextKnob, EMPTY_BENCH_MARKS, KNOB_NAMES, REQUEST_KNOBS, benchDraw, benchKey, companyLevel, firstRequest, knobValue,
  MADE_DRAFT_ID, figureSteps, keyName, madeDraft, movedWords, remake, remakeCandidates, remakeChoices, markLine, matchesPins, parseBenchMarks, parseTemplates, parseTonalModel, pinChoices, switchedContext, pinNames, serializeBenchMarks, turnKnob, withMark,
  type MakingRepository, type PoolContext, type PoolRequest,
} from './index';

const ladders = shippedLadders('reading', 'values', 'intervals', 'ear');
const read = (json: unknown) => parseTemplates(json).templates;
const repo = {
  cells: read(cellsJson), figures: read(figuresJson), beatFigures: read(beatJson), forms: read(formsJson), cadences: read(cadencesJson), handCells: read(handCellsJson),
} as unknown as MakingRepository;
const context: PoolContext = { ladders, repo, levels: levelsFileSchema.parse(levelsJson).levels, styles: parseStyleList(stylesJson) };
const knobs = { ladders };

describe('the workbench knobs (ft_1_69 rule 2)', () => {
  it('ft_1_69.AC1 every field of the request has a knob, and the knobs name no field the request lacks', () => {
    const request: Required<PoolRequest> = { ladder: 'reading-c4', level: 3, levels: { values: 3 }, count: 8, seed: 's', style: 'cool' };
    expect([...KNOB_NAMES].sort()).toEqual(Object.keys(request).sort());
    for (const name of KNOB_NAMES) expect(knobValue(request, name, knobs)).not.toBe('');
  });

  it('offers the made ladders only, and a new asked ladder starts at its first level', () => {
    const start = firstRequest(knobs, 'a');
    expect(REQUEST_KNOBS.ladder.choices(knobs)).toEqual(['reading-c4', 'reading-c3', 'reading-g4', 'reading-c5', 'reading-g2', 'reading-c2', 'reading-c6', 'reading-across', 'values', 'intervals']);
    const next = turnKnob({ ...start, level: 9 }, 'ladder', 1, knobs);
    expect(next.ladder).toBe('reading-c3');
    expect(next.level).toBe(REQUEST_KNOBS.level.range(knobs, next).min);
    // round: back from the first ladder is the last
    expect(turnKnob(start, 'ladder', -1, knobs).ladder).toBe('intervals');
  });

  it('keeps a number in its range and turns a company level of another ladder only', () => {
    const start = firstRequest(knobs, 'a');
    expect(turnKnob(start, 'count', -100, knobs).count).toBe(1);
    expect(turnKnob(start, 'level', 1000, knobs).level).toBe(REQUEST_KNOBS.level.range(knobs, start).max);
    const company = turnKnob(start, 'levels', 2, knobs, 'values');
    expect(companyLevel(company, 'values')).toBe(companyLevel(start, 'values') + 2);
    expect(turnKnob(start, 'levels', 1, knobs, 'reading-c4')).toBe(start);
    expect(knobValue(company, 'levels', knobs)).toBe(`0 0 0 0 0 0 0 ${companyLevel(company, 'values')} ${companyLevel(company, 'intervals')}`);
  });

  it('turns an optional choice off and on again', () => {
    const start = firstRequest(knobs, 'a');
    const styled = turnKnob(start, 'style', 1, knobs);
    expect(styled.style).toBe('manouche');
    expect('style' in turnKnob(turnKnob(styled, 'style', 1, knobs), 'style', 1, knobs)).toBe(false);
    expect(knobValue(start, 'style', knobs)).toBe('-');
  });
});

describe('the workbench draws (ft_1_69 rule 3)', () => {
  const request: PoolRequest = { ladder: 'reading-c3', level: 3, count: 4, seed: 'bench-test' };

  it('ft_1_69.AC2 pins keep only matching pairs, and the same knobs and seed give the same pairs', () => {
    const plain = benchDraw(request, {}, context);
    expect(plain.pairs).toHaveLength(4);
    const names = pinNames(plain.pairs.map((p) => p.derivation));
    expect(names).toEqual(expect.arrayContaining(['form', 'meter', 'key', 'hand']));
    expect(names).not.toContain('seed');
    const key = plain.pairs[0]!.derivation.key;
    const pinned = benchDraw(request, { key }, context);
    expect(pinned.pairs.length).toBeGreaterThan(0);
    for (const p of pinned.pairs) expect(p.derivation.key).toBe(key);
    expect(pinned.drawn).toBeGreaterThanOrEqual(pinned.pairs.length);
    expect(benchDraw(request, { key }, context).pairs.map((p) => p.abc)).toEqual(pinned.pairs.map((p) => p.abc));
  });

  it('a switch of the context reaches the draw: the load held by the pairs\' own band, or not held', () => {
    expect(benchDraw(request, {}, context).held).not.toBe('none');
    expect(benchDraw(request, {}, context, 200, { ...DEFAULT_SWITCHES, selfBand: false }).held).toBe('none');
  });

  it('the tonal switch draws with the books\' tonal model or without it: the surprise is read only with it', () => {
    const model = parseTonalModel(tonalJson);
    if (!model.ok) throw new Error(model.error);
    const withModel: PoolContext = { ...context, tonal: model.model };
    const on = benchDraw(request, {}, withModel);
    const off = benchDraw(request, {}, withModel, 200, { ...DEFAULT_SWITCHES, tonal: false });
    expect(on.pairs.every((p) => p.tonal.surprise !== null)).toBe(true);
    expect(off.pairs.every((p) => p.tonal.surprise === null && p.tonal.keyFit > 0)).toBe(true);
    expect(off.refused.some((r) => /books do/.test(r.reason))).toBe(false);
    expect('tonal' in switchedContext(withModel, { ...DEFAULT_SWITCHES, tonal: false })).toBe(false);
    expect(markLine(on.pairs[0]!, request, {}, null, 'at').tonal).toEqual(on.pairs[0]!.tonal);
  });

  it('the key and tempo knobs write every pair in the one signature and at the tempo asked', () => {
    const asked = { ...DEFAULT_SWITCHES, key: 0, bpm: 96 };
    const pairs = benchDraw(request, {}, context, 200, asked).pairs;
    expect(pairs.length).toBeGreaterThan(0);
    for (const p of pairs) expect(p.derivation.signature.fifths).toBe(0);
    expect(pairs.every((p) => /^Q:.*96/m.test(p.abc))).toBe(true);
    expect(switchedContext(context, asked)).toMatchObject({ keys: [0], bpm: 96 });
    expect('keys' in switchedContext(context, DEFAULT_SWITCHES)).toBe(false);
  });

  it('turns the key round from six flats through any and C to six sharps, and holds the tempo in its range', () => {
    expect(turnContextKnob(DEFAULT_SWITCHES, 'key', 1).key).toBe(0);
    expect(turnContextKnob(DEFAULT_SWITCHES, 'key', -1).key).toBe(-1);
    expect(turnContextKnob({ ...DEFAULT_SWITCHES, key: 6 }, 'key', 1).key).toBe(-6);
    expect(turnContextKnob({ ...DEFAULT_SWITCHES, bpm: 158 }, 'bpm', 5).bpm).toBe(160);
    expect(turnContextKnob({ ...DEFAULT_SWITCHES, bpm: 42 }, 'bpm', -5).bpm).toBe(40);
  });

  it('keeps fewer than asked when no draw matches, and stops at the most it may draw', () => {
    const none = benchDraw(request, { key: 'no such key' }, context, 12);
    expect(none.pairs).toHaveLength(0);
    expect(none.drawn).toBeLessThanOrEqual(12);
  });

  it('lists a pin\'s choices from the draws, keeping the pinned one', () => {
    const d = benchDraw(request, {}, context).pairs.map((p) => p.derivation);
    expect(pinChoices(d, 'texture', 'held-home')).toContain('held-home');
    expect(matchesPins(d[0]!, {})).toBe(true);
  });
});

describe('the workbench marks (ft_1_69 rule 6)', () => {
  const pair = benchDraw({ ladder: 'values', level: 3, count: 1, seed: 'marks' }, {}, context).pairs[0]!;

  it('ft_1_69.AC3 a mark\'s line carries the pair\'s notes, request, pins and derivation', () => {
    const request: PoolRequest = { ladder: 'values', level: 3, count: 1, seed: 'marks' };
    const line = markLine(pair, request, { key: 'C major' }, { mark: 'weak', note: '  ends   too soon \n' }, '2000-01-01T00:00:00.000Z');
    expect(line).toMatchObject({ schemaVersion: BENCH_MARKS_SCHEMA_VERSION, pairId: pair.id, key: benchKey(pair), abc: pair.abc, mark: 'weak', note: 'ends too soon', request, pins: { key: 'C major' } });
    expect(line.derivation).toBe(pair.derivation);
    expect(JSON.parse(JSON.stringify(line))).toEqual(line);
    expect(markLine(pair, request, {}, null, '2000-01-01T00:00:00.000Z')).toMatchObject({ mark: null, note: '' });
  });

  it('keeps marks by the pair\'s notes, and reads a damaged record as none', () => {
    expect(benchKey(pair)).not.toBe(benchKey({ id: pair.id, abc: `${pair.abc} ` }));
    const marked = withMark(EMPTY_BENCH_MARKS, benchKey(pair), { mark: 'refuse', note: 'x'.repeat(500) });
    expect(marked.marks[benchKey(pair)]!.note).toHaveLength(120);
    expect(parseBenchMarks(serializeBenchMarks(marked))).toEqual(marked);
    expect(withMark(marked, benchKey(pair), null).marks).toEqual({});
    for (const bad of [null, '{', '{"schemaVersion":2,"marks":{}}', '{"schemaVersion":1,"marks":{"a":{"mark":"great","note":""}}}']) expect(parseBenchMarks(bad)).toEqual(EMPTY_BENCH_MARKS);
  });
});

describe('a made pair as a draft piece (ft_1_69 rule 7)', () => {
  it('ft_1_69.AC5 is a draft, licence CC0, under an id that holds its notes, and compiles as written', () => {
    const pair = benchDraw({ ladder: 'reading-c3', level: 3, count: 1, seed: 'draft' }, {}, context).pairs[0]!;
    const draft = madeDraft(pair);
    expect(draft.id).toMatch(MADE_DRAFT_ID);
    expect(draft.id.startsWith(pair.id)).toBe(true);
    expect(draft.id).not.toBe(madeDraft({ ...pair, abc: `${pair.abc} ` }).id);
    const meta = JSON.parse(draft.meta) as { id: string; status: string; license: string; source: string };
    expect(meta).toMatchObject({ id: draft.id, status: 'draft', license: 'CC0-1.0' });
    expect(meta.source).toContain('phrase generator');
    const compiled = compilePiece({ abc: draft.abc, meta: draft.meta });
    expect(compiled.diagnostics.filter((d) => d.severity === 'error')).toEqual([]);
    expect(compiled.chart!.notes.map((n) => [n.tick, n.midi])).toEqual(pair.chart.notes.map((n) => [n.tick, n.midi]));
  });
});

describe('a made pair remade with one argument changed (ft_1_69 slice 3)', () => {
  const withHands: PoolContext = { ...context, ladders: [...ladders, ...shippedLadders('hands')], selfBand: false };
  const pair = benchDraw({ ladder: 'values', level: 3, levels: { 'reading-c4': 7, 'reading-c3': 5, 'reading-g4': 2, intervals: 4 }, count: 2, seed: 'bench-remake' }, {}, withHands).pairs[0]!;

  it('ft_1_69.AC6 offers only the remakes the generator makes, each with how far the demand moved, as a Make gives it', () => {
    expect(REMAKE_KINDS).toEqual(['key', 'cell', 'figure', 'texture', 'neighbours']);
    expect(remakeCandidates(pair, 'neighbours', 0, withHands)).toEqual([{ kind: 'neighbours' }]);
    const neighbours = remakeChoices(pair, 'neighbours', 0, withHands);
    expect(neighbours.tried).toBe(1);
    expect(neighbours.choices.length + (neighbours.refused === null ? 0 : 1)).toBe(1);
    for (const kind of ['key', 'texture', 'figure'] as const) {
      const found = remakeChoices(pair, kind, 1, withHands);
      expect(found.tried).toBe(remakeCandidates(pair, kind, 1, withHands).length);
      expect(found.choices.length).toBeGreaterThan(0);
      for (const choice of found.choices.slice(0, 3)) {
        const made = remake(pair, choice.change, withHands);
        expect(made.ok && made.moved).toEqual(choice.moved);
      }
    }
  });

  it('leaves the pair\'s own key, cell, figure and texture out of the choices', () => {
    const d = pair.derivation;
    expect(remakeCandidates(pair, 'key', 0, withHands)).not.toContainEqual({ kind: 'key', fifths: d.signature.fifths, minor: d.signature.minor });
    expect(remakeCandidates(pair, 'cell', 0, withHands).map((c) => c.kind === 'cell' && c.cell)).not.toContain(d.bars[0]!.cell);
    expect(remakeCandidates(pair, 'texture', 0, withHands)).not.toContainEqual({ kind: 'texture', texture: d.texture });
    expect(remakeCandidates(pair, 'cell', 99, withHands).length).toBeGreaterThan(0);
    expect(remakeChoices(pair, 'cell', 99, withHands)).toMatchObject({ choices: [], refused: 'no bar 100' });
  });

  it('names keys, figures and moves as a musician reads them', () => {
    expect([keyName(0, false), keyName(1, false), keyName(-6, false), keyName(0, true), keyName(1, true), keyName(9, false)]).toEqual(['C', 'G', 'Gb', 'Am', 'Em', '9']);
    expect([figureSteps('fig-u2-0-d1'), figureSteps('fig-0'), figureSteps('walk')]).toEqual(['↑2 0 ↓1', '0', 'walk']);
    expect(movedWords({ reading: 13, hands: -2 })).toBe('reading +13 hands -2');
    expect(movedWords({})).toBe('');
  });
});
