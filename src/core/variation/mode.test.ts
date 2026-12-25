// Covers core_19.AC18: a phrase turned minor or major on its own home note.
import { describe, expect, it } from 'vitest';
import { chartSchema, type Chart } from '../chart';
import { compilePiece } from '../piece/compile';
import { MODE_COLOURS, parseRecipe, variation, type KnownPhrase } from './index';

const { minor, major } = MODE_COLOURS;
function phraseOf(abc: string, key = 'C', bars?: KnownPhrase['bars']): KnownPhrase {
  const hands = abc.includes('V:LH') ? ['RH', 'LH'] : ['RH'];
  const meta = JSON.stringify({ id: 't', title: 'T', level: 7, status: 'draft', hands, phrases: [], source: 'test', license: 'CC0-1.0', generator: { kind: 'manual' } });
  const { chart, diagnostics } = compilePiece({ abc: `X:1\nT:T\nM:4/4\nL:1/4\nK:${key}\n${abc}`, meta });
  if (!chart) throw new Error(JSON.stringify(diagnostics));
  return { chart, bars: bars ?? { from: 0, to: chart.bars.length - 1 } };
}
const hands = (right: string, left: string) => `V:RH clef=treble\nV:LH clef=bass\nV:RH\n${right}\nV:LH\n${left}`;
const names = (chart: Chart, track = 'rh') => chart.notes.filter((n) => n.track === track).map((n) => `${n.spelling.step}${['b', '', '#'][n.spelling.alter + 1]}`).join(' ');
const turn = (phrase: KnownPhrase, arg: number) => {
  const r = variation({ kind: 'mode', arg }, phrase, 's');
  if (!r.ok) throw new Error(`${r.reason}: ${r.detail}`);
  expect(() => chartSchema.parse(r.phrase.chart)).not.toThrow();
  return r.phrase.chart;
};
const refusal = (phrase: KnownPhrase, arg: number) => { const r = variation({ kind: 'mode', arg }, phrase, 's'); return r.ok ? null : r.reason; };

