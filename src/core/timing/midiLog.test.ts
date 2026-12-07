import { describe, expect, it } from 'vitest';
import type { JudgeEvent } from '../judge/types';
import { MidiTimingLog, ROW_KIND } from './midiLog';

const hints = { noteNames: false, fingers: false };

describe('MidiTimingLog', () => {
  it('ft_Y_27.AC1 records nothing and takes no memory while off', () => {
    const log = new MidiTimingLog(4);
    log.begin('piece');
    log.midi(0x90, 60, 70, 10, 12, 1000);
    expect(log.rows()).toEqual([]);
    expect(log.end()).toBeNull();
    expect((log as unknown as { kind: Uint8Array }).kind.length).toBe(0);
  });

  it('ft_Y_27.AC1 keeps the newest rows in a ring of fixed size', () => {
    const log = new MidiTimingLog(3);
    log.enable();
    for (let i = 0; i < 5; i++) log.midi(0x90, 60 + i, 70, i, i + 1, 100 + i);
    expect(log.rows().map((r) => r.b1)).toEqual([62, 63, 64]);
    expect(log.rows()[0]).toEqual({ kind: ROW_KIND.midi, b0: 0x90, b1: 62, b2: 70, stampMs: 2, handledMs: 3, songMs: 102, expectedMs: NaN });
  });

  it('ft_Y_27.AC1 counts the MIDI clock and active sensing without keeping them, with the spread of their intervals', () => {
    const log = new MidiTimingLog(8, () => 5);
    log.enable();
    log.begin('p');
    [0, 21, 42, 64, 84, 500, 521].forEach((t) => log.midi(0xf8, 0, 0, t, t, t));
    log.midi(0xfe, 0, 0, 10, 10, 10);
    log.midi(0xfe, 0, 0, 210, 210, 210);
    const session = log.end()!;
    expect(session.rows).toEqual([]);
    expect(session.clock.count).toBe(7);
    // the 416 ms gap is the clock stopping: not an interval
    expect(session.clock.intervals).toBe(5);
    expect(session.clock.minMs).toBe(20);
    expect(session.clock.maxMs).toBe(22);
    expect(session.clock.meanMs).toBeCloseTo(21, 6);
    expect(session.activeSensing).toMatchObject({ count: 2, intervals: 1, meanMs: 200 });
  });

  it('ft_Y_27.AC2 records the judge: the key awaited, and in Tempo mode when it was due', () => {
    const log = new MidiTimingLog(8);
    log.enable();
    log.begin('p');
    const events: JudgeEvent[] = [
      { v: 2, type: 'NoteJudged', verdict: 'correct', midi: 60, noteIndex: 0, stepIndex: 0, bar: 0, firstTry: true, intervalErrorMs: null, timing: { errorMs: 30, verdict: 'on-time', score: 90 }, hints, timeMs: 1030 } as JudgeEvent,
      { v: 2, type: 'NoteJudged', verdict: 'wrong', midi: 61, expectedMidi: 62, reason: 'neighbour-key', direction: 'lower', stepIndex: 1, bar: 0, hints, timeMs: 1500 } as JudgeEvent,
      { v: 2, type: 'NoteMissed', midi: 64, noteIndex: 2, stepIndex: 2, bar: 0, hints, timeMs: 2000 } as JudgeEvent,
      { v: 2, type: 'NoteJudged', verdict: 'correct', midi: 62, noteIndex: 1, stepIndex: 1, bar: 0, firstTry: false, intervalErrorMs: null, hints, timeMs: 2100 } as JudgeEvent,
    ];
    events.forEach((e) => log.judged(e));
    const rows = log.end()!.rows;
    expect(rows.map((r) => [r.kind, r.b1, r.b2, r.songMs])).toEqual([[ROW_KIND.correct, 60, 60, 1030], [ROW_KIND.wrong, 61, 62, 1500], [ROW_KIND.missed, 0, 64, 2000], [ROW_KIND.correct, 62, 62, 2100]]);
    expect(rows[0]!.expectedMs).toBe(1000);
    expect(rows[3]!.expectedMs).toBeNaN();
  });

  it('ft_Y_27.AC2 a session holds only its own rows, and counts what the ring overwrote', () => {
    const log = new MidiTimingLog(4, () => 77);
    log.enable();
    log.midi(0x90, 50, 1, 0, 0, 0);
    log.begin('song');
    for (let i = 0; i < 6; i++) log.midi(0x90, 60 + i, 70, i, i, i);
    const session = log.end()!;
    expect(session).toMatchObject({ label: 'song', startedAt: 77, lost: 2 });
    expect(session.rows.map((r) => r.b1)).toEqual([62, 63, 64, 65]);
    expect(log.end()).toBeNull();
  });
});
