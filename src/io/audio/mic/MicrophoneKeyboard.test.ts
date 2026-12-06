// Covers ft_Y_25.AC1 through the io layer: the listener's notes come out as key events from `microphone`.
import { describe, expect, it } from 'vitest';
import type { NoteEvent } from '../../../core/judge/types';
import { renderTones } from '../../../core/listen/testTones';
import type { MicrophoneState } from '../../keyboard';
import { CaptureError, MicrophoneKeyboard, type OpenCapture } from './MicrophoneKeyboard';

const RATE = 48_000;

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
});
