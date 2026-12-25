// Covers ft_1_58.AC15: a style's tune over its chords, by the notes alone.
import { describe, expect, it } from 'vitest';
import { styleBook } from '../../../tests/helpers/styleBook';
import type { BackingKey } from '../backing/degree.ts';
import { pitchClass } from '../chart/pitch.ts';
import { PPQ } from '../chart/time.ts';
import { Random } from '../random.ts';
import { COLOUR_SCALES, loadCells } from './cells.ts';
import { chordsOf, loadForms, makeChorus, STYLES } from './chorus.ts';
import { spells } from './riffTrade.ts';
import { chordAt, rhythmOf } from './solo.ts';

const BAR = 4 * PPQ;
const HALF_BAR = 2 * PPQ;
const LATE = rhythmOf([0, 1, 2, 3, 4].map((i) => ({ tick: (i * PPQ) / 2, dur: i === 4 ? PPQ : PPQ / 2, midi: 60 })));
const cellsOf = (form: (typeof styleBook.forms)[number]) => (form.beats === 3 ? styleBook.waltz : styleBook.cells[form.style]);
const range = { low: 57, high: 81 };
const tunes = styleBook.forms.flatMap((form) => [0, -1, 1].flatMap((fifths) => ['a', 'b', 'c', 'd', 'e', 'f'].map((seed) => {
  const key: BackingKey = { fifths, mode: form.mode };
  const chords = chordsOf(form, key);
  const notes = makeChorus({ style: form.style, phrase: form.phrases[0]!.length, key, chords, cells: cellsOf(form), range, reads: () => true, ties: true }, Random.derive(seed, form.style, fifths, chords.length));
  return { form, key, chords, notes, home: pitchClass(fifths * 7 + (form.mode === 'minor' ? 9 : 0)) };
})));

