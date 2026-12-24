import type { Hand } from '../contracts';
/**
 * The young player (ft_1_61): a player the teacher marks young, for a child who plays for the joy of it before reading the
 * staff is trained. Kept as the optional field `young` of the player's curriculum document (d069.3: absent, not young), so
 * the teacher sets each child apart. Slice 1: the key light comes after a wait (ft_Y_06 rule 12) and a young player's
 * teaching runs offer it; then the colour row and the colour staff. Pure: the screens read it.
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
  /** The stage the student plays at (rule 7): `row`, the colour row; `steps`, its songs on the big staff (rule 14); absent, the staff. */
  readonly stage?: YoungStage;
  /** The colour set (rule 7): `blind`, the colour-blind set with a shape for each colour; absent, the classroom rainbow. */
  readonly colours?: 'blind';
  /** The letter in each coloured note (rule 7); `false` shows none. Absent: on. */
  readonly letters?: false;
  /**
   * A note's bubble fills while its key is held (rule 8), the step after notes alone; `true` asks for it. Absent (or `false`):
   * off, the notes alone count and a right key fills its bubble at once (rule 11: notes first, lengths as a later step).
   */
  readonly holds?: boolean;
  /** How many colours a tune of the colour row may use (rule 9), one of `ROW_COLOURS`; absent, `ROW_COLOURS_DEFAULT`. */
  readonly rowColours?: number;
  /** The staff's notes are coloured bubbles (rule 10); `false` shows the plain staff. Absent: on. */
  readonly staffColours?: false;
  /** The staff's lines and spaces are tinted in their notes' colours (rule 10); `false` leaves them plain. Absent: on. */
  readonly tint?: false;
  /** Every line and space is tinted, not only those the piece writes a note on (rule 10). Absent: only those. */
  readonly tintAll?: true;
  /** A note played right at first try shines (rule 11); `false` shows no shine. Absent: on. */
  readonly shine?: false;
  /** A note played right at first try sounds a shimmer of three notes (rule 11); `false` plays none. Absent: on. */
  readonly shimmer?: false;
  /** Ticks, rings, crosses and the counts under the notes (rules 9 and 10), for a student who reads them; `true` shows them. Absent: off. */
  readonly marks?: true;
  /** Kiur stands on the awaited bubble of the colour row and hops on to the next (rule 9); `false` shows the arrow. Absent: on. */
  readonly kiur?: false;
  /** The game plays each phrase of a song first, and the whole song at its end (rule 12); `false` leaves every phrase to the student. Absent: on. */
  readonly hear?: false;
  /** Each note of the songs and of the colour staff drags a stripe of its colour as long as it lasts (rule 16); `true` shows them. Absent: off, as lengths come after the notes. */
  readonly stripes?: true;
  /** A phrase played right and in time earns a star (rule 16); `false` judges no time. Absent: on. */
  readonly steady?: false;
  /** The hand the songs are for (rule 18): the left plays them an octave lower. Absent: the right. */
  readonly hand?: 'left';
  /** Some notes of the songs come with a second one under them, both played at once (rule 19); `true` adds them. Absent: off, a step after single notes. */
  readonly pairs?: true;
  /** Each note of the colour staff loses its colours, one help at a time, as it is learned (rule 17); `false` keeps them all. Absent: on. */
  readonly fades?: false;
}

/** The hand the row and the big staff ask for now (rule 18). */
export const songHand = (young: YoungPlayer | undefined): Hand => young?.hand ?? 'right';

/** The stages a young player can start at, a ladder (rules 7 and 14): the row, its songs on the big staff, the colour staff of the pieces. */
export type YoungStage = 'row' | 'steps' | 'staff';
export const YOUNG_STAGES: readonly YoungStage[] = ['row', 'steps', 'staff'];
/** Whether the student plays the shelf's songs behind the room's piano, on the row or on the big staff. */
export const playsSongs = (young: YoungPlayer | undefined): boolean => young?.stage === 'row' || young?.stage === 'steps';
/** Whether the shelf's songs stand on the big staff for this student, and keep its marks (rule 14); for every other they are the row's. */
export const songsOnStaff = (young: YoungPlayer | undefined): boolean => young?.stage === 'steps';
export const youngStage = (young: YoungPlayer): YoungStage => young.stage ?? 'staff';

/** The young player's helps the teacher switches on or off (ft_1_61: every help is hers to set). */
export type YoungSwitch = 'grows' | 'ring' | 'prizes' | 'letters' | 'holds' | 'staffColours' | 'shine' | 'shimmer' | 'marks' | 'kiur' | 'hear' | 'stripes' | 'steady' | 'fades' | 'pairs';
/** The switches of the key light's wait (only where the device lights keys) and of the coloured notes. */
export const YOUNG_SWITCHES: readonly YoungSwitch[] = ['grows', 'ring', 'prizes'];
export const COLOUR_SWITCHES: readonly YoungSwitch[] = ['staffColours', 'letters', 'shine', 'shimmer', 'marks', 'stripes', 'fades', 'holds', 'steady', 'kiur', 'hear', 'pairs'];
/**
 * The helps that start off and are switched on as a step later (`true` in the save; absent or `false`, off): a note's length,
 * seen (its stripe) or held, and a second note with it come after the notes alone (rules 11 and 19), and the ticks and counts are for a student who reads them.
 */
export const OFF_TO_START: readonly YoungSwitch[] = ['holds', 'marks', 'stripes', 'pairs'];

/** The tint of the staff's lines and spaces (rule 10): those the piece uses, every one, or none (`false`). */
export type StaffTint = 'used' | 'all' | false;
export const STAFF_TINTS: readonly StaffTint[] = ['used', 'all', false];
export const staffTintOf = (young: YoungPlayer): StaffTint => (young.tint === false ? false : young.tintAll ? 'all' : 'used');

/** `AX-3 provisional:` the colours a tune of the colour row may use: two or three for the youngest (the plan), up to all seven. */
export const ROW_COLOURS: readonly number[] = [2, 3, 4, 5, 6, 7];
export const ROW_COLOURS_DEFAULT = 3;
export const rowColoursOf = (young: YoungPlayer | undefined): number => young?.rowColours ?? ROW_COLOURS_DEFAULT;

/** Whether a help is on for this young player (absent reads as on, except the helps that start off, `OFF_TO_START`). */
export const youngHelpOn = (young: YoungPlayer, help: YoungSwitch): boolean => (OFF_TO_START.includes(help) ? young[help] === true : young[help] !== false);

/** How the student plays the shelf's songs now: on the big staff or the row, the hand, with two notes at once. */
export interface SongWay { readonly onStaff: boolean; readonly hand: Hand; readonly pairs: boolean }
export const songWay = (young: YoungPlayer | undefined): SongWay => ({ onStaff: songsOnStaff(young), hand: songHand(young), pairs: young !== undefined && youngHelpOn(young, 'pairs') });

/** AX-3 provisional: the wait the request named (5 s); the teacher steps it on her page. */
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
