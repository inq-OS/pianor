/**
 * A left hand under a right-hand draft, the knob that moves a piece up the difficulty ladder (ft_1_49 rule 5): one held
 * note a bar, two half notes, or a broken chord in quarters, on C or G in the left hand's C position.
 */
import { BadRequest, Rejected, type Draft, type Setup, type Slot } from './model.ts';

export const ACCOMPANIMENTS = ['held', 'halves', 'broken'] as const;
export type Accompaniment = (typeof ACCOMPANIMENTS)[number];

const PATTERNS: Record<Accompaniment, Record<'C' | 'G', number[]>> = {
  held: { C: [48], G: [55] },
  halves: { C: [48, 55], G: [55, 50] },
  broken: { C: [48, 55, 52, 55], G: [50, 55, 53, 55] },
};

/** Pitch classes of the right hand's first note in a bar that take the G chord under them: D, F, G, B. */
const ON_G = new Set([2, 5, 7, 11]);

export function accompany(draft: Draft, setup: Setup, kind: Accompaniment): Draft {
  if (!(ACCOMPANIMENTS as readonly string[]).includes(kind)) throw new BadRequest(`unknown accompaniment "${kind}" (${ACCOMPANIMENTS.join(', ')})`);
  if (!setup.level.hands.includes('LH')) throw new BadRequest(`level ${setup.level.level} does not use the left hand`);
  const [melody, ...rest] = draft.voices;
  if (!melody || melody.hand !== 'RH' || rest.length > 0) throw new BadRequest('an accompaniment goes under a right-hand piece (--hand RH)');
  if (setup.meter.num !== 4 || setup.meter.den !== 4) throw new Rejected('the accompaniments are written for 4/4');
  const bars: Slot[][] = melody.bars.map((bar, i) => {
    const first = bar.find((s) => s.midi !== null)?.midi;
    const last = i === melody.bars.length - 1;
    const notes = last ? PATTERNS.held.C : PATTERNS[kind][first != null && ON_G.has(first % 12) ? 'G' : 'C'];
    return notes.map((midi) => ({ midi, beats: 4 / notes.length }));
  });
  return { ...draft, comment: `${draft.comment} Left hand: ${kind}.`, voices: [melody, { hand: 'LH', bars }], tags: [...draft.tags, 'two-hands', kind] };
}
