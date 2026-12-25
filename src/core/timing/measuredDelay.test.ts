import { describe, expect, it } from 'vitest';
import type { DelayKind, DelayRun } from './delays';
import { measuredDelay } from './measuredDelay';
import { tunableById } from '../system/tunables';

const run = (kind: DelayKind, valueMs: number, at = 1): DelayRun => ({ kind, valueMs, spreadMs: 2, found: 20, tried: 20, at });
const late = tunableById('input.midi.lateMs')!;
const keyboardClick = tunableById('input.midi.keyboardClickLateMs')!;

describe('the timing lab\'s delay for a tunable (ft_1_63)', () => {
  it('ft_1_63.AC13 proposes the newest result in whole ms: the click from the computer, and from the keyboard', () => {
    const runs = [run('speakers', 60), run('keyIn', 24.4), run('keyboardOut', -10.2), run('metronome', 90, 2)];
    expect(measuredDelay(late, runs)).toEqual({ ms: 84, from: 'microphone tests', fits: true });
    expect(measuredDelay(keyboardClick, runs)).toEqual({ ms: 14, from: 'MIDI there and back', fits: true });
    expect(measuredDelay(late, [run('metronome', 90)])).toEqual({ ms: 90, from: 'metronome match', fits: true });
  });

  it('ft_1_63.AC13 proposes nothing without a result or for another tunable, and marks one out of bounds', () => {
    expect(measuredDelay(late, [])).toBeNull();
    expect(measuredDelay(keyboardClick, [run('speakers', 60), run('keyIn', 24)])).toBeNull();
    expect(measuredDelay(tunableById('tempo.windows.perfectMs')!, [run('metronome', 90)])).toBeNull();
    expect(measuredDelay(late, [run('metronome', 900)])?.fits).toBe(false);
  });
});
