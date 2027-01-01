// Covers ft_1_59.AC1: a book number is fitted to the 61 keys where it enters the game.
import { describe, expect, it } from 'vitest';
import { parseChart } from '../chart';
import { chartFromAbc } from '../../../tests/helpers/charts';
import { fitToKeyboard, namedMoves } from './keyboardFit';

const pitches = (chart: ReturnType<typeof chartFromAbc>) => chart.notes.map((n) => n.midi);

describe('fitting a printed number to the keyboard (ft_1_59 rule 2)', () => {
  it('ft_1_59.AC1 leaves a number that fits the 61 keys as it is', () => {
    const chart = chartFromAbc('C E G c | c4 |', { length: '1/4' });
    const fit = fitToKeyboard(chart);
    expect(fit).toEqual({ chart, octaves: 0, folded: 0, broken: 0 });
  });

  it('ft_1_59.AC1 leaves a number with no notes as it is', () => {
    const chart = { ...chartFromAbc('C4 |', { length: '1/4' }), notes: [] };
    expect(fitToKeyboard(chart)).toEqual({ chart, octaves: 0, folded: 0, broken: 0 });
  });

  it('ft_1_59.AC1 moves a whole number that is too high down by octaves, so every interval stays', () => {
    const chart = chartFromAbc("c' e' g' d'' | c''4 |", { length: '1/4' });
    const fit = fitToKeyboard(chart);
    expect(fit.octaves).toBe(-1);
    expect(fit.folded).toBe(0);
    expect(pitches(fit.chart)).toEqual(pitches(chart).map((m) => m - 12));
    expect(fit.chart.notes[0]!.spelling).toEqual({ step: 'C', alter: 0, octave: 5 });
    expect(parseChart(fit.chart).ok).toBe(true);
  });

  it('ft_1_59.AC1 moves the fewest octaves, keeping the number as near its print as the keys allow', () => {
    const chart = chartFromAbc('C,,, E,, G,, C, | C4 |', { length: '1/4' });
    const fit = fitToKeyboard(chart);
    expect(fit.octaves).toBe(1);
    expect(Math.min(...pitches(fit.chart))).toBe(36);
  });

  it('ft_1_59.AC1 folds when the number spans few enough keys but no whole octave brings it onto them', () => {
    // F2 to F7: 60 keys, but one octave down puts F1 below the keys
    const chart = chartFromAbc("F,, c f c' | f''4 |", { length: '1/4' });
    const fit = fitToKeyboard(chart);
    expect(fit.octaves).toBe(0);
    expect(fit.folded).toBe(1);
    expect(pitches(fit.chart)).toEqual([41, 72, 77, 84, 89]);
  });

  it('ft_1_59.AC1 folds only the notes outside the keys when the number spans more than 61 of them', () => {
    const chart = chartFromAbc("C,,, E,, G,, C, | d''4 |", { length: '1/4' });
    const fit = fitToKeyboard(chart);
    expect(fit.octaves).toBe(0);
    expect(fit.folded).toBe(2);
    expect(pitches(fit.chart)).toEqual([36, 40, 43, 48, 86]);
    expect(fit.chart.range).toEqual({ low: 36, high: 86 });
    expect(parseChart(fit.chart).ok).toBe(true);
  });

  it('ft_1_59.AC1 counts a grace below the keys when it moves a whole number, and moves it with the notes', () => {
    const chart = chartFromAbc('{B,,,}C,, E,, G,, C, | C4 |', { length: '1/4' });
    const fit = fitToKeyboard(chart);
    expect(fit.octaves).toBe(1);
    expect(fit.chart.graces![0]!.pitch.midi).toBe(chart.graces![0]!.pitch.midi + 12);
    expect(parseChart(fit.chart).ok).toBe(true);
  });

  it('ft_1_59.AC1 moves a grace and an ornament note with their folded main note, so they stay beside it', () => {
    const chart = chartFromAbc("{D,,,}C,,, !trill!E,, G,, C, | d''4 |", { length: '1/4' });
    const fit = fitToKeyboard(chart);
    expect(fit.octaves).toBe(0);
    const c = fit.chart.notes[0]!.midi;
    expect(c).toBe(36);
    expect(fit.chart.graces![0]!.pitch.midi).toBe(38);
    expect(fit.chart.ornaments![0]!.upper!.midi - fit.chart.notes[1]!.midi).toBe(chart.ornaments![0]!.upper!.midi - chart.notes[1]!.midi);
    expect(parseChart(fit.chart).ok).toBe(true);
  });

  it('ft_1_59.AC1 leaves out an ornament whose neighbour note has no key beside the folded main note (Czerny Op. 821 No. 131)', () => {
    // C8 folds onto C7, the top key: the D above it has no key, and an octave lower it would lie under its main note
    const chart = chartFromAbc("C,,, E,, !trill!c''' !trill!c | C4 |", { length: '1/4' });
    const fit = fitToKeyboard(chart);
    expect(fit.chart.notes[2]!.midi).toBe(96);
    expect(fit.chart.ornaments!.map((o) => o.tick)).toEqual([fit.chart.notes[3]!.tick]);
    expect(parseChart(fit.chart).ok).toBe(true);
  });

  it('ft_1_59.AC1 folds a grace alone when only it is outside the keys', () => {
    const chart = chartFromAbc("{B,,,}C,, E,, G,, C, | d''4 |", { length: '1/4' });
    const fit = fitToKeyboard(chart);
    expect(fit.chart.notes[0]!.midi).toBe(36);
    expect(fit.chart.graces![0]!.pitch.midi).toBe(47);
    expect(parseChart(fit.chart).ok).toBe(true);
  });

  it('ft_1_59.AC1 keeps one key where folding lays two notes of a chord on it', () => {
    // C1 and C2 under a B6, too wide to move together: C1 folds onto C2, which is one key pressed once
    const chart = chartFromAbc("[C,,,C,,b'] E,, G,, C, | d''4 |", { length: '1/4' });
    const fit = fitToKeyboard(chart);
    expect(fit.chart.notes.filter((n) => n.tick === 0).map((n) => n.midi)).toEqual([36, 95]);
    expect(parseChart(fit.chart).ok).toBe(true);
  });

  it('ft_1_59.AC1 moves the whole run over the top key down, cut at the rest and the bar line beside it, so no step of it breaks', () => {
    // a low C2 in the left hand's place keeps the number from moving whole; the run climbs to E7 and back
    const chart = chartFromAbc("C,, C E z | c'' d'' e'' d'' | c'' b' a' g' | z C E C |", { length: '1/4' });
    const low = { ...chart, notes: chart.notes.map((n, i) => (i === 0 ? { ...n, midi: 36, spelling: { step: 'C' as const, alter: 0 as const, octave: 2 } } : n)) };
    const run = (c: typeof chart) => pitches(c).slice(3, 11);
    const fit = fitToKeyboard(low);
    expect(fit.octaves).toBe(0);
    expect(run(fit.chart)).toEqual(run(low).map((m) => m - 12));
    expect(pitches(fit.chart).slice(0, 3)).toEqual(pitches(low).slice(0, 3));
    expect(fit.folded).toBe(8);
    expect(fit.broken).toBe(0);
  });

  // a C2 under the first note keeps the number from moving whole; `music` then climbs over C7 (c' is C6 here, c'' C7)
  const overTheTop = (music: string) => {
    const chart = chartFromAbc(`C,,2 z2 | ${music}`, { length: '1/4' }), fit = fitToKeyboard(chart);
    expect(fit.octaves).toBe(0);
    expect(parseChart(fit.chart).ok).toBe(true);
    /** The octaves each note moved. */
    return { ...fit, by: chart.notes.map((n, i) => (fit.chart.notes[i]!.midi - n.midi) / 12) };
  };

  // a long even line on the keys before it, too long to move along
  const before = "f' g' f' g' | ".repeat(8), still = Array.from({ length: 33 }, () => 0);

  it('ft_1_59.AC1 cuts at a rest, though the cut after it moves a note less', () => {
    expect(overTheTop(`${before}a' z b' d'' |`).by).toEqual([...still, 0, -1, -1]);
  });

  it('ft_1_59.AC1 cuts at a bar line, though a cut inside the bar moves fewer notes', () => {
    expect(overTheTop(`${before}a' b' c'' d'' |`).by).toEqual([...still, -1, -1, -1, -1]);
  });

  it('ft_1_59.AC1 never cuts inside a tied note, however long it is', () => {
    expect(overTheTop(`${"c''4- | ".repeat(8)}[c''d'']4 |`).by.slice(1)).toEqual(Array.from({ length: 10 }, () => -1));
  });

  it('ft_1_59.AC1 counts a printed step, and a repeated note, that no cut could keep', () => {
    // one high D in a long line of one repeated note: the passage begins and ends inside it
    const line = (n: string) => `${`${n} ${n} ${n} ${n} | `.repeat(12)}`;
    const torn = overTheTop(`${line("c''")} c'' c'' d'' c'' | ${line("c''")}`);
    expect(torn.broken).toBeGreaterThan(0);
    expect(overTheTop("g' a' b' c'' |").broken).toBe(0);
  });

  /** The octaves each strike of a hand moved, by its place in the hand; the hands are ABC in sixteenths. */
  const inBothHands = (right: string, left: string) => {
    const chart = chartFromAbc(`V:RH\n${right}\nV:LH\n${left}`, { length: '1/16', meter: '2/4' }), fit = fitToKeyboard(chart);
    expect(fit.octaves).toBe(0);
    expect(parseChart(fit.chart).ok).toBe(true);
    const by = (track: string) => chart.notes.flatMap((n, k) => (n.track === track ? [(fit.chart.notes[k]!.midi - n.midi) / 12] : []));
    return { rh: by('rh'), lh: by('lh'), broken: fit.broken };
  };
  // a C2 keeps the number from moving whole
  const low = "C,,2 z6 |";

  it('ft_1_59.AC1 a passage that would run into the keys of the other hand takes that hand along', () => {
    // the right hand falls from D7 to G4 in one run; an octave down its last notes would be the left hand's own keys
    const { rh, lh, broken } = inBothHands("z8 | e''d''c''b' a'g'f'e' | d'c'ba gfed | c8 |", `${low} z8 | z4 [Ac]2[Ac]2 | [Gc]8 |`);
    expect(rh.every((o) => o === -1)).toBe(true);
    expect(lh).toEqual([0, -1, -1, -1, -1, -1, -1]);
    expect(broken).toBe(0);
  });

  it('ft_1_59.AC1 a passage ends before it would cross a key the other hand holds', () => {
    // the run comes down over a bar line, and a chord held from the middle keeps the left hand where it is
    const { rh, lh } = inBothHands("z8 | d''2c''2 g'4 | egeg egeg | egeg egeg |", `${low} z8 | [C,E]8- | [C,E]8 |`);
    expect(rh.slice(0, 3)).toEqual([-1, -1, -1]);
    expect(rh.slice(3).every((o) => o === 0)).toBe(true);
    expect(lh.every((o) => o === 0)).toBe(true);
  });

  it('ft_1_59.AC1 cuts after a long note, where a line ends, and not inside the run that follows it', () => {
    const { rh, broken } = inBothHands("z8 | cdef g4 | g'a'g'a' b'a'b'c'' | d''8 |", `${low} z8 | z8 | z8 |`);
    expect(rh).toEqual([0, 0, 0, 0, 0, ...Array.from({ length: 9 }, () => -1)]);
    expect(broken).toBe(0);
  });

  it('ft_1_59.AC1 the one note off the keys before a run moves alone where the whole run would cross the other hand', () => {
    const { rh, lh } = inBothHands("z8 | [G,Cc'']8 | [G,Cc'']8 |", "C,,2 z4 z2 | B,,,C,,D,,E,, F,,G,,A,,B,, | C,D,E,F, G,4 |");
    expect(rh.every((o) => o === 0)).toBe(true);
    // the C before the rest goes with it, the run stays
    expect(lh).toEqual([1, 1, ...Array.from({ length: 12 }, () => 0)]);
  });

  // a slow even line around the top keys, too long to move along
  const slow = "g'4f'4 | ".repeat(16), under = (bars: number) => `${low} ${'z8 | '.repeat(bars - 1)}`;

  it('ft_1_59.AC1 counts a step torn after a long note, though that is where a cut hurts least, and none after a rest', () => {
    const dotted = inBothHands(`${slow}g'6a'2 | b'6c''2 | d''6c''2 | b'6a'2 | ${slow}`, under(36));
    expect(new Set(dotted.rh)).toEqual(new Set([0, -1]));
    expect(dotted.broken).toBeGreaterThan(0);
    const rested = inBothHands(`${slow}c''4 z4 | d''4 z4 | c''4 z4 | ${slow}`, under(35));
    expect(new Set(rested.rh)).toEqual(new Set([0, -1]));
    expect(rested.broken).toBe(0);
  });

  it('ft_1_59.AC1 lets chords go down between two of them, as they are no line', () => {
    // block chords a step apart, the highest over the top key: it moves with the one it shares a bar with, though single notes would take their run along
    const chords = "[c'e'g']4[d'f'a']4 | ".repeat(4);
    const { rh } = inBothHands(`${chords}[g'b'd'']4[d'f'a']4 | ${chords}`, under(9));
    expect(rh.map((o, i) => (o === 0 ? -1 : i)).filter((i) => i >= 0)).toEqual([24, 25, 26, 27, 28, 29]);
  });

  it('ft_1_59.AC1 moves a few notes more rather than leap far within a sixteenth', () => {
    // the climb to D7 begins with a fall from B5 to D5, which a cut there would make a fall of 21 half steps
    const { rh } = inBothHands(`z8 | ${"gaga gaga | ".repeat(4)}gaga a4 | baab defg | abc'd' e'f'g'a' | b'c''d''c'' d''c''d''c'' | d''8 |`, under(10));
    expect(rh).toEqual([...Array.from({ length: 37 }, () => 0), ...Array.from({ length: 25 }, () => -1)]);
  });

  it('ft_1_59.AC1 counts a grace that no cut could keep beside its note', () => {
    // the slow line is too long to move along, and D7 is only a grace in it
    const { rh, broken } = inBothHands(`${slow}g'4{d''}c''4 | ${slow}`, under(33));
    expect(rh.every((o) => o === 0)).toBe(true);
    expect(broken).toBe(1);
  });

  it('ft_1_59.AC1 a passage does not lay a note on a key just before the other hand strikes it', () => {
    // an octave down the run begins on the D4 the left hand strikes a sixteenth later
    const { rh, lh } = inBothHands("z8 | a'4 bagf | edef gabc' | d'e'f'g' a'b'c''d'' | c''4 z4 | z8 |", `${low} z8 | [F,A,]2D2 [F,A,]2D2 | [G,B,]2D2 [G,B,]2D2 | [G,B,]2D2 [G,B,]2D2 | z8 |`);
    expect(rh.slice(5).every((o) => o === -1)).toBe(true);
    expect(lh.slice(5, 9)).toEqual([-1, -1, -1, -1]);
  });

  it('ft_1_59.AC1 a passage does not end on the key the other hand strikes next, though its own hand goes home on that beat', () => {
    // an octave down the fall D7 B6 A6 C6 would end on the C5 the left hand strikes with the next bar
    const { rh, lh } = inBothHands(`z8 | d''2b'2a'2c'2 | ${"egeg egeg | ".repeat(4)}`, `${low} z8 | c4 z4 | ${"z8 | ".repeat(3)}`);
    expect(rh.slice(0, 4)).toEqual([-1, -1, -1, 0]);
    expect(lh.every((o) => o === 0)).toBe(true);
  });

  it.each([
    ['its own main note', '{E,,,}E,,', []],
    ['the next grace', '{E,,,E,,}F,,', [40]],
    ['its own main note, and with it the grace before it', '{E,,E,,,}E,,', []],
  ])('ft_1_59.AC1 drops a grace the keys lay on %s, which would be pressed twice', (_, start, left) => {
    const chart = chartFromAbc(`${start} E,, G,, C, | d''4 |`, { length: '1/4' });
    const fit = fitToKeyboard(chart);
    expect(fit.octaves).toBe(0);
    expect(fit.chart.notes[0]!.midi).toBe(chart.notes[0]!.midi);
    expect(fit.chart.graces!.map((g) => g.pitch.midi)).toEqual(left);
    expect(parseChart(fit.chart).ok).toBe(true);
  });

  it('ft_1_59.AC1 counts a run of graces torn in its middle', () => {
    const { broken } = inBothHands(`${slow}g'4{d''c''}b'4 | ${slow}`, under(33));
    expect(broken).toBe(1);
  });

  it('ft_1_59.AC1 drops the printed fingers that led over a cut, and keeps those farther off and those beside a rest', () => {
    const fingers = (right: string) => {
      const chart = chartFromAbc(`V:RH\n${right}\nV:LH\n${under(right.split('|').length - 1)}`, { length: '1/16', meter: '2/4' });
      return fitToKeyboard(chart).chart.notes.filter((n) => n.track === 'rh').slice(60).map((n) => n.finger ?? 0);
    };
    const start = `z8 | ${"!1!g!2!a!1!g!2!a !1!g!2!a!1!g!2!a | ".repeat(8)}`;
    expect(fingers(`${start}!3!c''!5!d''!4!c''!3!a' !2!f'!1!d'!4!c'!3!a | !2!f!1!d!4!c!3!A !2!F!1!D!2!F!3!A |`)).toEqual([1, 0, 0, 0, 0, 0, 0, 3, 2, 1, 4, 3, 2, 1, 4, 3, 2, 1, 2, 3]);
    expect(fingers(`${start}!1!g4 z4 | !3!c''!5!d''!4!c''!3!b' !4!c''4 | z8 |`)).toEqual([1, 2, 1, 2, 1, 3, 5, 4, 3, 4]);
  });
});

