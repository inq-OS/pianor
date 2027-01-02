// Covers core_21.AC9 to AC12: pairs made from the templates at a ladder level, checked as pieces, true by construction.
import { describe, expect, it } from 'vitest';
import levelsJson from '../../../content/curriculum/levels.json';
import stylesJson from '../../../content/pieces/styles.json';
import cellsJson from '../../../content/templates/rhythm-cells.json';
import figuresJson from '../../../content/templates/figures.json';
import beatJson from '../../../content/templates/beat-figures.json';
import formsJson from '../../../content/templates/forms.json';
import cadencesJson from '../../../content/templates/cadences.json';
import handCellsJson from '../../../content/templates/rhythm-cells-by-hand.json';
import { levelsFileSchema, sliceChart, type Chart } from '../chart';
import { homeStep, keyAlters, TELLING_DEGREE } from '../chart/key';
import { STEPS } from '../chart/pitch';
import { NOTE_TICKS } from '../chart/time';
import type { Ladder } from '../concepts';
import { profileOf } from '../difficulty';
import { checkPiece } from '../piece/check';
import { pairsForPlay } from '../phrases';
import { parseStyleList } from '../properties/styles';
import { melodiesOf, windowKeys } from '../generate/similarity';
import { BAND_TRIES, cellWeight, closingWeight, insideWeight, companyOf, leansOnClash, levelsFor, madeSource, motifBarsOf, motifOf, motifSummary, MOTIF_SAMPLES, nearestMedian, texturesAllowed, parseTemplates, poolFor, PoolRequestError, remake, dullProblem, marksOf, standsStill, statedDemand, templateProblems, tuneProblems, type Cadence, type Figure, type HandCell, type Form, type MadePair, type PoolContext, type RhythmCell } from './index';
import { shippedLadders } from '../../../tests/helpers/ladders';

// Drawing is the work these tests do, and CI's runners draw about four times slower than a laptop: the time limits
// leave that room (a test near its limit there failed other pull requests).
const { levels } = levelsFileSchema.parse(levelsJson);
const styles = parseStyleList(stylesJson);
const ladders = shippedLadders('reading', 'values', 'intervals', 'ear');
const t = <T>(json: unknown) => parseTemplates(json).templates as unknown as T[];
const repo = { cells: t<RhythmCell>(cellsJson), figures: t<Figure>(figuresJson), beatFigures: t<Figure>(beatJson), forms: t<Form>(formsJson), cadences: t<Cadence>(cadencesJson), handCells: t<HandCell>(handCellsJson) };
const context: PoolContext = { ladders, repo, levels, styles };

/** The levels the repository mined from the pieces and the corpus does not fill, or fills seldom; the others must give a pair at once. */
const UNSERVED: Readonly<Record<string, readonly number[]>> = {
  values: [],
  intervals: [1], // the same note again: a pair of one repeated note cannot end its question away from home
};
const SERVED = Object.fromEntries(
  ladders.filter((l) => l.kind !== 'ear').map((l) => [l.id, l.levels.map((x) => x.level).filter((n) => !UNSERVED[l.id]?.includes(n))]),
) as Record<string, number[]>;

/** The reading branches among levels: the company raises them where the asked thing needs more notes. */
const readingOf = (at: Readonly<Record<string, number>>) => Object.fromEntries(Object.entries(at).filter(([id]) => id.startsWith('reading-')));

