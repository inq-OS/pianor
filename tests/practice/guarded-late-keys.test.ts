// Covers ft_1_15.AC1 and core_01.AC15: a bash whose keys wait behind a slow picture is still told from playing.
import { describe, expect, it } from 'vitest';
import type { NoteEvent } from '../../src/core/judge';
import { GuardedKeyboard } from '../../src/game/practice/GuardedKeyboard';
import { KeysArrived } from '../../src/io/audio/KeysArrived';

/** Eleven keys 10 ms apart, the page busy with a picture from the sixth on; the keys that reached the judge, and the bashes. */
function bash(told: 'picture' | 'arrival') {
  let press!: (event: NoteEvent) => void;
  let bashes = 0;
  const guarded = new GuardedKeyboard({
    id: 'test', getStatus: () => ({ state: 'disconnected', name: null }), onStatus: () => () => undefined, dispose: () => undefined,
    onNote: (listener) => {
      press = listener;
      return () => undefined;
    },
  }, { passHeld: 2 }, () => bashes++);
  const judged: number[] = [];
  guarded.onNote((e) => judged.push(e.midi));
  const at = { ms: 990 };
  const marks: (() => void)[] = [];
  const arrived = new KeysArrived(() => at.ms, (run) => marks.push(run));
  const picture = (ms: number) => {
    at.ms = ms;
    const until = arrived.untilDomMs();
    guarded.release(told === 'picture' ? ms : until);
  };
  const keys = Array.from({ length: 11 }, (_, i): NoteEvent => ({ kind: 'on', midi: 60 + i, velocity: 80, timeMs: 1000 + i * 10, source: 'test' }));
  picture(990);
  marks.splice(0).forEach((run) => run());
  keys.slice(0, 6).forEach(press);
  picture(1300); // the page was busy: five keys still wait, and the picture comes first
  keys.slice(6).forEach(press);
  marks.splice(0).forEach((run) => run());
  picture(1600);
  return { judged, bashes };
}

describe('the key-bash guard behind a slow picture', () => {
  it('ft_1_15.AC1 no key held back reaches the judge while the rest of the bash still waits', () => {
    expect(bash('arrival')).toEqual({ judged: [60, 61], bashes: 1 });
    expect(bash('picture').judged).toHaveLength(6); // told the picture's time, as before, six keys are judged
  });
});
