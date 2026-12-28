// Covers ft_Y_25.AC1 and ft_Y_25.AC4 through the io layer: the listener's notes come out as key events from `microphone`.
import { describe, expect, it } from 'vitest';
import { chartSchema } from '../../../core/chart';
import { TempoMode } from '../../../core/judge/tempo';
import type { JudgeEvent, NoteEvent } from '../../../core/judge/types';
import { renderTones } from '../../../core/listen/testTones';
import { Transport } from '../../../core/transport';
import littleSteps from '../../../../tests/fixtures/charts/little-steps.v2.json';
import type { MicrophoneState } from '../../keyboard';
import { CLICK } from '../Metronome';
import { CaptureError, MicrophoneKeyboard, type OpenCapture } from './MicrophoneKeyboard';

const RATE = 48_000;
const CHUNK = 1024;
const chart = chartSchema.parse(littleSteps);
const FIRST = chart.notes.slice(0, 4).map((n) => n.midi);

/** A capture that plays `sound` into the listener in 1024-sample chunks as soon as it is opened. */
function playing(sound: Float32Array, stopped: { count: number } = { count: 0 }): OpenCapture {
  return (onSamples) => {
    queueMicrotask(() => {
      for (let i = 0; i < sound.length; i += 1024) onSamples(sound.subarray(i, i + 1024), 2000 + (i / RATE) * 1000);
    });
    return Promise.resolve({ label: 'Test mic', stop: () => { stopped.count++; } });
  };
}

const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