describe('mode (core_19 rule 3)', () => {
  it('core_19.AC18 a major tune turned minor keeps its home note and lowers its third, its key marked minor', () => {
    const chart = turn(phraseOf('C C C D | E2 D2 | C E D D | C4 |]'), minor);
    expect(names(chart)).toBe('C C C D Eb D C Eb D D C');
    expect(chart.keyMap).toEqual([{ tick: 0, fifths: -3, mode: 'minor' }]);
    expect(names(turn(phraseOf('A, C E A, | A,4 |]', 'A'), minor))).toBe('A C E A A');
  });

  it('core_19.AC18 the seventh stays high where it leads home and falls where the line walks down, the sixth with it', () => {
    expect(names(turn(phraseOf('E G A B | c4 |]'), minor))).toBe('Eb G A B C');
    expect(names(turn(phraseOf('c B A G | E2 C2 |]'), minor))).toBe('C Bb Ab G Eb C');
    expect(names(turn(phraseOf('G A G E | C4 |]'), minor))).toBe('G Ab G Eb C');
    expect(names(turn(phraseOf('E2 B B | c4 |]'), minor))).toBe('Eb B B C');
  });

  it('core_19.AC18 the seventh at the end of a phrase is read by the note that follows it', () => {
    const leads = phraseOf('C E D B, | C4 | E4 | C4 |]', 'C', { from: 0, to: 0 });
    const chart = turn(leads, minor);
    expect(names(chart)).toBe('C Eb D B C E C');
    // the piece's own key comes back after the phrase
    expect(chart.keyMap.map((k) => [k.fifths, k.mode])).toEqual([[-3, 'minor'], [0, 'major']]);
  });

  it('core_19.AC18 a minor tune turned major is all in the major, its raised seventh among them; there and back is the same tune', () => {
    const chart = turn(phraseOf('A B c d | e ^G A2 | c4 | A4 |]', 'Am'), major);
    expect(names(chart)).toBe('A B C# D E G# A C# A');
    expect(chart.keyMap).toEqual([{ tick: 0, fifths: 3, mode: 'major' }]);
    const plain = phraseOf('E G A B | c B A G | E D C B, | C4 |]');
    expect(turn({ ...plain, chart: turn(plain, minor) }, major).notes).toEqual(plain.chart.notes);
  });

  it('core_19.AC18 both hands turn, and are refused where one would raise the note the other lowers', () => {
    const chart = turn(phraseOf(hands('e2 B2 | c4 |]', '[C,E,]2 [D,G,]2 | [C,E,]4 |]')), minor);
    expect([names(chart), names(chart, 'lh')]).toEqual(['Eb B C', 'C Eb D G C Eb']);
    expect(refusal(phraseOf(hands('c B A G | E4 |]', 'z B,, C,2 | C,4 |]')), minor)).toBe('nothing-to-change');
  });

  it('core_19.AC18 refuses a tune with no third, one whose colour is lent already, one that is so already and Locrian', () => {
    expect(refusal(phraseOf('C D G D | C4 |]'), minor)).toBe('nothing-to-change');
    expect(refusal(phraseOf('C E _E D | C4 |]'), minor)).toBe('nothing-to-change');
    expect(refusal(phraseOf('C E D ^F | G4 |]'), minor)).toBeNull();
    expect(refusal(phraseOf('C E D C | C4 |]'), major)).toBe('bad-argument');
    expect(refusal(phraseOf('C E D C | C4 |]'), MODE_COLOURS.locrian)).toBe('bad-argument');
    // a minor tune whose third is raised somewhere sounds major there already
    expect(refusal(phraseOf('A B ^c d | e ^G A2 | c4 | A4 |]', 'Am'), major)).toBe('nothing-to-change');
    expect(refusal(phraseOf('A, ^C E A, | A,4 |]', 'Am'), major)).toBe('nothing-to-change');
    // no home note, so the low third would sound as home; or the home note once in passing
    expect(refusal(phraseOf('E G E D | D F D2 |]'), minor)).toBe('nothing-to-change');
    expect(refusal(phraseOf('E G C F | D F D2 |]'), minor)).toBe('nothing-to-change');
    // it comes to rest on the third with nothing under it
    expect(refusal(phraseOf('C D C2 | D F D E |]'), minor)).toBe('nothing-to-change');
    expect(refusal(phraseOf('C D C2 | D C D E |]'), minor)).toBeNull();
    // the third in the left hand alone leaves the tune as it was
    expect(refusal(phraseOf(hands('c2 d2 | c4 |]', 'E,2 G,2 | C,4 |]')), minor)).toBe('nothing-to-change');
    // D flat minor would have eight flats
    expect(refusal(phraseOf('D F E D | D4 |]', 'Db'), minor)).toBe('bad-argument');
  });

  it('core_19.AC18 refuses a walk down that turns up again over a gap, and a new semitone, major seventh or tritone between the hands', () => {
    expect(refusal(phraseOf('E2 c B | A A B c | c4 |]'), minor)).toBe('nothing-to-change');
    // A flat under G, where A stood; E flat under a high A
    expect(refusal(phraseOf(hands('E2 G2 | C4 |]', 'z2 A,2 | C,4 |]')), minor)).toBe('nothing-to-change');
    expect(refusal(phraseOf(hands('E G A B | c4 |]', 'C, z E, z | C,4 |]')), minor)).toBe('nothing-to-change');
  });

  it('core_19.AC18 refuses a minor phrase that is major already, or whose long high seventh would not lead home', () => {
    expect(refusal(phraseOf(hands('c2 B2 | c2 A2 |]', 'G,2 G,2 | C,2 A,,2 |]'), 'Am'), major)).toBe('nothing-to-change');
    expect(refusal(phraseOf('A c G2 | E2 A2 |]', 'Am'), major)).toBe('nothing-to-change');
    expect(refusal(phraseOf('A c ^G2 | A4 |]', 'Am'), major)).toBeNull();
  });

  it('core_19.AC18 a grace note and an ornament turn with the tune, and one whose sixth or seventh no line tells is refused', () => {
    const chart = turn(phraseOf('C E !trill!D2 | {E}D2 C2 |]'), minor);
    expect(chart.ornaments!.map((o) => o.upper!.spelling.alter)).toEqual([-1]);
    expect(chart.graces!.map((g) => [g.pitch.spelling.step, g.pitch.spelling.alter, g.pitch.midi])).toEqual([['E', -1, 63]]);
    expect(refusal(phraseOf('C E !trill!G2 | C4 |]'), minor)).toBe('nothing-to-change');
  });

  it('core_19.AC18 each part of a voice in thirds is a line of its own', () => {
    expect(names(turn(phraseOf('c2 [GB] [FA] | [EG]4 | C4 |]'), minor))).toBe('C G Bb F Ab Eb G C');
    expect(names(turn(phraseOf('[EG]2 [FA] [GB] | [Ec]4 |]'), minor))).toBe('Eb G F A G B Eb C');
  });

  it('core_19.AC18 what comes after the phrase never refuses it', () => {
    expect(refusal(phraseOf('C E D C | C4 | c B A B | c4 |]', 'C', { from: 0, to: 1 }), minor)).toBeNull();
  });

  it('core_19.AC18 is kept as a recipe', () => {
    const recipe = (arg: number) => parseRecipe({ schemaVersion: 1, piece: 'p', bars: { from: 0, to: 1 }, change: { kind: 'mode', arg }, seed: 's' }).ok;
    expect([recipe(0), recipe(3), recipe(2), recipe(5)]).toEqual([true, true, true, false]);
  });
});

