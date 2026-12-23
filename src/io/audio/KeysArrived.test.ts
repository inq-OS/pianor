// Covers core_01.AC15.
import { describe, expect, it } from 'vitest';
import { KEY_DELIVERY_MS, KeysArrived } from './KeysArrived';

/** A page: what waits runs when the page is free, in order. */
function page(startMs = 1000) {
  const waiting: (() => void)[] = [];
  const at = { ms: startMs };
  const arrived = new KeysArrived(() => at.ms, (run) => waiting.push(run));
  return { at, waiting, arrived, free: () => waiting.splice(0).forEach((run) => run()) };
}

describe('KeysArrived', () => {
  it('core_01.AC15 on a fast machine lags only by one picture and the time a message takes', () => {
    const { at, arrived, free } = page();
    for (let i = 0; i < 20; i++) {
      at.ms += 16;
      const until = arrived.untilDomMs();
      free();
      if (i > 5) expect(at.ms - until).toBe(16 + KEY_DELIVERY_MS);
    }
  });

  it('core_01.AC15 after a long picture goes no further than the last one whose waiting messages have come through', () => {
    const { at, arrived, free } = page();
    at.ms = 2000;
    arrived.untilDomMs();
    free();
    at.ms = 2300; // the page was busy: whatever was pressed since 2000 still waits
    expect(arrived.untilDomMs()).toBe(2000 - KEY_DELIVERY_MS);
    at.ms = 2600; // and the browser drew once more before it let the messages in
    expect(arrived.untilDomMs()).toBe(2000 - KEY_DELIVERY_MS);
    free();
    at.ms = 2900;
    expect(arrived.untilDomMs()).toBe(2300 - KEY_DELIVERY_MS);
  });

  it('has one mark in the queue at a time', () => {
    const { at, arrived, waiting } = page();
    for (let i = 0; i < 5; i++) {
      at.ms += 300;
      arrived.untilDomMs();
    }
    expect(waiting).toHaveLength(1);
  });
});
