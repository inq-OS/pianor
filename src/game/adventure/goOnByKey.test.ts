import { describe, expect, it, vi } from 'vitest';
import { goOnByKey, KEY_GOES_ON_MS, type PlayedOver } from './goOnByKey';

/** A scene on a clock of its own; `key` a key pressed after `ms` more. */
function scene(view: () => PlayedOver | null) {
  let watch = (): void => undefined, hear: (event: object) => void = () => undefined;
  const time = { now: 0 };
  goOnByKey({
    time, scene: { isActive: () => true }, events: { on: (_: string, then: () => void) => { watch = then; }, once: () => undefined, off: () => undefined },
    registry: { get: () => ({ keyboard: { onNote: (then: (event: object) => void) => { hear = then; return () => undefined; } } }) },
  } as never, view);
  watch();
  return {
    pass: (ms: number) => { time.now += ms; watch(); },
    key: () => { hear({ kind: 'on', velocity: 70 }); },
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
});
