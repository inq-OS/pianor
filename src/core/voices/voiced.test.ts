import { describe, expect, it } from 'vitest';
import type { MakingRepository } from '../templates/index.ts';
import { modeShares, parseVoicePack, readVoices, voicedRepository, type VoicePack } from './index.ts';

const q = { ticks: 480, rest: false };
const h = { ticks: 960, rest: false };
const from = (pieces: number) => ({ pieces, places: [{ piece: 'book', bar: 1 }] });
const meter = { num: 2, den: 4 };
const repo: MakingRepository = {
  cells: [{ id: '2-4-q-q', meter, lengths: [q, q], adds: ['note quarter'], from: from(30) }, { id: '2-4-h', meter, lengths: [h], adds: ['note half'], from: from(10) }],
  handCells: [{ id: '2-4-e-e-q', meter, lengths: [{ ticks: 240, rest: false }, { ticks: 240, rest: false }, q], for: { ladder: 'values', level: 8 } }],
  figures: [{ id: 'fig-u1', steps: [0, 1], from: from(12) }, { id: 'fig-d1', steps: [0, -1], from: from(8) }],
  beatFigures: [], forms: [], cadences: [],
};
const pack: VoicePack = {
  schemaVersion: 1, id: 'sailor', set: ['a', 'b', 'c', 'd'],
  cells: [{ meter, lengths: [h], tunes: 3, lift: 2 }, { meter, lengths: [{ ticks: 240, rest: false }, { ticks: 240, rest: false }, q], tunes: 2, lift: 1 }],
  figures: [{ steps: [0, 1], tunes: 1, lift: 1 }, { steps: [0, 4], tunes: 3, lift: 1 }],
  beatFigures: [], forms: [], cadences: [],
  moves: Array.from({ length: 7 }, () => Array.from({ length: 7 }, () => 0)),
  colours: { ionian: 1, dorian: 2, aeolian: 1 },
};
const plain = { share: 0.5, apart: 0, moves: 0 };
const counts = (of: MakingRepository['figures'] | MakingRepository['cells']) => Object.fromEntries(of.map((t) => [t.id, t.from.pieces]));

describe('a repository in a character\'s voice (ft_1_70 rule 2)', () => {
  it('ft_1_70.AC1 mixes the voice\'s part of each shape with the books\', the total kept', () => {
    const voiced = voicedRepository(repo, pack, plain);
    // half of 12, 8 and nothing, and half of the 20 in the voice's one to three
    expect(counts(voiced.figures)).toEqual({ 'fig-u1': 6 + 2.5, 'fig-d1': 4, 'fig-u4': 7.5 });
  });

  it('ft_1_70.AC1 a shape that sets the voice apart gains by its lift', () => {
    const lifted = counts(voicedRepository(repo, pack, { ...plain, apart: 1 }).cells);
    // 3 tunes at lift 2 against 2 at lift 1: three quarters of the voice's half of 40
    expect(lifted['2-4-h']).toBeCloseTo(5 + 15);
    expect(lifted['2-4-q-q']).toBeCloseTo(15);
  });

  it('ft_1_70.AC1 a shape only the voice plays states what it adds, so it waits for its levels', () => {
    const { figures } = voicedRepository(repo, pack, plain);
    expect(figures.find((f) => f.id === 'fig-u4')?.adds).toEqual(['interval 4']);
  });

  it('a cell entered by hand that the voice plays is drawn once, as the voice\'s own', () => {
    const voiced = voicedRepository(repo, pack, plain);
    expect(voiced.handCells).toEqual([]);
    expect(voiced.cells.filter((c) => c.id === '2-4-e-e-q')).toHaveLength(1);
  });

  it('ft_1_70 rule 2 shares its phrases among the seven modes as its tunes are, by the names a key has', () => {
    expect(modeShares({ colours: { ionian: 2, aeolian: 1, dorian: 1 } })).toEqual({ major: 0.5, dorian: 0.25, minor: 0.25 });
    expect(modeShares({ colours: {} })).toEqual({});
  });

  it('ft_1_73.AC16 a mood moves half of a voice\'s music along the modes, never brighter than the major nor to Locrian', () => {
    const colours = { ionian: 3, phrygian: 1 };
    expect(modeShares({ colours }, 1)).toEqual({ major: 0.375, mixolydian: 0.375, phrygian: 0.25 });
    expect(modeShares({ colours }, -1)).toEqual({ major: 0.75, phrygian: 0.125, minor: 0.125 });
    expect(modeShares({ colours: { lydian: 1 } }, -1)).toEqual({ lydian: 1 });
    expect(modeShares({ colours: { locrian: 1 } }, 1)).toEqual({ locrian: 1 });
  });

  it('refuses a pack of another version or with music in it', () => {
    expect(parseVoicePack(pack)).toEqual(pack);
    expect(() => parseVoicePack({ ...pack, schemaVersion: 2 })).toThrow();
    expect(() => parseVoicePack({ ...pack, abc: 'K:C\nCDEF|' })).toThrow();
  });

  it('leaves out a pack it cannot read and keeps the others', () => {
    expect([...readVoices([{ ...pack, schemaVersion: 2 }, pack, null, 'not a pack']).keys()]).toEqual(['sailor']);
  });
});