describe('the microphone as a keyboard (ft_Y_25)', () => {
  it('ft_Y_25.AC1 sends what it hears as key events from the microphone once it is on', async () => {
    const mic = new MicrophoneKeyboard({ open: playing(renderTones([{ midi: 65, at: 0.2 }], 0.8, RATE)), sampleRate: RATE });
    const events: NoteEvent[] = [];
    const states: MicrophoneState[] = [];
    mic.onNote((e) => events.push(e));
    mic.onState((s) => states.push(s));
    expect(mic.state()).toBe('off');
    mic.setAwaited([65]);
    mic.setOn(true);
    await settle();
    await settle();
    expect(states).toEqual(['starting', 'on']);
    expect(mic.getStatus()).toEqual({ state: 'connected', name: 'Test mic' });
    expect(events.filter((e) => e.kind === 'on').map((e) => [e.midi, e.source])).toEqual([[65, 'microphone']]);
    expect(Math.abs(events[0]!.timeMs - 2200)).toBeLessThan(15);
  });

  it('holds no microphone and sends nothing while off', async () => {
    const stopped = { count: 0 };
    const mic = new MicrophoneKeyboard({ open: playing(renderTones([], 0.2, RATE), stopped), sampleRate: RATE });
    mic.setOn(true);
    await settle();
    mic.setOn(false);
    expect(stopped.count).toBe(1);
    expect(mic.state()).toBe('off');
    expect(mic.getStatus().state).toBe('disconnected');
  });

  it('closes a microphone that opens after it was turned off again', async () => {
    const stopped = { count: 0 };
    const mic = new MicrophoneKeyboard({ open: playing(new Float32Array(0), stopped), sampleRate: RATE });
    mic.setOn(true);
    mic.setOn(false);
    await settle();
    expect(stopped.count).toBe(1);
    expect(mic.state()).toBe('off');
  });

  it('asks once when turned on twice while the browser is still answering', async () => {
    let opened = 0;
    const stopped = { count: 0 };
    const open: OpenCapture = (onSamples) => {
      opened++;
      return playing(new Float32Array(0), stopped)(onSamples);
    };
    const mic = new MicrophoneKeyboard({ open, sampleRate: RATE });
    mic.setOn(true);
    mic.setOn(true);
    await settle();
    expect(opened).toBe(1);
    expect(stopped.count).toBe(0);
    expect(mic.state()).toBe('on');
  });

  it('says when the browser refused the microphone or has none', async () => {
    const refused = new MicrophoneKeyboard({ open: () => Promise.reject(new CaptureError('denied')), sampleRate: RATE });
    refused.setOn(true);
    await settle();
    expect(refused.state()).toBe('denied');
    const broken = new MicrophoneKeyboard({ open: () => Promise.reject(new Error('boom')), sampleRate: RATE });
    broken.setOn(true);
    await settle();
    expect(broken.state()).toBe('failed');
  });

  /** The first four notes of Little Steps (4/4, 70 bpm) after a bar of clicks, heard by a microphone whose whole way takes `lateMs`. */
  async function tempoRun(keys: readonly number[], lateMs: number, speakersLateMs = 0) {
    const transport = new Transport(chart);
    transport.start(500);
    const dueMs = (i: number) => transport.timeOfTick(chart.notes[i]!.tick)!;
    const beatMs = 60_000 / 70;
    const sound = renderTones(keys.map((midi, i) => ({ midi, at: (dueMs(i) + lateMs) / 1000, length: 0.6 })), (dueMs(3) + 1500) / 1000, RATE);
    const clicks = Array.from({ length: 8 }, (_, i) => ({ atMs: dueMs(0) + (i - 4) * beatMs, hz: i % 4 === 0 ? CLICK.accentHz : CLICK.beatHz }));
    for (const { atMs, hz } of clicks) {
      const start = Math.round(((atMs + lateMs) / 1000) * RATE);
      for (let n = 0; n < 0.05 * RATE; n++) sound[start + n]! += 0.02 * Math.min(1, n / 96) * Math.exp(-n / 400) * Math.sign(Math.sin((2 * Math.PI * hz * n) / RATE));
    }
    let hear: (samples: Float32Array, startMs: number) => void = () => undefined;
    const mic = new MicrophoneKeyboard({ open: (onSamples) => { hear = onSamples; return Promise.resolve({ label: 'Test mic', stop: () => undefined }); }, sampleRate: RATE, speakersLateMs: () => speakersLateMs });
    mic.setOn(true);
    await settle();
    const mode = new TempoMode(chart, transport, { gradeHold: false });
    const events: JudgeEvent[] = [];
    mic.onNote((note) => events.push(...mode.handle(note)));
    for (let i = 0; i < sound.length; i += CHUNK) {
      const ms = (i / RATE) * 1000;
      while (clicks[0] && clicks[0].atMs - 100 <= ms) { const { atMs, hz } = clicks.shift()!; mic.clicked(atMs, hz); }
      hear(sound.subarray(i, i + CHUNK), ms);
      events.push(...mode.advance(mic.heardUntilMs()!));
    }
    return events.filter((e) => 'stepIndex' in e && e.stepIndex < 4);
  }
  const verdicts = (events: readonly JudgeEvent[]) => events.flatMap((e) => (e.type === 'NoteJudged' ? [e.verdict] : e.type === 'NoteMissed' ? ['missed'] : []));

  it.each([20, 90, 220])('ft_Y_25.AC4 notes struck on the click are judged on time in Tempo mode, the sound %i ms on its way', async (lateMs) => {
    const events = await tempoRun(FIRST, lateMs);
    expect(verdicts(events)).toEqual(['correct', 'correct', 'correct', 'correct']);
    for (const e of events) if (e.type === 'NoteJudged' && e.verdict === 'correct') expect(Math.abs(e.timing!.errorMs), `step ${e.stepIndex}`).toBeLessThan(20);
  });

  it('ft_Y_25.AC4 a wrong key and the click under it are told apart in Tempo mode', async () => {
    const said = verdicts(await tempoRun(FIRST.map((midi, i) => (i === 2 ? midi + 3 : midi)), 90));
    expect(said.filter((v) => v === 'correct')).toHaveLength(3);
    expect(said).toContain('wrong');
  });

  it('before the clicks are heard it goes by what the browser says of the way there and back', async () => {
    const mic = new MicrophoneKeyboard({
      open: (onSamples) => playing(renderTones([{ midi: 65, at: 0.2 }], 0.8, RATE))(onSamples).then((c) => ({ ...c, lateMs: 10 })), sampleRate: RATE, speakersLateMs: () => 30,
    });
    expect(mic.heardUntilMs()).toBeNull();
    mic.setOn(true);
    await settle();
    await settle();
    expect(mic.heardUntilMs()).toBeCloseTo(2800 - mic.lagMs - 40, 0);
    mic.setOn(false);
    expect(mic.heardUntilMs()).toBeNull();
  });

  it('forgets the delay of the speakers when the sound goes out another way', async () => {
    let [speakers, hear]: [number, (samples: Float32Array, startMs: number) => void] = [30, () => undefined];
    const mic = new MicrophoneKeyboard({ open: (onSamples) => { hear = onSamples; return Promise.resolve({ label: 'Test mic', stop: () => undefined }); }, sampleRate: RATE, speakersLateMs: () => speakers });
    mic.setOn(true);
    await settle();
    const sound = renderTones([], 3, RATE);
    for (let c = 0; c < 4; c++) for (let n = 0; n < 0.05 * RATE; n++) sound[Math.round((0.36 + c * 0.5) * RATE) + n]! += 0.02 * Math.min(1, n / 96) * Math.exp(-n / 400) * Math.sign(Math.sin((2 * Math.PI * CLICK.beatHz * n) / RATE));
    const late = () => endMs - mic.lagMs - mic.heardUntilMs()!;
    let endMs = 0;
    for (let c = 0; c < 4; c++) mic.clicked(300 + c * 500, CLICK.beatHz);
    for (let i = 0; i + CHUNK <= sound.length; i += CHUNK) { hear(sound.subarray(i, i + CHUNK), (i / RATE) * 1000); endMs = ((i + CHUNK) / RATE) * 1000; }
    expect(Math.abs(late() - 60)).toBeLessThan(5);
    speakers = 200; // Bluetooth headphones: no click reaches the microphone any more
    hear(new Float32Array(CHUNK).fill(0.00001), endMs);
    endMs += (CHUNK / RATE) * 1000;
    expect(late()).toBeCloseTo(200, 3);
  });
});