describe('a tune in a style', () => {
  it('ft_1_58.AC15 is made over every shipped row of chords in every key', () => {
    expect(tunes.filter((t) => t.notes === null)).toEqual([]);
  });

  it('ft_1_58.AC15 keeps to its instrument, one note at a time, to the end of its bars', () => {
    for (const { notes, chords } of tunes) {
      notes!.forEach((n, i) => {
        expect(n.midi >= range.low && n.midi <= range.high).toBe(true);
        expect(n.tick + n.dur).toBeLessThanOrEqual(notes![i + 1]?.tick ?? chords.length * chords[0]!.ticks);
      });
    }
  });

  it('ft_1_58.AC15 asks away from home and answers at home, both on a long note', () => {
    for (const { notes, chords, home, form } of tunes) {
      const phrase = chords.length / form.phrases.length;
      const asks = form.phrases.slice(1).map((_, i) => notes!.filter((n) => n.tick + n.dur <= (i + 1) * phrase * chords[0]!.ticks).at(-1)!), answers = notes!.at(-1)!;
      expect(answers.dur).toBeGreaterThanOrEqual(HALF_BAR);
      const homes = form.style === 'manouche' ? [0, 3, 4, 7, 9] : [0, 2, 3, 4, 7, 11];
      expect(homes).toContain(pitchClass(answers.midi - home));
      for (const ask of asks) expect(pitchClass(ask.midi - home)).not.toBe(0);
    }
  });

  it('ft_1_58.AC15 spells its chords: every long note belongs to the chord it sounds over', () => {
    for (const { notes, chords } of tunes) {
      for (const n of notes!.filter((k) => k.dur >= HALF_BAR)) {
        const chord = chordAt(chords, n.tick + n.dur - 1);
        expect(COLOUR_SCALES[chord.colour].scale, `${n.midi} over ${chord.root} ${chord.colour}`).toContain(pitchClass(n.midi - chord.root));
      }
    }
  });

  it('ft_1_58.AC15 leans every note from outside its chord into a neighbour a half step away', () => {
    for (const { notes, chords } of tunes) {
      notes!.forEach((n, i) => {
        const chord = chordAt(chords, (n.tick % chords[0]!.ticks) + n.dur > chords[0]!.ticks ? n.tick + n.dur - 1 : n.tick);
        const near = [notes![i - 1], notes![i + 1]].some((k) => k && Math.abs(k.midi - n.midi) === 1);
        expect(COLOUR_SCALES[chord.colour].scale.includes(pitchClass(n.midi - chord.root)) || near).toBe(true);
      });
    }
  });

  it('ft_1_58.AC15 holds in every bar a note its chord can rest on, on a beat or as its longest', () => {
    const bad: string[] = [];
    for (const { notes, chords } of tunes) {
      for (const chord of chords) {
        const bar = notes!.filter((n) => n.tick >= chord.tick && n.tick < chord.tick + chord.ticks), longest = Math.max(...bar.map((n) => n.dur));
        if (bar.length < 3) continue;
        const own = COLOUR_SCALES[chord.colour].rests;
        if (!bar.some((n) => own.includes(pitchClass(n.midi - chord.root)) && (n.tick % PPQ === 0 || n.dur === longest))) bad.push(`${chord.colour}: ${bar.map((n) => `${pitchClass(n.midi - chord.root)}:${n.dur / 240}`).join(' ')}`);
      }
    }
    expect(bad).toEqual([]);
  });

  it('ft_1_58.AC15 says a riff again only where it still spells the chord', () => {
    let again = 0;
    for (const { notes, chords, key, home } of tunes) {
      const bars = chords.map((c) => notes!.filter((n) => n.tick >= c.tick && n.tick < c.tick + c.ticks));
      const inKey = (chords[0]!.colour === 'blue' ? COLOUR_SCALES.blue.scale : key.mode === 'minor' ? [0, 2, 3, 5, 7, 8, 9, 10, 11] : [0, 2, 4, 5, 7, 9, 11]).map((n) => pitchClass(n + home));
      // a riff ends on a longer note, a line on an eighth, and a close has no more than three notes
      if (bars[0]!.length < 4 || bars[0]!.length > 7 || bars[0]!.at(-1)!.dur < PPQ) continue;
      for (const bar of bars.slice(1)) {
        if (bar.length !== bars[0]!.length || rhythmOf(bar) !== rhythmOf(bars[0]!)) continue;
        again++;
        expect(spells(bar, chords, inKey), bar.map((n) => n.midi).join(' ')).toBe(true);
      }
    }
    expect(again).toBeGreaterThan(50);
  });

  it('ft_1_58.AC18 a waltz arrives on its first beat at the end, and has more bars with a longer note than bars of six eighths', () => {
    const waltzes = tunes.filter((t) => t.form.beats === 3), last = (t: (typeof tunes)[number]) => t.notes!.at(-1)!;
    expect(waltzes.length).toBeGreaterThan(50);
    expect(waltzes.filter((t) => last(t).tick % (3 * PPQ) === 0).length).toBeGreaterThan(waltzes.length * 0.7);
    const runs = waltzes.flatMap((t) => t.chords.map((c) => t.notes!.filter((n) => n.tick >= c.tick && n.tick < c.tick + c.ticks).length >= 6));
    expect(runs.filter(Boolean).length).toBeLessThan(runs.length * 0.4);
    // few closes come early, over the bar line, or lean late into their long note
    const all = waltzes.flatMap((t) => t.notes!.map((n) => ({ ...n, bar: 3 * PPQ })));
    const early = all.filter((n) => (n.tick % n.bar) + n.dur > n.bar).length / waltzes.length;
    const late = waltzes.filter((t) => t.notes!.filter((n) => n.tick % (3 * PPQ) === PPQ / 2 && n.dur >= 2 * PPQ).length > 2).length / waltzes.length;
    const busy = waltzes.filter((t) => t.chords.filter((c) => t.notes!.filter((n) => n.tick >= c.tick && n.tick < c.tick + c.ticks).length >= 6).length > t.chords.length / 2).length / waltzes.length;
    expect([early < 0.1, late < 0.05, busy < 0.05]).toEqual([true, true, true]);
    // and few have their one long note on the third beat
    const thirds = (t: (typeof tunes)[number]) => t.chords.filter((c) => rhythmOf(t.notes!.filter((n) => n.tick >= c.tick && n.tick < c.tick + c.ticks).map((n) => ({ ...n, tick: n.tick - c.tick }))) === LATE).length / t.chords.length;
    expect(waltzes.filter((t) => thirds(t) > 0.4).length).toBeLessThan(waltzes.length * 0.1);
  });

  it('ft_1_58.AC15 leaps past a sixth only after a breath, and never past an octave', () => {
    for (const { notes } of tunes) {
      notes!.forEach((n, i) => {
        const before = notes![i - 1];
        if (!before) return;
        const breath = before.dur >= PPQ || n.tick - before.tick - before.dur >= PPQ / 2;
        expect(Math.abs(n.midi - before.midi)).toBeLessThanOrEqual(breath ? 12 : 9);
      });
    }
  });

  it('ft_1_58.AC15 a cool tune lies within a tenth, a blues within an eleventh, a manouche one within a twelfth', () => {
    for (const { notes, form } of tunes) {
      const midis = notes!.map((n) => n.midi);
      expect(Math.max(...midis) - Math.min(...midis)).toBeLessThanOrEqual({ cool: 16, blues: 17, manouche: 19 }[form.style]);
    }
  });

  it('some close comes half a beat early, held over the bar line, and none where the student reads no ties', () => {
    const over = (notes: typeof tunes[number]['notes'], bar: number) => notes!.some((n) => (n.tick % bar) + n.dur > bar);
    expect(tunes.some((t) => over(t.notes, t.chords[0]!.ticks))).toBe(true);
    for (const { form, key, chords } of tunes) {
      const even = makeChorus({ style: form.style, phrase: form.phrases[0]!.length, key, chords, cells: cellsOf(form), range, reads: () => true, ties: false }, Random.derive('t', form.style));
      expect(even === null || !over(even, chords[0]!.ticks)).toBe(true);
    }
  });
});

