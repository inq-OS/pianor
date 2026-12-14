/**
 * The young player (ft_1_61): a player the teacher marks young, for a child who plays for the joy of it before reading the
 * staff is trained. Kept as the optional field `young` of the player's curriculum document (d069.3: absent, not young), so
 * the teacher sets each child apart. Slice 1: the key light comes after a wait (ft_Y_06 rule 12) and a young player's
 * teaching runs offer it; the colour notes come in later slices. Pure: the screens read it.
 */
import type { KeyLightSettings } from '../judge/keyLightHint';
import type { TeacherKeyLights } from '../lighting/keyLightPolicy';

export interface YoungPlayer {
  /** Seconds the awaited note waits before its key lights (ft_Y_06 rule 12), one of `LIGHT_AFTER_SECONDS`. */
  readonly lightAfterS: number;
  /** The wait grows as the student beats the light (rule 4); `false` keeps it at `lightAfterS`. Absent: on. */
  readonly grows?: false;
  /** A ring by the awaited note fills while the light waits (rule 6); `false` shows none. Absent: on. */
  readonly ring?: false;
  /** The lamps on the score screen and the keepsake when the light goes off (rule 6); `false` shows neither. Absent: on. */
  readonly prizes?: false;
}

/** The young player's helps the teacher switches on or off (ft_1_61: every help is hers to set). */
export type YoungSwitch = 'grows' | 'ring' | 'prizes';
export const YOUNG_SWITCHES: readonly YoungSwitch[] = ['grows', 'ring', 'prizes'];

/** Whether a help is on for this young player (absent reads as on). */
export const youngHelpOn = (young: YoungPlayer, help: YoungSwitch): boolean => young[help] !== false;

/** AX-3 provisional: the wait the request named (5 s); the teacher steps it on her page. TODO(R2) in ft_1_61. */
export const YOUNG_DEFAULTS: YoungPlayer = { lightAfterS: 5 };

/** The waits the teacher's page steps through, in seconds. */
export const LIGHT_AFTER_SECONDS: readonly number[] = [3, 5, 8, 10, 15];

/** The next wait on the teacher's page: the next longer choice, round to the shortest after the longest (or from a value not listed). */
export function nextLightAfter(now: number): number {
  const at = LIGHT_AFTER_SECONDS.indexOf(now);
  return LIGHT_AFTER_SECONDS[at < 0 || at === LIGHT_AFTER_SECONDS.length - 1 ? 0 : at + 1]!;
}

/**
 * The light settings a run uses: the player's own; for a young player the young wait alone, as wrong presses never bring
 * the light sooner (ft_1_61 rule 2: pressing wrong keys is no shortcut to it, AX-1); `waitS` the wait as it grew (rule 4,
 * `lightWaitSeconds`), never once the light is off.
 */
export function lightSettingsFor(own: KeyLightSettings, young: YoungPlayer | undefined, waitS?: number): KeyLightSettings {
  return young === undefined ? own : { enabled: own.enabled, afterWrong: Number.POSITIVE_INFINITY, afterSeconds: waitS ?? young.lightAfterS };
}

/**
 * The teacher's key-light policy as a young player's teaching runs read it: offered (`allow`), with every other line of hers
 * (characters, level, pieces, sanctuary) still narrowing it, so a piece she denied stays dark (ft_1_61.AC2).
 */
export function youngLightPolicy(policy: TeacherKeyLights | undefined, young: YoungPlayer): TeacherKeyLights;
export function youngLightPolicy(policy: TeacherKeyLights | undefined, young: YoungPlayer | undefined): TeacherKeyLights | undefined;
export function youngLightPolicy(policy: TeacherKeyLights | undefined, young: YoungPlayer | undefined): TeacherKeyLights | undefined {
  return young === undefined ? policy : { ...policy, allow: true };
}
