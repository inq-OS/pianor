// Covers ft_1_58.AC14: a style's passage as written: its signs, its left hand, what each level reads.
import { describe, expect, it } from 'vitest';
import levelsJson from '../../../content/curriculum/levels.json';
import stylesJson from '../../../content/pieces/styles.json';
import { styleBook } from '../../../tests/helpers/styleBook';
import { levelsFileSchema } from '../chart';
import { pitchClass, spellingToMidi, type Spelling } from '../chart/pitch.ts';
import { PPQ } from '../chart/time.ts';
import { melodiesOf, referenceWindows } from '../generate/similarity';
import { parseStyleList } from '../properties/styles';
import { Random } from '../random';
import { chordsOf, loadForms } from '../solo/chorus.ts';
import { STYLES } from '../solo/chorus';
import { spellTune, stylePassage } from './stylePassage';

const { levels } = levelsFileSchema.parse(levelsJson);
const context = { levels, styles: parseStyleList(stylesJson) };
const make = (style: (typeof STYLES)[number], seed: string, level: number, bars: number, avoid?: ReadonlySet<string>) =>
  stylePassage({ style, seed, bars, bpm: 90, row: levels.find((l) => l.level === level)! }, styleBook, { ...context, ...(avoid ? { avoid } : {}) }, Random.derive(seed, style, level, bars));
const letter = (s: Spelling) => s.octave * 7 + 'CDEFGAB'.indexOf(s.step);

describe.each(STYLES)('ft_1_58.AC14 a %s passage', (style) => {
  const made = Array.from({ length: 36 }, (_, s) => {
    const level = [5, 6, 7][s % 3]!, passage = make(style, `s${s}`, level, s % 4 === 3 ? 4 : 8);
    if (!passage.ok) throw new Error(passage.reasons.join('; '));
    const { chart } = passage;
    const by = (hand: string) => chart.notes.filter((n) => chart.tracks.find((t) => t.id === n.track)!.hand === hand);
    const both = by('RH').length > 0 && by('LH').length > 0;
    return { ...passage, level, both, tune: by('RH').length > 0 ? by('RH') : by('LH'), under: both ? by('LH') : [] };
  });

  it('is swung, or a waltz in even eighths, with an eighth off the beat, and nothing shorter than a triplet', () => {
    for (const { chart, tune, abc, form } of made) {
      expect(chart.swing).toBe(form.beats === 4 ? true : undefined);
      expect(tune.some((n) => n.tick % PPQ === PPQ / 2), abc).toBe(true);
      expect(chart.notes.every((n) => n.dur >= PPQ / 3), abc).toBe(true);
    }
  });

  it('is read by the row it is written for: its range and its widest step', () => {
    for (const { tune, level, abc, both } of made) {
      const row = levels.find((l) => l.level === level)!;
      tune.forEach((n, i) => {
        if (i > 0) expect(Math.abs(letter(n.spelling) - letter(tune[i - 1]!.spelling)), abc).toBeLessThanOrEqual(row.maxLeapSteps);
        expect(n.midi >= Math.max(both ? 60 : 40, row.range.low) && n.midi <= row.range.high, abc).toBe(true);
      });
    }
  });

  it('writes no sign on a letter that sounds as a white key, and no double one', () => {
    for (const { chart, abc } of made) for (const { spelling: s } of chart.notes) expect([Math.abs(s.alter) <= 1, /^(E1|B1|C-1|F-1)$/.test(s.step + s.alter)], abc).toEqual([true, false]);
  });

  it('is written in C, F or G major or their minors', () => {
    expect(new Set(made.map((m) => m.chart.keyMap[0]!.fifths))).toEqual(new Set([0, -1, 1]));
  });

  it('plays with both hands at every level it is written for', () => {
    for (const level of [5, 6, 7]) expect(made.some((m) => m.level === level && m.both), `level ${level}`).toBe(true);
  });

  it('has a left hand of the chords\' own notes, under the tune, that ends on the home chord\'s bass', () => {
    expect(made.some((m) => m.both) && made.some((m) => !m.both)).toBe(true);
    for (const { under, tune, chords, abc } of made.filter((m) => m.both)) {
      for (const n of under) {
        const chord = chords[Math.floor(n.tick / chords[0]!.ticks)]!;
        // a blues has the sixth over its bass too
        expect([...chord.keyed.tones, ...(chord.colour === 'blue' ? [pitchClass(chord.root + 9)] : [])], abc).toContain(pitchClass(n.midi));
        expect(tune.filter((t) => t.tick < n.tick + n.dur && t.tick + t.dur > n.tick).every((t) => t.midi > n.midi - 1), abc).toBe(true);
      }
      const last = under.filter((n) => n.tick >= (chords.length - 1) * chords[0]!.ticks).sort((a, b) => b.tick - a.tick || a.midi - b.midi)[0]!;
      expect(pitchClass(last.midi), abc).toBe(chords.at(-1)!.root);
    }
  });
});