describe('a blues', () => {
  const blues = tunes.filter((t) => t.form.style === 'blues');
  const over = (midi: number, root: number) => pitchClass(midi - root);

  it('ft_1_58.AC16 goes on from a lowered third or fifth by a small move, and tells the chord of every bar by its third or fifth', () => {
    expect(blues.length).toBeGreaterThan(20);
    for (const { notes, chords } of blues) {
      expect(chords.every((c) => c.keyed.suffix === '7')).toBe(true);
      notes!.forEach((n, i) => { if ([3, 6].includes(over(n.midi, chordAt(chords, n.tick).root))) expect(Math.abs(notes![i + 1]!.midi - n.midi)).toBeLessThanOrEqual(3); });
      for (const c of chords) {
        const bar = notes!.filter((n) => n.tick >= c.tick && n.tick < c.tick + BAR);
        if (bar.length > 2) expect(bar.some((n) => [3, 4, 7].includes(over(n.midi, c.root))), bar.map((n) => n.midi).join(' ')).toBe(true);
      }
    }
  });

  it('ft_1_58.AC16 moves no riff onto a note from outside its chord, but for the riff on the same keys', () => {
    for (const { notes, chords, home } of blues) for (const n of notes!) {
      const c = chordAt(chords, n.tick);
      // the home chord takes no lowered second, sixth or raised seventh from anywhere but the turn of the twelve bars
      if (c.root === home && !(chords.length === 12 && c === chords[10])) expect([1, 8, 11], notes!.map((k) => k.midi).join(' ')).not.toContain(over(n.midi, c.root));
    }
  });

  const twelve = blues.filter((t) => t.chords.length === 12);
  const inBar = (notes: (typeof blues)[number]['notes'], bar: number) => notes!.filter((n) => n.tick >= bar * BAR && n.tick < (bar + 1) * BAR);

  it('ft_1_58.AC17 says the call of its twelve bars again over the fourth, only the home third lowered', () => {
    expect(twelve.length).toBeGreaterThan(20);
    for (const { notes, home } of twelve) {
      // the last eighth of a bar may be a note of the next one, taken early
      const own = (bar: number) => inBar(notes, bar).filter((n) => n.tick % BAR < BAR - PPQ / 2);
      const call = own(0), again = own(4);
      expect(again.map((n) => n.tick - 4 * BAR), notes!.map((n) => n.midi).join(' ')).toEqual(call.map((n) => n.tick));
      expect(again.map((n) => n.midi)).toEqual(call.map((n) => n.midi - (over(n.midi, home) === 4 ? 1 : 0)));
    }
  });

  it('ft_1_58.AC17 turns round in its eleventh bar with a cell of its own, towards the fifth', () => {
    const turns = styleBook.cells.blues.filter((c) => c.role === 'turn').map((c) => c.notes.map((n) => pitchClass(n.half)).join(' '));
    for (const { notes, home } of twelve) expect(turns).toContain(inBar(notes, 10).filter((n) => (n.tick % BAR) + n.dur <= BAR).map((n) => over(n.midi, home)).join(' '));
  });

  it('ft_1_58.AC17 rubs no half step against the bass that walks up under the turn, on any beat', () => {
    for (const cell of styleBook.cells.blues.filter((c) => c.role === 'turn')) for (const [beat, bass] of [0, 4, 5, 6].entries()) {
      const sounds = cell.notes.find((n) => n.at <= beat * PPQ && n.at + n.len > beat * PPQ);
      if (sounds) expect([1, 11], cell.notes.map((n) => n.half).join(' ')).not.toContain(over(sounds.half, bass));
    }
  });

  it('ft_1_58.AC17 mostly comes home at the end of its twelve bars, and seldom runs in eighths for two bars on end', () => {
    const full = (t: (typeof twelve)[number], bar: number) => inBar(t.notes, bar).length >= 8;
    expect(twelve.filter((t) => over(t.notes!.at(-1)!.midi, t.home) === 0).length).toBeGreaterThan(twelve.length * 0.55);
    expect(twelve.filter((t) => t.chords.some((_, i) => i > 0 && full(t, i) && full(t, i - 1))).length).toBeLessThan(twelve.length * 0.05);
  });

  it('ft_1_58.AC17 brings some long notes in ahead of the beat after a rest, and none where the student reads no ties', () => {
    const pushed = (notes: (typeof blues)[number]['notes']) => notes!.filter((n, i) => i > 0 && n.tick % BAR === BAR - PPQ / 2 && n.dur > PPQ && n.tick - notes![i - 1]!.tick - notes![i - 1]!.dur > 0).length;
    expect(blues.filter((t) => pushed(t.notes) > 0).length).toBeGreaterThan(blues.length / 10);
    for (const { form, key, chords } of twelve.slice(0, 12)) {
      const plain = makeChorus({ style: 'blues', phrase: 4, key, chords, cells: styleBook.cells.blues, range, reads: () => true, ties: false }, Random.derive('plain'));
      expect(plain!.every((n) => (n.tick % BAR) + n.dur <= BAR), form.style).toBe(true);
    }
  });

  it('ft_1_58.AC16 stays on its keys when the home third is lowered', () => {
    const form = styleBook.forms.find((f) => f.style === 'blues' && f.phrases.flat().length === 8)!, key: BackingKey = { fifths: -1, mode: 'major' }, chords = chordsOf(form, key);
    // the home third of F is the lowest key: there is none under it to lower it to
    const own = { low: 57, high: 74 };
    for (let s = 0; s < 60; s++) for (const n of makeChorus({ style: 'blues', phrase: 4, key, chords, cells: styleBook.cells.blues, range: own, reads: () => true, ties: true }, Random.derive(`low-${s}`)) ?? []) expect(n.midi).toBeGreaterThanOrEqual(own.low);
  });

  it('ft_1_58.AC16 calls its riff again on the same keys, the home third lowered over the chord on the fourth', () => {
    const lowered = blues.filter(({ notes, chords, home }) => chords.some((c) => {
      if (over(c.root, home) !== 5) return false;
      const again = notes!.filter((n) => n.tick >= c.tick && n.tick < c.tick + BAR);
      return chords.filter((h) => h.root === home).some((h) => {
        const call = notes!.filter((n) => n.tick >= h.tick && n.tick < h.tick + BAR);
        return call.length === again.length && call.length > 3 && call.some((n) => over(n.midi, home) === 4) && call.every((n, i) => again[i]!.midi === n.midi - (over(n.midi, home) === 4 ? 1 : 0));
      });
    }));
    expect(lowered.length).toBeGreaterThan(0);
  });
});

