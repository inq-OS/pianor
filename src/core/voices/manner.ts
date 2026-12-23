/**
 * A character's nature as it plays (ft_1_82 rule 3): a few dials set by hand, `content/voices/<id>/manner.json`. They say
 * nothing of its style, which is its tunes'; a mood (ft_1_73) may turn the same dials for a day. Pure.
 */
import { z } from 'zod';

export const MANNER_SCHEMA_VERSION = 1;

const dial = z.number().min(0).max(1);

const mannerSchema = z
  .object({
    schemaVersion: z.literal(MANNER_SCHEMA_VERSION),
    /** The tune whose first line is the character's own call, heard more than any other. */
    call: z.string().min(1),
    /** Slow to quick. */
    pace: dial,
    /** Few words to many. */
    talk: dial,
    /** Soft to firm. */
    firm: dial,
    /** Low to high in its instrument. */
    high: dial,
    /** Keeps to its tunes as they are, to making up its own. */
    wander: dial,
  })
  .strict();

export type Manner = Omit<z.infer<typeof mannerSchema>, 'schemaVersion'>;

export function parseManner(json: unknown): Manner {
  return mannerSchema.parse(json);
}
