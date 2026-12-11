// Property tests for `poolFor` (core_21, the phrase generator): whatever the seed, ladder, level and company, a made pair keeps its contract.
import { describe, expect, it } from 'vitest';
import * as fc from 'fast-check';
import levelsJson from '../../../content/curriculum/levels.json';
import stylesJson from '../../../content/pieces/styles.json';
import readingJson from '../../../content/ladders/reading.json';
import valuesJson from '../../../content/ladders/values.json';
import intervalsJson from '../../../content/ladders/intervals.json';
import earJson from '../../../content/ladders/ear.json';
import cellsJson from '../../../content/templates/rhythm-cells.json';
import figuresJson from '../../../content/templates/figures.json';
import beatJson from '../../../content/templates/beat-figures.json';
import formsJson from '../../../content/templates/forms.json';
import cadencesJson from '../../../content/templates/cadences.json';
import handCellsJson from '../../../content/templates/rhythm-cells-by-hand.json';
import { levelsFileSchema } from '../chart';
import { parseLadder } from '../concepts';
import { parseStyleList } from '../properties/styles';
import { MADE_LADDERS, parseTemplates, poolFor, type Cadence, type Figure, type Form, type HandCell, type PoolContext, type RhythmCell } from './index';

const { levels } = levelsFileSchema.parse(levelsJson);
const styles = parseStyleList(stylesJson);
const ladders = [readingJson, valuesJson, intervalsJson, earJson].map(parseLadder);
const t = <T>(json: unknown) => parseTemplates(json).templates as unknown as T[];
const repo = { cells: t<RhythmCell>(cellsJson), figures: t<Figure>(figuresJson), beatFigures: t<Figure>(beatJson), forms: t<Form>(formsJson), cadences: t<Cadence>(cadencesJson), handCells: t<HandCell>(handCellsJson) };
const context: PoolContext = { ladders, repo, levels, styles };

const request = fc.constantFrom(...MADE_LADDERS).chain((ladder) => {
  const top = ladders.find((l) => l.id === ladder)!.levels.length;
  return fc.record({
    ladder: fc.constant<string>(ladder),
    level: fc.integer({ min: 1, max: top }),
    seed: fc.string({ maxLength: 12 }),
    count: fc.integer({ min: 1, max: 3 }),
    levels: fc.record({ reading: fc.integer({ min: 1, max: 12 }), values: fc.integer({ min: 1, max: 8 }), intervals: fc.integer({ min: 1, max: 8 }) }),
  });
});
const RUNS = { numRuns: 25 };

describe('made pairs, properties (core_21.AC9)', () => {
  it('core_21.AC9 every pair shows the asked level, nothing beyond the company, and has the pair shape', () => {
    fc.assert(
      fc.property(request, (req) => {
        const { levels: company, ...rest } = req;
        const { pairs } = poolFor({ ...rest, levels: company }, context);
        expect(pairs.length).toBeLessThanOrEqual(req.count);
        expect(new Set(pairs.map((p) => p.id)).size).toBe(pairs.length);
        for (const made of pairs) {
          expect(made.id.startsWith('made-')).toBe(true);
          expect(made.profile.demand[req.ladder]).toBe(req.level);
          expect(made.profile.beyond).toEqual([]);
          expect([made.pair.question.endsHome, made.pair.answer.endsHome, made.pair.confidence]).toEqual([false, true, 'sure']);
        }
      }),
      RUNS,
    );
  }, 120_000);

  it('core_21.AC9 the same request gives the same pairs', () => {
    fc.assert(
      fc.property(request, (req) => {
        const { levels: company, ...rest } = req;
        const run = () => poolFor({ ...rest, levels: company }, context).pairs.map((p) => [p.id, p.abc]);
        expect(run()).toEqual(run());
      }),
      { numRuns: 10 },
    );
  }, 120_000);

  it('core_21.AC12 a band keeps only pairs whose load is inside it', () => {
    fc.assert(
      fc.property(request, fc.integer({ min: 0, max: 8 }), fc.integer({ min: 0, max: 8 }), (req, a, b) => {
        const band = { low: Math.min(a, b), high: Math.max(a, b) + 4 };
        const { levels: company, ...rest } = req;
        for (const made of poolFor({ ...rest, levels: company }, { ...context, band, maxAttempts: 40 }).pairs) {
          expect(made.load.value).toBeGreaterThanOrEqual(band.low);
          expect(made.load.value).toBeLessThanOrEqual(band.high);
        }
      }),
      { numRuns: 10 },
    );
  }, 120_000);
});
