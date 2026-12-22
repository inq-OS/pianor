// Covers core_19.AC10 to AC14, AC16 and AC17: another key, another position, a dotted pair, a held left hand, the slip, and another home.
import { describe, expect, it } from 'vitest';
import levelsJson from '../../../content/curriculum/levels.json';
import stylesJson from '../../../content/pieces/styles.json';
import { chartSchema, levelsFileSchema, type Chart } from '../chart';
import { spellingToMidi } from '../chart/pitch';
import { profileOf } from '../difficulty';
import { compilePiece } from '../piece/compile';
import { parseStyleList } from '../properties/styles';
import { homesOf, moved, parseRecipe, rebuild, slipChoices, slipped, variation, type Change, type GateContent, type KnownPhrase, type SlipBy, type VariationResult } from './index';
import { shippedLadders } from '../../../tests/helpers/ladders';

const { levels } = levelsFileSchema.parse(levelsJson);
const ladders = shippedLadders('reading', 'values', 'intervals', 'hands');
const content: GateContent = { ladders, levels, styles: parseStyleList(stylesJson) };

const meta = (hands: string[]) =>
  JSON.stringify({ id: 't', title: 'T', level: 7, status: 'draft', hands, phrases: [], source: 'test', license: 'CC0-1.0', generator: { kind: 'manual' } });
function phraseOf(abc: string, { key = 'C', meter = '4/4', length = '1/4' } = {}): KnownPhrase {
  const hands = abc.includes('V:LH') ? ['RH', 'LH'] : ['RH'];
  const r = compilePiece({ abc: `X:1\nT:T\nM:${meter}\nL:${length}\nK:${key}\n${abc}`, meta: meta(hands) });
  if (!r.chart) throw new Error(JSON.stringify(r.diagnostics));
  return { chart: r.chart, bars: { from: 0, to: r.chart.bars.length - 1 } };
}
const hands = (right: string, left: string) => `V:RH clef=treble\nV:LH clef=bass\nV:RH\n${right}\nV:LH\n${left}`;
const ok = (r: VariationResult) => {
  if (!r.ok) throw new Error(`${r.reason}: ${r.detail}`);
  // whatever a change makes is a sound chart
  expect(() => chartSchema.parse(r.phrase.chart)).not.toThrow();
  return r;
};
const make = (change: Change, phrase: KnownPhrase, seed = 's') => ok(variation(change, phrase, seed, { content }));
const names = (chart: Chart, track = 'rh') => chart.notes.filter((n) => n.track === track).map((n) => `${n.spelling.step}${['b', '', '#'][n.spelling.alter + 1]}${n.spelling.octave}`).join(' ');
const beats = (chart: Chart, track = 'rh') => chart.notes.filter((n) => n.track === track).map((n) => n.dur / 480);
const inBars = (phrase: KnownPhrase, from: number, to: number): KnownPhrase => ({ ...phrase, bars: { from, to } });

