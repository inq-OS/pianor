// Covers ft_1_49.AC1: the generators' First sight options (keys, rhythm cells, intervals, chromatic neighbours, both hands).
import { describe, expect, it } from 'vitest';
import levelsJson from '../../../content/curriculum/levels.json';
import stylesJson from '../../../content/pieces/styles.json';
import { diatonicIndex, levelsFileSchema, type LevelDefinition } from '../chart';
import { compilePiece } from '../piece/compile';
import { checkPiece } from '../piece/check';
import { parseStyleList } from '../properties/styles';
import { Random } from '../random';
import { writeAbc } from './abcWriter';
import { handsInTurnThenTogether, readingLine } from './lines';
import { Rejected, type Draft, type Setup } from './model';
import { cellBar, handNotes, homeDegree, inKey, rhythmCells, spellInKey, tonicPitchClass } from './theory';

const { levels } = levelsFileSchema.parse(levelsJson);
const styles = parseStyleList(stylesJson);
const level = (n: number): LevelDefinition => levels.find((l) => l.level === n)!;
const setup = (n: number, more: Partial<Setup> = {}): Setup => ({ level: level(n), hand: 'RH', meter: { num: 4, den: 4 }, bars: 4, barsGiven: true, ...more });

/** A draft that the builder accepted, trying seeds like the generators do. */
function first(build: (random: Random) => Draft, seed = 'x'): Draft {
  for (let attempt = 0; attempt < 60; attempt++) {
    try {
      return build(Random.derive(seed, attempt));
    } catch (e) {
      if (!(e instanceof Rejected)) throw e;
    }
  }
  throw new Error('no draft in 60 attempts');
}

/** The linter's findings, but for the missing cadence where a hand has no tonic among its notes (it cannot end at home). */
function problems(draft: Draft, n: number) {
  const fifths = draft.fifths ?? 0;
  const homeless = (hand: 'RH' | 'LH') => !handNotes(level(n), hand, 'register', fifths).some((m) => m % 12 === tonicPitchClass(fifths));
  return lint(draft, n).diagnostics.filter((d) => !(d.rule === 'no-cadence' && /the (RH|LH) part/.test(d.message) && homeless(d.message.includes('RH') ? 'RH' : 'LH')));
}

function lint(draft: Draft, n: number) {
  const meta = JSON.stringify({ id: 'sight', title: 'First Sight', level: n, status: 'draft', hands: draft.voices.map((v) => v.hand), phrases: draft.phrases, styles: ['exercise'], tags: draft.tags, source: 'test', license: 'CC0-1.0', generator: { kind: 'first-sight' } });
  return checkPiece({ folder: null, abc: writeAbc(draft, () => undefined), meta, levels, styles });
}

const melody = (draft: Draft, hand = 'RH') => draft.voices.find((v) => v.hand === hand)!.bars.flat().filter((s) => s.midi !== null);

describe('notes in a key', () => {
  it('alters the hand position by the key signature and keeps it in the level range', () => {
    expect(handNotes(level(1), 'RH', 'position', 1)).toEqual([60, 62, 64, 66, 67]); // C D E F# G
    expect(handNotes(level(1), 'RH', 'position', -1)).toEqual([60, 62, 64, 65, 67]); // B flat is not in the position
    expect(handNotes(level(1), 'RH', 'position', 3)).toEqual([61, 62, 64, 66]); // C# D E F#; G# is past G4
  });

  it('spells a note by its letter in the key, and other keys by the key side', () => {
    expect(spellInKey(65, 6)).toEqual({ step: 'E', alter: 1, octave: 4 }); // E# in F# major
    expect(spellInKey(60, 7)).toEqual({ step: 'B', alter: 1, octave: 3 }); // B#3 in C# major
    expect(spellInKey(59, -7)).toEqual({ step: 'C', alter: -1, octave: 4 }); // Cb4 in Cb major
    expect(spellInKey(61, 0)).toEqual({ step: 'C', alter: 1, octave: 4 });
    expect(spellInKey(61, -2)).toEqual({ step: 'D', alter: -1, octave: 4 });
    expect(inKey(66, 1)).toBe(true);
    expect(inKey(65, 1)).toBe(false);
  });

  it('ends at home: the tonic when the hand has it', () => {
    expect(homeDegree([60, 62, 64, 66, 67], 1)).toBe(4);
    expect(homeDegree([61, 62, 64, 66], 3)).toBe(0); // A is not under the hand
  });

  it('writes the key signature and only the accidentals the signature and the bar do not give', () => {
    const draft: Draft = {
      title: 'T', comment: 'c', meter: { num: 4, den: 4 }, bpm: 60, fifths: 1, phrases: [], tags: [],
      voices: [{ hand: 'RH', bars: [[{ midi: 66, beats: 1 }, { midi: 65, beats: 1, spelling: { step: 'F', alter: 0, octave: 4 } }, { midi: 65, beats: 1, spelling: { step: 'F', alter: 0, octave: 4 } }, { midi: 66, beats: 1 }], [{ midi: 66, beats: 4 }]] }],
    };
    const abc = writeAbc(draft, () => undefined);
    expect(abc).toContain('K:G');
    expect(abc).toContain('F =F F ^F | F4 |]');
    const chart = compilePiece({ abc, meta: JSON.stringify({ id: 'k', title: 'T', level: 5, status: 'draft', hands: ['RH'], phrases: [], styles: ['exercise'], tags: [], source: 's', license: 'CC0-1.0', generator: { kind: 'test' } }), abcFile: 'a', metaFile: 'm' }).chart!;
    expect(chart.notes.map((n) => n.midi)).toEqual([66, 65, 65, 66, 66]);
  });

  for (const fifths of [-7, -3, 0, 2, 6, 7]) {
    it(`makes a line in the key of ${fifths} fifths that passes the linter at level 1`, () => {
      const draft = first((random) => readingLine(setup(1, { fifths }), random, {}), `k${fifths}`);
      expect(draft.fifths).toBe(fifths);
      expect(melody(draft).every((s) => inKey(s.midi!, fifths))).toBe(true);
      expect(problems(draft, 1)).toEqual([]);
    });
  }
});