it('ft_1_58.AC14 plays la pompe under some manouche tunes: a bass note and a chord by turns', () => {
  const pumps = Array.from({ length: 24 }, (_, s) => make('manouche', `p${s}`, 7, 8)).filter((p) => p.ok && p.form.beats === 4 && p.chart.notes.some((n) => n.tick === PPQ && p.chart.notes.filter((k) => k.tick === PPQ && k.dur === PPQ && k.midi < 60).length === 2));
  expect(pumps.length).toBeGreaterThan(2);
});

it('ft_1_58.AC18 writes some manouche passages as a waltz: three beats in even eighths, at level 7 with a bass note and two chords under some', () => {
  const made = Array.from({ length: 60 }, (_, s) => make('manouche', `w${s}`, 7, 8)).flatMap((p) => (p.ok ? [p] : []));
  const waltzes = made.filter((p) => p.form.beats === 3);
  expect(waltzes.length).toBeGreaterThan(10);
  expect(waltzes.length).toBeLessThan(made.length / 2);
  for (const { chart, abc } of waltzes) expect([chart.bars.length, chart.bars.every((b) => b.endTick - b.startTick === 3 * PPQ), chart.swing], abc).toEqual([8, true, undefined]);
  const pumps = waltzes.filter((p) => {
    const lh = p.chart.tracks.length > 1 ? p.chart.tracks.find((t) => t.hand === 'LH')!.id : null;
    return [0, 1, 2].map((beat) => p.chart.notes.filter((n) => n.track === lh && n.tick === beat * PPQ && n.dur === PPQ).length).join() === '1,2,2';
  });
  expect(pumps.length).toBeGreaterThan(1);
});

it('ft_1_58.AC18 gives all three beats of a waltz to the left hand at every level, its single notes inside one octave', () => {
  for (const level of [5, 6, 7]) {
    const two = Array.from({ length: 60 }, (_, s) => make('manouche', `l${s}`, level, 8)).flatMap((p) => (p.ok && p.form.beats === 3 && p.chart.tracks.length > 1 ? [p] : []));
    expect(two.length, `level ${level}`).toBeGreaterThan(2);
    let single = 0, full = 0;
    for (const { chart, abc } of two) {
      const left = chart.notes.filter((n) => n.track === chart.tracks.find((t) => t.hand === 'LH')!.id);
      const starts = new Set(left.map((n) => n.tick));
      // two notes held for a whole bar are the one quiet way (`shell`)
      if (left.filter((n) => n.tick === 0).length === 2) continue;
      full++;
      for (let beat = 0; beat < 7 * 3; beat++) expect(starts.has(beat * PPQ), `${abc} beat ${beat}`).toBe(true);
      if (left.length !== starts.size) continue;
      single++;
      const midis = left.map((n) => n.midi);
      expect(Math.max(...midis) - Math.min(...midis), abc).toBeLessThan(12);
    }
    expect([full > 0, single > 0], `level ${level}`).toEqual([true, true]);
  }
});

it('ft_1_58.AC16 plays the shuffle and the walking bass under some blues, at the level whose range holds them', () => {
  const quarters = (level: number) => Array.from({ length: 40 }, (_, s) => make('blues', `b${s}`, level, 8)).flatMap((p) => {
    if (!p.ok || p.chart.tracks.length < 2) return [];
    const left = p.chart.notes.filter((n) => p.chart.tracks.find((t) => t.id === n.track)!.hand === 'LH');
    return [Array.from({ length: 4 }, (_, beat) => left.filter((n) => n.tick === beat * PPQ && n.dur === PPQ).map((n) => pitchClass(n.midi - p.chords[0]!.root)).sort((a, b) => a - b).join('+')).join(' ')];
  });
  const at7 = quarters(7);
  expect(at7).toContain('0+7 0+9 0+7 0+9');
  expect(at7).toContain('0 4 7 9');
  expect([...quarters(5), ...quarters(6)].filter((q) => q.trim() !== '')).toEqual([]);
});

it('ft_1_58.AC17 writes the whole twelve bars, its left hand walking up to the fifth and home at the end', () => {
  const made = Array.from({ length: 30 }, (_, s) => make('blues', `t${s}`, 7, 12)).map((p) => { if (!p.ok) throw new Error(p.reasons.join('; ')); return p; });
  expect(made.every((p) => p.chart.bars.length === 12)).toBe(true);
  const walks = made.filter((p) => {
    const lh = p.chart.tracks.length > 1 ? p.chart.tracks.find((t) => t.hand === 'LH')!.id : null;
    const end = p.chart.notes.filter((n) => n.track === lh && n.tick >= 10 * 4 * PPQ);
    return end.map((n) => n.midi - end[0]!.midi).join(' ') === '0 4 5 6 7 0';
  });
  expect(walks.length).toBeGreaterThan(5);
  const sharp = walks.find((p) => p.chart.keyMap[0]!.fifths === 0)!;
  const lh = sharp.chart.notes.filter((n) => n.tick >= 10 * 4 * PPQ && n.track === sharp.chart.tracks.find((t) => t.hand === 'LH')!.id);
  expect(lh.map((n) => n.spelling.step + (n.spelling.alter === 1 ? '#' : '')).join(' ')).toBe('C E F F# G C');
});