describe('key (core_19 rule 3)', () => {
  it('core_19.AC10 plays both hands on the same degrees of the new key, with its signature', () => {
    const phrase = phraseOf(hands('C D B, F | G2 C2 |]', 'C,4 | G,,2 C,2 |]'));
    const made = make({ kind: 'key', arg: 1 }, phrase);
    expect(names(made.phrase.chart)).toBe('G4 A4 F#4 C5 D5 G4');
    expect(names(made.phrase.chart, 'lh')).toBe('G3 D3 G3');
    expect(made.phrase.chart.keyMap).toEqual([{ tick: 0, fifths: 1, mode: 'major' }]);
    // the seventh degree takes the new key's sharp
    expect(names(make({ kind: 'key', arg: 2 }, phraseOf('E D C B, | C4 |]')).phrase.chart)).toBe('F#4 E4 D4 C#4 D4');
  });

  it('core_19.AC10 keeps a note\'s own accidental against the key, and a minor phrase minor', () => {
    const made = make({ kind: 'key', arg: 1 }, phraseOf('A B c ^G | A4 |]', { key: 'Am' }));
    expect(names(made.phrase.chart)).toBe('E4 F#4 G4 D#4 E4');
    expect(made.phrase.chart.keyMap[0]).toMatchObject({ fifths: 1, mode: 'minor' });
  });

  it('core_19.AC10 changes the signature for the phrase only', () => {
    const phrase = inBars(phraseOf('C D E F | G F E2 | C4 |]'), 1, 1);
    const made = make({ kind: 'key', arg: -1 }, phrase);
    expect(made.phrase.chart.keyMap).toEqual([{ tick: 0, fifths: 0, mode: 'major' }, { tick: 1920, fifths: -1, mode: 'major' }, { tick: 3840, fifths: 0, mode: 'major' }]);
    expect(names(made.phrase.chart)).toBe('C4 D4 E4 F4 C5 Bb4 A4 C4');
  });

  it('core_19.AC10 goes the nearer way that stays on the staff, with the fingers of a hand that keeps its position', () => {
    // up a fourth is nearer than down a fifth, but its C6 stands past the first ledger line
    const made = make({ kind: 'key', arg: -1 }, phraseOf('!5!g !4!f !3!e !2!d | !1!c4 |]'));
    expect(names(made.phrase.chart)).toBe('C5 Bb4 A4 G4 F4');
    expect(made.phrase.chart.notes.map((n) => n.finger)).toEqual([5, 4, 3, 2, 1]);
    // a step down from middle C would leave the staff, so B flat is taken above it
    expect(names(make({ kind: 'key', arg: -2 }, phraseOf('E D C D | C4 |]')).phrase.chart)).toBe('D5 C5 Bb4 C5 Bb4');
    // the thumb on B flat, or a tune wider than one position, loses them
    expect(make({ kind: 'key', arg: -2 }, phraseOf('!3!E !2!D !1!C !2!D | !1!C4 |]')).phrase.chart.notes.some((n) => n.finger)).toBe(false);
    expect(make({ kind: 'key', arg: -1 }, phraseOf('!1!C !2!F !3!A !2!F | !1!C4 |]')).phrase.chart.notes.some((n) => n.finger)).toBe(false);
  });

  it('core_19.AC10 refuses a phrase that meets no note the signature changes: that is a shift', () => {
    expect(variation({ kind: 'key', arg: 1 }, phraseOf('C D E F | G2 C2 |]'), 's')).toMatchObject({ ok: false, reason: 'nothing-to-change' });
  });

  it('core_19.AC10 refuses the key the phrase is in, and one that is no signature', () => {
    const phrase = phraseOf('C D E F | G4 |]');
    expect(variation({ kind: 'key', arg: 0 }, phrase, 's')).toMatchObject({ ok: false, reason: 'bad-argument' });
    expect(variation({ kind: 'key', arg: 8 }, phrase, 's')).toMatchObject({ ok: false, reason: 'bad-argument' });
  });
});

describe('shift (core_19 rule 3)', () => {
  it('core_19.AC11 moves the hand from the C to the G position with every interval and finger kept and no new signature', () => {
    const phrase = phraseOf('!1!C !2!D !3!E !4!F | !5!G2 !1!C2 |]');
    const made = make({ kind: 'shift', arg: 4 }, phrase);
    expect(names(made.phrase.chart)).toBe('G4 A4 B4 C5 D5 G4');
    expect(new Set(made.derivation.moved.map((m) => m.to - m.from))).toEqual(new Set([7]));
    expect(made.phrase.chart.notes.map((n) => n.finger)).toEqual([1, 2, 3, 4, 5, 1]);
    expect(made.phrase.chart.keyMap).toEqual(phrase.chart.keyMap);
  });

  it('core_19.AC11 refuses a place where the shape sounds otherwise, and a phrase wider than five fingers', () => {
    // up a third C D E would become E F G: a half step first
    expect(variation({ kind: 'shift', arg: 2 }, phraseOf('C D E D | C4 |]'), 's')).toMatchObject({ ok: false, reason: 'nothing-to-change' });
    // on F the fourth finger would need B flat
    expect(variation({ kind: 'shift', arg: 3 }, phraseOf('C D E F | C4 |]'), 's')).toMatchObject({ ok: false, reason: 'nothing-to-change' });
    expect(variation({ kind: 'shift', arg: 4 }, phraseOf('C E G A | C4 |]'), 's')).toMatchObject({ ok: false, reason: 'nothing-to-change' });
    expect(variation({ kind: 'shift', arg: 0 }, phraseOf('C D E F | C4 |]'), 's')).toMatchObject({ ok: false, reason: 'bad-argument' });
  });
});