describe('made pairs (core_21.AC9 to AC12)', () => {
  it('core_21.AC9 a made pair needs exactly the asked level on its ladder, nothing above the company on the others, and passes the check every piece passes', () => {
    for (const [ladder, served] of Object.entries(SERVED)) {
      for (const level of served) {
        const { pairs } = poolFor({ ladder, level, count: 1, seed: 'ac9' }, context);
        expect(pairs.length, `${ladder} ${level}`).toBe(1);
        for (const made of pairs) {
          expect(made.profile.demand[ladder], `${made.id}\n${made.abc}`).toBe(level);
          for (const [other, d] of Object.entries(made.profile.demand)) if (other !== ladder) expect(d, `${made.id} on ${other}`).toBeLessThanOrEqual(made.derivation.levels[other] ?? 0);
          expect(made.derivation.levels).toMatchObject({ ...levelsFor({ ladder, level, count: 1, seed: 'ac9' }, ladders), ...readingOf(made.derivation.levels) });
          // raising the company never raises the level asked for: draws above it would only be refused
          expect(made.derivation.levels[ladder], made.id).toBe(level);
          expect(made.profile.beyond).toEqual([]);
          expect([made.pair.question.endsHome, made.pair.answer.endsHome, made.pair.confidence]).toEqual([false, true, 'sure']);
          const meta = JSON.stringify({ id: made.id, title: 'x', level: 7, status: 'draft', hands: [made.derivation.hand], phrases: [], styles: ['exercise'], tags: [], source: 's', license: 'CC0-1.0', generator: { kind: 'manual' } });
          expect(checkPiece({ folder: null, abc: made.abc, meta, levels, styles }).diagnostics.filter((d) => d.severity === 'error')).toEqual([]);
        }
      }
    }
  }, 180_000);

  it('core_21.AC40 the answer, which the student plays, shows the level on its own: its new note, step, length, rest or mark', () => {
    for (const ladder of ladders.filter((l) => l.kind === 'reading' || l.kind === 'values' || l.kind === 'intervals')) {
      for (const { level } of ladder.levels) {
        for (const { chart, pair, abc } of poolFor({ ladder: ladder.id, level, count: 3, seed: 'ac40' }, context).pairs) {
          const answer = profileOf(sliceChart(chart, pair.answer.bars.from, pair.answer.bars.to), ladders);
          expect(answer.demand[ladder.id], `${ladder.id} ${level}\n${abc}`).toBe(level);
        }
      }
    }
  }, 180_000);

  it('core_21.AC41 the pairs of every kind of level are made from an idea, wide steps too, and where no idea fits the chain draws', () => {
    for (const [ladder, level, least] of [['reading-c4', 9, 10], ['values', 8, 10], ['intervals', 4, 10], ['intervals', 9, 8], ['intervals', 12, 8]] as const) {
      const { pairs } = poolFor({ ladder, level, count: 12, seed: 'ac41' }, context);
      expect(pairs.length, `${ladder} ${level}`).toBe(12);
      expect(pairs.filter((p) => p.derivation.idea).length, `${ladder} ${level}`).toBeGreaterThanOrEqual(least);
    }
    // the widest steps leave some tunes without room for an idea
    const { pairs } = poolFor({ ladder: 'intervals', level: 15, count: 12, seed: 'ac41' }, context);
    expect(pairs.length).toBe(12);
    expect(pairs.some((p) => !p.derivation.idea)).toBe(true);
  }, 60_000);

  it('core_21.AC41 a tritone is seldom kept in a minor key, where its degrees are not the major\'s', () => {
    const pairs = [4, 5].flatMap((level) => poolFor({ ladder: 'intervals', level, levels: { 'reading-c4': 10, 'reading-c5': 4, 'reading-g4': 3 }, count: 60, seed: 'tritone' }, { ...context, keys: [0] }).pairs.filter((p) => p.derivation.signature.minor));
    const moves = pairs.flatMap((p) => p.chart.notes.filter((n) => n.track === p.chart.tracks[0]!.id).map((n, i, notes) => (i === 0 ? 0 : Math.abs(n.midi - notes[i - 1]!.midi))));
    expect(moves.filter((m) => m === 5).length).toBeGreaterThan(15); // the fourths beside it stay
    expect(moves.filter((m) => m === 6).length).toBeLessThanOrEqual(3); // told by the major's degrees: 11
  }, 60_000);

  it('core_21.AC40 forms of two and of four bars drawn for one pool keep their own chances, so every pool fills', () => {
    for (const [level, seed] of [[10, 'a'], [11, 'a'], [12, 'b']] as const) {
      expect(poolFor({ ladder: 'intervals', level, count: 12, seed }, context).pairs, `intervals ${level}, ${seed}`).toHaveLength(12);
    }
  }, 60_000);

  /** The level's new notes as spelled ("G#4") or its new lengths and rests in ticks ("rest 720"). */
  const newThings = (rule: Ladder['levels'][number]['rule']): string[] => {
    if (rule.kind === 'reading') return [...(rule.notes ?? [])];
    if (rule.kind !== 'values') return [];
    return [...(rule.notes ?? []).map((l) => `note ${NOTE_TICKS[l]}`), ...(rule.rests ?? []).map((l) => `rest ${NOTE_TICKS[l]}`)];
  };
  const SIGN: Readonly<Record<number, string>> = { [-1]: 'b', 0: '', 1: '#' };
  const spelledIn = ({ chart }: { chart: Chart }) => new Set([
    ...chart.notes.flatMap((n) => [`${n.spelling.step}${SIGN[n.spelling.alter]}${n.spelling.octave}`, `note ${n.dur}`]),
    ...chart.rests.map((r) => `rest ${r.dur}`),
  ]);

  it('core_21.AC38 every key and rest a level adds is asked: a dozen pairs, or twice as many as the level\'s new things, show each at least twice', () => {
    for (const ladder of ladders.filter((l) => l.kind !== 'ear')) {
      for (const { level, rule } of ladder.levels) {
        const things = newThings(rule);
        if (things.length < 2) continue; // one new thing is every pair's demand (AC9)
        const { pairs } = poolFor({ ladder: ladder.id, level, count: Math.max(12, 2 * things.length), seed: 'ac38' }, { ...context, selfBand: false });
        const shown = pairs.map(spelledIn);
        for (const thing of things) expect(shown.filter((s) => s.has(thing)).length, `${ladder.id} ${level}: ${thing}`).toBeGreaterThanOrEqual(2);
      }
    }
  }, 180_000);

  it('core_21.AC38 pairs asked one at a time go round the level\'s new keys too', () => {
    const shown = Array.from({ length: 12 }, (_, i) => poolFor({ ladder: 'reading-c4', level: 8, count: 1, seed: `one-${i}` }, context).pairs.map(spelledIn)).flat();
    for (const key of ['C#4', 'D#4', 'F#4', 'G#4']) expect(shown.filter((s) => s.has(key)).length, key).toBeGreaterThanOrEqual(1);
  }, 60_000);

  it('core_21.AC38 a key brought in for a new note never steps over the gap below a raised seventh', () => {
    const pairs = poolFor({ ladder: 'reading-c5', level: 9, count: 12, seed: 'gap' }, { ...context, selfBand: false }).pairs.filter((p) => p.derivation.signature.harmonic);
    expect(pairs.length).toBeGreaterThan(0);
    for (const { chart, abc } of pairs) {
      const right = chart.notes.filter((n) => n.track === chart.notes[0]!.track).sort((a, b) => a.tick - b.tick);
      right.slice(1).forEach((n, i) => {
        const [a, b] = [right[i]!, n].map((x) => x.spelling.octave * 7 + 'CDEFGAB'.indexOf(x.spelling.step));
        if (Math.abs(a! - b!) === 1) expect(Math.abs(right[i]!.midi - n.midi), abc).toBeLessThan(3);
      });
    }
  }, 60_000);

  it('core_21.AC29 a made pair holds what its templates state: its note values are its cells\' stated demand, and its steps reach every figure\'s', () => {
    const cells = new Map([...repo.cells, ...repo.handCells].map((c) => [c.id, c]));
    const figures = new Map([...repo.figures, ...repo.beatFigures].map((f) => [f.id, f]));
    let checked = 0;
    for (const [ladder, served] of Object.entries(SERVED)) {
      for (const level of served) {
        for (const made of poolFor({ ladder, level, count: 2, seed: 'ac29' }, { ...context, selfBand: false }).pairs) {
          const used = made.derivation.bars.map((b) => cells.get(b.cell)!);
          const shown = made.derivation.bars.flatMap((b) => b.figures.flatMap((id) => figures.get(id) ?? []));
          const values = Math.max(0, ...used.map((c) => statedDemand(c, ladders).values ?? 0));
          if (made.derivation.texture === null) expect(made.profile.demand.values, `${made.id}\n${made.abc}`).toBe(values);
          else expect(made.profile.demand.values, made.id).toBeGreaterThanOrEqual(values);
          for (const f of shown) expect(made.profile.demand.intervals, `${made.id} ${f.id}`).toBeGreaterThanOrEqual(statedDemand(f, ladders).intervals ?? 0);
          checked++;
        }
      }
    }
    expect(checked).toBeGreaterThan(100);
  }, 240_000);

  it('core_21.AC30 a level with no band from the books holds its pairs\' load by their own: three drawn for each asked, the nearest the median kept', () => {
    const request = { ladder: 'reading-across', level: 5, count: 6, seed: 'ac30' };
    const plain = poolFor(request, { ...context, selfBand: false });
    const all = poolFor({ ...request, count: 18 }, { ...context, selfBand: false });
    const held = poolFor(request, context);
    expect([plain.held, held.held]).toEqual(['none', 'self']);
    expect(held.pairs.map((p) => p.id)).toEqual(nearestMedian(all.pairs, 6).map((p) => p.id));
    const spread = (pairs: readonly { load: { value: number } }[]) => Math.max(...pairs.map((p) => p.load.value)) - Math.min(...pairs.map((p) => p.load.value));
    expect(spread(held.pairs)).toBeLessThanOrEqual(spread(all.pairs));
    expect(poolFor(request, context).pairs.map((p) => p.abc)).toEqual(held.pairs.map((p) => p.abc));
    expect(poolFor({ ...request, count: 1 }, context).held).toBe('self');
    expect(poolFor(request, { ...context, band: { low: 0, high: 99 } }).held).toBe('given');
  }, 180_000);

  it('core_21.AC30 each way the hands play keeps its share and its own median, and a thin level says its load was not held', () => {
    const base = poolFor({ ladder: 'intervals', level: 3, count: 1, seed: 'ac30-share' }, { ...context, selfBand: false }).pairs[0]!;
    const pair = (load: number, texture: 'held-home' | null) => ({ ...base, load: { ...base.load, value: load }, derivation: { ...base.derivation, texture } });
    const pairs = [pair(1, null), pair(5, null), pair(6, null), pair(9, null), pair(20, 'held-home'), pair(12, 'held-home')];
    expect(nearestMedian(pairs, 3).map((p) => p.load.value)).toEqual([5, 6, 12]);
    expect(nearestMedian(pairs, 1).map((p) => p.load.value)).toEqual([5]);
    expect(poolFor({ ladder: 'intervals', level: 1, count: 2, seed: 'ac30' }, context).held).toBe('none');
  });

  it('core_21.AC30 the made-question source gives the exchange checked pairs at the asked level, held when their load is, the same for the same seed', () => {
    const source = madeSource(context);
    const asked = { ladder: 'intervals', level: 3, count: 2, seed: 'ac30' };
    const questions = source(asked);
    expect(questions).toHaveLength(2);
    for (const q of questions) expect([q.level, q.held, q.pair.confidence, q.id.startsWith('made-')]).toEqual([3, true, 'sure', true]);
    expect(source(asked).map((q) => q.id)).toEqual(questions.map((q) => q.id));
    expect(source({ ...asked, ladder: 'ear' })).toEqual([]);
    expect(madeSource({ ...context, selfBand: false })(asked).every((q) => !q.held)).toBe(true);
  }, 180_000);

  it('core_21.AC9 the student\'s own levels widen the company: more readable notes are used, and never more than given', () => {
    const { pairs } = poolFor({ ladder: 'values', level: 2, levels: { 'reading-c4': 4, 'reading-g4': 2, 'reading-c5': 1, intervals: 4 }, count: 6, seed: 'wide' }, context);
    for (const made of pairs) {
      expect(made.profile.demand).toMatchObject({ 'reading-c3': 0, 'reading-c6': 0, 'reading-across': 0 });
      expect([made.profile.demand['reading-c4']! <= 4, made.profile.demand['reading-g4']! <= 2, made.profile.demand['reading-c5']! <= 1]).toEqual([true, true, true]);
      expect(made.profile.demand.intervals).toBeLessThanOrEqual(4);
    }
    expect(Math.max(...pairs.map((p) => p.profile.demand['reading-g4'] ?? 0))).toBeGreaterThan(0);
  }, 90_000);

  it('core_21.AC10 the phrase rules read each made pair back as exactly one sure question and answer, the same pair the pool gives', () => {
    const { pairs } = poolFor({ ladder: 'intervals', level: 3, count: 6, seed: 'ac10' }, context);
    for (const made of pairs) {
      const read = pairsForPlay(made.chart, made.id);
      expect(read).toHaveLength(1);
      expect(read[0]).toEqual(made.pair);
      expect(made.pair.confidence).toBe('sure');
      expect(made.pair.question.endsHome).toBe(false);
      expect(made.pair.answer.endsHome).toBe(true);
      expect(made.id.startsWith('made-')).toBe(true);
    }
  }, 90_000);

  it('core_21.AC10 the same request gives the same pairs byte for byte, another seed others, and each pair says what it is made of', () => {
    const a = poolFor({ ladder: 'reading-g4', level: 1, count: 3, seed: 'same' }, context).pairs;
    const b = poolFor({ ladder: 'reading-g4', level: 1, count: 3, seed: 'same' }, context).pairs;
    const c = poolFor({ ladder: 'reading-g4', level: 1, count: 3, seed: 'other' }, context).pairs;
    expect(a.map((p) => p.abc)).toEqual(b.map((p) => p.abc));
    expect(a.map((p) => p.abc)).not.toEqual(c.map((p) => p.abc));
    const cells = new Set(repo.cells.map((x) => x.id));
    const figures = new Set([...repo.figures, ...repo.beatFigures].map((x) => x.id));
    for (const made of a) {
      expect(made.derivation.bars).toHaveLength(2 * (made.pair.answer.bars.to - made.pair.answer.bars.from + 1));
      for (const bar of made.derivation.bars) {
        expect(cells.has(bar.cell)).toBe(true);
        for (const f of bar.figures) expect(figures.has(f)).toBe(true);
      }
    }
  }, 90_000);

  it('core_21.AC19 a tie is written across the bar line between two notes of one pitch and a triplet under (3; the pair then shows that mark', () => {
    const bar = (lengths: { ticks: number; rest: boolean; tie?: true }[]) => ({ id: 't', meter: { num: 4, den: 4 }, lengths, for: { ladder: 'values', level: 9 } });
    expect([...marksOf(bar([{ ticks: 960, rest: false, tie: true }, { ticks: 480, rest: false }, { ticks: 480, rest: false }]))]).toEqual(['tie']);
    expect([...marksOf(bar([{ ticks: 160, rest: false }, { ticks: 160, rest: false }, { ticks: 160, rest: false }, { ticks: 1440, rest: false }]))]).toEqual(['triplet']);
    expect([...marksOf(bar([{ ticks: 240, rest: false }, { ticks: 480, rest: false }, { ticks: 240, rest: false }, { ticks: 960, rest: false }]))]).toEqual(['syncopation']);
    const loose = { schemaVersion: 1, kind: 'rhythm-cells-by-hand', templates: [{ id: '4-4-ht-hr', meter: { num: 4, den: 4 }, lengths: [{ ticks: 960, rest: false, tie: true }, { ticks: 960, rest: true }], adds: ['note half', 'rest half', 'tie'], for: { ladder: 'values', level: 9 } }] };
    expect(templateProblems(parseTemplates(loose))).toEqual(['4-4-ht-hr: a tie with no note after it']);
    for (const made of poolFor({ ladder: 'values', level: 9, count: 4, seed: 'ac28' }, context).pairs) {
      // the tie crosses the bar line: inside one bar it would only be a dotted note
      expect(made.abc, made.abc).toMatch(/([A-Ga-g][,']*)\d*- \| \1\d*/u);
      const tied = made.chart.notes.filter((n) => n.tieNext);
      expect(tied.length, made.id).toBeGreaterThan(0);
      for (const n of tied) expect(made.chart.notes.some((m) => m.midi === n.midi && m.tick === n.tick + n.dur && m.bar !== n.bar), made.abc).toBe(true);
    }
    for (const made of poolFor({ ladder: 'values', level: 15, count: 4, seed: 'ac28' }, context).pairs) expect(made.abc, made.abc).toContain('(3');
  }, 90_000);

  it('core_21.AC37 of two cells met in as many pieces the one with more notes is drawn more often, and a rest is no note', () => {
    const cell = (lengths: { ticks: number; rest: boolean }[]) => ({ ...repo.cells[0]!, lengths, from: { ...repo.cells[0]!.from, pieces: 5 } });
    const note = (ticks: number, rest = false) => ({ ticks, rest });
    const half = cellWeight(cell([note(960), note(960)]));
    expect(cellWeight(cell([note(480), note(480), note(480), note(480)]))).toBeGreaterThan(2 * half);
    expect(cellWeight(cell([note(960), note(480), note(480, true)]))).toBe(half);
    expect(cellWeight({ ...cell([note(960), note(960)]), from: { ...repo.cells[0]!.from, pieces: 10 } })).toBe(2 * half);
  });

  it('core_21.AC37 inside a phrase the pairs drawn use the fuller cell more, and a phrase still ends on the long one', () => {
    const only = (id: string) => ({ ...repo.cells.find((c) => c.id === id)! });
    const [halves, quarters] = [only('4-4-h-h'), only('4-4-q-q-q-q')].map((c) => ({ ...c, from: { ...c.from, pieces: 5 } }));
    // the weights themselves: a share of drawn bars moves with the seeds by more than the rule does (that a heavier rhythm fills more bars: AC41)
    expect(insideWeight(quarters!) / insideWeight(halves!)).toBe(16); // 4 for its notes, 4 for running on; without the notes 4
    expect(closingWeight(halves!)).toBeGreaterThan(closingWeight(quarters!));
    const small = { ...context, selfBand: false, repo: { ...repo, cells: [halves!, quarters!], handCells: [] } };
    const pairs = [...'abcdefgh'].flatMap((seed) => poolFor({ ladder: 'values', level: 2, count: 20, seed }, small).pairs);
    const share = (last: boolean) => {
      const bars = pairs.flatMap((p) => p.derivation.bars.filter((_, i) => ((i + 1) % (p.derivation.bars.length / 2) === 0) === last));
      return bars.filter((b) => b.cell === quarters!.id).length / bars.length;
    };
    expect(pairs.length).toBe(160);
    expect(share(false)).toBeGreaterThan(share(true) + 0.3);
    expect(share(true)).toBeLessThan(0.1);
  });

  it('core_21.AC41 a pair of eight bars is made in a folk form that the phrase rules let through, each form often, and is named for how its answer opens', () => {
    const pairs = [...'abc'].flatMap((seed) => poolFor({ ladder: 'values', level: 3, count: 20, seed }, context).pairs).filter((p) => p.derivation.bars.length === 8);
    const back = pairs.map((p) => { const bars = p.derivation.bars.map((b) => `${b.cell} ${b.pitches.join()}`); return bars[0] !== bars[4] ? 0 : bars[1] !== bars[5] ? 1 : 2; });
    expect(pairs.length).toBeGreaterThan(40);
    for (const bars of [1, 2]) expect(back.filter((n) => n === bars).length / pairs.length, `${bars} bars come back`).toBeGreaterThan(0.25);
    pairs.forEach((p, i) => expect(p.derivation.form, p.abc).toBe(back[i] === 0 ? 'qa-4-new' : 'qa-4-repeated'));
  }, 60_000);

  it('core_21.AC22 a dull tune is refused: more than one bar in four on one pitch, too few different notes, a minor question ending on the major home note', () => {
    expect(dullProblem([[1], [1, 2], [1], [1, 0]], 7)).toBe('too many bars on one pitch'); // the second board's intervals 2
    expect(dullProblem([[1, 1], [2], [3, 1], [1, 0]], 7)).toBe('too many bars on one pitch');
    expect(dullProblem([[1, 2], [3, 2], [1, 2], [1, 3]], 7)).toBe('too few different notes');
    expect(dullProblem([[1, 2], [3, 2], [1, 2], [1, 3]], 3)).toBeNull(); // only three notes are readable
    expect(dullProblem([[1, 2, 3], [4], [3, 2], [1, 0]], 7)).toBeNull();
    expect(dullProblem([[5, 7, 5, 7], [8], [5, 7, 5, 7], [6, 7, 8, 9]], 7)).toBe('a tune that rocks on two notes'); // the third board's reading 27
    expect(dullProblem([[1, 2, 3], [4, 3, 1], [-1, 0, -1, 0], [-1, 0, -1, 0]], 7)).toBe('a bar played twice in a row'); // the fourth board's reading 8
    // one bar in eight may play the bar before again, as the books do (rule 29)
    const eight = [[1, 2, 3], [1, 2, 3], [4, 3, 1], [5, 4, 3], [2, 3, 4], [6, 5, 4], [3, 2, 1], [0, 1, 0]];
    expect(dullProblem(eight, 7)).toBeNull();
    expect(dullProblem([...eight.slice(0, 3), [4, 3, 1], ...eight.slice(4)], 7)).toBe('a bar played twice in a row');
    for (const [ladder, level, levels] of [['intervals', 2, {}], ['values', 9, {}], ['reading-c2', 5, {}], ['values', 2, { 'reading-c4': 9, 'reading-c3': 5, 'reading-g4': 3, 'reading-c5': 1 }]] as const) {
      for (const made of poolFor({ ladder, level, levels, count: 6, seed: 'ac22' }, context).pairs) {
        const rh = made.chart.tracks[0]!.id;
        const bars = made.chart.bars.map((_, b) => made.chart.notes.filter((n) => n.track === rh && n.bar === made.chart.bars[b]!.index).map((n) => n.midi));
        expect(Math.max(...bars.map((b) => b.length)), made.id).toBeGreaterThan(0);
        expect(bars.filter((b) => new Set(b).size <= 1).length, `${made.id} ${made.abc}`).toBeLessThanOrEqual(bars.length / 4);
        if (made.derivation.key.endsWith('minor')) {
          const question = made.chart.notes.filter((n) => n.track === rh && n.bar < made.pair.answer.bars.from).at(-1)!;
          expect(question.spelling.step, made.abc).not.toBe('CGFDB'['AEDBG'.indexOf(made.derivation.key[0]!)]);
        }
      }
    }
  }, 180_000);

  it('core_21.AC26 a note held across three bars is refused, and so is a tune whose bars keep to the same two notes', () => {
    // the fifth board's reading 16 and reading 33: one pitch ends a bar, fills the next and opens the third
    expect(dullProblem([[1, 2, 4], [4], [4, 5, 6, 4], [4, 3]], 7)).toBe('one note held across three bars');
    expect(dullProblem([[3, 2, 4], [4, 4], [4, 3, 2, 1], [5, 6]], 7)).toBe('one note held across three bars');
    expect(dullProblem([[3, 2, 4], [4], [3, 4, 2, 1], [5, 6]], 7)).toBeNull(); // the third bar moves off first
    // the fifth board's reading 8: two-note bars on the same two pitches
    expect(dullProblem([[-1, 0], [0, -1], [2, 1, 3], [-1, 0]], 7)).toBe('a tune that rocks on two notes');
    expect(dullProblem([[-1, 0], [0, 1], [2, 1, 3], [-1, 0]], 7)).toBeNull();
    // in a longer pair: three bars in a row on two notes, or a rocking bar played twice
    const long = [[1, 2, 3], [4, 3], [2, 3, 4], [5, 2]];
    expect(dullProblem([...long, [1, 0, 1, 0], [1, 0], [0, 1], [3, 1, 0]], 7)).toBe('a tune that rocks on two notes');
    expect(dullProblem([...long, [1, 0, 1, 0], [1, 0], [0, 2], [3, 1, 0]], 7)).toBeNull();
    expect(dullProblem([[0, 4], [3, 4, 3, 4], [3, 4, 3, 4], [2, 3], ...long.slice(0, 3), [1, 0]], 7)).toBe('a tune that rocks on two notes');
    for (const [ladder, level] of [['reading-c4', 5], ['reading-c4', 8], ['reading-g2', 1], ['values', 9]] as const) {
      const { pairs } = poolFor({ ladder, level, count: 6, seed: 'ac26' }, context);
      expect(pairs.length, `${ladder} ${level}`).toBe(6);
    }
  }, 90_000);

  it('core_21.AC18 a tune that stands still is refused: two bars in a row with one note or none', () => {
    expect(standsStill([1, 1, 1, 1])).toBe(true);
    expect(standsStill([3, 1, 1, 2])).toBe(true);
    expect(standsStill([4, 0, 1, 2])).toBe(true);
    expect(standsStill([2, 1, 3, 1])).toBe(false);
    for (const [ladder, level] of [['reading-c4', 1], ['reading-c5', 3], ['values', 3], ['values', 5]] as const) {
      const { pairs } = poolFor({ ladder, level, count: 6, seed: 'ac18' }, context);
      expect(pairs.length, `${ladder} ${level}`).toBe(6);
      for (const made of pairs) {
        const perBar = made.abc.split('\n').find((l) => l.includes('|'))!.split('|').filter((b) => b.trim() && b.trim() !== ']').map((b) => (b.match(/[A-Ga-g]/gu) ?? []).length);
        expect(standsStill(perBar), `${made.id} ${made.abc}`).toBe(false);
      }
    }
  }, 90_000);

  it('core_21.AC11 the tune checks hold: no leap after a leap the same way, no note four times in a row, no double, no eight notes of an avoided tune', () => {
    expect(tuneProblems([0, 4, 3])).toBeNull();
    expect(tuneProblems([0, 4, 5])).toBeNull(); // a step on after a leap, as the books often go
    expect(tuneProblems([0, 4, 0])).toBeNull();
    expect(tuneProblems([0, 4, 8])).toBe('a leap followed by another the same way');
    expect(tuneProblems([8, 4, 1])).toBe('a leap followed by another the same way');
    expect(tuneProblems([2, 2, 2, 2])).toBe('a note four times in a row');
    const { pairs } = poolFor({ ladder: 'intervals', level: 5, count: 8, seed: 'ac11' }, context);
    const diatonic = (midi: number) => Math.floor(midi / 12) * 7 + [0, 0, 1, 1, 2, 3, 3, 4, 4, 5, 5, 6][midi % 12]!;
    for (const made of pairs) expect(tuneProblems(made.chart.notes.map((n) => diatonic(n.midi)))).toBeNull();
    // the chain itself lets a leap go on by a step or a third the same way (rule 29), which the old rule refused
    const goesOn = (notes: readonly number[]) => notes.some((n, i) => i >= 2 && Math.abs(notes[i - 1]! - notes[i - 2]!) >= 3 && Math.abs(n - notes[i - 1]!) <= 2 && n !== notes[i - 1] && Math.sign(n - notes[i - 1]!) === Math.sign(notes[i - 1]! - notes[i - 2]!));
    const wide = poolFor({ ladder: 'intervals', level: 10, count: 12, seed: 'ac11' }, { ...context, selfBand: false }).pairs;
    expect(wide.some((made) => goesOn(made.chart.notes.map((n) => diatonic(n.midi))))).toBe(true);
    expect(new Set(pairs.map((p) => p.abc.split('\n').slice(2).join('\n'))).size).toBe(pairs.length);
    // a pool that must avoid a made pair's own tune (one long enough to hold eight notes) never makes it again
    const source = pairs.find((p) => melodiesOf(p.chart).some((m) => windowKeys(m).size > 0))!;
    const avoid = new Set(melodiesOf(source.chart).flatMap((m) => [...windowKeys(m)]));
    const again = poolFor({ ladder: 'intervals', level: 5, count: 8, seed: 'ac11' }, { ...context, avoid });
    expect(again.pairs.map((p) => p.abc)).not.toContain(source.abc);
    expect(again.refused.map((r) => r.reason)).toContain('copies eight notes of a written piece');
  }, 90_000);

  it('core_21.AC12 the load is read through a swappable scorer, and a band keeps only pairs inside it', () => {
    const scorer = { id: 'notes', fitted: false, load: (chart: { notes: readonly unknown[] }) => chart.notes.length };
    const { pairs } = poolFor({ ladder: 'reading-c4', level: 3, count: 4, seed: 'ac12' }, { ...context, scorer, band: { low: 0, high: 10 } });
    expect(pairs.length).toBeGreaterThan(0);
    for (const made of pairs) {
      expect(made.load).toEqual({ scorer: 'notes', fitted: false, value: made.chart.notes.length });
      expect(made.load.value).toBeLessThanOrEqual(10);
    }
    expect(poolFor({ ladder: 'reading-c4', level: 3, count: 1, seed: 'ac12' }, context).pairs[0]!.load.scorer).toBe('estimator');
  }, 90_000);

  it('core_21.AC28 holds a made pair to the band of the books\' phrases at its level and company, read with the same scorer', () => {
    const scorer = { id: 'notes', fitted: false, load: (chart: { notes: readonly unknown[] }) => chart.notes.length };
    // twenty phrases at reading 3 within the default company, and twenty that ask more of values than it allows
    const found = (loads: number[]) => ({ schemaVersion: 1 as const, scorer: 'notes', phrases: [...loads.map((load) => ({ demand: { 'reading-c4': 3, values: 3, intervals: 3 }, load })), ...loads.map(() => ({ demand: { 'reading-c4': 3, values: 9, intervals: 3 }, load: 1 }))] });
    const within = poolFor({ ladder: 'reading-c4', level: 3, count: 3, seed: 'ac28' }, { ...context, scorer, found: found(Array.from({ length: 20 }, (_, i) => i)) });
    expect(within.pairs.length).toBeGreaterThan(0);
    for (const made of within.pairs) expect(made.load.value).toBeLessThanOrEqual(17);
    const none = poolFor({ ladder: 'reading-c4', level: 3, count: 1, seed: 'ac28' }, { ...context, scorer, found: found(Array.from({ length: 20 }, () => 1000)), maxAttempts: 20 });
    expect(none.pairs).toEqual([]);
    expect(none.refused.map((r) => r.reason)).toContain('load outside the band');
    // loads read with another scorer hold nothing
    expect(poolFor({ ladder: 'reading-c4', level: 3, count: 1, seed: 'ac28' }, { ...context, found: found(Array.from({ length: 20 }, () => 1000)), maxAttempts: 20 }).pairs.length).toBe(1);
  }, 90_000);

  it('core_21.AC45 a books\' band that refuses nearly every pair is given up soon: the pairs are those of a level without one', () => {
    let read = 0;
    const scorer = { id: 'notes', fitted: false, load: (chart: { notes: readonly unknown[] }) => (read++, chart.notes.length) };
    const found = { schemaVersion: 1 as const, scorer: 'notes', phrases: Array.from({ length: 20 }, () => ({ demand: { 'reading-c4': 3, values: 3, intervals: 3 }, load: 1000 })) };
    const request = { ladder: 'reading-c4', level: 3, count: 2, seed: 'ac45' };
    const free = poolFor(request, { ...context, scorer });
    const readFree = read;
    read = 0;
    const made = poolFor(request, { ...context, scorer, found });
    expect(made.pairs.map((p) => p.abc)).toEqual(free.pairs.map((p) => p.abc));
    expect([made.pairs.length, made.held]).toEqual([2, 'self']);
    expect(read).toBe(readFree + BAND_TRIES);
    // a band given by the caller is a demand, never given up
    expect(poolFor(request, { ...context, scorer, band: { low: 1000, high: 1000 }, maxAttempts: 60 }).pairs).toEqual([]);
  }, 90_000);

  it('core_21.AC12 refuses a ladder it cannot make pairs for, and names what is missing where a level cannot be served', () => {
    expect(() => poolFor({ ladder: 'ear', level: 1, count: 1, seed: 'x' }, context)).toThrow(PoolRequestError);
    expect(() => poolFor({ ladder: 'reading-c4', level: 999, count: 1, seed: 'x' }, context)).toThrow(PoolRequestError);
    expect(() => poolFor({ ladder: 'nope', level: 1, count: 1, seed: 'x' }, context)).toThrow(PoolRequestError);
    const unison = poolFor({ ladder: 'intervals', level: 1, count: 1, seed: 'x' }, { ...context, maxAttempts: 40 });
    expect(unison.pairs).toEqual([]);
    expect(unison.refused[0]!.count).toBeGreaterThan(0);
    expect(poolFor({ ladder: 'reading-c4', level: 2, count: 1, seed: 'A seed: "odd" |]' }, context).pairs[0]!.id).toMatch(/^made-reading-c4-2-a-seed-odd-\d$/);
  }, 90_000);

  it('core_21.AC15 a pair is made in another major key only where a note it alters is readable, and then plays such a note; a new sharp or flat is shown in a key that spells it', () => {
    for (const made of poolFor({ ladder: 'reading-c5', level: 1, count: 6, seed: 'keys' }, context).pairs) expect(['C major', 'A minor']).toContain(made.derivation.key);
    const flats = poolFor({ ladder: 'reading-c4', level: 9, count: 4, seed: 'keys' }, context).pairs;
    expect(flats).toHaveLength(4);
    for (const made of flats) {
      expect(['F major', 'Bb major', 'D minor', 'G minor', 'F minor', 'Ab major', 'Db major']).toContain(made.derivation.key);
      expect(made.chart.keyMap[0]!.fifths).toBeLessThan(0);
      expect(made.chart.notes.some((n) => n.spelling.alter === -1)).toBe(true);
      expect(made.profile.demand['reading-c4']).toBe(9);
      expect(made.pair.answer.endsHome).toBe(true);
    }
    const company = poolFor({ ladder: 'values', level: 2, levels: { 'reading-c4': 9, 'reading-c3': 5, 'reading-g4': 3, 'reading-c5': 1 }, count: 12, seed: 'keys' }, context).pairs;
    for (const made of company.filter((p) => p.chart.keyMap[0]!.fifths !== 0)) expect(made.chart.notes.some((n) => n.spelling.alter !== 0)).toBe(true);
    expect(new Set(company.map((p) => p.derivation.key)).size).toBeGreaterThan(1);
  }, 90_000);

  it('core_21.AC21 a pair may be made in the natural minor on a readable signature: its answer ends on the minor home note', () => {
    const pairs = poolFor({ ladder: 'values', level: 2, levels: { 'reading-c4': 9, 'reading-c3': 5, 'reading-g4': 3, 'reading-c5': 1 }, count: 16, seed: 'minor' }, context).pairs;
    const minor = pairs.filter((p) => p.derivation.key.endsWith('minor'));
    expect(minor.length).toBeGreaterThan(0);
    expect(minor.length).toBeLessThan(pairs.length);
    for (const made of minor) {
      expect(made.chart.keyMap[0]!.mode).toBe('minor');
      const last = made.chart.notes.filter((n) => n.track === made.chart.tracks[0]!.id).at(-1)!;
      expect(last.spelling.step).toBe(made.derivation.key[0]);
      expect(made.pair.answer.endsHome).toBe(true);
    }
    for (const made of poolFor({ ladder: 'reading-c4', level: 3, count: 6, seed: 'minor' }, context).pairs) expect(made.derivation.key).toBe('C major'); // A not readable yet
  }, 90_000);

  it('core_21.AC23 where the company holds the fifth, some two-hand pairs break it in the left hand on every beat and hold the home note under the last bar', () => {
    const pairs = poolFor({ ladder: 'reading-c4', level: 7, levels: { intervals: 5 }, count: 16, seed: 'broken' }, context).pairs;
    expect(pairs).toHaveLength(16);
    const broken = pairs.filter((p) => p.derivation.texture === 'broken-fifth');
    expect(broken.length).toBeGreaterThan(0);
    for (const made of broken) {
      const left = made.chart.tracks.find((t) => t.hand === 'LH')!;
      const notes = made.chart.notes.filter((n) => n.track === left.id);
      const lastBar = Math.max(...notes.map((n) => n.bar));
      const moving = notes.filter((n) => n.bar !== lastBar);
      expect(new Set(moving.map((n) => n.dur))).toEqual(new Set([480]));
      expect(new Set(moving.map((n) => n.midi)).size).toBe(2);
      expect(moving[1]!.midi - moving[0]!.midi).toBe(7); // a fifth above the home note
      expect(new Set(notes.filter((n) => n.bar === lastBar).map((n) => n.midi))).toEqual(new Set([moving[0]!.midi]));
      expect(pairsForPlay(made.chart, made.id)).toEqual([made.pair]);
    }
  }, 90_000);

  it('core_21.AC24 the hands may take turns: the right hand asks, the left hand answers an octave lower, and the pair reads back across the hands', () => {
    const pairs = poolFor({ ladder: 'values', level: 8, levels: { 'reading-c4': 7, 'reading-c3': 5, 'reading-g4': 2, 'reading-c5': 1 }, count: 24, seed: 'turns' }, context).pairs;
    const turns = pairs.filter((p) => p.derivation.texture === 'hands-by-turns');
    expect(turns.length).toBeGreaterThan(0);
    for (const made of turns) {
      const [rh, lh] = ['RH', 'LH'].map((h) => made.chart.tracks.find((t) => t.hand === h)!.id);
      const from = made.pair.answer.bars.from;
      expect(made.chart.notes.filter((n) => n.track === rh).every((n) => n.bar < from), made.abc).toBe(true);
      expect(made.chart.notes.filter((n) => n.track === lh).every((n) => n.bar >= from), made.abc).toBe(true);
      expect(made.pair.answer.endsHome).toBe(true);
      expect(pairsForPlay(made.chart, made.id)).toEqual([made.pair]);
    }
  }, 90_000);

  it('core_21.AC20 where the company holds the leap, the left hand may move to the fifth under the question\'s last bar and back home', () => {
    const pairs = poolFor({ ladder: 'reading-c4', level: 7, levels: { intervals: 5 }, count: 12, seed: 'fifth' }, context).pairs;
    expect(pairs).toHaveLength(12);
    const moved = pairs.filter((p) => p.derivation.texture === 'home-fifth');
    expect(moved.length).toBeGreaterThan(0);
    for (const made of moved) {
      const left = made.chart.tracks.find((t) => t.hand === 'LH')!;
      const held = made.chart.notes.filter((n) => n.track === left.id);
      const lastQuestionBar = made.pair.answer.bars.from - 1;
      const under = new Set(held.filter((n) => n.bar === lastQuestionBar).map((n) => n.spelling.step));
      const [home, fifth] = made.derivation.key === 'A minor' ? ['A', 'E'] : ['C', 'G'];
      expect([...under]).toEqual([fifth]);
      expect(new Set(held.filter((n) => n.bar !== lastQuestionBar).map((n) => n.spelling.step))).toEqual(new Set([home]));
      expect(pairsForPlay(made.chart, made.id)).toEqual([made.pair]);
    }
  }, 90_000);

  it('core_21.AC16 both staves are shown with the left hand holding the home note under every bar, and a second hand joins only where both staves are readable', () => {
    const both = poolFor({ ladder: 'reading-c4', level: 7, count: 3, seed: 'hands' }, context).pairs;
    expect(both).toHaveLength(3);
    for (const made of both) {
      expect(made.derivation.texture).toBe('held-home'); // a fifth below the home note is a leap the company does not hold
      const left = made.chart.tracks.find((t) => t.hand === 'LH')!;
      const held = made.chart.notes.filter((n) => n.track === left.id);
      expect(new Set(held.map((n) => n.midi)).size).toBe(1);
      expect(held[0]!.spelling.step).toBe(made.derivation.key === 'A minor' ? 'A' : 'C'); // reading 15 reads no sharp or flat yet: C major or A minor
      expect(new Set(held.map((n) => n.bar)).size).toBe(made.chart.bars.length);
      expect(made.profile.demand['reading-c4']).toBe(7);
      expect(pairsForPlay(made.chart, made.id)).toEqual([made.pair]);
    }
    for (const made of poolFor({ ladder: 'intervals', level: 3, count: 6, seed: 'hands' }, context).pairs) expect(made.derivation.texture).toBeNull();
    const company = poolFor({ ladder: 'values', level: 3, levels: { 'reading-c4': 7, 'reading-c3': 5, 'reading-g4': 2, 'reading-c5': 1 }, count: 12, seed: 'hands' }, context).pairs;
    expect(new Set(company.map((p) => p.derivation.texture))).toEqual(new Set(['held-home', null]));
  }, 90_000);

  it('core_21.AC25 the checks the chain holds never refuse a draw, and the wide intervals are served in full', () => {
    const compiled = ['no figure reaches the cadence', 'no figure fits the notes and steps', 'a leap followed by another the same way', 'a note four times in a row', 'a tune that stands still', 'a key signature with no note it alters', 'a minor question ending on the major home note'];
    for (const [ladder, level] of [['intervals', 15], ['intervals', 12], ['reading-c2', 4], ['values', 9], ['reading-c2', 6]] as const) {
      const { pairs, refused } = poolFor({ ladder, level, count: 6, seed: 'ac25' }, context);
      expect(pairs, `${ladder} ${level}`).toHaveLength(6);
      expect(refused.map((r) => r.reason).filter((r) => compiled.includes(r)), `${ladder} ${level}`).toEqual([]);
    }
  }, 180_000);

  it('core_21.AC27 the hands never cross: the melody of each bar stays above the notes of the left hand', () => {
    for (const [ladder, level] of [['intervals', 14], ['reading-across', 6], ['reading-c6', 1], ['values', 3]] as const) {
      const { pairs } = poolFor({ ladder, level, levels: ladder === 'values' ? { 'reading-c4': 9, 'reading-c3': 5, 'reading-g4': 3, 'reading-c5': 1 } : {}, count: 12, seed: 'ac27' }, context);
      expect(pairs.length, `${ladder} ${level}`).toBe(12);
      for (const made of pairs.filter((p) => p.derivation.texture !== null && p.derivation.texture !== 'hands-by-turns')) {
        const [right, left] = (['RH', 'LH'] as const).map((h) => made.chart.tracks.find((t) => t.hand === h)!.id);
        for (const bar of made.chart.bars) {
          const at = (track: string) => made.chart.notes.filter((n) => n.track === track && n.bar === bar.index).map((n) => n.midi);
          const [r, l] = [at(right!), at(left!)];
          if (r.length > 0 && l.length > 0) expect(Math.min(...r), `${made.id} bar ${bar.index}\n${made.abc}`).toBeGreaterThan(Math.max(...l));
        }
      }
    }
  }, 180_000);
});

describe('the motif of the made pairs (core_21 rule 29)', () => {
  it('core_21.AC32 a tune\'s motif bars: the bars on the rhythm of the bar before, and those playing an earlier bar\'s figure', () => {
    const bar = (cell: string, ...figures: string[]) => ({ cell: { id: cell }, figures });
    expect(motifBarsOf([bar('q-q-h', 'fig-u1-u2'), bar('q-q-h', 'fig-d1-d2'), bar('w'), bar('q-q-h', 'fig-u1-u2')])).toEqual({ rhythm: 1, figure: 1 });
    expect(motifBarsOf([bar('w'), bar('w'), bar('h-h', 'fig-u2')])).toEqual({ rhythm: 1, figure: 0 });
  });

  it('core_21.AC32 the drawn pairs keep a motif: more bars repeat an earlier figure than one tune drawn alone gives', () => {
    expect(MOTIF_SAMPLES).toBeGreaterThan(1);
    const kept = (pairs: readonly { chart: Parameters<typeof motifOf>[0] }[]) => motifSummary(pairs.map((p) => motifOf(p.chart)));
    const request = { ladder: 'values', level: 3, count: 16, seed: 'ac32' } as const;
    const motif = kept(poolFor(request, { ...context, selfBand: false }).pairs);
    // at this seed the made pairs repeat about one shaped bar in four (one in ten before the motif was scored)
    expect(motif.repeatedShape).toBeGreaterThanOrEqual(0.2);
    expect(motif.sameRhythm).toBeGreaterThanOrEqual(0.2);
  }, 90_000);
});

describe('the hands ladder in the made pairs (core_21 rule 28)', () => {
  const withHands: PoolContext = { ...context, ladders: [...ladders, ...shippedLadders('hands')], selfBand: false };
  const shows: Record<number, readonly (string | null)[]> = { 1: [null], 2: [null], 3: ['hands-by-turns'], 4: ['unison'], 5: ['held-home', 'home-fifth', 'moving-bass'], 6: ['broken-fifth', 'broken-chord'], 7: ['open-fifth', 'two-of-chord'], 8: ['chords'], 9: ['bass-and-chord'], 10: ['full-chords'], 11: ['bass-and-voice'] };

  it('core_21.AC31 each hands level is shown by one hand alone or by its own texture, at exactly that level', () => {
    for (const [level, textures] of Object.entries(shows)) {
      const { pairs } = poolFor({ ladder: 'hands', level: Number(level), count: 2, seed: 'ac31' }, withHands);
      expect(pairs, `hands ${level}`).toHaveLength(2);
      for (const made of pairs) {
        expect(textures, `hands ${level}\n${made.abc}`).toContain(made.derivation.texture);
        expect(made.profile.demand.hands, made.abc).toBe(Number(level));
        expect(made.derivation.hand).toBe(level === '2' ? 'LH' : 'RH');
        expect(pairsForPlay(made.chart, made.id)).toEqual([made.pair]);
      }
    }
  }, 240_000);

  describe('a left hand that follows the tune (rule 41)', () => {
    const own = { 'reading-c4': 12, 'reading-g4': 4, 'reading-c5': 6, 'reading-c3': 8, 'reading-g2': 3, values: 8, intervals: 7 };
    const drawn = [5, 6].map((level) => poolFor({ ladder: 'hands', level, levels: own, count: 16, seed: 'follow' }, withHands).pairs);
    const following = drawn.flat().filter((p) => p.derivation.texture === 'moving-bass' || p.derivation.texture === 'broken-chord');
    /** The left hand's scale degrees in each bar, 0 the home note, and the tune's with their lengths. */
    const barsOf = (made: MadePair) => {
      const { fifths, minor } = made.derivation.signature;
      const home = (((fifths * 4) % 7) + 7 + (minor ? 5 : 0)) % 7;
      const left = made.chart.tracks.find((t) => t.hand === 'LH')!.id;
      const degree = (step: string) => ('CDEFGAB'.indexOf(step) - home + 7) % 7;
      return made.chart.bars.map(({ index }) => {
        const notes = made.chart.notes.filter((n) => n.bar === index).map((n) => ({ degree: degree(n.spelling.step), midi: n.midi, tick: n.tick, dur: n.dur, left: n.track === left }));
        return { left: notes.filter((n) => n.left), tune: notes.filter((n) => !n.left) };
      });
    };

    /** Pairs in a harmonic minor: the notes of `reading-c5` 9 bring those keys in. */
    const inHarmonic = (more: Record<string, number> = {}) => {
      const reads = Object.fromEntries(ladders.filter((l) => l.kind === 'reading').map((l) => [l.id, l.id === 'reading-c5' ? 9 : l.levels.length]));
      return poolFor({ ladder: 'reading-c5', level: 9, levels: { ...reads, ...more }, count: 40, seed: 'gap' }, withHands).pairs.filter((p) => p.derivation.signature.harmonic);
    };

    it('core_21.AC42 at the hands levels of a held note and of a broken chord most left hands follow the tune, and move', () => {
      for (const pairs of drawn) {
        expect(pairs).toHaveLength(16);
        expect(pairs.filter((p) => following.includes(p)).length).toBeGreaterThanOrEqual(9);
      }
      for (const made of following) expect(new Set(barsOf(made).slice(0, -1).map((b) => b.left.map((n) => n.midi).join())).size, made.abc).toBeGreaterThan(1);
    });

    it('core_21.AC42 the left hand closes on the home note, and leaves it under the question\'s end', () => {
      for (const made of following) {
        const bars = barsOf(made);
        expect(new Set(bars.at(-1)!.left.map((n) => n.degree)), made.abc).toEqual(new Set([0]));
        if (made.derivation.texture === 'moving-bass') expect(new Set(bars.map((b) => b.left.length > 0 && new Set(b.left.map((n) => n.midi)).size))).toEqual(new Set([1]));
      }
      const open = following.map((made) => barsOf(made)[made.pair.answer.bars.from - 1]!.left[0]!.degree);
      expect(open.filter((d) => d !== 0).length / open.length).toBeGreaterThan(0.75); // a sixth's or fourth's chord may stand on the home note
    });

    it('core_21.AC42 the notes of a left hand\'s bar are of one chord, which holds half of every bar\'s tune and most of all', () => {
      const shares = following.flatMap((made) => barsOf(made).map(({ left, tune }) => {
        const fits = [0, 1, 3, 4, 5, ...(made.derivation.signature.minor ? [2, 6] : [])].filter((root) => left.every((n) => [0, 2, 4].includes((n.degree - root + 7) % 7)));
        expect(fits.length, made.abc).toBeGreaterThan(0);
        const [beat, start] = [480, Math.min(...tune.map((n) => n.tick))];
        const weight = (n: (typeof tune)[number]) => n.dur * (n.tick === start ? 2 : n.tick % beat === 0 ? 1.25 : 0.75);
        const sum = (of: typeof tune) => of.reduce((total, n) => total + weight(n), 0);
        return tune.length === 0 ? 1 : Math.max(...fits.map((root) => sum(tune.filter((n) => [0, 2, 4].includes((n.degree - root + 7) % 7))))) / sum(tune);
      }));
      expect(Math.min(...shares)).toBeGreaterThanOrEqual(0.5);
      expect(shares.reduce((a, b) => a + b, 0) / shares.length).toBeGreaterThan(0.75);
    });

    it('core_21.AC42 two or three notes held together are of a chord that holds five eighths of each bar, and are not home before the end', () => {
      const pairs = [7, 8].flatMap((level) => poolFor({ ladder: 'hands', level, levels: own, count: 16, seed: 'follow' }, withHands).pairs);
      const held = pairs.filter((p) => p.derivation.texture === 'two-of-chord' || p.derivation.texture === 'chords');
      expect(held.length).toBeGreaterThanOrEqual(26);
      for (const made of held) {
        const bars = barsOf(made);
        const roots = bars.map(({ left, tune }) => {
          const start = Math.min(...tune.map((n) => n.tick));
          const weight = (n: (typeof tune)[number]) => n.dur * (n.tick === start ? 2 : n.tick % 480 === 0 ? 1.25 : 0.75);
          const sum = (of: typeof tune) => of.reduce((total, n) => total + weight(n), 0);
          const inside = (degree: number, root: number) => [0, 2, 4].includes((degree - root + 7) % 7);
          return [0, 1, 2, 3, 4, 5, 6].filter((root) => left.some((n) => n.degree === root) && left.every((n) => inside(n.degree, root)) && sum(tune.filter((n) => inside(n.degree, root))) >= sum(tune) * 0.62);
        });
        expect(roots.every((r) => r.length > 0), made.abc).toBe(true);
        expect(roots.at(-2)!.some((r) => r !== 0), made.abc).toBe(true);
        expect(roots.at(-1), made.abc).toContain(0);
        expect(new Set(bars.slice(0, -1).map((b) => b.left.map((n) => n.midi).join())).size, made.abc).toBeGreaterThan(1);
      }
    });

    it('core_21.AC42 the maker looks for tunes two or three notes held together can follow: few are refused', () => {
      // narrow, middling and wide reading
      const students = [undefined, { 'reading-c4': 10, 'reading-g4': 3, 'reading-c5': 4, 'reading-c3': 5, values: 8, intervals: 5 }, own];
      for (const level of [7, 8]) {
        const made = students.map((levels) => poolFor({ ladder: 'hands', level, count: 8, seed: 'look', ...(levels ? { levels } : {}) }, withHands));
        for (const { pairs } of made) expect(pairs).toHaveLength(8);
        const refused = made.map((m) => m.refused.filter((r) => r.reason.includes('cannot play')).reduce((sum, r) => sum + r.count, 0));
        expect(refused.reduce((x, y) => x + y, 0), `hands ${level}`).toBeLessThan(80); // 8 and 32; without the maker's own look 229 and 191
      }
    });

    it('core_21.AC42 in a harmonic minor the left hand plays the raised seventh as the tune does', () => {
      const pairs = inHarmonic();
      const made = pairs.flatMap((p) => (['moving-bass', 'broken-chord', 'two-of-chord', 'chords'] as const).flatMap((texture) => { const r = remake(p, { kind: 'texture', texture }, withHands); return r.ok ? [r.pair] : []; }));
      const sevenths = made.flatMap((p) => barsOf(p).flatMap((b) => b.left.filter((n) => n.degree === 6).map((n) => ({ midi: n.midi, home: barsOf(p).at(-1)!.left[0]!.midi }))));
      expect(sevenths.length).toBeGreaterThan(3);
      expect(sevenths.filter(({ midi, home }) => (home - midi + 120) % 12 !== 1)).toEqual([]);
    });

    it('core_21.AC42 the chords on the third and seventh degree stand in the natural minor only, and never in the first bar', () => {
      const request = { ladder: 'hands', level: 8, levels: own, count: 60, seed: 'minor' } as const;
      const asked = poolFor(request, withHands).pairs;
      const harmonic = inHarmonic({ values: 8, intervals: 7 }).flatMap((p) => (['chords', 'two-of-chord', 'broken-chord'] as const).flatMap((texture) => { const r = remake(p, { kind: 'texture', texture }, withHands); return r.ok ? [r.pair] : []; }));
      expect(harmonic.length).toBeGreaterThan(15);
      const rootsOf = (made: MadePair) => barsOf(made).map(({ left }) => [0, 1, 2, 3, 4, 5, 6].find((root) => new Set(left.map((n) => n.degree)).size > 1 && left.some((n) => n.degree === root) && left.every((n) => [0, 2, 4].includes((n.degree - root + 7) % 7))));
      const far = (made: MadePair) => rootsOf(made).filter((root) => root === 2 || root === 6).length;
      const natural = asked.filter((p) => p.derivation.signature.minor && !p.derivation.signature.harmonic);
      expect(natural.reduce((sum, p) => sum + far(p), 0)).toBeGreaterThan(2);
      for (const made of asked) expect([2, 6], made.abc).not.toContain(rootsOf(made)[0]);
      const others = [...asked.filter((p) => !natural.includes(p)), ...harmonic];
      expect(others.filter((p) => far(p) > 0).map((p) => p.abc)).toEqual([]);
    }, 60_000);

    describe('a left hand of whole chords (hands 9 to 11)', () => {
      const wholes = [9, 10, 11].map((level) => poolFor({ ladder: 'hands', level, levels: own, count: 12, seed: 'whole' }, withHands).pairs);
      // a first student's few notes, close above the left hand's
      const first = [9, 10, 11].map((level) => poolFor({ ladder: 'hands', level, count: 12, seed: 'first' }, withHands));
      /** The left hand of each bar as struck: the notes at each tick, lowest first, with how long the first sounds. */
      const strokesOf = (made: MadePair) => barsOf(made).map(({ left }) => [...new Set(left.map((n) => n.tick))].sort((a, b) => a - b).map((tick) => left.filter((n) => n.tick === tick).sort((a, b) => a.midi - b.midi)));

      it('core_21.AC43 the chord before the end is the fifth\'s, the last bar is home, and every bar\'s notes are of one chord under the tune', () => {
        for (const made of [...wholes, ...first.map((f) => f.pairs)].flat()) {
          const bars = barsOf(made);
          const inChord = (degrees: readonly number[], root: number) => degrees.every((d) => [0, 2, 4, ...(root === 4 ? [6] : [])].includes((d - root + 7) % 7));
          for (const bar of bars) expect([0, 1, 2, 3, 4, 5, 6].some((root) => inChord(bar.left.map((n) => n.degree), root)), made.abc).toBe(true);
          expect(inChord(bars.at(-2)!.left.map((n) => n.degree), 4), made.abc).toBe(true);
          expect(bars.at(-1)!.left.sort((a, b) => a.midi - b.midi)[0]!.degree, made.abc).toBe(0);
          for (const { left, tune } of bars) expect(Math.max(...left.map((n) => n.midi)), made.abc).toBeLessThan(Math.min(...tune.map((n) => n.midi)));
        }
      });

      it('core_21.AC43 a bass note and its chord take turns, in a rhythm the tune goes against in two bars or more', () => {
        for (const made of [...wholes[0]!, ...first[0]!.pairs]) {
          for (const bar of strokesOf(made).slice(0, -1)) {
            expect(bar[0], made.abc).toHaveLength(1);
            expect(Math.min(...bar[1]!.map((n) => n.midi)), made.abc).toBeGreaterThan(bar[0]![0]!.midi);
          }
          const crossed = barsOf(made).slice(0, -1).filter(({ left, tune }) =>
            [[left, tune], [tune, left]].every(([one, other]) => one!.some((n) => !other!.some((m) => m.tick === n.tick) && other!.some((m) => m.tick < n.tick && n.tick < m.tick + m.dur))));
          expect(crossed.length, made.abc).toBeGreaterThanOrEqual(2);
        }
      });

      it('core_21.AC43 the maker looks for tunes the left hand can carry: each level is served, few tunes are refused, none because the hands cross', () => {
        for (const pairs of [...wholes, ...first.map((f) => f.pairs)]) expect(pairs).toHaveLength(12);
        const refused = (reason: RegExp) => first.map((f) => f.refused.filter((r) => reason.test(r.reason)).reduce((sum, r) => sum + r.count, 0));
        expect(refused(/hands cross/u)).toEqual([0, 0, 0]);
        for (const count of refused(/cannot play/u)) expect(count).toBeLessThan(200); // 92, 21 and 70; without the maker's own look 1659, 421 and 766, without the rhythms 345 at the first
      });

      it('core_21.AC43 every note value from the half note on is enough, whatever else the student reads; without it the request is refused at once', () => {
        for (const level of [9, 11]) {
          for (const values of [2, 4, 6, 9]) expect(poolFor({ ladder: 'hands', level, levels: { values }, count: 2, seed: 'v' }, withHands).pairs, `hands ${level}, values ${values}`).toHaveLength(2);
          expect(poolFor({ ladder: 'hands', level, levels: { values: 1 }, count: 2, seed: 'v' }, withHands)).toEqual({ pairs: [], held: 'none', refused: [{ reason: 'the note values read hold no note while the other hand plays', count: 1 }] });
        }
        // a student who does not read a fourth yet: the voice has no way over the held note
        expect(poolFor({ ladder: 'hands', level: 11, levels: { ...own, intervals: 3 }, count: 2, seed: 'v' }, withHands)).toEqual({ pairs: [], held: 'none', refused: [{ reason: 'the steps read are too narrow for a second voice over a held note', count: 1 }] });
        expect(poolFor({ ladder: 'hands', level: 11, levels: { ...own, intervals: 4 }, count: 2, seed: 'v' }, withHands).pairs).toHaveLength(2);
      }, 60_000);

      it('core_21.AC43 a chord of four spans an octave at most, and holds one note twice or the seventh of the fifth\'s chord', () => {
        const chords = wholes[1]!.flatMap(strokesOf).flat();
        const four = chords.filter((c) => c.length === 4);
        expect(four.length / chords.length).toBeGreaterThan(0.5);
        for (const c of four) {
          expect(c[3]!.midi - c[0]!.midi).toBeLessThanOrEqual(12);
          expect(c[3]!.degree === c[0]!.degree || (new Set(c.map((n) => n.degree)).size === 4 && [4, 6, 1, 3].every((d) => c.some((n) => n.degree === d)))).toBe(true);
        }
      });

      it('core_21.AC43 the lowest note sounds on under the second voice', () => {
        for (const made of [...wholes[2]!, ...first[2]!.pairs]) {
          const last = made.chart.bars.length - 1;
          const lows = barsOf(made).map(({ left }) => { const low = Math.min(...left.map((n) => n.midi)); return left.filter((n) => n.midi === low).length; });
          expect(new Set(lows), made.abc).toEqual(new Set([1]));
          strokesOf(made).slice(0, last).forEach((bar, b) => {
            const bass = bar[0]![0]!;
            const over = barsOf(made)[b]!.left.filter((n) => n !== bass && n.tick > bass.tick);
            expect(over.length, made.abc).toBeGreaterThan(0);
          });
          const low = made.chart.notes.filter((n) => n.track !== made.chart.tracks[0]!.id && n.bar === made.chart.bars[0]!.index).sort((a, b) => a.midi - b.midi)[0]!;
          expect(made.chart.notes.some((n) => n.track === low.track && n.voice !== low.voice && n.tick > low.tick && n.tick < low.tick + low.dur), made.abc).toBe(true);
        }
      });

      it('core_21.AC43 a student at the last hands level meets them in other levels\' pairs, and a pair is made again with each', () => {
        const both = poolFor({ ladder: 'intervals', level: 7, levels: { ...own, hands: 11 }, count: 100, seed: 'share' }, withHands).pairs;
        const kinds = ['bass-and-chord', 'full-chords', 'bass-and-voice'] as const;
        expect(both.filter((p) => (kinds as readonly (string | null)[]).includes(p.derivation.texture)).length).toBeGreaterThan(2);
        for (const texture of kinds) {
          const again = both.flatMap((p) => { const r = remake(p, { kind: 'texture', texture }, withHands); return r.ok ? [r.pair] : []; });
          expect(new Set(again.map((p) => p.derivation.texture)), texture).toEqual(new Set([texture]));
          if (texture === 'full-chords') expect(new Set(again.map((p) => p.profile.demand['hands']))).toEqual(new Set([10]));
        }
      }, 60_000);
    });

    it('core_21.AC42 a student who reads chords gets them in a fair share of the two-hand pairs', () => {
      const both = poolFor({ ladder: 'intervals', level: 7, levels: { ...own, hands: 8 }, count: 100, seed: 'share' }, withHands).pairs.filter((p) => p.derivation.texture !== null);
      expect(both.filter((p) => p.derivation.texture === 'chords').length).toBeGreaterThan(both.length / 8); // with the choice made anew at every draw: one in thirty
    }, 60_000);

    it('core_21.AC42 a held left hand that follows the tune keeps its hands level in another key', () => {
      const held = following.filter((p) => p.derivation.texture === 'moving-bass');
      const again = held.flatMap((p) => { const r = remake(p, { kind: 'key', fifths: p.derivation.signature.fifths === 0 ? 1 : 0 }, withHands); return r.ok ? [r.pair.profile.demand['hands']] : []; });
      expect(again.length).toBeGreaterThan(8);
      expect(new Set(again)).toEqual(new Set([5]));
    });

    it('core_21.AC42 a tune the left hand cannot follow costs no two-hand pair', () => {
      // three draws of 150: one draw's share moves by four pairs either way (41 to 53 over eight seeds) whenever a book's bar is mended
      const pairs = ['share', 'a', 'b'].flatMap((seed) => poolFor({ ladder: 'intervals', level: 7, levels: { ...own, hands: 6 }, count: 150, seed }, withHands).pairs);
      expect(pairs).toHaveLength(3 * 150);
      const both = pairs.filter((p) => p.derivation.texture !== null);
      expect(both.length).toBeGreaterThan(3 * 44); // a third is asked; with the choice made anew at every draw: 32 of each 150
      expect(both.filter((p) => p.derivation.texture === 'moving-bass' || p.derivation.texture === 'broken-chord').length).toBeGreaterThan(3 * 33); // where such a tune is not drawn again: 23
    }, 60_000);
  });

  it('core_21.AC31 a request whose hand or staff the student\'s levels leave out is refused at once with its reason, not drawn until the attempts run out', () => {
    const refused = (ladder: string, level: number, own: Record<string, number>) => poolFor({ ladder, level, levels: own, count: 3, seed: 'never' }, withHands);
    // a bass staff note needs the left hand
    expect(refused('reading-c3', 5, { hands: 1 })).toEqual({ pairs: [], held: 'none', refused: [{ reason: 'the hands level plays no left hand', count: 1 }] });
    // chords under the tune need both staves
    expect(refused('hands', 8, { 'reading-c4': 6, 'reading-g4': 2, 'reading-c5': 1 })).toEqual({ pairs: [], held: 'none', refused: [{ reason: 'the reading level reads one staff at a time', count: 1 }] });
    expect(refused('reading-c3', 5, { hands: 2 }).pairs.length).toBe(3);
  }, 90_000);

  it('core_21.AC39 a clash with a held note leans where it starts the bar or fills half of it, unless it goes on to that note by half step', () => {
    const [C3, G3] = [48, 55];
    const quarters = (...midis: (number | null)[]) => midis.map((midi) => ({ midi, ticks: 480 }));
    const leans = (tune: ReturnType<typeof quarters>, under: number[][] = [[C3]], after: ReturnType<typeof quarters> = quarters(64, 64, 64, 64)) => leansOnClash([{ tune, under }, { tune: after, under: [[C3]] }]);
    expect(leans(quarters(59, 57, 60, 64))).toBe(true); // B over C falls to A
    expect(leans(quarters(59, 60, 62, 64))).toBe(false); // B goes on to C
    expect(leans(quarters(61, 64, 60, 64))).toBe(true); // D flat, a half step up and an octave
    expect(leans(quarters(60, 59, 57, 60))).toBe(false); // B passes on the second beat
    expect(leans(quarters(60, 59, 62, 59), [[C3]], quarters(62, 60, 60, 60))).toBe(true); // B fills half the bar
    expect(leans(quarters(null, 59, 57, null))).toBe(false); // a quarter of the bar, after a rest
    expect(leans(quarters(59, 57, 60), [[C3], [C3]])).toBe(true); // 3/4: the held note is struck again
    expect(leans(quarters(59, 57, 60, 64), [[C3], [G3], [C3], [G3]])).toBe(false); // the left hand moves
    expect(leans(quarters(66, 64, 62, 64), [[C3, G3]])).toBe(true); // F sharp under the held fifth's G
    expect(leansOnClash([{ tune: quarters(64, 62, 60, 59), under: [[52]] }, { tune: [{ midi: 59, ticks: 480, tiedFrom: true }, ...quarters(57, 60, 60)], under: [[C3]] }])).toBe(false); // tied in: it started before
    expect(leans(quarters(64, 62, 60, 59), [[C3]], quarters(60, 62, 64, 60))).toBe(false); // resolves over the bar line
  });

  it('core_21.AC39 no bar leans on a clash with what the left hand holds: a half step or a major seventh, in any octave, that starts the bar or fills half of it goes on to the held note', () => {
    for (const [ladder, level] of [['reading-across', 1], ['reading-across', 5], ['reading-c4', 8], ['hands', 5], ['hands', 7], ['hands', 8]] as const) {
      const { pairs } = poolFor({ ladder, level, count: 16, seed: 'ac39' }, withHands);
      expect(pairs.length, `${ladder} ${level}`).toBe(16);
      for (const { chart, abc } of pairs) {
        const left = chart.tracks.find((t) => t.hand === 'LH')?.id;
        const tune = chart.notes.filter((n) => n.track !== left).sort((a, b) => a.tick - b.tick);
        for (const bar of chart.bars) {
          const under = chart.notes.filter((n) => n.track === left && n.bar === bar.index);
          const strokes = new Set(under.map((n) => n.tick));
          const held = [...new Set(under.map((n) => n.midi))];
          if (held.length === 0 || under.length !== strokes.size * held.length) continue; // the left hand moves in the bar
          const leans = tune.filter((n, i) => n.bar === bar.index && held.some((low) => {
            const next = tune[i + 1]?.midi;
            return [1, 11].includes((n.midi - low) % 12) && !(next !== undefined && Math.abs(next - n.midi) === 1 && (next - low) % 12 === 0);
          }));
          const at = `${ladder} ${level} bar ${bar.index + 1}\n${abc}`;
          expect(leans.some((n) => n.tick === bar.startTick), at).toBe(false);
          expect(leans.reduce((sum, n) => sum + n.dur, 0), at).toBeLessThan((bar.endTick - bar.startTick) / 2);
        }
      }
    }
  }, 180_000);

  it('core_21.AC36 a request may name its signature and tempo, and a student who reads only the bass staff is given a left hand tune', () => {
    const own = { 'reading-c4': 0, 'reading-c3': 6 };
    const { pairs } = poolFor({ ladder: 'intervals', level: 2, levels: own, count: 2, seed: 'ac36' }, { ...withHands, keys: [1], bpm: 72, ladders: withHands.ladders.map((l) => ({ ...l, levels: l.levels.map((x) => (x.rule.kind === 'reading' && x.rule.notes ? { ...x, rule: { ...x.rule, notes: x.rule.notes.map((n) => n.replace(/^F(?=\d)/u, 'F#')) } } : x)) })) });
    expect(pairs).toHaveLength(2);
    for (const made of pairs) {
      expect(made.derivation.hand).toBe('LH');
      expect(made.derivation.signature.fifths).toBe(1);
      expect(made.chart.tempoMap[0]!.bpm).toBe(72);
      expect(made.chart.tracks[0]).toMatchObject({ hand: 'LH', clef: 'bass' });
    }
  });

  it('core_21.AC36 a step wider than the treble notes read is asked of the left hand where the bass notes read hold it, and refused before any draw where neither does', () => {
    const asked = (level: number, levels: Record<string, number>) => poolFor({ ladder: 'intervals', level, levels: { values: 5, hands: 11, ...levels }, count: 2, seed: 'wide' }, withHands);
    // C4 to G4 is a fifth; C3 to C4 an octave
    for (const level of [6, 7]) {
      const { pairs } = asked(level, { 'reading-c4': 10, 'reading-c3': 6 });
      expect(pairs.map((p) => p.derivation.hand)).toEqual(['LH', 'LH']);
    }
    expect(asked(5, { 'reading-c4': 10, 'reading-c3': 6 }).pairs.map((p) => p.derivation.hand)).toEqual(['RH', 'RH']);
    expect(asked(6, { 'reading-c4': 10, 'reading-g4': 1 }).pairs.map((p) => p.derivation.hand)).toEqual(['RH', 'RH']);
    expect(asked(6, { 'reading-c4': 6 })).toMatchObject({ pairs: [], refused: [{ reason: 'the notes read hold no step that wide', count: 1 }] });
    // a student who plays no left hand yet is given none
    expect(asked(6, { 'reading-c4': 10, 'reading-c3': 6, hands: 1 })).toMatchObject({ pairs: [], refused: [{ count: 1 }] });
  });

  it('core_21.AC31 the hands level sets the textures drawn, and the chords hold three notes under every bar and end on the home chord', () => {
    expect(texturesAllowed(withHands.ladders, { hands: 4 })).toEqual(new Set(['hands-by-turns', 'unison']));
    expect(texturesAllowed(withHands.ladders, { hands: 8 }).has('chords')).toBe(true);
    expect(texturesAllowed(ladders, {})).toEqual(new Set(['hands-by-turns', 'held-home', 'home-fifth', 'broken-fifth'])); // no hands ladder: as before it
    const below = poolFor({ ladder: 'reading-c4', level: 7, levels: { hands: 4 }, count: 6, seed: 'ac31' }, withHands).pairs;
    expect(below).toHaveLength(6);
    for (const made of below) expect(made.derivation.texture).toBe('unison');
    for (const made of poolFor({ ladder: 'hands', level: 8, count: 4, seed: 'chords' }, withHands).pairs) {
      const left = made.chart.tracks.find((t) => t.hand === 'LH')!.id;
      const notes = made.chart.notes.filter((n) => n.track === left);
      const byTick = new Map<number, string[]>();
      for (const n of notes) byTick.set(n.tick, [...(byTick.get(n.tick) ?? []), n.spelling.step]);
      for (const chord of byTick.values()) expect(chord, made.abc).toHaveLength(3);
      const last = Math.max(...byTick.keys());
      const home = made.derivation.key === 'A minor' ? ['A', 'C', 'E'] : ['C', 'E', 'G'];
      if (made.derivation.key === 'C major' || made.derivation.key === 'A minor') expect(new Set(byTick.get(last)), made.abc).toEqual(new Set(home));
    }
  }, 240_000);
});

it('core_21.AC44 a taste for an old mode makes pairs in it: the key named, home on its own first degree, every note its scale\'s, the telling note heard', () => {
  const levels = { 'reading-c4': 7, 'reading-g4': 2, 'reading-c5': 2, values: 8, intervals: 4, hands: 1 };
  const even = Array.from({ length: 7 }, () => Array.from({ length: 7 }, () => 1 / 7));
  for (const mode of ['lydian', 'mixolydian', 'dorian', 'phrygian'] as const) {
    const taste = { modes: { shares: { [mode]: 1 }, weight: 1 }, moves: { chances: even, weight: 0 }, rest: 1 };
    const { pairs } = poolFor({ ladder: 'intervals', level: 4, levels, count: 4, seed: `mode-${mode}` }, { ...context, taste });
    expect(pairs, mode).toHaveLength(4);
    for (const { chart, abc, derivation, pair } of pairs) {
      const key = chart.keyMap[0]!, home = STEPS.indexOf(homeStep(key)), alters = keyAlters(key.fifths);
      expect([key.colour, derivation.signature.colour, pair.question.endsHome, pair.answer.endsHome], abc).toEqual([mode, mode, false, true]);
      const tune = chart.notes.filter((n) => n.track === chart.tracks[0]!.id), degrees = tune.map((n) => (STEPS.indexOf(n.spelling.step) - home + 7) % 7);
      expect(degrees.at(-1), abc).toBe(0);
      expect(degrees, abc).toContain(TELLING_DEGREE[mode]);
      expect(chart.notes.every((n) => n.spelling.alter === alters[n.spelling.step]), abc).toBe(true);
    }
  }
  // where the levels hold no key of it, its share goes to the plain mode with its third
  const first = { 'reading-c4': 1, values: 1, intervals: 2, hands: 1 };
  const taste = { modes: { shares: { dorian: 1 }, weight: 1 }, moves: { chances: even, weight: 0 }, rest: 1 };
  expect(poolFor({ ladder: 'intervals', level: 2, levels: first, count: 1, seed: 'first' }, { ...context, taste }).pairs[0]!.chart.keyMap[0]!.colour).toBeUndefined();
}, 120_000);

it('core_22.AC25 the student\'s hands level is taken from the company\'s up: a low or missing one never takes the second hand away', () => {
  expect(companyOf({ values: 2 })).toEqual({ values: 2, hands: 5 });
  expect(companyOf({ values: 2, hands: 1 })).toEqual({ values: 2, hands: 5 });
  expect(companyOf({ hands: 8 })).toEqual({ hands: 8 });
});
