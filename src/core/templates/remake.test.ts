// Covers core_21.AC33: a made pair made again with one argument changed (rule 30).
import { describe, expect, it } from 'vitest';
import levelsJson from '../../../content/curriculum/levels.json';
import stylesJson from '../../../content/pieces/styles.json';
import cellsJson from '../../../content/templates/rhythm-cells.json';
import figuresJson from '../../../content/templates/figures.json';
import beatJson from '../../../content/templates/beat-figures.json';
import formsJson from '../../../content/templates/forms.json';
import cadencesJson from '../../../content/templates/cadences.json';
import handCellsJson from '../../../content/templates/rhythm-cells-by-hand.json';
import { levelsFileSchema } from '../chart';
import { parseStyleList } from '../properties/styles';
import { parseTemplates, poolFor, remake, type Cadence, type Figure, type Form, type HandCell, type MadePair, type PoolContext, type RhythmCell } from './index';
import { shippedLadders } from '../../../tests/helpers/ladders';

const { levels } = levelsFileSchema.parse(levelsJson);
const t = <T>(json: unknown) => parseTemplates(json).templates as unknown as T[];
const repo = { cells: t<RhythmCell>(cellsJson), figures: t<Figure>(figuresJson), beatFigures: t<Figure>(beatJson), forms: t<Form>(formsJson), cadences: t<Cadence>(cadencesJson), handCells: t<HandCell>(handCellsJson) };
const context: PoolContext = { ladders: shippedLadders('reading', 'values', 'intervals', 'ear', 'hands'), repo, levels, styles: parseStyleList(stylesJson), selfBand: false };
const midis = (p: MadePair) => p.chart.notes.map((n) => `${n.track}:${n.tick}:${n.midi}`);
const ok = (result: ReturnType<typeof remake>) => {
  if (!result.ok) throw new Error(result.reason);
  return result;
};

