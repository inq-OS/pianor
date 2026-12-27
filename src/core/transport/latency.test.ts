import { describe, expect, it } from 'vitest';
import { CLICK_FROM, MIDI_LATENCY, midiKeyTime } from './latency';

describe('the keyboard\'s delay taken off its keys (core_01 slice d, d368)', () => {
  it('ft_1_63.AC5 takes the System config delay off a real MIDI key\'s time, never off the virtual keyboard\'s', () => {
    expect(midiKeyTime(1000, false)).toBe(1000);
    MIDI_LATENCY.lateMs = 84;
    try {
      expect(midiKeyTime(1000, false)).toBe(916);
      expect(midiKeyTime(1000, true)).toBe(1000);
    } finally {
      MIDI_LATENCY.lateMs = 0;
    }
  });

  it('ft_0_07.AC7 the delay measured against the speakers\' click is not taken off while the keyboard sounds the click, its own is', () => {
    MIDI_LATENCY.lateMs = 84;
    MIDI_LATENCY.keyboardClickLateMs = 25;
    CLICK_FROM.keyboard = true;
    try {
      expect(midiKeyTime(1000, false)).toBe(975);
      CLICK_FROM.keyboard = false;
      expect(midiKeyTime(1000, false)).toBe(916);
    } finally {
      MIDI_LATENCY.lateMs = 0;
      MIDI_LATENCY.keyboardClickLateMs = 0;
      CLICK_FROM.keyboard = false;
    }
  });
});
