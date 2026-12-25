import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { NoteEvent } from '../core/judge/types';
import type { NavKeys } from '../core/navigation/pianoNavigation';
import { Emitter } from './emitter';
import { KeyGate } from './KeyGate';
import type { KeyboardInput } from './keyboard';

function setUp(plays = true, own?: NavKeys) {
  const keys = new Emitter<NoteEvent>(), heard: string[] = [];
  const source: KeyboardInput = { id: 'test', getStatus: () => ({ state: 'connected', name: 'test' }), onNote: (l) => keys.on(l), onStatus: () => () => undefined, dispose: () => undefined };
  const gate = new KeyGate(source, () => ({ low: 36, high: 96, own }));
  gate.onNote((e) => heard.push(`${e.kind} ${e.midi}`));
  gate.onEveryKey(() => plays);
  const key = (kind: 'on' | 'off', midi: number) => keys.emit({ kind, midi, velocity: kind === 'on' ? 70 : 0, timeMs: performance.now(), source: 'synthetic' });
  return { gate, heard, key };
}

describe('the keyboard as the screens hear it', () => {
  beforeEach(() => { vi.useFakeTimers({ now: 5000 }); });
  afterEach(() => { vi.useRealTimers(); });

  it('ft_1_90.AC10 while shut nothing goes through, nor the release of a key pressed meanwhile; a key down before gets its release', () => {
    const { gate, heard, key } = setUp();
    key('on', 60);
    gate.shut(true);
    key('off', 60);
    key('on', 64);
    gate.shut(false);
    key('off', 64);
    expect(heard).toEqual(['on 60', 'off 60']);
  });

  it('ft_1_90.AC10 an answered call never reaches the screen', () => {
    const { gate, heard, key } = setUp();
    key('on', 36);
    key('on', 38);
    key('off', 38);
    gate.shut(true);
    key('off', 36);
    gate.shut(false);
    vi.advanceTimersByTime(1000);
    expect(heard).toEqual([]);
  });

  it('ft_1_90.AC10 a second call after an answered one is held back as the first was', () => {
    const { gate, heard, key } = setUp();
    for (let i = 0; i < 2; i++) {
      key('on', 36);
      key('on', 38);
      key('off', 38);
      gate.shut(true);
      key('off', 36);
      gate.shut(false);
      vi.advanceTimersByTime(1000);
    }
    expect(heard).toEqual([]);
  });

  it('ft_1_90.AC10 a lone lowest key is heard a moment later, and at once where the piece asks for it or the screen does not play', () => {
    const { gate, heard, key } = setUp();
    key('on', 36);
    expect(heard).toEqual([]);
    vi.advanceTimersByTime(300);
    expect(heard).toEqual(['on 36']);
    key('off', 36);
    gate.setAsked([36]);
    key('on', 36);
    expect(heard.at(-1)).toBe('on 36');
    const free = setUp(false);
    free.key('on', 36);
    expect(free.heard).toEqual(['on 36']);
  });

  it('ft_1_90.AC10 the key that puts the notes away is not heard, the next one is', () => {
    const { gate, heard, key } = setUp();
    gate.shut(true);
    const stop = gate.onEveryKey((event) => { if (event.midi === 45) gate.shut(false); return true; });
    for (const midi of [43, 45, 47]) { key('on', midi); key('off', midi); }
    stop();
    expect(heard).toEqual(['on 47', 'off 47']);
  });

  it('ft_1_90.AC26 the calling keys of the player\'s own are held back, the standard ones are music, and so is one the piece asks for', () => {
    const { gate, heard, key } = setUp(true, { call: [37, 39] });
    key('on', 37);
    key('on', 39);
    expect(heard).toEqual([]);
    vi.advanceTimersByTime(5000);
    key('off', 37);
    key('off', 39);
    vi.advanceTimersByTime(1000);
    heard.length = 0;
    key('on', 36);
    key('off', 36);
    expect(heard).toEqual(['on 36', 'off 36']);
    vi.advanceTimersByTime(1000);
    gate.setAsked([39]);
    key('on', 39);
    expect(heard).toContain('on 39');
    // the watcher is told when the piece asks for the whole call, so it opens nothing
    const asked: boolean[] = [];
    gate.onEveryKey((_event, all) => { asked.push(all); return true; });
    key('off', 39);
    gate.setAsked([37, 39, 60]);
    key('on', 37);
    expect(asked).toEqual([false, true]);
  });
});