describe('chromatic neighbours', () => {
  it('puts at least one note outside the key, a half step beside the note it leaves and comes back to', () => {
    for (const seed of ['a', 'b', 'c', 'd']) {
      const draft = first((random) => readingLine(setup(3, { fifths: 2, bars: 8 }), random, { chromatic: true }), seed);
      const notes = melody(draft);
      const outside = notes.map((s, i) => ({ s, i })).filter(({ s }) => !inKey(s.midi!, 2));
      expect(outside.length).toBeGreaterThan(0);
      for (const { s, i } of outside) {
        expect(notes[i - 1]!.midi).toBe(notes[i + 1]!.midi);
        expect(Math.abs(s.midi! - notes[i - 1]!.midi!)).toBe(1);
      }
      expect(lint(draft, 3).diagnostics).toEqual([]);
    }
  });
});

describe('rhythm cells', () => {
  it('offers the cells of the level note values', () => {
    expect(rhythmCells(level(1), 4).map((c) => c.id)).toEqual(['q', 'qr', 'h', 'dh']);
    expect(rhythmCells(level(5), 4).map((c) => c.id)).toContain('dq-e');
    expect(rhythmCells(level(5), 2).map((c) => c.id)).not.toContain('dh');
  });

  it('fills a bar with the cells only, never starting it on a rest', () => {
    const cells = rhythmCells(level(5), 4).filter((c) => ['qr', 'e-e', 'dq-e'].includes(c.id));
    for (let i = 0; i < 40; i++) {
      const bar = cellBar(Random.derive('cells', i), 4, cells);
      expect(bar.reduce((sum, r) => sum + r.beats, 0)).toBe(4);
      expect(bar[0]!.rest).toBe(false);
    }
  });

  it('builds a line from two or three cells, each heard at least twice', () => {
    const cells = rhythmCells(level(5), 4).filter((c) => ['q', 'e-e', 'dq-e'].includes(c.id));
    const draft = first((random) => readingLine(setup(5), random, { cells }), 'r');
    const lengths = melody(draft).map((s) => s.beats);
    expect(lengths).toContain(1.5);
    expect(lengths).toContain(0.5);
    expect(lint(draft, 5).diagnostics).toEqual([]);
  });
});

describe('intervals', () => {
  it('reaches for the widest move asked, several times', () => {
    const draft = first((random) => readingLine(setup(5, { bars: 4 }), random, { widest: 4 }), 'i');
    const notes = melody(draft).map((s) => diatonicIndex(spellInKey(s.midi!, 0)));
    const steps = notes.slice(1).map((d, i) => Math.abs(d - notes[i]!));
    expect(steps.filter((d) => d === 4).length).toBeGreaterThanOrEqual(2); // fifths
    expect(Math.max(...steps)).toBe(4);
    expect(lint(draft, 5).diagnostics).toEqual([]);
  });

  it('refuses a widest move the level would refuse', () => {
    expect(() => readingLine(setup(1), new Random('w'), { widest: 3 })).toThrow(/level 1/);
  });
});

describe('both hands: in turn, then together', () => {
  for (const fifths of [0, 1, -1, 3]) {
    it(`plays the hands one bar each, then together, in the key of ${fifths} fifths`, () => {
      const draft = first((random) => handsInTurnThenTogether(setup(4, { fifths }), random), `h${fifths}`);
      const rh = draft.voices.find((v) => v.hand === 'RH')!.bars;
      const lh = draft.voices.find((v) => v.hand === 'LH')!.bars;
      const sounds = (bar: readonly { midi: number | null }[]) => bar.some((s) => s.midi !== null);
      expect(rh.slice(0, 2).map(sounds)).toEqual([true, false]);
      expect(lh.slice(0, 2).map(sounds)).toEqual([false, true]);
      expect(rh.slice(2).every(sounds) && lh.slice(2).every(sounds)).toBe(true);
      expect(problems(draft, 4)).toEqual([]);
    });
  }

  it('needs a level with both hands', () => {
    expect(() => handsInTurnThenTogether(setup(1), new Random('b'))).toThrow(/both hands/);
  });
});
