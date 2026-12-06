/**
 * The cast's defaults on this device (ft_1_50, d342): what the admin's character dashboard sets for every player, each
 * character or wanderer on or off, its weekdays, how often it comes, its piece and its neediness. A per-device record outside
 * every player's profile, like the power-user marks, so an exported player never carries it; the teacher's cast of a player
 * (ft_1_37) lies over it field by field (`layeredCast`). Pure: the storage is in `io/admin/castDefaults`.
 */
import { z } from 'zod';
import type { Cast, CastHolder } from '../island/cast';
import { castSettingSchema } from '../save/documents';

/** Version of the stored record; a change needs a migration step here. */
export const CAST_DEFAULTS_SCHEMA_VERSION = 1;

/** The key the record is stored under. Not under `pianor/`, so profile saves and their export never touch it. */
export const CAST_DEFAULTS_KEY = 'pianor-admin/cast';

/**
 * The record: the admin's settings in the shape of the teacher's `cast`, so one form sets both (no sendings: only the
 * teacher sends a wanderer). ft_Y_26 adds the piece sets beside `cast` as optional fields, with no version step (d069.3).
 */
export interface CastDefaults extends CastHolder {
  readonly schemaVersion: typeof CAST_DEFAULTS_SCHEMA_VERSION;
  readonly cast: Pick<Cast, 'characters'>;
}

export const EMPTY_CAST_DEFAULTS: CastDefaults = { schemaVersion: CAST_DEFAULTS_SCHEMA_VERSION, cast: {} };

const storedCastDefaults = z.object({
  schemaVersion: z.literal(CAST_DEFAULTS_SCHEMA_VERSION),
  cast: z.object({ characters: z.record(z.string().min(1), castSettingSchema).exactOptional() }),
});

export function serializeCastDefaults(record: CastDefaults): string {
  const characters = record.cast.characters;
  return JSON.stringify({ schemaVersion: CAST_DEFAULTS_SCHEMA_VERSION, cast: characters === undefined ? {} : { characters } });
}

/** Reads the stored record. A missing, broken or unknown-version one is no defaults: every character as its content says. */
export function parseCastDefaults(text: string | null): CastDefaults {
  if (text === null) return EMPTY_CAST_DEFAULTS;
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch {
    return EMPTY_CAST_DEFAULTS;
  }
  const parsed = storedCastDefaults.safeParse(value);
  if (!parsed.success) return EMPTY_CAST_DEFAULTS;
  const { characters } = parsed.data.cast;
  return { schemaVersion: CAST_DEFAULTS_SCHEMA_VERSION, cast: characters === undefined ? {} : { characters } };
}
