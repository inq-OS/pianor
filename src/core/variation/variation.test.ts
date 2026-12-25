// Covers core_19.AC1 to AC4: a change returns the changed phrase or a refusal; the gate refuses each case of rule 2; octave; widen.
import { describe, expect, it } from 'vitest';
import levelsJson from '../../../content/curriculum/levels.json';
import stylesJson from '../../../content/pieces/styles.json';
import { levelsFileSchema, type Chart } from '../chart';
import { profileOf } from '../difficulty';
import { compilePiece } from '../piece/compile';
import { parseStyleList } from '../properties/styles';
import { playable, variation, type Change, type GateContent, type KnownPhrase } from './index';
import { shippedLadders } from '../../../tests/helpers/ladders';

const { levels } = levelsFileSchema.parse(levelsJson);
const ladders = shippedLadders('reading', 'values', 'intervals');
const content: GateContent = { ladders, levels, styles: parseStyleList(stylesJson) };

const meta = (hands: string[]) =>
  JSON.stringify({ id: 't', title: 'T', level: 7, status: 'draft', hands, phrases: [], source: 'test', license: 'CC0-1.0', generator: { kind: 'manual' } });
/** A right-hand phrase written in ABC (quarter notes by default), all its bars. */
function phraseOf(abc: string, { key = 'C', hands = ['RH'] } = {}): KnownPhrase {
  const r = compilePiece({ abc: `X:1\nT:T\nM:4/4\nL:1/4\nK:${key}\n${abc}`, meta: meta(hands) });
  if (!r.chart) throw new Error(JSON.stringify(r.diagnostics));
  return { chart: r.chart, bars: { from: 0, to: r.chart.bars.length - 1 } };
}
const TWO_HANDS = 'V:RH clef=treble\nV:LH clef=bass\nV:RH\nE F G E | F2 D2 |]\nV:LH\nA,4 | G,4 |]';
const midis = (chart: Chart, track?: string) => chart.notes.filter((n) => !track || n.track === track).map((n) => n.midi);
const octaveUp: Change = { kind: 'octave', arg: 1 };

describe('variation (core_19 rule 1)', () => {
  it('core_19.AC1 returns the changed phrase of the same bars with its derivation: the change, the seed and the notes moved', () => {
    const phrase = phraseOf('C D E F | G2 E2 |]');
    const result = variation(octaveUp, phrase, 'a');
    if (!result.ok) throw new Error(result.detail);
    expect(result.phrase.bars).toEqual(phrase.bars);
    expect(result.derivation).toMatchObject({ change: octaveUp, seed: 'a', hand: 'RH' });
    expect(result.derivation.moved.map((m) => [m.from, m.to])).toEqual(midis(phrase.chart).map((m) => [m, m + 12]));
  });

  it('core_19.AC1 gives the same answer for the same phrase, change and seed, and leaves the phrase it was given alone', () => {
    const phrase = phraseOf('C D C E | G A G F | E D E C | E D C2 |]');
    const before = JSON.stringify(phrase);
    const widen: Change = { kind: 'widen', arg: 3 };
    expect(variation(widen, phrase, 's1')).toEqual(variation(widen, phrase, 's1'));
    expect(JSON.stringify(phrase)).toBe(before);
    const picked = new Set(['s1', 's2', 's3', 's4', 's5', 's6'].map((s) => JSON.stringify(variation(widen, phrase, s))));
    expect(picked.size).toBeGreaterThan(1);
  });

  it('core_19.AC1 refuses a change it does not know, and an argument the change does not take, each with its reason', () => {
    const phrase = phraseOf('C D E F |]');
    expect(variation({ kind: 'mirror', arg: 1 } as unknown as Change, phrase, 's')).toMatchObject({ ok: false, reason: 'unknown-change' });
    expect(variation({ kind: 'octave', arg: 2 } as unknown as Change, phrase, 's')).toMatchObject({ ok: false, reason: 'bad-argument' });
    expect(variation({ kind: 'widen', arg: 2 }, phrase, 's')).toMatchObject({ ok: false, reason: 'bad-argument' });
    expect(variation({ kind: 'widen', arg: 9 }, phrase, 's')).toMatchObject({ ok: false, reason: 'bad-argument' });
    expect(variation({ kind: 'octave', arg: 1, hand: 'LH' }, phrase, 's')).toMatchObject({ ok: false, reason: 'no-hand' });
  });
});

