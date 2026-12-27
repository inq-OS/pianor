// Covers core_08.AC15.
// Properties of the prior (program-difficulty section 5.1): the scorer cannot run backwards. Charts are random and small
// (1 to 8 bars of 4/4, one or two hands, notes inside MIDI 36..96, eighths, quarters and halves, a few keys).
import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { chartWith } from '../../../tests/helpers/charts';
import { chartSchema, spellingToMidi, STEPS, type Chart } from '../chart';
import { keyAlters, tonicStep } from '../chart/key';
import { isBlackKey } from '../chart/pitch';
import { PPQ } from '../chart/time';
import { DIMENSIONS, difficultyOf, difficultyOfPassage, type Dimension, type DimensionParts } from '../difficulty';

const Q = PPQ;
const BAR = 4 * Q;
const RUNS = { numRuns: 100 };

/** A note of the model: `d` is its letter on the diatonic index (C0 = 0), `rel` its accidental beyond the key signature. */
interface MNote {
  tick: number;
  dur: number;
  d: number;
  rel: number;
  track: 'rh' | 'lh';
}
interface Spec {
  fifths: number;
  bpm: number;
  bars: number;
  notes: MNote[];
}

const letter = (d: number) => STEPS[d % 7]!;
const alterOf = (n: MNote, fifths: number) => keyAlters(fifths)[letter(n.d)] + n.rel;
const midiOf = (n: MNote, fifths: number) => spellingToMidi({ step: letter(n.d), alter: alterOf(n, fifths), octave: Math.floor(n.d / 7) });
const inRange = (spec: Spec) => spec.notes.every((n) => midiOf(n, spec.fifths) >= 36 && midiOf(n, spec.fifths) <= 96);

function build(spec: Spec): Chart {
  const notes = [...spec.notes].sort((a, b) => a.tick - b.tick || a.track.localeCompare(b.track));
  const base = chartWith(
    notes.map((n) => ({ tick: n.tick, dur: n.dur, midi: midiOf(n, spec.fifths), track: n.track })),
    { tempoMap: [{ tick: 0, bpm: spec.bpm }], keyMap: [{ tick: 0, fifths: spec.fifths, mode: 'major' }] },
  );
  // chartWith spells every black key as a sharp; spell them by the key instead
  return chartSchema.parse({
    ...base,
    notes: base.notes.map((n, i) => ({ ...n, spelling: { step: letter(notes[i]!.d), alter: alterOf(notes[i]!, spec.fifths), octave: Math.floor(notes[i]!.d / 7) } })),
  });
}

const HAND_RANGE = { rh: [28, 41], lh: [15, 26] } as const; // C4..B5 and D2..B3
const barArb = (track: 'rh' | 'lh', bar: number) =>
  fc
    .record({
      durs: fc.array(fc.constantFrom(Q / 2, Q, 2 * Q), { minLength: 1, maxLength: 8 }),
      picks: fc.array(fc.record({ d: fc.integer({ min: HAND_RANGE[track][0], max: HAND_RANGE[track][1] }), rel: fc.constantFrom(0, 0, 0, 0, -1, 1) }), { minLength: 8, maxLength: 8 }),
    })
    .map(({ durs, picks }) => {
      const fitted: number[] = [];
      let used = 0;
      for (const dur of durs) {
        if (used + dur > BAR) continue;
        fitted.push(dur);
        used += dur;
      }
      for (; used < BAR; used += Q / 2) fitted.push(Q / 2);
      let tick = bar * BAR;
      return fitted.map((dur, i): MNote => {
        const note = { tick, dur, d: picks[i]!.d, rel: picks[i]!.rel, track };
        tick += dur;
        return note;
      });
    });
const lineArb = (track: 'rh' | 'lh', bars: number, only?: ReadonlySet<number>) =>
  fc.tuple(...Array.from({ length: bars }, (_, bar) => (only && !only.has(bar) ? fc.constant<MNote[]>([]) : barArb(track, bar)))).map((perBar) => perBar.flat());

