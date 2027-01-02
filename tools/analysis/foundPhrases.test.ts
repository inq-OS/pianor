// Covers core_21.AC28 and AC34: the phrases found in the books, with their profiles, give each level its band of load and the tonal model its tunes.
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { furthestReading } from '../../src/core/concepts';
import { loadLadders } from '../piece/ladders';
import { loadLevelsFile } from '../piece/levels';
import { listCorpus } from '../corpus/corpus';
import { compilePiece } from '../../src/core/piece/compile';
import { foundPassages, foundPhrases, foundTunes, tuneHands } from './foundPhrases';

const root = join(import.meta.dirname, '../..');
const ladders = loadLadders(join(root, 'content/ladders'));
const levels = loadLevelsFile(join(root, 'content/curriculum/levels.json')).levels;
const gurlitt7 = listCorpus(join(root, 'content/corpus')).filter((p) => p.folder === 'gurlitt-op82-07');

/** Four bars for two hands, a tune over whatever `left` writes. */
const overLeft = (left: string, right = 'C D E F | G2 E2 | F E D F | E2 C2 |]') => {
  const meta = JSON.stringify({ id: 't', title: 'T', level: 7, status: 'draft', hands: ['RH', 'LH'], phrases: [{ name: 'a', bars: [1, 4] }], source: 'test', license: 'CC0-1.0', generator: { kind: 'manual' } });
  const { chart, diagnostics } = compilePiece({ abc: `X:1\nT:T\nM:4/4\nL:1/4\nK:C\nV:RH clef=treble\nV:LH clef=bass\nV:RH\n${right}\nV:LH\n${left}`, meta });
  if (!chart) throw new Error(JSON.stringify(diagnostics));
  return chart;
};

describe('phrases found in the books (core_21 rule 25)', () => {
  it.each([
    ['held notes', 'C,4 | G,4 | G,4 | C,4 |]'],
    ['chords', '[C,E,G,]2 [B,,D,G,]2 | [C,E,G,]2 [A,,C,F,]2 | [D,F,A,]2 [B,,D,G,]2 | [C,E,G,]4 |]'],
    ['broken chords', 'C, G, E, G, | C, A, F, A, | B,, G, D, G, | C, E, G, C |]'],
    ['two notes by turns', 'C, G, C, G, | D, G, D, G, | C, G, C, G, | C, G, C,2 |]'],
  ])('core_21.AC46 a left hand of %s does not count alone, the tune over it does', (_, left) => {
    expect(tuneHands(overLeft(left))).toEqual(['RH']);
  });

  it('core_21.AC46 a plain tune in the right hand counts, though no made tune may be so plain', () => {
    expect(tuneHands(overLeft('C,4 | G,4 | G,4 | C,4 |]', 'E E E2 | E E E2 | E E E2 | D D C2 |]'))).toEqual(['RH']);
  });

  it('core_21.AC46 a left hand with a tune of its own counts, and a right hand that holds notes over it does not', () => {
    const tune = 'C, D, E, F, | G,2 E,2 | F, E, D, F, | E,2 C,2 |]';
    expect(tuneHands(overLeft(tune))).toEqual(['RH', 'LH']);
    expect(tuneHands(overLeft(tune, 'c4 | B4 | B4 | c4 |]'))).toEqual(['LH']);
  });

  it('core_21.AC46 a number of the books gives both hands of every pair and only the hands that have its tune', () => {
    const found = foundPhrases(gurlitt7, { ladders, levels });
    const pairs = foundPassages(gurlitt7, { levels });
    const alone = pairs.flatMap((p) => tuneHands(p.chart));
    expect(found.filter((f) => f.hands === 'both')).toHaveLength(pairs.length);
    expect(found.filter((f) => f.hands !== 'both').map((f) => f.hands)).toEqual(alone);
  });

  it('core_21.AC28 cuts every sure pair of a number, played with both hands and with each hand alone that plays a tune, each with its demand and load', () => {
    const found = foundPhrases(gurlitt7, { ladders, levels });
    expect(found.length).toBeGreaterThan(0);
    expect(new Set(found.map((f) => f.hands))).toEqual(new Set(['both', 'RH', 'LH']));
    for (const f of found) {
      expect(f.piece).toBe('gurlitt-op82-07');
      expect(f.load).toBeGreaterThan(0);
      expect(furthestReading(ladders, f.demand)!.place).toBeGreaterThan(0);
      expect(f.bars[1]).toBeGreaterThanOrEqual(f.bars[0]);
    }
    // the right hand alone is never harder than both hands
    const both = found.find((f) => f.hands === 'both')!;
    const rh = found.find((f) => f.hands === 'RH' && f.bars[0] === both.bars[0])!;
    expect(rh.load).toBeLessThanOrEqual(both.load);
  });

  it('core_21.AC28 takes only the numbers it is given (the ones the book check plays)', () => {
    expect(foundPhrases([], { ladders, levels })).toEqual([]);
  });

  it('core_21.AC34 gives the tune of each sure pair, the right hand where there are two, as the tonal model reads it', () => {
    const passages = foundPassages(gurlitt7, { levels });
    expect(passages.length).toBe(foundPhrases(gurlitt7, { ladders, levels }).filter((f) => f.hands === 'both').length);
    expect(passages.every((p) => p.hand === 'RH')).toBe(true);
    const tunes = foundTunes(passages);
    expect(tunes.length).toBe(passages.length);
    expect(tunes[0]!.notes.length).toBeGreaterThan(1);
    expect(tunes[0]!.notes.every((n) => n.midi >= 55)).toBe(true);
  });
});
