// Covers ft_0_07.AC2.
import { describe, expect, it } from 'vitest';
import { FakeContext } from '../../../tests/helpers/fakeAudio';
import { MIDI_LATENCY } from '../../core/transport/latency';
import { KEY_DELIVERY_MS } from './KeysArrived';
import { AudioSongClock } from './SongClock';

describe('AudioSongClock', () => {
  it('core_01.AC15 the moment the keys have come up to is on the clock the keys carry, not the one that runs ahead of the sound', () => {
    const ctx = new FakeContext();
    // the sound is 40 ms behind the context: `nowMs` is 10000, a key pressed now carries 9960
    ctx.currentTime = 10;
    ctx.outputTimestamp = { contextTime: 9.96, performanceTime: 5000 };
    let dom = 4900;
    const waiting: (() => void)[] = [];
    const clock = new AudioSongClock(ctx, () => dom, (run) => waiting.push(run));
    clock.keysUntilMs();
    dom = 5000;
    waiting.splice(0).forEach((run) => run());
    expect(clock.fromDomTime(dom)).toBe(9960);
    expect(clock.keysUntilMs()).toBe(9860 - KEY_DELIVERY_MS); // the picture 100 ms ago, whose waiting keys have come through
    MIDI_LATENCY.lateMs = 80; // taken off every key of a real keyboard, so its keys come up to 80 ms less
    expect(clock.keysUntilMs()).toBe(9780 - KEY_DELIVERY_MS);
    MIDI_LATENCY.lateMs = 0;
  });

  it('ft_Y_25.AC4 while a microphone listens the keys have come up to where it has heard, but one gone silent holds nothing for long', () => {
    const ctx = new FakeContext();
    ctx.currentTime = 10;
    const clock = new AudioSongClock(ctx, () => 5000);
    const pressed = clock.keysUntilMs();
    let heard: number | null = pressed - 250;
    clock.heardUntilMs = () => heard;
    expect(clock.keysUntilMs()).toBe(pressed - 250);
    heard = pressed + 100;
    expect(clock.keysUntilMs()).toBe(pressed);
    heard = pressed - 60_000;
    expect(clock.keysUntilMs()).toBe(pressed - 900);
    heard = null;
    expect(clock.keysUntilMs()).toBe(pressed);
  });

  it('ft_0_07.AC7 toDomTime is the moment a song time is heard: a key pressed then carries that song time', () => {
    const ctx = new FakeContext();
    ctx.currentTime = 10;
    ctx.outputTimestamp = { contextTime: 9.96, performanceTime: 5000 };
    const clock = new AudioSongClock(ctx, () => 5000);
    expect(clock.toDomTime(10_100)).toBeCloseTo(5140);
    expect(clock.fromDomTime(clock.toDomTime(10_100))).toBeCloseTo(10_100);
  });

  it('is the audio clock in milliseconds while the context is running', () => {
    const ctx = new FakeContext();
    const clock = new AudioSongClock(ctx, () => 99999);
    ctx.currentTime = 2.5;
    expect(clock.nowMs()).toBe(2500);
  });

  it('maps DOM timestamps onto the audio clock using the context output timestamp', () => {
    const ctx = new FakeContext();
    ctx.currentTime = 10;
    ctx.outputTimestamp = { contextTime: 9.9, performanceTime: 5000 };
    const clock = new AudioSongClock(ctx);
    // a key pressed 30 ms after the reference point is 30 ms after contextTime 9.9
    expect(clock.fromDomTime(5030)).toBeCloseTo(9930, 6);
    // and an earlier one maps earlier
    expect(clock.fromDomTime(4990)).toBeCloseTo(9890, 6);
  });

  it('keeps differences between DOM timestamps exactly (so rhythm is measured correctly)', () => {
    const ctx = new FakeContext();
    ctx.outputTimestamp = { contextTime: 3, performanceTime: 1000 };
    const clock = new AudioSongClock(ctx);
    expect(clock.fromDomTime(1500) - clock.fromDomTime(1200)).toBeCloseTo(300, 9);
  });

  it('falls back to the DOM clock before audio runs, and when there is no output timestamp', () => {
    let dom = 1000;
    const ctx = new FakeContext();
    ctx.state = 'suspended';
    const clock = new AudioSongClock(ctx, () => dom);
    dom = 1250;
    expect(clock.nowMs()).toBe(250);
    expect(clock.fromDomTime(1200)).toBe(200);

    ctx.state = 'running';
    ctx.currentTime = 5;
    ctx.outputTimestamp = {};
    dom = 7000;
    expect(clock.nowMs()).toBe(5000);
    expect(clock.fromDomTime(6900)).toBe(4900);
  });

  it('ignores an empty output timestamp (performanceTime 0 means not ready yet)', () => {
    const ctx = new FakeContext();
    ctx.currentTime = 1;
    ctx.outputTimestamp = { contextTime: 0, performanceTime: 0 };
    const clock = new AudioSongClock(ctx, () => 500);
    expect(clock.fromDomTime(450)).toBe(950);
  });
});