const header = fc.record({ fifths: fc.integer({ min: -3, max: 3 }), bpm: fc.integer({ min: 50, max: 160 }), bars: fc.integer({ min: 1, max: 8 }) });
/** A random piece of one or two hands, every hand playing in every bar. */
const specArb: fc.Arbitrary<Spec> = header
  .chain((h) => fc.tuple(fc.constant(h), fc.constantFrom<('rh' | 'lh')[][]>(['rh'], ['lh'], ['rh', 'lh'])))
  .chain(([h, hands]) => fc.tuple(...hands.map((t) => lineArb(t, h.bars))).map((lines) => ({ ...h, notes: lines.flat() })));
/** A one-hand piece and a second hand playing in some of its bars. */
const addedHandArb = header
  .chain((h) =>
    fc.tuple(
      fc.constant(h),
      fc.constantFrom<['rh' | 'lh', 'rh' | 'lh']>(['rh', 'lh'], ['lh', 'rh']),
      fc.subarray(Array.from({ length: h.bars }, (_, i) => i), { minLength: 1 }),
    ),
  )
  .chain(([h, [first, second], bars]) => fc.tuple(lineArb(first, h.bars), lineArb(second, h.bars, new Set(bars))).map(([a, b]) => ({ base: { ...h, notes: a }, added: { ...h, notes: [...a, ...b] } })));

const parts = (p: DimensionParts, skip?: Dimension) => DIMENSIONS.filter((d) => d !== skip).map((d) => p[d]);