describe('a tune of few cells', () => {
  const key: BackingKey = { fifths: 0, mode: 'minor' };
  const chordsIn = (row: string) => chordsOf(loadForms({ schemaVersion: 1, forms: [{ style: 'manouche', mode: 'minor', chords: row }] })[0]!, key);
  const made = (row: string, cells: Parameters<typeof loadCells>[0]) => Array.from({ length: 40 }, (_, s) => makeChorus({ style: 'manouche', phrase: 4, key, chords: chordsIn(row), cells: loadCells({ schemaVersion: 1, cells }), range, reads: () => true, ties: true }, Random.derive(`few-${s}`)));

  it('ft_1_58.AC15 takes no close early where that leaves a note from outside its chord hanging', () => {
    // the line ends Bb B, and the close is C: without its B the Bb has nowhere to go
    const tunes = made('i6 V7 | V7 i6', [
      { over: 'm6', role: 'line', notes: '0 2 3 5 7 5 3 2' },
      { over: 'dark', role: 'line', notes: '8 7 5 7 5 4 6 7' }, { over: 'dark', role: 'close', notes: '7:4' }, { over: 'm6', role: 'close', notes: '3:4' },
    ]).filter((n) => n !== null);
    const hangs = tunes.filter((notes) => notes.some((n, i) => pitchClass(n.midi) === 10 && ![notes[i - 1], notes[i + 1]].some((k) => k && Math.abs(k.midi - n.midi) === 1)));
    expect([tunes.length > 20, hangs]).toEqual([true, []]);
  });
});

