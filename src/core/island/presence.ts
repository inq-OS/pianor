/**
 * `Presence` (ft_1_25, ft_1_24, ft_1_27; contract A.9): who is where today, from one pure function that gives
 * the same answer for the same day. Only the types are here.
 */
import type { CharacterDef } from '../character/character';
import type { CharacterId, DayString, PlaceId, SceneId, StringKey } from '../contracts';
import type { Curriculum } from '../curriculum/curriculum';
import type { PieceStatus } from '../curriculum/play';
import type { FireBook, FireHere } from './fireEvening';
import type { Outing } from './habits';
import type { Haunt } from './haunts';
import type { Jam, JamHere } from './jams';
import type { WorldState } from './worldState';

export interface PresenceInput {
  readonly day: DayString;
  /** Total, from the practice log. */
  readonly practiceMinutes: number;
  readonly practiceMinutesToday: number;
  readonly characters: readonly CharacterDef[];
  /** The scenes open to this player (ft_1_19): a character is only ever in one of them; absent, all of a character's own. */
  readonly openScenes?: readonly Haunt[] | undefined;
  /** What the student's walk out is settled by (ft_1_25.AC8, AC9); absent, a plain day's first. */
  readonly outing?: Outing | undefined;
  readonly world: WorldState;
  readonly curriculum: Curriculum;
  /** A.11, for the teacher's schedule and Kiur. */
  readonly statuses: readonly PieceStatus[];
  /** Who plays and what, for an evening by the fire (ft_1_82 rule 22); absent, there is none. */
  readonly fireBook?: FireBook | undefined;
  /** Who an evening in a style calls to its scene to play with the traveler (ft_1_82 rule 24); absent, nobody. */
  readonly partner?: { readonly id: CharacterId; readonly scene: SceneId } | undefined;
  /** Who meets where to play (ft_1_82 rule 27); absent, nobody. */
  readonly jams?: readonly Jam[] | undefined;
  /** Who plays that evening, or alone in a storm: one of those out, wherever its own draw would have it; absent, nobody. */
  readonly alone?: CharacterId | undefined;
}

export type Whereabouts =
  | { readonly at: 'scene'; readonly scene: SceneId; readonly place: PlaceId }
  /** World-model path ids, walked in order. */
  | { readonly at: 'map'; readonly path: readonly string[] }
  | { readonly at: 'away' };

export interface Presence {
  readonly day: DayString;
  readonly characters: Readonly<Record<CharacterId, { readonly where: Whereabouts; readonly phase: 'arriving' | 'present' | 'leaving' }>>;
  /** 0 far out to 1 landed, from the nearest deadline. */
  readonly teacherBoat: { readonly progress: number } | null;
  /** The evening by the fire, when there is one. */
  readonly fire: FireHere | null;
  /** The jams, the fullest first. */
  readonly jams: readonly JamHere[];
  /** Whether only that evening in a style brings its partner. */
  readonly partnerGuest: boolean;
  /** Whether only the music brings the one who plays alone, or with the partner: it is not out by itself. */
  readonly aloneGuest: boolean;
  /** Kiur's hints. */
  readonly headsUps: readonly { readonly character: CharacterId; readonly line: StringKey; readonly scene?: SceneId }[];
}
