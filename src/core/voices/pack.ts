/**
 * A character's voice pack (ft_1_70 rule 3): what a set of pieces shares, as counts, never the music. One file per voice,
 * `content/voices/<id>.json`, built from the voice's tunes (`content/voices/<id>/tunes.abc`) by `npm run voices:build`.
 * Shapes are kept as the phrase generator's templates hold them (core_21), each with how many of the set's tunes play it. Pure.
 */
import { z } from 'zod';
import type { ModeName } from '../chart/key.ts';

export const VOICE_PACK_SCHEMA_VERSION = 1;

/**
 * The colour of a tune's scale, brightest first: the seven steps from Lydian to Locrian. A voice counts its tunes on all
 * seven, so a mood can later move along them; it never says only major or minor.
 */
export const COLOURS = ['lydian', 'ionian', 'mixolydian', 'dorian', 'aeolian', 'phrygian', 'locrian'] as const;
export type Colour = (typeof COLOURS)[number];
/** From this step on a scale has a minor third. */
export const FIRST_MINOR_COLOUR = COLOURS.indexOf('dorian');

const tunes = z.int().positive();
/** How much more the voice's tunes play a shape than the books and the other voices do: over 1 it sets the voice apart. */
const lift = z.number().positive();
const meter = z.object({ num: z.int().positive(), den: z.int().positive() }).strict();
const length = z.object({ ticks: z.int().positive(), rest: z.boolean(), tie: z.literal(true).optional() }).strict();
const figure = z.object({ steps: z.array(z.int()).min(2), tunes, lift }).strict();
const degree = z.int().min(1).max(7);

const voicePackSchema = z
  .object({
    schemaVersion: z.literal(VOICE_PACK_SCHEMA_VERSION),
    id: z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/u),
    /** The set it was read from, by the tunes' ids. */
    set: z.array(z.string().min(1)).min(1),
    cells: z.array(z.object({ meter, lengths: z.array(length).min(1), tunes, lift }).strict()),
    figures: z.array(figure),
    beatFigures: z.array(figure),
    forms: z.array(z.object({ bars: z.union([z.literal(2), z.literal(4)]), opening: z.enum(['repeated', 'new']), tunes }).strict()),
    cadences: z.array(z.object({ role: z.enum(['question', 'answer']), degrees: z.tuple([degree, degree]), tunes }).strict()),
    /** How often each degree of the scale (rows, the home note first) goes to each other in the tunes. */
    moves: z.array(z.array(z.int().min(0)).length(7)).length(7),
    /** How many of the tunes stand on each colour. */
    colours: z.partialRecord(z.enum(COLOURS), tunes),
  })
  .strict();

export type VoicePack = z.infer<typeof voicePackSchema>;

export function parseVoicePack(json: unknown): VoicePack {
  return voicePackSchema.parse(json);
}

/** The voices a page or a tool knows, by id. */
export type Voices = ReadonlyMap<string, VoicePack>;

/** The voices of these files; one that cannot be read is left out, so its character draws as the books do. */
export function readVoices(files: readonly unknown[]): Voices {
  return new Map(files.flatMap((json) => {
    const read = voicePackSchema.safeParse(json);
    return read.success ? [[read.data.id, read.data] as const] : [];
  }));
}

/** How the voice's tunes are shared among the modes, by the names a key has. */
export function modeShares(pack: Pick<VoicePack, 'colours'>): Partial<Record<ModeName, number>> {
  const all = Object.values(pack.colours).reduce((a, b) => a + b, 0) || 1;
  const named = { ionian: 'major', aeolian: 'minor' } as const;
  return Object.fromEntries(COLOURS.flatMap((c) => (pack.colours[c] ? [[c === 'ionian' || c === 'aeolian' ? named[c] : c, pack.colours[c] / all]] : [])));
}
