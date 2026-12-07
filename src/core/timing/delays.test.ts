import { describe, expect, it } from 'vitest';
import { deriveDelays, latestRuns, matchResult, measure, parseDelayRuns, proposedOffset, serializeDelayRuns, type DelayRun } from './delays';

const run = (kind: DelayRun['kind'], valueMs: number, at: number): DelayRun => ({ kind, valueMs, spreadMs: 1, found: 20, tried: 20, at });

describe('the delay tests\' numbers', () => {
  it('ft_Y_27.AC5 a result is the median of the tries heard, and none when too few were heard', () => {
    expect(measure([10, 12, null, 11, 50])).toMatchObject({ valueMs: 11.5, found: 4, tried: 5 });
    expect(measure([10, null, null, null])).toBeNull();
    expect(measure([])).toBeNull();
  });

  it('ft_Y_27.AC5 the three microphone tests add up to the keyboard against the speakers, MIDI there and back, and the judged delay', () => {
    // synthetic delays: audio out 40 (the browser reports 30), MIDI out 6, MIDI in 9, keyboard sound 4, room 1, microphone in 15
    const reported = 30;
    const speakers = 40 + 1 + 15;
    const keyboardOut = 6 + 4 + 1 + 15 + reported;
    const keyIn = 9 - reported - 4 - 1 - 15;
    expect(deriveDelays({ speakers, keyboardOut, keyIn })).toEqual({
      keyboardAfterSpeakersMs: 6 + 4 - (40 - reported), midiRoundTripMs: 6 + 9, judgedLateByMs: (40 - reported) + 9 - 4,
    });
    expect(deriveDelays({ speakers })).toEqual({ keyboardAfterSpeakersMs: null, midiRoundTripMs: null, judgedLateByMs: null });
  });

  it('ft_Y_27.AC6 results are kept per device, newest last, and a broken one is dropped', () => {
    const runs = [run('speakers', 50, 1), run('keyIn', -30, 2)];
    expect(parseDelayRuns(serializeDelayRuns(runs))).toEqual(runs);
    const stored = JSON.parse(serializeDelayRuns(runs));
    stored.runs.push({ kind: 'nonsense' });
    expect(parseDelayRuns(JSON.stringify(stored))).toEqual(runs);
    expect(parseDelayRuns('{')).toEqual([]);
    expect(parseDelayRuns(null)).toEqual([]);
    expect(JSON.parse(serializeDelayRuns(Array.from({ length: 60 }, (_, i) => run('speakers', i, i)))).runs).toHaveLength(50);
  });

  it('ft_Y_27.AC6 proposes the judge offset from the newest microphone results, else the metronome match', () => {
    expect(proposedOffset([])).toBeNull();
    expect(proposedOffset([run('metronome', 70, 1)])).toEqual({ ms: 70, from: 'metronome' });
    const runs = [run('speakers', 50, 1), run('keyIn', -30, 2), run('speakers', 60, 3), run('metronome', 70, 4)];
    expect(latestRuns(runs).speakers!.valueMs).toBe(60);
    expect(proposedOffset(runs)).toEqual({ ms: 30, from: 'microphone' });
  });

  it('ft_Y_27.AC3 a match and its check after a random shift agree within 10 ms', () => {
    expect(matchResult(80, 86)).toEqual({ valueMs: 83, disagreementMs: 6, agrees: true });
    expect(matchResult(80, 95).agrees).toBe(false);
  });
});
