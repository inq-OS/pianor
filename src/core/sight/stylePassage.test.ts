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
import { STYLES } from '../templates';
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

  it('is swung, with an eighth off the beat, and nothing shorter than a triplet', () => {
    for (const { chart, tune, abc } of made) {
      expect(chart.swing).toBe(true);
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

  it('has a left hand of the chords\' own notes, under the tune, that ends on the home chord\'s bass', () => {
    expect(made.some((m) => m.both) && made.some((m) => !m.both)).toBe(true);
    for (const { under, tune, chords, abc } of made.filter((m) => m.both)) {
      for (const n of under) {
        const chord = chords[Math.floor(n.tick / (4 * PPQ))]!;
        expect(chord.keyed.tones, abc).toContain(pitchClass(n.midi));
        expect(tune.filter((t) => t.tick < n.tick + n.dur && t.tick + t.dur > n.tick).every((t) => t.midi > n.midi - 1), abc).toBe(true);
      }
      const last = under.filter((n) => n.tick >= (chords.length - 1) * 4 * PPQ).sort((a, b) => a.tick - b.tick || a.midi - b.midi)[0]!;
      expect(pitchClass(last.midi), abc).toBe(chords.at(-1)!.root);
    }
  });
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
