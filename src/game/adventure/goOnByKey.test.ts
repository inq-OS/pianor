import { describe, expect, it, vi } from 'vitest';
import { goesOnBy, goOnByKey, KEY_GOES_ON_MS, type PlayedOver } from './goOnByKey';

/** A scene on a clock of its own; `key` a key pressed after `ms` more. */
function scene(view: () => PlayedOver | null) {
  let watch = (): void => undefined, hear: (event: object) => void = () => undefined;
  const time = { now: 0 };
  goOnByKey({
    time, scene: { isActive: () => true }, events: { on: (_: string, then: () => void) => { watch = then; }, once: () => undefined, off: () => undefined },
    registry: { get: () => ({ keyboard: { onNote: (then: (event: object) => void) => { hear = then; return () => undefined; } } }) },
  } as never, view);
  watch();
  const at = 5000; // the keys' own clock is not the scene's
  return {
    pass: (ms: number) => { time.now += ms; watch(); },
    key: () => { hear({ kind: 'on', velocity: 70, timeMs: at + time.now }); },
    /** Keys pressed `apart` ms from each other, all heard in the frame the scene is in. */
    keysAt: (...ms: number[]) => { for (const timeMs of ms) hear({ kind: 'on', velocity: 70, timeMs }); },
  };
}

describe('any key of the piano goes on', () => {
  it('ft_1_90.AC12 a line goes on by a key once it has stood its while, not before', () => {
    const press = vi.fn(), s = scene(() => ({ atEnd: true, press }));
    s.pass(KEY_GOES_ON_MS / 2);
    s.key();
    expect(press).not.toHaveBeenCalled();
    s.pass(KEY_GOES_ON_MS);
    s.key();
    expect(press).toHaveBeenCalledOnce();
  });

  it('ft_0_10.AC7 keys played on without a pause close nothing, however slow the screen draws', () => {
    const press = vi.fn(), s = scene(() => ({ atEnd: true, press }));
    // a frame every 600 ms, a key every 250 ms
    s.keysAt(0, 250);
    for (let at = 500; at < 4000; at += 500) { s.pass(600); s.keysAt(at, at + 250); }
    expect(press).not.toHaveBeenCalled();
    s.keysAt(4600);
    expect(press).toHaveBeenCalledOnce();
  });

  it('ft_1_90.AC18 a page of the spotlight turned by the mouse stands its while as well', () => {
    let page = '0/0';
    const press = vi.fn(), s = scene(() => ({ atEnd: true, standing: page, press }));
    s.pass(2 * KEY_GOES_ON_MS);
    page = '0/1';
    s.pass(16);
    s.key();
    expect(press).not.toHaveBeenCalled();
    s.pass(KEY_GOES_ON_MS);
    s.key();
    expect(press).toHaveBeenCalledOnce();
  });

  it('ft_Y_13.AC7 Space and Enter go on at the end alone, once however long they are held', () => {
    const press = vi.fn(), byKey = vi.fn(), key = (k: string, repeat = false) => ({ key: k, repeat }) as KeyboardEvent;
    expect(goesOnBy(key(' '), null)).toBe(false);
    expect(goesOnBy(key(' '), { atEnd: false, press })).toBe(false);
    expect(goesOnBy(key('a'), { atEnd: true, press })).toBe(false);
    expect(goesOnBy(key(' '), { atEnd: true, press })).toBe(true);
    expect(goesOnBy(key(' ', true), { atEnd: true, press })).toBe(true);
    expect(press).toHaveBeenCalledOnce();
    // a lost exchange begins again by a key
    expect(goesOnBy(key('Enter'), { atEnd: true, press, byKey })).toBe(true);
    expect([press.mock.calls.length, byKey.mock.calls.length]).toEqual([1, 1]);
  });
});