describe('how a tune over chords is written', () => {
  const [form] = loadForms({ schemaVersion: 1, forms: [{ style: 'manouche', mode: 'minor', chords: 'i6 V7 | V7 i6' }] });
  const key = { fifths: 0, mode: 'minor' } as const;
  const write = (bar: number, ...midis: number[]) => spellTune(midis.map((midi, i) => ({ tick: bar * 4 * PPQ + i * (PPQ / 2), dur: PPQ / 2, midi })), chordsOf(form!, key), key).map((s) => s.step + (s.alter > 0 ? '#' : s.alter < 0 ? 'b' : '') + s.octave).join(' ');

  it('ft_1_58.AC1 writes a chord\'s own notes on its letters: the sixth of A minor F#, the third of E seven G#', () => {
    expect(write(0, 57, 60, 64, 66)).toBe('A3 C4 E4 F#4');
    expect(write(1, 68, 71, 74, 77)).toBe('G#4 B4 D5 F5');
  });
  it('ft_1_58.AC1 writes a note that leans up as the letter below, one that falls as the letter above', () => {
    expect(write(0, 63, 64)).toBe('D#4 E4');
    expect(write(0, 70, 69)).toBe('Bb4 A4');
  });
  const inKey = (chords: string, fifths: number, mode: 'major' | 'minor', ...notes: (readonly [tick: number, dur: number, midi: number])[]) => {
    const [row] = loadForms({ schemaVersion: 1, forms: [{ style: 'cool', mode, chords }] }), at = { fifths, mode };
    return spellTune(notes.map(([tick, dur, midi]) => ({ tick, dur, midi })), chordsOf(row!, at), at).map((s) => s.step + (s.alter > 0 ? '#' : s.alter < 0 ? 'b' : '')).join(' ');
  };
  const E = PPQ / 2;
  it('ft_1_58.AC14 writes a chord\'s note on its letter also where the signature would have another: the third of D seven F# in F major', () => {
    expect(inKey('VI7 ii7 | V7 I6', -1, 'major', [0, E, 66], [E, E, 69])).toBe('F# A');
  });
  it('ft_1_58.AC14 writes a falling half step flat in a sharp key and a rising one sharp in a flat key', () => {
    expect(inKey('I6 V7 | V7 I6', 1, 'major', [0, E, 75], [E, E, 74])).toBe('Eb D');
    expect(inKey('I6 V7 | V7 I6', -1, 'major', [0, E, 68], [E, E, 69])).toBe('G# A');
  });
  it('ft_1_58.AC14 writes a note taken early as the chord it is held into', () => {
    // over F six it would lean on nothing; in D seven it is the third
    expect(inKey('I6 VI7 | V7 I6', -1, 'major', [7 * E, 5 * E, 66])).toBe('F#');
  });
  it('ft_1_58.AC14 keeps the name of a key struck again', () => {
    expect(inKey('V7 i7 | V7 i6', 1, 'minor', [0, PPQ, 63], [8 * E, E, 63], [9 * E, E, 62])).toBe('D# D# D');
  });
  it('ft_1_58.AC16 writes a blue note by where it goes, sharp up and flat down, and one key struck again by one name', () => {
    const blues = (...notes: (readonly [number, number, number])[]) => {
      const [row] = loadForms({ schemaVersion: 1, forms: [{ style: 'blues', mode: 'major', chords: 'I7 IV7 | V7 I7' }] }), at = { fifths: 0, mode: 'major' } as const;
      return spellTune(notes.map(([tick, dur, midi]) => ({ tick, dur, midi })), chordsOf(row!, at), at).map((s) => s.step + (s.alter > 0 ? '#' : s.alter < 0 ? 'b' : '')).join(' ');
    };
    expect(blues([0, E, 63], [E, E, 64])).toBe('D# E');
    expect(blues([0, E, 63], [E, E, 60])).toBe('Eb C');
    expect(blues([0, E, 66], [E, E, 65])).toBe('Gb F');
    expect(blues([0, E, 63], [2 * E, E, 63], [3 * E, E, 64])).toBe('D# D# E');
    // the seventh of F seven, said again as the third of the home chord on its way up
    expect(blues([15 * E, E, 63], [24 * E, E, 63], [25 * E, E, 64])).toBe('Eb Eb E');
  });
  it('gives the octave of the letter, also where a sign crosses the C', () => {
    const spelled = spellTune([{ tick: 0, dur: PPQ, midi: 59 }, { tick: PPQ, dur: PPQ, midi: 60 }], chordsOf(form!, key), key);
    expect(spelled.map(spellingToMidi)).toEqual([59, 60]);
  });
});

it('never repeats eight notes of a hand-written piece: a passage that would is made anew', () => {
  const first = make('cool', 'copy', 6, 8);
  if (!first.ok) throw new Error('none');
  const again = make('cool', 'copy', 6, 8, referenceWindows([first.chart]));
  expect(again.ok && melodiesOf(again.chart)).not.toEqual(melodiesOf(first.chart));
});