describe('the gate (core_19 rule 2)', () => {
  it('core_19.AC2 passes a phrase a beginner plays', () => {
    expect(playable(phraseOf('C D E F | G2 E2 |]'), { content })).toBeNull();
  });

  it('core_19.AC2 refuses a note off the keyboard (MIDI 36 to 96)', () => {
    expect(playable(phraseOf("c' c'' d'' c'' |]"))).toMatchObject({ reason: 'keyboard' });
  });

  it("core_19.AC2 refuses a note outside the student's level range when one is given, and only then", () => {
    const phrase = phraseOf('C D E A |]');
    expect(playable(phrase, { limits: { range: { low: 60, high: 67 } } })).toMatchObject({ reason: 'level-range' });
    expect(playable(phrase)).toBeNull();
  });

  it('core_19.AC2 refuses a leap within a hand wider than an octave', () => {
    expect(playable(phraseOf('C D E f |]'))).toMatchObject({ reason: 'leap' });
    expect(playable(phraseOf('C D E e |]'))).toBeNull();
  });

  it("core_19.AC2 refuses notes together in one hand wider than a small hand's span", () => {
    expect(playable(phraseOf('D [C d] c d |]'))).toMatchObject({ reason: 'hand-span' });
    expect(playable(phraseOf('D [C c] c d |]'))).toBeNull();
    // a note held under a melody: the leap is read voice by voice, the span at each instant
    expect(playable(phraseOf('E F G c & C4 |]'))).toBeNull();
    expect(playable(phraseOf('E F G d & C4 |]'))).toMatchObject({ reason: 'hand-span' });
  });

  it('core_19.AC2 refuses more ledger lines than the staff of the level draws', () => {
    expect(playable(phraseOf('C B, A, G, | F, E, D, C, |]'))).toMatchObject({ reason: 'ledger' });
    expect(playable(phraseOf('C B, A, G, | F, E, D, C, |]'), { limits: { maxLedger: 4 } })).toBeNull();
  });

  it('core_19.AC2 refuses a demand on a ladder above the one asked', () => {
    const phrase = phraseOf('C E D F | E2 C2 |]');
    expect(playable(phrase, { content, limits: { demand: { intervals: 2 } } })).toMatchObject({ reason: 'demand' });
    expect(playable(phrase, { content, limits: { demand: { intervals: 3 } } })).toBeNull();
  });

  it('core_19.AC2 refuses a phrase that fails the piece checks', () => {
    const phrase = phraseOf('C D E F |]');
    // a sixty-fourth note: no level of the table reads one
    const notes = phrase.chart.notes.map((n, i) => (i === 3 ? { ...n, dur: 30 } : n));
    const broken: KnownPhrase = { ...phrase, chart: { ...phrase.chart, notes, rests: [...phrase.chart.rests, { tick: 1470, dur: 450, track: 'rh', voice: 1, bar: 0 }] } };
    expect(playable(broken, { content })).toMatchObject({ reason: 'piece-check' });
    expect(playable(broken)).toBeNull();
  });
});

describe('octave (core_19 rule 3)', () => {
  it('core_19.AC3 moves every note of one hand twelve semitones, up or down, and no other', () => {
    const phrase = phraseOf(TWO_HANDS, { hands: ['RH', 'LH'] });
    const up = variation({ kind: 'octave', arg: 1, hand: 'RH' }, phrase, 's');
    const down = variation({ kind: 'octave', arg: -1, hand: 'LH' }, phrase, 's');
    if (!up.ok || !down.ok) throw new Error('refused');
    expect(midis(up.phrase.chart, 'rh')).toEqual(midis(phrase.chart, 'rh').map((m) => m + 12));
    expect(midis(up.phrase.chart, 'lh')).toEqual(midis(phrase.chart, 'lh'));
    expect(midis(down.phrase.chart, 'lh')).toEqual(midis(phrase.chart, 'lh').map((m) => m - 12));
    expect(down.phrase.chart.notes.filter((n) => n.track === 'lh').map((n) => n.spelling.octave)).toEqual([2, 2]);
  });

  it('core_19.AC3 changes only the phrase bars, and cuts a tie into them', () => {
    const phrase = phraseOf('C D E F- | F E D C | E4 |]');
    const result = variation(octaveUp, { ...phrase, bars: { from: 1, to: 1 } }, 's');
    if (!result.ok) throw new Error(result.detail);
    expect(midis(result.phrase.chart)).toEqual([60, 62, 64, 65, 77, 76, 74, 72, 64]);
    expect(result.phrase.chart.notes[3]!.tieNext).toBeFalsy();
  });

  it('core_19.AC3 moves a grace and an ornament\'s notes with their note', () => {
    const phrase = phraseOf('C D {G}E !trill!F | G2 E2 |]');
    const result = variation(octaveUp, phrase, 's');
    if (!result.ok) throw new Error(result.detail);
    const before = { graces: phrase.chart.graces ?? [], ornaments: phrase.chart.ornaments ?? [] };
    expect(before.graces.length).toBeGreaterThan(0);
    expect(before.ornaments.length).toBeGreaterThan(0);
    expect(result.phrase.chart.graces!.map((g) => g.pitch.midi)).toEqual(before.graces.map((g) => g.pitch.midi + 12));
    expect(result.phrase.chart.ornaments!.map((o) => o.upper?.midi)).toEqual(before.ornaments.map((o) => (o.upper ? o.upper.midi + 12 : undefined)));
  });

  it('core_19.AC3 is refused when a grace it moved leaves the keyboard', () => {
    expect(variation(octaveUp, phraseOf("c' {c''}b c' b |]"), 's')).toMatchObject({ ok: false, reason: 'keyboard' });
  });

  it('core_19.AC4 widens no note that another voice of its hand sounds beside', () => {
    expect(variation({ kind: 'widen', arg: 3 }, phraseOf('C D C E & G,4 | D4 & G,4 |]'), 's')).toMatchObject({ ok: false, reason: 'nothing-to-change' });
  });

  it("core_19.AC3 is refused at the keyboard's edge and past the staff's ledger lines", () => {
    expect(variation(octaveUp, phraseOf("c' d' c'' d' |]"), 's')).toMatchObject({ ok: false, reason: 'keyboard' });
    expect(variation({ kind: 'octave', arg: -1 }, phraseOf('C D E F | G2 E2 |]'), 's')).toMatchObject({ ok: false, reason: 'ledger' });
  });
});

