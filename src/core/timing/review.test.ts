import { describe, expect, it } from 'vitest';
import type { JudgeEvent } from '../judge/types';
import { MidiTimingLog, type LogSession } from './midiLog';
import { describeFinding, describeSpot, repeatedSpots, reviewSession } from './review';

const hints = { noteNames: false, fingers: false };
const right = (midi: number, timeMs: number, dueMs?: number) => ({
  v: 2, type: 'NoteJudged', verdict: 'correct', midi, noteIndex: 0, stepIndex: 0, bar: 0, firstTry: true, intervalErrorMs: null, hints, timeMs,
  ...(dueMs === undefined ? {} : { timing: { errorMs: timeMs - dueMs, verdict: 'on-time', score: 90 } }),
}) as unknown as JudgeEvent;
const wrong = (midi: number, expectedMidi: number, timeMs: number) => ({
  v: 2, type: 'NoteJudged', verdict: 'wrong', midi, expectedMidi, reason: 'wrong-letter', stepIndex: 1, bar: 0, hints, timeMs,
}) as unknown as JudgeEvent;
const missed = (midi: number, timeMs: number) => ({ v: 2, type: 'NoteMissed', midi, noteIndex: 1, stepIndex: 1, bar: 0, hints, timeMs }) as unknown as JudgeEvent;

/** A pass written as the game writes it: each key's MIDI row, then what the judge made of it. */
function passOf(label: string, write: (log: MidiTimingLog, press: (key: number, songMs: number) => void) => void): LogSession {
  const log = new MidiTimingLog(256, () => 1);
  log.enable();
  log.begin(label, { piece: 'twinkle' });
  write(log, (key, songMs) => log.midi(0x90, key, 80, songMs, songMs + 1, songMs));
  return log.end()!;
}

function pass(write: (log: MidiTimingLog, press: (key: number, songMs: number) => void) => void): LogSession {
  const log = new MidiTimingLog(256, () => 1);
  log.enable();
  log.begin('tempo:twinkle');
  write(log, (key, songMs) => log.midi(0x90, key, 80, songMs, songMs + 1, songMs));
  return log.end()!;
}

describe('the review of a logged pass (ft_Y_27 rule 8)', () => {
  it('ft_Y_27.AC9 a note marked missed whose key came after its window is found late, by how much', () => {
    const s = pass((log, press) => {
      press(60, 1000); log.judged(right(60, 1000, 1000));
      log.judged(missed(62, 1650)); // C then D: D's window closed at 1650
      press(62, 1700); // ignored by the judge: past D's window, before E's
    });
    const review = reviewSession(s);
    expect(review.counts).toEqual({ correct: 1, wrong: 0, missed: 1 });
    expect(review.findings).toEqual([{ kind: 'late', songMs: 1650, key: 62, awaited: 62, deltaMs: 50, bar: 0 }]);
    expect(review.misjudged).toBe(1);
    expect(describeFinding(review.findings[0]!)).toBe('D4 marked missed: its key came 50 ms after its window closed');
  });

  it('ft_Y_27.AC9 a missed note whose key came before its window opened is found early', () => {
    const s = pass((log, press) => {
      press(64, 900); // ignored: before E's window
      log.judged(missed(64, 1400));
    });
    expect(reviewSession(s).findings).toEqual([{ kind: 'early', songMs: 1400, key: 64, awaited: 64, deltaMs: -500, bar: 0 }]);
  });

  it('ft_Y_27.AC9 a missed note with no press of its key near it is a note not played', () => {
    const s = pass((log) => log.judged(missed(64, 1400)));
    expect(reviewSession(s).findings).toEqual([{ kind: 'unplayed', songMs: 1400, key: 64, awaited: 64, deltaMs: null, bar: 0 }]);
    expect(reviewSession(s).misjudged).toBe(0);
  });

  it('ft_Y_27.AC9 a late key that landed in the next note\'s window is found as the note before, not a wrong key', () => {
    const s = pass((log, press) => {
      log.judged(missed(62, 1650));
      press(62, 1700); log.judged(wrong(62, 64, 1700));
    });
    expect(reviewSession(s).findings).toEqual([
      { kind: 'late', songMs: 1650, key: 62, awaited: 62, deltaMs: 50, bar: 0 },
      { kind: 'late-into-next', songMs: 1700, key: 62, awaited: 64, deltaMs: 50, bar: 0 },
    ]);
  });

  it('ft_Y_27.AC9 a key the keyboard sent twice within a moment is found as a double, not a wrong key', () => {
    const s = pass((log, press) => {
      press(60, 1000); log.judged(right(60, 1000));
      press(60, 1040); log.judged(wrong(60, 62, 1040));
    });
    expect(reviewSession(s).findings).toEqual([{ kind: 'double', songMs: 1040, key: 60, awaited: 62, deltaMs: 40, bar: 0 }]);
  });

  it('ft_Y_27.AC9 a second touch of a chord\'s first key is a double too, though another right key came between', () => {
    const s = pass((log, press) => {
      press(60, 1000); log.judged(right(60, 1000));
      press(64, 1010); log.judged(right(64, 1010));
      press(60, 1100); log.judged(wrong(60, 62, 1100));
    });
    expect(reviewSession(s).findings).toEqual([{ kind: 'double', songMs: 1100, key: 60, awaited: 62, deltaMs: 100, bar: 0 }]);
  });

  it('ft_Y_27.AC9 a truly other key stays a wrong key, and a right note is no finding', () => {
    const s = pass((log, press) => {
      press(60, 1000); log.judged(right(60, 1000));
      press(65, 1500); log.judged(wrong(65, 62, 1500));
    });
    const review = reviewSession(s);
    expect(review.findings).toEqual([{ kind: 'other-key', songMs: 1500, key: 65, awaited: 62, deltaMs: null, bar: 0 }]);
    expect(review.misjudged).toBe(0);
    expect(describeFinding(review.findings[0]!)).toBe('F4 instead of D4');
  });

  it('ft_Y_27.AC9 a press the judge already used is never taken again as a late or early key', () => {
    const s = pass((log, press) => {
      press(62, 1000); log.judged(right(62, 1000));
      log.judged(missed(62, 1400)); // the same key again, not played
    });
    expect(reviewSession(s).findings[0]!.kind).toBe('unplayed');
  });
});

describe('the spots marked in more than one pass (ft_Y_27 rule 8)', () => {
  it('ft_Y_27.AC9 a note marked in two passes of a piece is a repeated spot, with how often its key was pressed after all', () => {
    const late = passOf('wait:twinkle', (log, press) => {
      log.judged(missed(62, 1650));
      press(62, 1700);
    });
    const notPlayed = passOf('wait:twinkle', (log) => log.judged(missed(62, 1650)));
    const clean = passOf('wait:twinkle', (log, press) => {
      press(60, 1000); log.judged(right(60, 1000));
    });
    const screen = passOf('screen:menu', (log) => log.judged(missed(62, 1650)));
    const spots = repeatedSpots([late, notPlayed, clean, screen]);
    expect(spots).toEqual([{ piece: 'twinkle', bar: 0, awaited: 62, passes: 2, of: 3, pressedAfterAll: 1 }]);
    expect(describeSpot(spots[0]!)).toBe('twinkle, bar 1, D4: marked in 2 of 3 passes, its key pressed after all in 1');
    expect(repeatedSpots([late, clean])).toEqual([]);
  });
});