describe('difficultyOf, properties of the prior (core_08.AC15)', () => {
  // an accidental that takes a note off a black key can make the bar easier to play (rule 24): left out
  const offBlack = (spec: Spec, more: Spec) => spec.notes.some((n, j) => isBlackKey(midiOf(n, spec.fifths)) && !isBlackKey(midiOf(more.notes[j]!, more.fifths)));
  const accidentalArb = fc.tuple(specArb, fc.nat(), fc.constantFrom(-1, 1)).chain(([spec, at, rel]) => {
    const naturals = spec.notes.map((n, i) => i).filter((i) => spec.notes[i]!.rel === 0);
    // fc.pre is for properties only: a chart with no natural note keeps itself, which holds trivially
    if (naturals.length === 0) return fc.constant({ spec, more: spec });
    const i = naturals[at % naturals.length]!;
    return fc.constant({ spec, more: { ...spec, notes: spec.notes.map((n, j) => (j === i ? { ...n, rel } : n)) } });
  });

  it('adding an accidental on the same kind of key or onto a black one never lowers a bar score', async () => {
    await fc.assert(
      fc.property(accidentalArb, ({ spec, more }) => {
        fc.pre(inRange(more) && !offBlack(spec, more));
        const before = difficultyOf(build(spec));
        const after = difficultyOf(build(more));
        before.bars.forEach((b, k) => expect(after.bars[k]!.score).toBeGreaterThanOrEqual(b.score));
      }),
      RUNS,
    );
  });

  it('adding an accidental on the same kind of key or onto a black one never lowers the piece score', async () => {
    await fc.assert(
      fc.property(accidentalArb, ({ spec, more }) => {
        fc.pre(inRange(more) && !offBlack(spec, more));
        expect(difficultyOf(build(more)).score).toBeGreaterThanOrEqual(difficultyOf(build(spec)).score);
      }),
      RUNS,
    );
  });

  it('the same key spelled by the next letter is read as that letter, so an accidental onto it takes no hand shift away', () => {
    // B flat 2 in the bass, then D2 or D flat 2, C sharp 2 and D2: the hand's five letters are passed on C, whatever D's accidental
    const line = (rel: number): Spec => ({ fifths: -1, bpm: 160, bars: 1, notes: [[20, 0], [16, rel], [15, 1], [16, 0]].map(([d, r], i): MNote => ({ tick: i * Q, dur: Q, d: d!, rel: r!, track: 'lh' })) });
    const [plain, flat] = [line(0), line(-1)].map((spec) => difficultyOf(build(spec)).bars[0]!);
    expect([plain!.features.shifts, flat!.features.shifts]).toEqual([1, 1]);
    expect(flat!.score).toBeGreaterThanOrEqual(plain!.score);
  });

  it('turning a step into a leap never lowers the pitch part of a bar', async () => {
    await fc.assert(
      fc.property(specArb, fc.nat(), fc.integer({ min: 1, max: 4 }), (spec, at, by) => {
        // a note with a neighbour before it in its hand, moved further from that neighbour (and not nearer to the one after it)
        const lines = (['rh', 'lh'] as const).map((t) => spec.notes.filter((n) => n.track === t).sort((a, b) => a.tick - b.tick));
        const movable = lines.flatMap((line) => line.map((n, i) => ({ n, prev: line[i - 1], next: line[i + 1] }))).filter((m) => m.prev);
        fc.pre(movable.length > 0);
        const { n, prev, next } = movable[at % movable.length]!;
        const sign = n.d >= prev!.d ? 1 : -1;
        const moved: MNote = { ...n, d: n.d + sign * by };
        fc.pre(!next || Math.abs(moved.d - next.d) >= Math.abs(n.d - next.d));
        const more: Spec = { ...spec, notes: spec.notes.map((m) => (m === n ? moved : m)) };
        fc.pre(inRange(more));
        const before = difficultyOf(build(spec));
        const after = difficultyOf(build(more));
        before.bars.forEach((b, k) => expect(after.bars[k]!.parts.pitch).toBeGreaterThanOrEqual(b.parts.pitch));
      }),
      RUNS,
    );
  });

  // Held bar by bar, and for the piece where it is one bar. The piece is the mean of its bars by their presses, so a hand added
  // to the easiest bar only can draw the mean a little towards that bar (rarely: about once in ten thousand such pieces).
  const heldByASecondHand = ({ base, added }: { base: Spec; added: Spec }) => {
    const before = difficultyOf(build(base));
    const after = difficultyOf(build(added));
    before.bars.forEach((b, k) => expect(after.bars[k]!.score).toBeGreaterThanOrEqual(b.score));
    if (base.bars === 1) expect(after.score).toBeGreaterThanOrEqual(before.score);
  };

  it('adding a second hand that moves never lowers a bar score, nor the score of a one-bar piece', async () => {
    await fc.assert(fc.property(addedHandArb, heldByASecondHand), RUNS);
  });

  it('a second hand that repeats one white key takes nothing off the black keys of the first', () => {
    // B flat 2 and D4 as half notes; the right hand a half note and four eighths on F5
    const lh: MNote[] = [{ tick: 0, dur: 2 * Q, d: 20, rel: 0, track: 'lh' }, { tick: 2 * Q, dur: 2 * Q, d: 27, rel: 0, track: 'lh' }];
    const starts = [0, 2 * Q, 2.5 * Q, 3 * Q, 3.5 * Q];
    const rh = starts.map((tick, i): MNote => ({ tick, dur: i === 0 ? 2 * Q : Q / 2, d: 38, rel: 0, track: 'rh' }));
    const base: Spec = { fifths: -2, bpm: 51, bars: 1, notes: lh };
    heldByASecondHand({ base, added: { ...base, notes: [...lh, ...rh] } });
    expect(difficultyOf(build({ ...base, notes: [...lh, ...rh] })).bars[0]!.features.blackKeys).toBe(difficultyOf(build(base)).bars[0]!.features.blackKeys);
  });

  it('a faster written tempo never lowers a bar score nor the piece score', async () => {
    await fc.assert(
      fc.property(specArb, fc.integer({ min: 1, max: 100 }), (spec, faster) => {
        const before = difficultyOf(build(spec));
        const after = difficultyOf(build({ ...spec, bpm: spec.bpm + faster }));
        before.bars.forEach((b, k) => expect(after.bars[k]!.score).toBeGreaterThanOrEqual(b.score));
        expect(after.score).toBeGreaterThanOrEqual(before.score);
      }),
      RUNS,
    );
  });

  // The bar and not the piece: halving every note of a whole piece shortens it in time, and the length part of the piece score falls
  // with it by design, so only a bar is held to never falling.
  const splitArb = fc.tuple(specArb, fc.nat()).map(([spec, at]) => {
    const i = at % spec.notes.length;
    const n = spec.notes[i]!;
    const half = n.dur / 2;
    const split: Spec = { ...spec, notes: spec.notes.flatMap((m, j) => (j === i ? [{ ...m, dur: half }, { ...m, tick: m.tick + half, dur: half }] : [m])) };
    return { spec, split, n, bar: Math.floor(n.tick / BAR) };
  });

  // The bar's score as a whole may fall when the split lands on the other hand's onset (the hands join in one rhythm, easier:
  // the property below leaves that out); its rhythm part never falls.
  it('splitting a note into two of half its value inside the same bar never lowers that bar rhythm part', async () => {
    await fc.assert(
      fc.property(splitArb, ({ spec, split, bar }) => {
        expect(difficultyOf(build(split)).bars[bar]!.parts.rhythm).toBeGreaterThanOrEqual(difficultyOf(build(spec)).bars[bar]!.parts.rhythm);
      }),
      RUNS,
    );
  });

  // A split that lands on the other hand's onset brings the hands into one rhythm, which is easier (core_08 rule 2): left out.
  it('splitting a note whose length the bar keeps, off the onsets of the other hand, never lowers that bar score', async () => {
    await fc.assert(
      fc.property(splitArb, ({ spec, split, n, bar }) => {
        fc.pre(spec.notes.some((m) => m !== n && Math.floor(m.tick / BAR) === bar && m.dur === n.dur));
        fc.pre(!spec.notes.some((m) => m.track !== n.track && m.tick === n.tick + n.dur / 2));
        expect(difficultyOf(build(split)).bars[bar]!.score).toBeGreaterThanOrEqual(difficultyOf(build(spec)).bars[bar]!.score);
      }),
      RUNS,
    );
  });

  it('a passage moved a whole octave has the same parts everywhere', async () => {
    await fc.assert(
      fc.property(specArb, fc.constantFrom(-7, 7), (spec, by) => {
        const moved: Spec = { ...spec, notes: spec.notes.map((n) => ({ ...n, d: n.d + by })) };
        fc.pre(inRange(moved));
        const before = difficultyOf(build(spec));
        const after = difficultyOf(build(moved));
        expect(after.parts).toEqual(before.parts);
        expect(after.bars.map((b) => b.parts)).toEqual(before.bars.map((b) => b.parts));
        expect(after.score).toBe(before.score);
      }),
      RUNS,
    );
  });

  it('a passage moved to another key, respelled, changes only the reading part', async () => {
    await fc.assert(
      fc.property(specArb, fc.integer({ min: -3, max: 3 }), (spec, fifths) => {
        // up by the letters between the two tonics; each note keeps its place in the scale and its accidental beyond the signature
        const shift = (STEPS.indexOf(tonicStep(fifths, 'major')) - STEPS.indexOf(tonicStep(spec.fifths, 'major')) + 7) % 7;
        const moved: Spec = { ...spec, fifths, notes: spec.notes.map((n) => ({ ...n, d: n.d + shift })) };
        fc.pre(inRange(moved));
        const before = difficultyOf(build(spec));
        const after = difficultyOf(build(moved));
        expect(parts(after.parts, 'reading')).toEqual(parts(before.parts, 'reading'));
        before.bars.forEach((b, k) => expect(parts(after.bars[k]!.parts, 'reading')).toEqual(parts(b.parts, 'reading')));
      }),
      RUNS,
    );
  });

  it('the parts of a bar, a piece and a passage add up to its score', async () => {
    await fc.assert(
      fc.property(specArb, fc.nat(), fc.nat(), (spec, a, b) => {
        const chart = build(spec);
        const first = a % spec.bars;
        const last = first + (b % (spec.bars - first));
        for (const d of [difficultyOf(chart), difficultyOfPassage(chart, [{ first, last }])]) {
          expect(Math.abs(DIMENSIONS.reduce((sum, k) => sum + d.parts[k], 0) - d.score)).toBeLessThanOrEqual(0.05);
          for (const bar of d.bars) expect(Math.abs(DIMENSIONS.reduce((sum, k) => sum + bar.parts[k], 0) - bar.score)).toBeLessThanOrEqual(0.05);
        }
      }),
      RUNS,
    );
  });
});
