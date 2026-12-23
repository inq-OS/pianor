import type { Carrier } from '../../core/errands/errands';

/** What the errands from home put into the room (ft_Y_17): the desk at work, who waits in the doorway, the telephone's bells. */
export interface RoomErrands {
  readonly busy: boolean;
  readonly door: Carrier | null;
  readonly ringing: boolean;
}

/** What shows in the room besides the hour and the level: everything a scene has to read before it can draw it. */
export interface RoomShown {
  /** A character stands in a scene (ft_1_66): the lighthouse window is open and Kiur sits on its sill. */
  readonly windowOpen: boolean;
  readonly errands: RoomErrands;
  /** The teacher stands in the doorway (ft_1_27.AC2), before anyone else who waits there. */
  readonly teacher: boolean;
  /** The telephone rings with the teacher's call (ft_1_34). */
  readonly call: boolean;
}

/** The room before anything is read: the window shut, Kiur asleep, nobody at the door. */
export const QUIET_ROOM: RoomShown = { windowOpen: false, errands: { busy: false, door: null, ringing: false }, teacher: false, call: false };

let last: { player: string; shown: RoomShown } | null = null;

/** Keeps the room as `player` sees it now, for the screens that show it next (the piece's map over it, the room opened again). */
export function keepRoom(player: string, shown: RoomShown): void {
  last = { player, shown };
}

/** The room as `player` last saw it in this run of the game; the quiet room for a player who has not been in it. */
export function roomLeft(player: string): RoomShown {
  return last?.player === player ? last.shown : QUIET_ROOM;
}