describe('the moves a number names itself (ft_1_59 rule 2)', () => {
  const chart = chartFromAbc("V:RH\nz3 G | c' d' e' g' | a' b' c'' d'' | c4 |]\nV:LH\nz4 | C,4 | C,4 | C,4 |]\n", { length: '1/4' });
  const right = (text: string) => {
    const named = namedMoves(chart, text);
    if (!named.ok) throw new Error(named.reason);
    return fitToKeyboard(chart, named.moves).chart.notes.filter((n) => n.track === 'rh').map((n, i) => n.midi - chart.notes.filter((m) => m.track === 'rh')[i]!.midi);
  };

  it('ft_1_59.AC20 move just what they say, whole bars or from and up to a place inside one', () => {
    expect(right('RH -1 3-3')).toEqual([0, 0, 0, 0, 0, -12, -12, -12, -12, 0]);
    expect(right('RH -1 2+2-4+0, LH -1 4-4')).toEqual([0, 0, 0, -12, -12, -12, -12, -12, -12, 0]);
  });

  it('ft_1_59.AC20 are refused with the reason when the text and the notes do not belong together', () => {
    const reason = (text: string) => {
      const named = namedMoves(chart, text);
      return named.ok ? '' : named.reason;
    };
    expect(reason('RH -1 2-9')).toMatch(/bars of the number/);
    expect(reason('right hand down')).toMatch(/is not a hand/);
    expect(reason('RH -1 4+2-4')).toMatch(/holds no note/);
    expect(reason('RH -1 2-3, RH -1 3-3')).toMatch(/lies over another/);
    expect(reason('RH -1 2-2')).toMatch(/printed bar 3 is still outside/);
    const tied = chartFromAbc("c''4- | c''4 | {d''}c'4 |]", { length: '1/4' });
    expect(namedMoves(tied, 'RH -1 1-1')).toMatchObject({ ok: false, reason: expect.stringMatching(/tied note of printed bar 1/) });
    expect(namedMoves(tied, 'RH -1 1-2')).toMatchObject({ ok: false, reason: expect.stringMatching(/printed bar 3 is still outside/) });
  });
});