describe('a made pair made again with one argument changed (core_21 rule 30)', () => {
  const pairs = poolFor({ ladder: 'values', level: 3, levels: { 'reading-c4': 6, 'reading-c3': 3, 'reading-g4': 2, 'reading-c5': 1, intervals: 4 }, count: 90, seed: 'ac33' }, context).pairs;
  // the pair these tests change: C major with a B (F sharp in the key test) and a later bar of three notes on one figure that ends no phrase, so no cadence hangs on it (the figure test)
  const threeNoteBar = (p: MadePair) => p.derivation.bars.findIndex((b, i) => i > 0 && i % (p.derivation.bars.length / 2) !== p.derivation.bars.length / 2 - 1 && b.figures.length === 1 && b.pitches.filter((n) => n !== null).length === 3);
  const cMajor = pairs.find((p) => p.derivation.signature.fifths === 0 && !p.derivation.signature.minor && p.derivation.texture === null && p.chart.notes.some((n) => n.spelling.step === 'B') && threeNoteBar(p) > 0)!;

  it('core_21.AC33 keeps every note where nothing changes, and remakes the same for the same pair and change', () => {
    expect(cMajor).toBeDefined();
    const same = ok(remake(cMajor, { kind: 'texture', texture: null }, context));
    expect(midis(same.pair)).toEqual(midis(cMajor));
    expect(same.moved).toEqual({});
    expect(same.pair.derivation.remade).toEqual({ from: cMajor.id, change: { kind: 'texture', texture: null } });
    expect(remake(cMajor, { kind: 'key', fifths: 1 }, context)).toEqual(remake(cMajor, { kind: 'key', fifths: 1 }, context));
  });

  it('core_21.AC33 another key plays the same degrees and moves no ladder but reading', () => {
    const g = ok(remake(cMajor, { kind: 'key', fifths: 1 }, context));
    expect(g.pair.derivation.key).toBe('G major');
    expect(g.pair.chart.notes.filter((n) => n.spelling.step === 'F').every((n) => n.spelling.alter === 1)).toBe(true); // every F is the key's F sharp
    // each note moved by the same number of letters
    const letters = (p: MadePair) => p.chart.notes.map((n) => n.spelling.octave * 7 + 'CDEFGAB'.indexOf(n.spelling.step));
    const shifts = new Set(letters(g.pair).map((l, i) => l - letters(cMajor)[i]!));
    expect(shifts.size).toBe(1);
    expect(Object.keys(g.moved).filter((l) => !l.startsWith('reading-'))).toEqual([]);
  });

  it('core_21.AC38 a remade tune in a harmonic minor brought in for a new note never steps over the gap below its raised seventh', () => {
    const harmonic = poolFor({ ladder: 'reading-c5', level: 9, count: 12, seed: 'gap' }, context).pairs.filter((p) => p.derivation.signature.harmonic);
    const made = harmonic.flatMap((p) => p.derivation.bars.flatMap((b, bar) => {
      const notes = b.pitches.filter((n) => n !== null).length;
      return repo.figures.filter((f) => f.steps.length === notes).slice(0, 12).flatMap((f) => {
        const result = remake(p, { kind: 'figure', bar, figure: f.id }, context);
        return result.ok ? [result.pair] : [];
      });
    }));
    expect(made.length).toBeGreaterThan(0);
    for (const { derivation, abc } of made) {
      // the gap lies under the raised seventh: its letter is one below the home note's
      const seventh = (((derivation.signature.fifths * 4 + 5 - 1) % 7) + 7) % 7;
      const tune = derivation.bars.flatMap((b) => b.pitches.filter((n): n is number => n !== null));
      expect(tune.some((n, i) => i > 0 && Math.abs(n - tune[i - 1]!) === 1 && Math.max(n, tune[i - 1]!) % 7 === seventh), abc).toBe(false);
    }
  }, 60_000);

  it('core_21.AC33 a key of three or more sharps or flats is written by its name', () => {
    // every note of the keys is read here, so only the key decides
    const every: PoolContext = { ...context, ladders: context.ladders.map((l) => ({ ...l, levels: l.levels.map((level) => (level.rule.kind === 'reading' && level.rule.notes ? { ...level, rule: { ...level.rule, notes: level.rule.notes.flatMap((n) => [n, ...['#', 'b'].map((a) => `${n[0]}${a}${n.at(-1)}`)]) } } : level)) })) };
    for (const [fifths, name] of [[3, 'A major'], [-4, 'Ab major'], [7, 'C# major']] as const) {
      const { pair } = ok(remake(cMajor, { kind: 'key', fifths }, every));
      expect(pair.derivation.key).toBe(name);
      expect(pair.chart.keyMap[0]!.fifths).toBe(fifths);
    }
  });

  it('core_21.AC33 the neighbours brought closer keep every other note, and a tune with none is refused with its reason', () => {
    const every: PoolContext = { ...context, ladders: context.ladders.map((l) => ({ ...l, levels: l.levels.map((level) => (level.rule.kind === 'reading' && level.rule.notes ? { ...level, rule: { ...level.rule, notes: level.rule.notes.flatMap((n) => [n, `${n[0]}#${n.at(-1)}`]) } } : level)) })) };
    const tunes = poolFor({ ladder: 'intervals', level: 2, levels: { 'reading-c4': 5, values: 3, hands: 1 }, count: 8, seed: 'neighbours' }, context).pairs;
    const results = tunes.map((p) => ({ p, r: remake(p, { kind: 'neighbours' }, every) }));
    const raised = results.flatMap(({ p, r }) => (r.ok ? [{ from: p.chart.notes, to: r.pair.chart.notes }] : []));
    expect(raised.length, results.map(({ r }) => (r.ok ? 'ok' : r.reason)).join('; ')).toBeGreaterThan(0);
    for (const { from, to } of raised) {
      const moved = to.map((n, i) => n.midi - from[i]!.midi);
      // a lower neighbour goes up, an upper one down, each to a half step from the note after it
      expect(moved.some((m) => m !== 0)).toBe(true);
      expect(new Set(moved.filter((m) => m !== 0)).size).toBe(1); // one remake brings them all from the same side
      expect(moved.every((m, i) => m === 0 || (Math.abs(m) === 1 && to[i + 1]!.midi === to[i]!.midi + m))).toBe(true);
    }
    expect([...results.map(({ r }) => r), ...pairs.map((p) => remake(p, { kind: 'neighbours' }, every))].some((r) => !r.ok && r.reason === 'no neighbour to bring closer')).toBe(true);
  });

  it('core_21.AC33 another figure in one bar starts on its first note; another cell keeps the notes in order', () => {
    const at = threeNoteBar(cMajor);
    expect(at).toBeGreaterThan(0);
    const before = cMajor.derivation.bars[at]!.pitches.filter((p): p is number => p !== null);
    const result = remake(cMajor, { kind: 'figure', bar: at, figure: 'fig-u1-0' }, context);
    expect(result).toMatchObject({ ok: true });
    if (result.ok) {
      const bar = result.pair.derivation.bars[at]!;
      expect(bar.figures).toEqual(['fig-u1-0']);
      expect(bar.pitches.filter((p) => p !== null)).toEqual([before[0], before[0]! + 1, before[0]!]);
    }
    expect(remake(cMajor, { kind: 'figure', bar: at, figure: 'fig-u1' }, context)).toEqual({ ok: false, reason: 'the figure holds 2 notes, the bar 3' });
    const cell = cMajor.derivation.bars[at]!.cell;
    // not every rhythm leaves a phrase the rules still read as one: the first that does
    const others = repo.cells.filter((c) => c.id !== cell && c.id.startsWith(cell.slice(0, 4)) && c.lengths.filter((l) => !l.rest).length === 3 && c.lengths.every((l) => !l.tie));
    const recelled = others.map((c) => remake(cMajor, { kind: 'cell', bar: at, cell: c.id }, context)).find((r) => r.ok)!;
    expect(recelled).toMatchObject({ ok: true });
    if (recelled.ok) expect(recelled.pair.derivation.bars[at]!.pitches.filter((p) => p !== null)).toEqual(before);
    expect(remake(cMajor, { kind: 'cell', bar: at, cell: 'nothing' }, context)).toEqual({ ok: false, reason: 'no rhythm cell nothing' });
  });

  it('core_21.AC39 a left hand is not added under a tune that would lean on a clash with it', () => {
    const added = pairs.filter((p) => p.derivation.texture === null).map((p) => remake(p, { kind: 'texture', texture: 'held-home' }, context));
    expect(added.some((r) => r.ok)).toBe(true);
    expect(added.flatMap((r) => (r.ok ? [] : [r.reason]))).toContain('a bar leans on a clash with the held left hand');
  });

  it('core_21.AC33 a left hand asked to move to the fifth moves there, or is refused', () => {
    const asked = pairs.map((p) => remake(p, { kind: 'texture', texture: 'home-fifth' }, context));
    const made = asked.flatMap((r) => (r.ok ? [r.pair.derivation.texture] : []));
    expect(made.length).toBeGreaterThan(0);
    expect(new Set(made)).toEqual(new Set(['home-fifth']));
  });

  it('core_21.AC33 a left hand added holding the home note raises the hands ladder', () => {
    const withLeft = pairs.map((p) => remake(p, { kind: 'texture', texture: 'held-home' }, context)).find((r) => r.ok);
    expect(withLeft, pairs.map((p) => { const r = remake(p, { kind: 'texture', texture: 'held-home' }, context); return r.ok ? 'ok' : r.reason; }).join('; ')).toBeDefined();
    const { pair, moved } = ok(withLeft!);
    expect(['held-home', 'home-fifth']).toContain(pair.derivation.texture); // the left hand may move to the fifth under an open question, as at its hands level
    expect(moved['hands']).toBeGreaterThan(0);
    expect(new Set(pair.chart.tracks.map((tr) => tr.hand ?? tr.id)).size).toBe(2);
  });
});
