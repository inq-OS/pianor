import { afterEach, describe, expect, it, vi } from 'vitest';
import { AUTOPLAY_SOURCE, type NoteEvent } from '../core/judge/types';
import { PIANO_KEYS } from '../core/piano/standIn';
import { Emitter } from './emitter';
import type { KeyboardInput } from './keyboard';
import type { KeyWatch } from './KeyGate';
import { bothKeyLights, MidiKeyLights } from './midi/MidiKeyLights';
import { StandInKeyboard } from './StandInKeyboard';

const press = (midi: number, source = 'midi', timeMs = 0): NoteEvent => ({ kind: 'on', midi, velocity: 70, timeMs, source });

describe('ft_1_89.AC12 the keyboard as the screens hear it on a short piano', () => {
  afterEach(() => { PIANO_KEYS.now = null; });

  it('every listener hears the note awaited for its stand-in key; the auto-player and the keyboard under it are untouched', () => {
    PIANO_KEYS.now = { low: 48, high: 72 };
    const notes = new Emitter<NoteEvent>(), raw: number[] = [];
    const source: KeyboardInput & KeyWatch = { id: 'x', getStatus: () => ({ state: 'connected', name: 'x' }), onNote: (l) => notes.on(l), onStatus: () => () => undefined, dispose: () => undefined, onEveryKey: () => () => undefined, shut: () => undefined };
    source.onNote((e) => raw.push(e.midi));
    const played = new StandInKeyboard(source), first: number[] = [], second: number[] = [];
    played.onNote((e) => first.push(e.midi));
    played.onNote((e) => second.push(e.midi));
    played.awaits({ keys: [79], id: 1 });
    notes.emit(press(67));
    notes.emit(press(67, AUTOPLAY_SOURCE, 900));
    expect(first).toEqual([79, 67]);
    expect(second).toEqual(first);
    expect(raw).toEqual([67, 67]);
    played.dispose();
    notes.emit(press(67, 'midi', 2000));
    expect(first).toHaveLength(2);
  });

  it('the real key lights go to the stand-in, once for two notes on it; the picture keeps the notes', () => {
    PIANO_KEYS.now = { low: 48, high: 72 };
    const screen = { supported: true, setLitKeys: vi.fn() }, device = new MidiKeyLights();
    const onDevice = vi.spyOn(device, 'setLitKeys');
    bothKeyLights(screen, device).setLitKeys([79, 67]);
    expect(screen.setLitKeys).toHaveBeenCalledWith([79, 67]);
    expect(onDevice).toHaveBeenCalledWith([67]);
  });
});
