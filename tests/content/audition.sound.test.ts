// Covers ft_1_82.AC11 (a character heard by the dials being turned: a new one cuts the one before, a late one never sounds).
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import tunesJson from '../../content/music/tunes.json';
import { FakeContext } from '../helpers/fakeAudio';
import { AUDITION } from '../../src/core/sound/audition';
import { mulberry32 } from '../../src/core/random';
import { tunesFileSchema } from '../../src/core/sound/music';
import { SCENE_VOICES, shippedDials, shippedHum } from '../../src/game/humming';
import { Audition } from '../../src/io/audio/music/Audition';

const dials = shippedDials('fisherman')!;

function setup() {
  const context = new FakeContext();
  const audition = new Audition(context as unknown as BaseAudioContext, {
    tune: tunesFileSchema.parse(tunesJson).tunes.find((t) => t.id === AUDITION.tune), voices: SCENE_VOICES, hum: shippedHum(), rng: mulberry32(3),
    piano: () => Promise.resolve(new Map()), voiceSample: () => Promise.resolve(new ArrayBuffer(16)),
  });
  return { context, audition };
}

describe('hearing a character before its dials are saved', () => {
  beforeEach(() => { vi.useFakeTimers(); });
  afterEach(() => { vi.useRealTimers(); });

  it('ft_1_82.AC11 plays the character and says when it has rung out', async () => {
    const { context, audition } = setup();
    const ended = vi.fn();
    await audition.play('fisherman', dials, ended);
    expect(context.sources.length).toBeGreaterThan(5);
    vi.advanceTimersByTime(10_000);
    expect(ended).not.toHaveBeenCalled();
    vi.advanceTimersByTime(30_000);
    expect(ended).toHaveBeenCalledOnce();
  });

  it('ft_1_82.AC11 the next one cuts the one before, and one overtaken while it loads never sounds', async () => {
    const { context, audition } = setup();
    const first = vi.fn(), second = vi.fn();
    await audition.play('fisherman', dials, first);
    const before = [...context.sources];
    await Promise.all([audition.play('fisherman', { ...dials, pace: 0 }, first), audition.play('fisherman', { ...dials, pace: 1 }, second)]);
    // only the last one's notes are there: as many as it has alone
    const alone = setup();
    await alone.audition.play('fisherman', { ...dials, pace: 1 }, second);
    alone.audition.stop();
    expect(context.sources.length - before.length).toBe(alone.context.sources.length);
    for (const source of before) expect(source.stoppedAt).toBeLessThan(1);
    // the new one waits until the old is silent
    for (const source of context.sources.slice(before.length)) expect(source.startedAt).toBeGreaterThan(0.2);
    audition.stop();
    vi.advanceTimersByTime(60_000);
    expect(first).not.toHaveBeenCalled();
    expect(second).not.toHaveBeenCalled();
  });

  it('ft_1_82.AC11 a character without music of its own ends at once', async () => {
    const { audition } = setup();
    const ended = vi.fn();
    await audition.play('nobody', dials, ended);
    expect(ended).toHaveBeenCalledOnce();
  });
});
