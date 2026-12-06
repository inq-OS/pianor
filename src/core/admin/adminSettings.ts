/**
 * The per-device admin settings: a record outside every player's profile, next to the password record. Pure: the
 * storage itself is in `io/admin`. A broken or unknown-version record falls back to the defaults, like the password record.
 */
import { z } from 'zod';
import type { KeyboardChoice } from '../lighting/keyLightPolicy';
import type { PianoSoundKind } from '../sound/pianoSound';
import { DEFAULT_RING_PATTERN, ringPatternSchema, type RingPattern } from '../errands/phoneRing';

/** Version of the stored settings; a change needs a migration step here. */
export const ADMIN_SETTINGS_SCHEMA_VERSION = 1;

/** The key the settings are stored under. Not under `pianor/`, so profile saves and their move never touch it. */
export const ADMIN_SETTINGS_KEY = 'pianor-admin/settings';

/** The shares of litKey's cost a key lit only after wrong presses pays (ft_Y_06 rule 3); half until a parent picks another. */
export const LATE_LIGHT_SHARES = [0.25, 0.5, 0.75, 1] as const;
export type LateLightShare = (typeof LATE_LIGHT_SHARES)[number];

/** The share the admin page's one cycling button goes to next. */
export function nextLateLightShare(share: LateLightShare): LateLightShare {
  return LATE_LIGHT_SHARES[(LATE_LIGHT_SHARES.indexOf(share) + 1) % LATE_LIGHT_SHARES.length]!;
}

export interface AdminSettings {
  /** The piano this computer plays: the full recordings, or the light ones that take about a fifth of the memory (ft_0_07.AC3). */
  pianoSound: PianoSoundKind;
  /** How much of the key light's cost a light after wrong presses pays (ft_Y_06.AC6). */
  lateLightShare: LateLightShare;
  /** The keyboard this computer plays (ft_Y_06 rule 8, d337): where it cannot light keys, no screen mentions lighting. */
  keyboard: KeyboardChoice;
  /** How the room's telephone rings for a new errand (ft_Y_17.AC18), set by a power user on the errand manager. */
  phoneRing: RingPattern;
}

/** The settings a fresh device uses. */
export const DEFAULT_ADMIN_SETTINGS: AdminSettings = { pianoSound: 'full', lateLightShare: 0.5, keyboard: 'ez-220', phoneRing: DEFAULT_RING_PATTERN };

/**
 * The stored JSON. A missing field takes its default, so a record written before a field existed reads as before and needs
 * no new schema version (`pianoSound`, then its `keyboard` value, then `phoneRing`). A field no longer kept (the note-length switch, d093) is
 * dropped when read.
 */
const storedSettings = z.object({
  schemaVersion: z.literal(ADMIN_SETTINGS_SCHEMA_VERSION),
  pianoSound: z.enum(['full', 'light', 'keyboard']).optional(),
  lateLightShare: z.union([z.literal(0.25), z.literal(0.5), z.literal(0.75), z.literal(1)]).optional(),
  keyboard: z.enum(['ez-220', 'acoustic']).optional(),
  // a wrong ring alone falls back to its default, keeping the other settings
  phoneRing: ringPatternSchema.optional().catch(DEFAULT_RING_PATTERN),
});

/** The settings as stored (JSON). */
export function serializeAdminSettings(settings: AdminSettings): string {
  return JSON.stringify({ schemaVersion: ADMIN_SETTINGS_SCHEMA_VERSION, pianoSound: settings.pianoSound, lateLightShare: settings.lateLightShare, keyboard: settings.keyboard, phoneRing: settings.phoneRing });
}

/**
 * Reads the stored settings. Null, invalid JSON, a wrong shape or another schema version give a copy of the defaults;
 * this never throws.
 */
export function parseAdminSettings(raw: string | null): AdminSettings {
  if (raw === null) return { ...DEFAULT_ADMIN_SETTINGS };
  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch {
    return { ...DEFAULT_ADMIN_SETTINGS };
  }
  const parsed = storedSettings.safeParse(value);
  if (!parsed.success) return { ...DEFAULT_ADMIN_SETTINGS };
  return {
    pianoSound: parsed.data.pianoSound ?? DEFAULT_ADMIN_SETTINGS.pianoSound,
    lateLightShare: parsed.data.lateLightShare ?? DEFAULT_ADMIN_SETTINGS.lateLightShare,
    keyboard: parsed.data.keyboard ?? DEFAULT_ADMIN_SETTINGS.keyboard,
    phoneRing: parsed.data.phoneRing ?? DEFAULT_ADMIN_SETTINGS.phoneRing,
  };
}