describe('the ledger lines of a moved phrase (core_19 rule 6)', () => {
  it('core_19.AC10 core_19.AC11 refuses a move that puts most of the notes on ledger lines they did not need', () => {
    const high = phraseOf('c d e f | g2 c2 |]');
    expect(variation({ kind: 'shift', arg: 4 }, high, 's')).toMatchObject({ ok: false, reason: 'ledger' });
    // a tune that fills the staff leaves it above a fourth up, and below a fifth down
    expect(variation({ kind: 'key', arg: -1 }, phraseOf('F f F f | F2 f2 |]'), 's')).toMatchObject({ ok: false, reason: 'ledger' });
  });
});

describe('dotted (core_19 rule 3)', () => {
  it('core_19.AC12 dots two equal notes in every bar of the rhythm most bars share', () => {
    const phrase = phraseOf('C D E F | G F E2 | E F G F | D C2 z |]');
    const made = make({ kind: 'dotted', arg: 4 }, phrase, 'a');
    const bar = (i: number) => made.phrase.chart.notes.filter((n) => n.bar === i).map((n) => n.dur / 480);
    expect(bar(0)).toEqual(bar(2));
    expect([[1.5, 0.5, 1, 1], [1, 1, 1.5, 0.5]]).toContainEqual(bar(0));
    expect(bar(3)).toEqual([1, 2]);
    expect(names(made.phrase.chart)).toBe(names(phrase.chart));
    expect(profileOf(made.phrase.chart, ladders).demand['values']).toBeGreaterThan(profileOf(phrase.chart, ladders).demand['values']!);
    // the short note is named by where it stood and where it stands now
    for (const m of made.derivation.moved) expect(m).toMatchObject({ from: m.to, toTick: m.tick + 240 });
  });

  it('core_19.AC12 dots a phrase\'s last bar with its like, but never shortens its last note', () => {
    expect(beats(make({ kind: 'dotted', arg: 4 }, phraseOf('E C C2 | D B, B,2 |]')).phrase.chart)).toEqual([1.5, 0.5, 2, 1.5, 0.5, 2]);
    // four quarters end the phrase on the fourth, so only the bar's first two may be dotted
    for (const seed of ['a', 'b', 'c', 'd']) {
      expect(beats(make({ kind: 'dotted', arg: 4 }, phraseOf('E D C D | E D E C |]'), seed).phrase.chart)).toEqual([1.5, 0.5, 1, 1, 1.5, 0.5, 1, 1]);
    }
  });

  it('core_19.AC12 takes a hand that plays the same two notes along, and refuses one that would come apart', () => {
    const along = make({ kind: 'dotted', arg: 4 }, phraseOf(hands('C D E2 | C4 |]', 'C, D, E,2 | C,4 |]')));
    expect(beats(along.phrase.chart)).toEqual([1.5, 0.5, 2, 4]);
    expect(beats(along.phrase.chart, 'lh')).toEqual([1.5, 0.5, 2, 4]);
    expect(variation({ kind: 'dotted', arg: 4 }, phraseOf(hands('C D E2 | C4 |]', 'z C, E,2 | C,4 |]')), 's')).toMatchObject({ ok: false, reason: 'nothing-to-change' });
    expect(beats(make({ kind: 'dotted', arg: 4 }, phraseOf(hands('C D E2 | C4 |]', 'C,4 | C,4 |]'))).phrase.chart, 'lh')).toEqual([4, 4]);
  });

  it('core_19.AC12 dots halves and eighths too, never off the beat, across a tie or in a compound meter', () => {
    expect(beats(make({ kind: 'dotted', arg: 2 }, phraseOf('C2 D2 | C4 |]')).phrase.chart)).toEqual([3, 1, 4]);
    expect(beats(make({ kind: 'dotted', arg: 8 }, phraseOf('C D E2 F2 E2 | C8 |]', { length: '1/8' })).phrase.chart)).toEqual([0.75, 0.25, 1, 1, 1, 4]);
    expect(variation({ kind: 'dotted', arg: 2 }, phraseOf('C2 D E | C4 |]'), 's')).toMatchObject({ ok: false, reason: 'nothing-to-change' });
    // two quarters on the second and third beats of three stand off the strong beat
    expect(variation({ kind: 'dotted', arg: 4 }, phraseOf('z C D | C3 |]', { meter: '3/4' }), 's')).toMatchObject({ ok: false, reason: 'nothing-to-change' });
    expect(variation({ kind: 'dotted', arg: 4 }, phraseOf('C D- D2 | C4 |]'), 's')).toMatchObject({ ok: false, reason: 'nothing-to-change' });
    expect(variation({ kind: 'dotted', arg: 8 }, phraseOf('C D E F E D | C6 |]', { meter: '6/8', length: '1/8' }), 's')).toMatchObject({ ok: false, reason: 'nothing-to-change' });
    expect(variation({ kind: 'dotted', arg: 3 } as unknown as Change, phraseOf('C D E2 | C4 |]'), 's')).toMatchObject({ ok: false, reason: 'bad-argument' });
  });

  it('core_19.AC12 refuses a lone dot in a longer phrase, a stutter on one key, a short note clipped by a rest, and a figure or an accompaniment left half even', () => {
    const refused = (abc: string) => expect(variation({ kind: 'dotted', arg: 4 }, phraseOf(abc), 's')).toMatchObject({ ok: false, reason: 'nothing-to-change' });
    refused('E4 | D E C2 | D4 | C4 |]');
    refused('D D D2 | E E E2 | C4 |]');
    refused('E D z2 | D C z2 | C4 |]');
    refused(hands('C D E2 | E4 | D E D2 | C4 |]', 'E, F, C,2 | E, F, C,2 | E, F, C,2 | C,4 |]'));
    refused(hands('C E D2 | E4 | D F E2 | C4 |]', 'C,4 | C, E, D,2 | C,4 | C,4 |]'));
  });

  it('core_19.AC12 leaves a pick-up even: its notes stand before the strong beat', () => {
    const pickup = inBars(phraseOf('C D E | F4 | G |]'), 0, 1);
    expect(variation({ kind: 'dotted', arg: 4 }, pickup, 's')).toMatchObject({ ok: false, reason: 'nothing-to-change' });
  });

  it('core_19.AC12 keeps a slur on its notes', () => {
    const made = make({ kind: 'dotted', arg: 4 }, phraseOf('(C D) E2 | C4 |]'));
    expect(made.phrase.chart.slurs).toEqual([expect.objectContaining({ startTick: 0, endTick: 720 })]);
  });
});

