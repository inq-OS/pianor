import { z } from 'zod';
import { STEP_SEMITONES, type Step } from '../chart/pitch.ts';

/**
 * The openings of classical pieces Kiur whistles in his song (ft_1_66 rule 9; content/world/kiur-motifs.json): a few notes each,
 * from works in the public domain. Kept in the key they were written in and sung whole octaves up, so that a student who later
 * plays the piece meets the same notes.
 */
export interface Motif {
  readonly id: string;
  /** Each note's pitch as he sings it (Hz), when it starts and how long until the next (seconds). */
  readonly notes: readonly { readonly hz: number; readonly at: number; readonly lasts: number }[];
  readonly seconds: number;
}

/** He sings this many semitones over the written notes. */
const UP = 36;
/** A note (`F#4:0.5`: its name, octave and beats) or a rest (`r:0.5`). */
const NOTE = /^(?:([A-G])([#b]?)(\d)|r):(\d+(?:\.\d+)?)$/;

const motifsSchema = z.strictObject({
  schemaVersion: z.literal(1),
  note: z.string().optional(),
  motifs: z.array(z.strictObject({
    id: z.string(), work: z.string().min(1), composer: z.string().min(1), license: z.literal('Public Domain'),
    beat: z.number().positive(), shift: z.int().optional(),
    notes: z.string().transform((line) => line.split(' ')).pipe(z.array(z.string().regex(NOTE)).min(3).max(12)),
  })).min(1),
});

export function parseMotifs(raw: unknown): Motif[] {
  return motifsSchema.parse(raw).motifs.map(({ id, beat, shift = 0, notes }) => {
    let at = 0;
    const sung = notes.flatMap((note) => {
      const [, step, sign, octave, beats] = NOTE.exec(note)!, from = at, lasts = Number(beats) * beat;
      at += lasts;
      if (step === undefined) return [];
      const midi = 12 * (Number(octave) + 1) + STEP_SEMITONES[step as Step] + (sign === '#' ? 1 : sign === 'b' ? -1 : 0) + shift + UP;
      return [{ hz: 440 * 2 ** ((midi - 69) / 12), at: from, lasts }];
    });
    return { id, notes: sung, seconds: at };
  });
}
