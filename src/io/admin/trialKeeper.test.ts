import { afterEach, describe, expect, it } from 'vitest';
import { DEFAULT_TEMPO_WINDOWS } from '../../core/judge/timing';
import { TRIAL_RULES } from '../../core/system/trial';
import { applyTunables } from '../../core/system/tunables';
import { MemoryStore } from '../storage/MemoryStore';
import { createSystemConfigStore } from './systemConfigStore';
import { TrialKeeper, type ConfigChannel } from './trialKeeper';

afterEach(() => {
  applyTunables({});
});

/** Tabs on one fake clock, sharing one store and one channel. */
function tabs() {
  let clock = 1_000_000;
  const timers: { at: number; run: () => void; id: number }[] = [];
  let ids = 0;
  const listeners: (() => void)[] = [];
  const memory = new MemoryStore();
  const tab = (onAsk: (at: number | null) => void = () => undefined) => {
    const channel: ConfigChannel = { announce: () => listeners.forEach((l) => l()), listen: (l) => void listeners.push(l), close: () => undefined };
    return new TrialKeeper({
      store: createSystemConfigStore(memory, () => clock), channel, now: () => clock, onAsk,
      setTimer: (run, ms) => { const id = ++ids; timers.push({ at: clock + ms, run, id }); return id; },
      clearTimer: (id) => { const i = timers.findIndex((t) => t.id === id); if (i >= 0) timers.splice(i, 1); },
    });
  };
  const pass = async (ms: number) => {
    clock += ms;
    for (const t of timers.filter((x) => x.at <= clock)) {
      timers.splice(timers.indexOf(t), 1);
      t.run();
    }
    await new Promise((r) => setTimeout(r, 0));
  };
  return { tab, pass, memory };
}

const MIN = 60_000;
const tried = { values: { 'tempo.windows.perfectMs': 80 }, touch: {} };

describe('trying values before saving them (ft_1_62)', () => {
  it('ft_1_62.AC11 a tried value is live at once and in another tab of the game, but not saved', async () => {
    const { tab } = tabs();
    const game = tab();
    const page = tab();
    await game.start();
    await page.start();
    await page.tryConfig(tried);
    await new Promise((r) => setTimeout(r, 0));
    expect(DEFAULT_TEMPO_WINDOWS.perfectMs).toBe(80);
    expect(game.trial()?.config).toEqual(tried);
    expect(game.saved()).toEqual({ values: {}, touch: {} });
  });

  it('ft_1_62.AC11 asks after 15 minutes, and reverts by itself when nobody answers within 60 seconds', async () => {
    const { tab, pass } = tabs();
    const asked: (number | null)[] = [];
    const game = tab((at) => asked.push(at));
    await game.start();
    await game.tryConfig(tried);
    await pass(TRIAL_RULES.minutes * MIN - 1);
    expect(asked).toEqual([]);
    await pass(1);
    expect(asked.at(-1)).toBeGreaterThan(0);
    expect(DEFAULT_TEMPO_WINDOWS.perfectMs).toBe(80);
    await pass(TRIAL_RULES.answerSeconds * 1000);
    expect(asked.at(-1)).toBeNull();
    expect(game.trial()).toBeNull();
    expect(DEFAULT_TEMPO_WINDOWS.perfectMs).toBe(60);
  });

  it('ft_1_62.AC11 another 15 minutes keeps it live, and save keeps it for good', async () => {
    const { tab, pass } = tabs();
    const game = tab();
    await game.start();
    await game.tryConfig(tried);
    await pass(TRIAL_RULES.minutes * MIN + 10_000);
    await game.answer('more');
    await pass(TRIAL_RULES.minutes * MIN - 1000);
    expect(game.trial()).not.toBeNull();
    await game.answer('save');
    expect(game.trial()).toBeNull();
    expect(game.saved()).toEqual(tried);
    expect(DEFAULT_TEMPO_WINDOWS.perfectMs).toBe(80);
  });

  it('ft_1_62.AC11 a trial left running when the game closed reverts when it starts after its time', async () => {
    const { tab, pass } = tabs();
    const first = tab();
    await first.start();
    await first.tryConfig(tried);
    first.stop();
    applyTunables({});
    await pass(TRIAL_RULES.minutes * MIN + TRIAL_RULES.answerSeconds * 1000 + 1);
    const again = tab();
    await again.start();
    expect(again.trial()).toBeNull();
    expect(DEFAULT_TEMPO_WINDOWS.perfectMs).toBe(60);
  });

  it('revert brings the saved values back', async () => {
    const { tab } = tabs();
    const game = tab();
    await game.start();
    await game.save({ values: { 'tempo.windows.perfectMs': 70 }, touch: {} });
    await game.tryConfig(tried);
    expect(DEFAULT_TEMPO_WINDOWS.perfectMs).toBe(80);
    await game.answer('revert');
    expect(DEFAULT_TEMPO_WINDOWS.perfectMs).toBe(70);
  });
});