describe('held (core_19 rule 3)', () => {
  it('core_19.AC13 holds the home note under each bar of a right-hand tune, on the bass staff', () => {
    const phrase = phraseOf('C E G E | E C C2 |]');
    const made = make({ kind: 'held', arg: 1 }, phrase);
    expect(names(made.phrase.chart, 'lh')).toBe('C3 C3');
    expect(beats(made.phrase.chart, 'lh')).toEqual([4, 4]);
    expect(names(made.phrase.chart)).toBe(names(phrase.chart));
    expect(made.derivation).toMatchObject({ moved: [], added: [{ tick: 0, midi: 48 }, { tick: 1920, midi: 48 }] });
    expect(made.phrase.chart.tracks.find((t) => t.hand === 'LH')).toMatchObject({ role: 'play', clef: 'bass' });
    expect(profileOf(made.phrase.chart, ladders).demand['hands']).toBeGreaterThan(profileOf(phrase.chart, ladders).demand['hands']!);
  });

  it('core_19.AC13 moves to the fifth where the bar asks it, and home at the end', () => {
    const made = make({ kind: 'held', arg: 5 }, phraseOf('C E G E | D B, D2 | E D C2 |]'));
    expect(names(made.phrase.chart, 'lh')).toBe('C3 G3 C3');
    // the fourth asks the fifth too, whose seventh it is; it opens at home where the tune does
    expect(names(make({ kind: 'held', arg: 5 }, phraseOf('E G F D | D E F2 | C E G E | F4 | E D C2 |]')).phrase.chart, 'lh')).toBe('C3 G3 C3 G3 C3');
    // beside a sixth the fourth is the chord on the fourth, which the home note holds
    expect(names(make({ kind: 'held', arg: 5 }, phraseOf('C E G E | F A F2 | D2 B,2 | C4 |]')).phrase.chart, 'lh')).toBe('C3 C3 G3 C3');
    // a tune that never leaves the home chord asks no fifth
    expect(variation({ kind: 'held', arg: 5 }, phraseOf('C E G E | C4 |]'), 's')).toMatchObject({ ok: false, reason: 'nothing-to-change' });
  });

  it('core_19.AC13 takes a left hand that rests through the phrase in its own track', () => {
    const made = make({ kind: 'held', arg: 1 }, phraseOf(hands('C E G E | C4 |]', 'z4 | z4 |]')));
    expect(made.phrase.chart.tracks).toHaveLength(2);
    expect(made.phrase.chart.rests).toEqual([]);
  });

  it('core_19.AC13 refuses a grinding long note, a left hand that plays, a tune down among its notes and an end away from home', () => {
    const refused = (abc: string) => variation({ kind: 'held', arg: 1 }, phraseOf(abc), 's');
    expect(refused('B, C D C | C4 |]')).toMatchObject({ ok: false, reason: 'nothing-to-change' });
    expect(refused('D2 E2 | C4 |]')).toMatchObject({ ok: false, reason: 'nothing-to-change' });
    expect(refused(hands('C E G E | C4 |]', 'C,4 | C,4 |]'))).toMatchObject({ ok: false, reason: 'nothing-to-change' });
    expect(refused('C, E, G, E, | C4 |]')).toMatchObject({ ok: false, reason: 'nothing-to-change' });
    expect(refused('C E G E | G F D2 |]')).toMatchObject({ ok: false, reason: 'nothing-to-change' });
  });
});

