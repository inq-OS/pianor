import { describe, expect, it } from 'vitest';
import { keepRoom, QUIET_ROOM, roomLeft, type RoomShown } from './roomShown';

const LIVELY: RoomShown = { windowOpen: true, errands: { busy: true, door: { kind: 'kiur' }, ringing: false }, teacher: true, call: true };

describe('the room as the player left it', () => {
  it('ft_1_62.AC10 is kept for the player who saw it, and is never shown to another', () => {
    expect(roomLeft('a')).toEqual(QUIET_ROOM);
    keepRoom('a', LIVELY);
    expect(roomLeft('a')).toEqual(LIVELY);
    expect(roomLeft('b')).toEqual(QUIET_ROOM);
    keepRoom('b', QUIET_ROOM);
    expect(roomLeft('a')).toEqual(QUIET_ROOM);
  });
});
