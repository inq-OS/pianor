import { OCTAVE_LINES } from './octaveLines.ts';
import type { Chart } from './schema.ts';

/**
 * Directions written along a staff (core_09.AC86): marks that belong to a stretch of time and not to one note, such as a
 * hairpin. Each stands on one track's staff from `startTick`; a span goes on to `endTick`, where its last note ends; words
 * (core_09.AC88) carry their `text` and stand at one place. They
 * change what is heard and what is drawn, never what the judge awaits.
 */
export const HAIRPINS = ['crescendo', 'diminuendo'] as const;
export type Hairpin = (typeof HAIRPINS)[number];
/** What a slur from one hand to the other and a breath mark are called in ABC (core_09.AC126, AC127); the first is the game's own. */
export const ABC_HAND_SLUR = { open: '!across(!', close: '!across)!' } as const;
export const ABC_BREATH = '!breath!';
/**
 * `handSlur`: a slur that starts on a note of its track at `startTick` and ends on the other hand's note at `endTick`
 * (core_09.AC126). `breath`: a breath mark after the note from `startTick` to `endTick` (core_09.AC127). `pedal`: the sustain pedal held down from `startTick` to `endTick` (core_09.AC100, `pedal.ts`); the octave lines (core_09.AC103) are in `octaveLines.ts`, the chord symbols (`chord`, core_09.AC104) in `chordSymbols.ts`.
 */
export const DIRECTION_KINDS = [...HAIRPINS, 'words', 'chord', 'pedal', 'handSlur', 'breath', ...OCTAVE_LINES] as const;
export type Direction = NonNullable<Chart['directions']>[number];

/** Words and chord symbols stand at one place, with their text; every other direction is a stretch. */
export const isAtPlace = (d: Pick<Direction, 'kind'>): boolean => d.kind === 'words' || d.kind === 'chord';

export const isHairpin = (kind: string): kind is Hairpin => (HAIRPINS as readonly string[]).includes(kind);

/** ABC 2.1 decorations that open and close a span: `!<(!C D E!<)!`, `!crescendo(!`, `!>(!`, `!diminuendo(!`. */
const ABC_SPANS: Readonly<Record<string, Hairpin>> = { '<': 'crescendo', crescendo: 'crescendo', '>': 'diminuendo', diminuendo: 'diminuendo' };

/** The span a decoration opens or closes, or undefined for any other decoration. */
export function abcSpan(name: string): { kind: Hairpin; opens: boolean } | undefined {
  const side = name.at(-1);
  const kind = side === '(' || side === ')' ? ABC_SPANS[name.slice(0, -1)] : undefined;
  return kind && { kind, opens: side === '(' };
}

/** What the game writes round the notes of a span (the importer writes these). */
export const SPAN_DECORATION: Readonly<Record<Hairpin, { open: string; close: string }>> = {
  crescendo: { open: '!<(!', close: '!<)!' },
  diminuendo: { open: '!>(!', close: '!>)!' },
};

/**
 * The directions of the stretch `from` to `to` (ticks), moved by `shift`: one that reaches out of the stretch is cut to the
 * part inside it, as a hairpin over a line's end is drawn in parts; words and chord symbols belong to the stretch they stand in, and a slur
 * between the hands is whole or not there, as its ends must be notes (core_09.AC126).
 */
export function directionsIn(directions: readonly Direction[] | undefined, from: number, to: number, shift: number): Direction[] {
  return (directions ?? []).flatMap((d) => {
    if (isAtPlace(d)) return d.startTick >= from && d.startTick < to ? [{ ...d, startTick: d.startTick + shift, endTick: d.endTick + shift }] : [];
    if (d.kind === 'handSlur' && (d.startTick < from || d.endTick >= to)) return [];
    const startTick = Math.max(d.startTick, from), endTick = Math.min(d.endTick, to);
    return endTick > startTick ? [{ ...d, startTick: startTick + shift, endTick: endTick + shift }] : [];
  });
}