describe('slip (core_19 rules 3 and 7)', () => {
  const TUNE = 'C C G G | A A G2 | F F E E | D D C2 |]';
  const heard = (abc: string, by: SlipBy, options = {}) => slipChoices(phraseOf(abc, options), by).map((c) => `${c.note.bar + 1}:${c.note.spelling.step}>${c.heard.step}${c.heard.alter === 1 ? '#' : c.heard.alter === -1 ? 'b' : ''}`);

  it('core_19.AC14 moves exactly one note after the first, as many keys of the scale as asked', () => {
    const phrase = phraseOf(hands('D4 | B2 E2 | B2 A2 | F2 F2 | G2 G2 | D4 |]', 'z4 | [D,F,]4 | [D,F,]4 | [G,B,]4 | [C,E,]4 | D,4 |]'), { key: 'D' });
    const slipped = new Set<number>(), served = new Set<number>();
    for (const arg of [1, -1, 2, -2]) {
      for (const seed of ['a', 'b', 'c', 'd', 'e', 'f']) {
        const made = variation({ kind: 'slip', arg }, phrase, seed, { content });
        if (!made.ok) continue;
        ok(made);
        expect(made.derivation.moved).toHaveLength(1);
        const [m] = made.derivation.moved;
        slipped.add(m!.tick);
        served.add(arg);
        const note = made.phrase.chart.notes.find((n) => n.tick === m!.tick)!;
        const plain = phrase.chart.notes.find((n) => n.tick === m!.tick)!;
        expect('CDEFGAB'.indexOf(note.spelling.step) + 7 * note.spelling.octave - 'CDEFGAB'.indexOf(plain.spelling.step) - 7 * plain.spelling.octave).toBe(arg);
        // the key's own note: F and C are sharp in D major
        expect(note.spelling.alter).toBe('FC'.includes(note.spelling.step) ? 1 : 0);
      }
    }
    expect([...served]).toEqual([1, -1, 2, -2]);
    expect(slipped.has(0)).toBe(false);
    expect(slipped.size).toBeGreaterThan(1);
  });

  it('core_19.AC14 a slip by the sign keeps the letter and leaves the key: a black key by a white one, or a sharp forgotten', () => {
    const phrase = phraseOf('G2 F2 | A2 D2 |]', { key: 'G' });
    const all = slipChoices(phrase, 'sign');
    expect(all.length).toBeGreaterThan(0);
    for (const c of all) expect(c.heard.step).toBe(c.note.spelling.step);
    expect(heard('G2 G2 | F2 B2 |]', 'sign', { key: 'G' })).toContain('2:F>F');
    // the raised seventh is at home in the minor
    expect(heard('A2 G2 | E2 A2 |]', 'sign', { key: 'Am' })).not.toContain('1:G>G#');
    expect(variation({ kind: 'slip', arg: 2, by: 'sign' }, phrase, 's')).toMatchObject({ ok: false, reason: 'bad-argument' });
  });

  // each refusal of rule 7 with its twin: the same slip on the same note, fair once only the thing that refuses it is gone
  it.each<[string, SlipBy, string, string, string]>([
    ['a note off the beat', 'scale', '2:D>F', 'F4 | C/ D C/ B2 |] // E,4 | E,4 |]', 'F4 | C D B2 |] // E,4 | E,4 |]'],
    ['a note under a quarter', 'sign', '2:C>C#', 'A2 F2 | D2 c/ z3/ |]', 'A2 F2 | D2 c z |]'],
    ['an ornament', 'sign', '2:C>C#', 'A2 F2 | D2 !trill!c2 |]', 'A2 F2 | D2 c2 |]'],
    ['a note of a chord', 'sign', '2:A>Ab', 'C2 D2 | [DA]2 F2 |]', 'C2 D2 | A2 F2 |]'],
    ['a tied note', 'scale', '1:C>B', 'c2 C2- | C4 |]', 'c2 C2 |]'],
    ['the key before', 'scale', '2:C>D', 'A2 F2 | D2 C2 |] // z4 | C4 |]', 'A2 F2 | G2 C2 |] // z4 | C4 |]'],
    ['the key after, a rest between', 'scale', '2:E>F', 'F F A2 | E z F2 |] // z4 | E4 |]', 'F F A2 | E z A2 |] // z4 | E4 |]'],
    ['a whole step into the next note', 'scale', '1:E>F', 'C2 E2 | G A c2 |] // E,4 | E4 |]', 'C2 E2 | c A c2 |] // E,4 | E4 |]'],
    ['a half step of the scale into the next note', 'scale', '1:E>F', 'C2 E2 | E A c2 |] // E,4 | E4 |]', 'C2 E2 | c A c2 |] // E,4 | E4 |]'],
    ['a semitone into the next note', 'sign', '1:C>C#', 'c2 C2 | D2 A2 |]', 'c2 C2 | E2 A2 |]'],
    ['a note of a harmony of the bar', 'scale', '2:C>B', 'A2 E2 | F2 C2 |]', 'A2 E2 | A2 C2 |]'],
    ['a note of a harmony of the half bar', 'scale', '2:C>B', 'C4 | A2 c2 |] // z4 | [F,A,]2 G,2 |]', 'C4 | A2 c2 |] // z4 | [F,A,]2 A,2 |]'],
    ['a key that sounds already', 'scale', '2:C>B', 'B4 | C C z C |] // z4 | [B,C]4 |]', 'B4 | C C z C |] // z4 | [C,C]4 |]'],
    ['a plain chord out of the key', 'sign', '2:E>Eb', 'E4 | A2 E2 |] // z4 | [G,_B,]4 |]', 'E4 | A2 E2 |] // z4 | [C,E,]4 |]'],
    ['the other third over the bass', 'sign', '1:E>Eb', 'D E A2 | C4 |] // C4 | z4 |]', 'D E A2 | C4 |] // z4 | z4 |]'],
    ['a semitone under the note before', 'sign', '1:G>Gb', 'G2 G2 | c2 G2 |]', 'A2 G2 | c2 G2 |]'],
    ['a key between its neighbours', 'sign', '2:A>A#', 'A2 A2 | A2 c2 |]', 'A2 A2 | A2 F2 |]'],
    ['a leap of a seventh into the next note', 'leap', '1:G>B', 'E2 G2 | C2 E2 |]', 'E2 G2 | E2 C2 |]'],
    ['a leap onto the key after', 'leap', '1:G>E', 'C2 G2 | E2 C2 |]', 'C2 G2 | c2 C2 |]'],
    ['a leap the other hand plays as written, if only a moment', 'leap', '2:G>E', 'C4 | C2 G2 | C4 |] // z4 | [C,E,]3 C,/ G,/ | C,4 |]', 'C4 | C2 G2 | C4 |] // z4 | [C,E,]3 C,/ C,/ | C,4 |]'],
    ['a leap the other hand plays as written', 'leap', '2:G>E', 'C4 | C2 G2 | C4 |] // z4 | [E,G,]4 | C,4 |]', 'C4 | C2 G2 | C4 |] // z4 | [E,C,]4 | C,4 |]'],
    ['a leap to the last note of the phrase', 'leap', '2:G>E', 'C4 | C2 G2 |]', 'C4 | C2 G2 | C4 |]'],
    ['a seventh chord that leads into the next bar', 'sign', '2:C>C#', 'c2 G2 | E C G E | D4 |]', 'c2 G2 | E C G E | E4 |]'],
    ['a major seventh, unless a semitone grinds too', 'scale', '2:G>B', 'G4 | G4 |] // E4 | [C,G,]4 |]', 'G4 | G4 |] // E4 | [C,^A,]4 |]'],
    ['another ending with no home note under it', 'scale', '2:C>D', 'F4 | A C c2 |]', 'F4 | A C c2 |] // z4 | C4 |]'],
    ['another ending on a short last note', 'scale', '2:C>B', 'D4 | A2 z c |]', 'D4 | A2 c2 |]'],
    ['a letter heard too long ago to miss', 'sign', '4:A>A#', 'A2 C2 | E2 E2 | E2 D2 | A2 F2 |]', 'E2 C2 | A2 C2 | E2 D2 | A2 F2 |]'],
  ])('core_19.AC16 a slip is never %s', (_, by, slip, refused, twin) => {
    const written = (abc: string) => (abc.includes(' // ') ? hands(...(abc.split(' // ') as [string, string])) : abc);
    expect(heard(written(refused), by)).not.toContain(slip);
    expect(heard(written(twin), by)).toContain(slip);
  });

  it('core_19.AC14 a slip by the leap hears one leap as another that fits the bar: only the page tells', () => {
    // the leap C to G, a fifth, as a third
    expect(heard('C2 G2 | c2 E2 |]', 'leap')).toEqual(expect.arrayContaining(['1:G>E']));
    const all = slipChoices(phraseOf('C2 G2 | E2 c2 | A2 F2 | C4 |]'), 'leap');
    expect(all.length).toBeGreaterThan(0);
    const line = [60, 67, 64, 72, 69, 65, 60];
    for (const c of all) {
      const i = line.indexOf(c.note.midi, 1), before = line[i - 1]!, midi = spellingToMidi(c.heard);
      expect(Math.abs(c.arg)).toBe(2);
      // both are leaps the same way, an octave at most
      expect(Math.sign(midi - before)).toBe(Math.sign(c.note.midi - before));
      expect([Math.abs(midi - before) >= 3, Math.abs(c.note.midi - before) >= 3, Math.abs(midi - before) <= 12]).toEqual([true, true, true]);
    }
    // never what the other kinds serve, a step, or a key that sounds against its bar
    const wrong = slipChoices(phraseOf('C2 G2 | E2 c2 | A2 F2 | C4 |]'), 'scale').map((c) => `${c.note.tick}:${c.heard.step}`);
    expect(all.filter((c) => wrong.includes(`${c.note.tick}:${c.heard.step}`))).toEqual([]);
    expect(heard('C2 D2 | E2 F2 |]', 'leap')).toEqual([]);
    expect(variation({ kind: 'slip', arg: 1, by: 'leap' }, phraseOf('C2 G2 | E2 c2 |]'), 's')).toMatchObject({ ok: false, reason: 'bad-argument' });
  });

  it('core_19.AC16 is never the raised seventh of a minor key, which is at home there', () => {
    expect(heard('G2 E2 | G2 E2 |]', 'sign', { key: 'Am' })).not.toContain('2:G>G#');
    expect(heard('G2 E2 | G2 E2 |]', 'sign')).toContain('2:G>G#');
  });

  it('core_19.AC16 is never the dark ninth over the fifth of a minor key; the same two keys in the major grind', () => {
    const ninth = hands('A4 | G2 G2 |]', 'z4 | [E,B,]4 |]');
    expect(heard(ninth, 'scale', { key: 'Am' })).not.toContain('2:G>F');
    expect(heard(ninth, 'scale')).toContain('2:G>F');
  });

  it('core_19.AC14 never slips onto a key that sounds already, nor a note too short to hear, tied or in a chord', () => {
    expect(heard(hands('C4 | D4 |]', 'z4 | E4 |]'), 'scale')).not.toContain('2:D>E');
    expect(heard('C4 | [CE]4 |]', 'scale')).toEqual([]);
    expect(heard('C4- | C4 |]', 'scale')).toEqual([]);
    expect(heard('C3 D/4E/4F/4D/4 |]', 'scale')).toEqual([]);
    // a quarter at 300 beats a minute lasts under a quarter of a second, and an eighth is too short at any pace
    const slow = phraseOf(TUNE);
    const fast = { ...slow, chart: { ...slow.chart, tempoMap: slow.chart.tempoMap.map((t) => ({ ...t, bpm: 300 })) } };
    expect(slipChoices(slow, 'sign').some((c) => c.note.dur === 480)).toBe(true);
    expect(slipChoices(fast, 'sign').some((c) => c.note.dur === 480)).toBe(false);
    expect(slipChoices(phraseOf('C/C/G/G/ A/A/G | F/F/E/E/ D/D/C |]'), 'sign').some((c) => c.note.dur === 240)).toBe(false);
    expect(variation({ kind: 'slip', arg: 3 }, phraseOf(TUNE), 's')).toMatchObject({ ok: false, reason: 'bad-argument' });
  });

  it('core_19.AC14 is held to the keyboard only: it is heard, and the staff keeps the phrase as written', () => {
    const low = phraseOf("C, C, G, G, | A, A, G,2 | F, F, E, E, | D, D, C,2 |]");
    expect(variation({ kind: 'octave', arg: -1 }, low, 's')).toMatchObject({ ok: false });
    for (const c of slipChoices(low, 'sign')) expect(chartSchema.parse(slipped(low, c).chart).notes.filter((n, i) => n.midi !== low.chart.notes[i]!.midi)).toHaveLength(1);
    expect(slipChoices(low, 'sign').length).toBeGreaterThan(0);
  });
});