describe('mode toward an old mode (core_19 rule 3)', () => {
  const { lydian, mixolydian, dorian, phrygian } = MODE_COLOURS;

  it('core_19.AC19 a major tune takes the low seventh or the high fourth, its home note kept and its key named', () => {
    const tune = phraseOf('E G A B | c B G F | E D C2 |]');
    expect(names(turn(tune, mixolydian))).toBe('E G A Bb C Bb G F E D C');
    expect(turn(tune, mixolydian).keyMap).toEqual([{ tick: 0, fifths: -1, mode: 'major', colour: 'mixolydian' }]);
    expect(names(turn(phraseOf('E F G E | F D C2 |]'), lydian))).toBe('E F# G E F# D C');
    expect(turn(phraseOf('E F G E | F D C2 |]'), lydian).keyMap[0]!.fifths).toBe(1);
  });

  it('core_19.AC19 a minor tune takes the high sixth or the low second, and its raised seventh falls to the mode', () => {
    expect(names(turn(phraseOf('A c e f | e ^G A2 |]', 'Am'), dorian))).toBe('A C E F# E G A');
    expect(turn(phraseOf('A c e f | e ^G A2 |]', 'Am'), dorian).keyMap).toEqual([{ tick: 0, fifths: 1, mode: 'minor', colour: 'dorian' }]);
    expect(names(turn(phraseOf('A B c B | A4 |]', 'Am'), phrygian))).toBe('A Bb C Bb A');
    expect(names(turn(phraseOf('C E G A | G E C2 |]'), dorian))).toBe('C Eb G A G Eb C');
  });

  it('core_19.AC19 refuses a tune without the degree that tells the mode, one that does not come home, and a new tritone', () => {
    expect(refusal(phraseOf('C E G E | C4 |]'), mixolydian)).toBe('nothing-to-change');
    expect(refusal(phraseOf('C E B c | E D G2 |]'), mixolydian)).toBe('nothing-to-change');
    expect(refusal(phraseOf('C E B, C | C4 |]'), mixolydian)).toBe('nothing-to-change');
    expect(refusal(phraseOf('C E B c | E C D2 |]'), mixolydian)).toBe('nothing-to-change');
    expect(refusal(phraseOf('E G ^F B | C4 |]'), mixolydian)).toBe('nothing-to-change');
    expect(refusal(phraseOf(hands('E2 B2 | c4 |]', '[C,E,]4 | C,4 |]')), mixolydian)).toBe('nothing-to-change');
    expect(refusal(phraseOf('D E F B | A F D2 |]', 'Ddor'), minor)).toBe('nothing-to-change');
  });
});