describe('widen (core_19 rule 3)', () => {
  it('core_19.AC4 leaves a note with a trill where it is: its upper neighbour belongs to that place', () => {
    const free = variation({ kind: 'widen', arg: 3 }, phraseOf('C D C E |]'), 's');
    expect(free.ok).toBe(true);
    expect(variation({ kind: 'widen', arg: 3 }, phraseOf('C !trill!D C E |]'), 's')).toMatchObject({ ok: false, reason: 'nothing-to-change' });
  });

  const interval = (a: { step: string; octave: number }, b: { step: string; octave: number }) =>
    Math.abs('CDEFGAB'.indexOf(b.step) + 7 * b.octave - ('CDEFGAB'.indexOf(a.step) + 7 * a.octave)) + 1;

  it('core_19.AC4 turns exactly one second into the asked interval, moving its second note away, never the first or last note', () => {
    const phrase = phraseOf('C D C E | G A G F | E D E C | E D C2 |]');
    let made = 0;
    for (const arg of [3, 4]) {
      for (const seed of ['a', 'b', 'c', 'd', 'e', 'f']) {
        const result = variation({ kind: 'widen', arg }, phrase, seed);
        if (!result.ok) continue;
        made++;
        const [moved, ...more] = result.derivation.moved;
        expect(more).toEqual([]);
        const notes = phrase.chart.notes;
        const at = notes.findIndex((n) => n.tick === moved!.tick);
        expect(at).toBeGreaterThan(0);
        expect(at).toBeLessThan(notes.length - 1);
        const before = notes[at - 1]!;
        expect(interval(before.spelling, notes[at]!.spelling)).toBe(2);
        expect(interval(before.spelling, result.phrase.chart.notes[at]!.spelling)).toBe(arg);
        expect(Math.sign(moved!.to - moved!.from)).toBe(Math.sign(notes[at]!.midi - before.midi));
      }
    }
    expect(made).toBeGreaterThan(6);
  });

  it('core_19.AC4 stays within the key', () => {
    // in G major, D then E widened to a third is F sharp, the key's own
    const result = variation({ kind: 'widen', arg: 3 }, phraseOf('G D E D | G4 |]', { key: 'G' }), 's');
    if (!result.ok) throw new Error(result.detail);
    const changed = result.phrase.chart.notes.find((n) => n.tick === result.derivation.moved[0]!.tick)!;
    expect(changed.spelling).toEqual({ step: 'F', alter: 1, octave: 4 });
  });

  it("core_19.AC4 raises the changed phrase's steps-and-leaps demand to the widened interval's level", () => {
    const levelOf = (steps: number) => shippedLadders('intervals')[0]!.levels.find((l) => l.rule.kind === 'intervals' && l.rule.steps.includes(steps))!.level;
    // C then D widened, the next note a step below the widened one, so the leap is followed by a step back
    for (const [arg, next] of [[3, 'D'], [4, 'E'], [5, 'F'], [6, 'G'], [7, 'A'], [8, 'B']] as const) {
      const phrase = phraseOf(`C D ${next} E | D4 | C4 |]`);
      expect(profileOf(phrase.chart, ladders).demand['intervals']).toBeLessThan(levelOf(arg - 1));
      const result = variation({ kind: 'widen', arg }, phrase, 's', { content });
      if (!result.ok) throw new Error(`${arg}: ${result.detail}`);
      expect(profileOf(result.phrase.chart, ladders).demand['intervals']).toBeGreaterThanOrEqual(levelOf(arg - 1));
    }
  });

  it('core_19.AC4 finds nothing to change in a phrase without an inner step', () => {
    expect(variation({ kind: 'widen', arg: 3 }, phraseOf('C E G E | C4 |]'), 's')).toMatchObject({ ok: false, reason: 'nothing-to-change' });
    expect(variation({ kind: 'widen', arg: 3 }, phraseOf('C D |]'.replace('|]', 'z2 |]')), 's')).toMatchObject({ ok: false, reason: 'nothing-to-change' });
  });
});
