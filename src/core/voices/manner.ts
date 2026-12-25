/**
 * A character's nature as it plays (ft_1_82 rule 3): a few dials set by hand, `content/voices/<id>/manner.json`. They say
 * nothing of its style, which is its tunes'. The hour and the weather turn the same dials (rule 4), each character in its own
 * way (`feels`); a mood (ft_1_73) may do so for a day. Pure.
 */
import { z } from 'zod';
import { feltWeather } from '../sky/weather.ts';
import type { PlaceNow } from '../sound/sceneVoices.ts';

export const MANNER_SCHEMA_VERSION = 1;

const dial = z.number().min(0).max(1);

const turn = z.number().min(-1).max(1).optional();
/** How far each dial is turned, up or down. */
const turnSchema = z.object({ pace: turn, talk: turn, firm: turn, high: turn, wander: turn }).strict();

/** The hours and the weather a character feels: day, and a dry day of any lighter wind, is how it always is (`feltWeather`). */
const FEELS = ['dawn', 'dusk', 'night', 'storm', 'rain'] as const;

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
    /** How it changes at an hour, in a storm or in rain; what is not named here changes nothing. */
    feels: z.partialRecord(z.enum(FEELS), turnSchema).optional(),
  })
  .strict();

export type Manner = Omit<z.infer<typeof mannerSchema>, 'schemaVersion'>;

export type Dial = keyof z.infer<typeof turnSchema>;
export const DIALS: readonly Dial[] = ['pace', 'talk', 'firm', 'high', 'wander'];

/** The character's dials at this hour and in this weather: its nature, turned by what it feels, never beyond the dial's ends. */
export function mannerNow(manner: Manner, now: PlaceNow): Manner {
  const { phase } = now, weather = feltWeather(now);
  const felt = [phase === 'day' ? undefined : manner.feels?.[phase], weather && manner.feels?.[weather]];
  const turned = DIALS.map((d) => [d, Math.min(1, Math.max(0, felt.reduce((at, by) => at + (by?.[d] ?? 0), manner[d])))] as const);
  return { ...manner, ...Object.fromEntries(turned) };
}

export function parseManner(json: unknown): Manner {
  return mannerSchema.parse(json);
}
