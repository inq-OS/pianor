import { describe, expect, it } from 'vitest';
import { chordInKey, numeralOf } from './degree';
import { parseChordName, writtenBars } from './chordNames';
import { barsText } from './track';

const C = { fifths: 0, mode: 'major' } as const;
const F = { fifths: -1, mode: 'major' } as const;
const AM = { fifths: 0, mode: 'minor' } as const;

describe('written chords (ft_1_81 rule 7)', () => {
  it('ft_1_81.AC12 reads a chord\'s name as its place in the key, by the letter it is written with', () => {
    const numeral = (key: Parameters<typeof parseChordName>[0], name: string) => numeralOf(parseChordName(key, name)!);
    expect(['C', 'Dm7', 'G7', 'Fmaj7', 'F#dim7', 'C#dim7', 'Bb', 'Abdim7'].map((n) => numeral(C, n))).toEqual(['I', 'ii7', 'V7', 'IVmaj7', '#iv°7', '#i°7', 'bVII', 'bvi°7']);
    expect(['Bb', 'C7', 'B', 'Gm'].map((n) => numeral(F, n))).toEqual(['IV', 'V7', '#IV', 'ii']);
    expect(['Am', 'E7', 'G', 'G#dim7'].map((n) => numeral(AM, n))).toEqual(['i', 'V7', 'VII', '#vii°7']);
    const { root } = chordInKey(C, parseChordName(C, 'C#dim7')!);
    expect([root.step, root.alter]).toEqual(['C', 1]);
  });

  it('a chord over another bass is the chord, and a word that is no chord is none', () => {
    expect(numeralOf(parseChordName(F, 'F/A')!)).toBe('I');
    for (const word of ['H', 'c', 'Cfoo', 'IV', '', 'C/', 'CtoString']) expect(parseChordName(C, word), word).toBeNull();
  });

  it('ft_1_81.AC12 reads bars: chords that share a bar, beats of their own, the bar before again', () => {
    expect(barsText(writtenBars(C, 'C | Dm7 G7 | % | C:3 F:1', 4)!)).toBe('I | ii7 V7 | ii7 V7 | I:3 IV:1');
    expect(writtenBars(C, 'C | x', 4)).toBeNull();
    expect(writtenBars(C, 'C:3 F:2', 4)).toBeNull();
  });
});
