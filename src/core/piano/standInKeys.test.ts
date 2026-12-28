import { afterEach, describe, expect, it } from 'vitest';
import type { NoteEvent } from '../judge/types';
import { PIANO_KEYS } from './standIn';
import { StandInKeys } from './standInKeys';

const key = (midi: number, timeMs = 0, kind: 'on' | 'off' = 'on'): NoteEvent => ({ kind, midi, velocity: kind === 'on' ? 70 : 0, timeMs, source: 'midi' });
const heard = (keys: StandInKeys, event: NoteEvent) => keys.heard(event).map((e) => e.midi);

/** 25 keys, C3 to C5. */
const SHORT = { low: 48, high: 72 };

describe('ft_1_89.AC12 a short piano gives a screen the notes it asks as written', () => {
  afterEach(() => { PIANO_KEYS.now = null; });

  it('the key that stands in for the note awaited is that note, its release too; every other key is itself', () => {
    PIANO_KEYS.now = SHORT;
    const keys = new StandInKeys();
    keys.awaits({ keys: [79], id: 1 });
    expect(heard(keys, key(67))).toEqual([79]);
    keys.awaits({ keys: [60], id: 2 });
    expect(heard(keys, key(67, 300, 'off'))).toEqual([79]);
    expect(heard(keys, key(60, 400))).toEqual([60]);
    expect(heard(keys, key(67, 800))).toEqual([67]);
  });

  it('one press gives every note of a chord on that key', () => {
    PIANO_KEYS.now = SHORT;
    const keys = new StandInKeys();
    keys.awaits({ keys: [36, 48, 52], id: 1 });
    expect(heard(keys, key(48))).toEqual([36, 48]);
    expect(heard(keys, key(48, 200, 'off'))).toEqual([36, 48]);
  });

  it('where any of several is right the key is one of them, itself before another', () => {
    PIANO_KEYS.now = SHORT;
    const keys = new StandInKeys();
    keys.awaits({ keys: [79], others: [74, 76, 64], id: 1 });
    expect(heard(keys, key(62))).toEqual([74]);
    expect(heard(keys, key(64, 500))).toEqual([64]);
    expect(heard(keys, key(67, 900))).toEqual([79]);
  });

  it('a press the piano sent twice stays the note it was, though the next note is asked by then', () => {
    PIANO_KEYS.now = SHORT;
    const keys = new StandInKeys();
    keys.awaits({ keys: [79], id: 1 });
    keys.heard(key(67));
    keys.awaits({ keys: [67], id: 2, gapMs: 500 });
    expect(heard(keys, key(67, 20))).toEqual([79]);
    expect(heard(keys, key(67, 500))).toEqual([67]);
  });

  it('a piano not set up, one with the key, and a screen that awaits nothing change nothing', () => {
    const keys = new StandInKeys();
    keys.awaits({ keys: [79], id: 1 });
    expect(heard(keys, key(67))).toEqual([67]);
    PIANO_KEYS.now = { low: 21, high: 108 };
    expect(heard(keys, key(67, 500))).toEqual([67]);
    PIANO_KEYS.now = SHORT;
    keys.awaits(null);
    expect(heard(keys, key(67, 900))).toEqual([67]);
  });
});