describe('recipes of every change (core_19 rule 4)', () => {
  it('core_19.AC9 rebuilds each change from its saved recipe', () => {
    const phrase = phraseOf('C E F E | D C D2 | E D C2 |]');
    const changes: Change[] = [{ kind: 'key', arg: 1 }, { kind: 'shift', arg: 4 }, { kind: 'dotted', arg: 4 }, { kind: 'held', arg: 1 }, { kind: 'slip', arg: -1, by: 'sign', hand: 'RH' }];
    for (const change of changes) {
      const made = variation(change, phrase, 'seed', { content });
      const read = parseRecipe(JSON.parse(JSON.stringify({ schemaVersion: 1, piece: 'p', bars: phrase.bars, change, seed: 'seed' })));
      if (!read.ok) throw new Error(read.error);
      expect(read.recipe.change).toEqual(change);
      expect(rebuild(read.recipe, phrase.chart, content)).toEqual(made);
    }
  });
});

describe('another home for a phrase (core_19 rule 8)', () => {
  const homeAt = (phrase: KnownPhrase, semitones: number) => homesOf(phrase).find((h) => h.semitones === semitones)!;

  it('core_19.AC17 offers every other key within an octave, up and down, the fewest signs first', () => {
    const homes = homesOf(phraseOf('C D E F | G4 |]'));
    expect(homes.map((h) => h.semitones).sort((a, b) => a - b)).toEqual([...Array.from({ length: 11 }, (_, i) => i - 11), ...Array.from({ length: 11 }, (_, i) => i + 1)]);
    expect(homes.slice(0, 2)).toEqual([{ semitones: 7, letters: 4, fifths: 1 }, { semitones: -5, letters: -3, fifths: 1 }]);
    const signs = homes.map((h) => Math.abs(h.fifths));
    expect(signs).toEqual([...signs].sort((a, b) => a - b));
  });

  it('core_19.AC17 keeps every interval at every home it does not refuse, spelled in the new key', () => {
    for (const phrase of [phraseOf('C D E F | G ^F G2 |]'), phraseOf('B c d B | G4 |]', { key: 'G' }), phraseOf('_B c d _B | F4 |]', { key: 'Bb' }), phraseOf('A B c ^G | A4 |]', { key: 'Am' })]) {
      let made = 0;
      for (const home of homesOf(phrase)) {
        const r = moved(phrase, home, { content });
        if (!r.ok) continue;
        made++;
        expect(() => chartSchema.parse(r.phrase.chart)).not.toThrow();
        expect(r.phrase.chart.keyMap[0]!.fifths).toBe(home.fifths);
        r.phrase.chart.notes.forEach((n, i) => expect(n.midi - phrase.chart.notes[i]!.midi).toBe(home.semitones));
      }
      expect(made).toBeGreaterThan(5);
    }
  });

  it('core_19.AC17 moves a phrase that meets no changed sign, goes the way it is told, and refuses what the staff or the numbers do not allow', () => {
    const phrase = phraseOf('C D E F | G4 |]');
    const up = moved(phrase, homeAt(phrase, 7));
    expect(up.ok && names(up.phrase.chart)).toBe('G4 A4 B4 C5 D5');
    // the same key below lies on ledger lines
    expect(moved(phrase, homeAt(phrase, -5))).toMatchObject({ ok: false });
    expect(moved(phrase, { semitones: 6, letters: 4, fifths: 1 })).toMatchObject({ ok: false, reason: 'bad-argument' });
  });

  it('core_19.AC17 gives no home to a phrase that changes its key itself', () => {
    expect(homesOf(phraseOf('C D E F |\nK:G\nG4 |]'))).toEqual([]);
  });
});