describe('the cells and chords of the styles', () => {
  it('ft_1_58.AC18 a waltz has a line of a whole bar and a close for every kind of chord its rows hold, a riff where one may begin, and every cell fits three beats', () => {
    const rows = styleBook.forms.filter((f) => f.beats === 3), has = (colour: string, role: string) => styleBook.waltz.some((c) => c.over === colour && c.role === role);
    const colours = new Set(rows.flatMap((f) => chordsOf(f, { fifths: 0, mode: f.mode }).map((c) => c.colour)));
    for (const c of colours) expect([c, has(c, 'riff'), has(c, 'line'), has(c, 'close')]).toEqual([c, true, true, true]);
    for (const c of styleBook.waltz) expect(c.ticks, c.notes.map((n) => n.half).join(' ')).toBe(3 * PPQ);
  });

  it.each(STYLES)('ft_1_58.AC15 %s has a riff, lines of half a bar and of a bar, and a close for every kind of chord its rows hold', (style) => {
    const colours = new Set(styleBook.forms.filter((f) => f.style === style && f.beats === 4).flatMap((f) => chordsOf(f, { fifths: 0, mode: f.mode }).map((c) => c.colour)));
    const has = (colour: string, role: string, ticks?: number) => styleBook.cells[style].some((c) => c.over === colour && c.role === role && (ticks === undefined || c.ticks === ticks));
    for (const c of colours) expect([c, has(c, 'riff'), has(c, 'line', BAR), has(c, 'line', HALF_BAR), has(c, 'close')]).toEqual([c, true, true, true, true]);
  });

  it.each([...STYLES, 'waltz'] as const)('ft_1_58.AC15 a note of a %s cell from outside its chord\'s scale leans into a neighbour a half step away', (style) => {
    for (const cell of style === 'waltz' ? styleBook.waltz : styleBook.cells[style]) {
      cell.notes.forEach((n, i) => {
        const near = [cell.notes[i - 1], cell.notes[i + 1]].some((k) => k && Math.abs(k.half - n.half) === 1);
        expect(COLOUR_SCALES[cell.over].scale.includes(pitchClass(n.half)) || near, `${cell.over} ${cell.role}: ${cell.notes.map((k) => k.half).join(' ')}`).toBe(true);
      });
    }
  });

  it('refuses a row of chords that names none, or an answer of another length', () => {
    const form = (chords: string) => () => loadForms({ schemaVersion: 1, forms: [{ style: 'cool', mode: 'major', chords }] });
    expect(form('I X | V7 I')).toThrow('no chord: X');
    expect(form('I | V7 I')).toThrow('as long as each other');
  });
});
