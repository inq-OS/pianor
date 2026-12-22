import { describe, expect, it } from 'vitest';
import { MidiTimingLog, ROW_KIND, type LogSession } from './midiLog';
import { logCsv, parseLogSession, serializeLogSession, sessionWorthKeeping, spread, summarizeSession } from './logFile';

function session(): LogSession {
  const log = new MidiTimingLog(16, () => 1);
  log.enable();
  log.begin('twinkle');
  log.midi(0x90, 60, 70, 100, 128, 1010);
  log.judged({ v: 2, type: 'NoteJudged', verdict: 'correct', midi: 60, noteIndex: 0, stepIndex: 0, bar: 0, firstTry: true, intervalErrorMs: null, timing: { errorMs: 10, verdict: 'on-time', score: 95 }, hints: { noteNames: false, fingers: false }, timeMs: 1010 } as never);
  log.midi(0x90, 60, 0, 400, 430, 1310);
  log.midi(0xb0, 64, 127, 500, 520, 1410);
  return log.end()!;
}

describe('the saved MIDI log', () => {
  it('ft_Y_27.AC10 a session keeps what it was played in (screen, piece, mode, settings, version) and the CSV heads it with that', () => {
    const log = new MidiTimingLog(16, () => 1);
    log.enable();
    log.begin('tempo:twinkle', { screen: 'practice', tempo: '80%', keyboard: 'Digital Keyboard' });
    log.midi(0x90, 60, 70, 100, 128, 1010);
    const s = log.end()!;
    expect(s.context).toEqual({ screen: 'practice', tempo: '80%', keyboard: 'Digital Keyboard' });
    expect(parseLogSession(serializeLogSession(s))).toEqual(s);
    expect(logCsv([s])).toContain('# session 1 context: screen=practice; tempo=80%; keyboard=Digital Keyboard');
  });

  it('ft_Y_27.AC10 a session saved before the context (version 1) still reads, with none', () => {
    const v1 = { ...JSON.parse(serializeLogSession(session())), schemaVersion: 1 };
    delete v1.context;
    expect(parseLogSession(JSON.stringify(v1))).toEqual({ ...session(), context: {} });
  });

  it('ft_Y_27.AC2 a session is saved and read back the same, NaN times included', () => {
    const s = session();
    expect(parseLogSession(serializeLogSession(s))).toEqual(s);
  });

  it('ft_Y_27.AC2 a broken record or another version reads as nothing', () => {
    expect(parseLogSession(null)).toBeNull();
    expect(parseLogSession('{')).toBeNull();
    expect(parseLogSession(JSON.stringify({ ...JSON.parse(serializeLogSession(session())), schemaVersion: 3 }))).toBeNull();
  });

  it('ft_Y_27.AC2 the summary reads the presses, the browser delivery delay and the Tempo-mode offset', () => {
    expect(summarizeSession(session())).toEqual({ keys: 1, deliveryMedianMs: 28, offsetMedianMs: 10, offsetSpreadMs: null });
  });

  it('ft_Y_27.AC2 a session that holds only the last key\'s release (it comes after the piece ended) is not kept as a pass of no presses', () => {
    const log = new MidiTimingLog(16, () => 1);
    log.enable();
    log.begin('wait:little-steps');
    // the release as a note-on of velocity 0, as the EZ-220 sends it, and a pedal
    log.midi(0x90, 60, 0, 400, 430, 1310);
    log.midi(0xb0, 64, 127, 500, 520, 1410);
    expect(sessionWorthKeeping(log.end()!)).toBe(false);
    expect(sessionWorthKeeping(session())).toBe(true);
    // a judged note alone (a missed one) is worth keeping
    log.begin('wait:little-steps');
    log.judged({ v: 2, type: 'NoteJudged', verdict: 'missed', midi: 60, noteIndex: 0, stepIndex: 0, bar: 0, firstTry: false, intervalErrorMs: null, timing: null, hints: { noteNames: false, fingers: false }, timeMs: 1010 } as never);
    expect(sessionWorthKeeping(log.end()!)).toBe(true);
  });

  it('ft_Y_27.AC2 the CSV has a summary line per session and a line per row', () => {
    const csv = logCsv([session()]).split('\n');
    expect(csv[1]).toContain('session 1 "twinkle": 4 rows, 1 key presses, 0 rows lost, delivery median 28.00 ms, Tempo offset median 10.00 ms');
    expect(csv).toContain(`# session 1 started: ${new Date(1).toISOString()}`);
    expect(csv).toContain('# session 1 review: 1 right, 0 wrong, 0 missed; 0 pressed but not counted right');
    expect(csv).toContain('session,kind,status,data1,data2,stamp_ms,handled_ms,song_ms,due_ms,delivery_ms,offset_ms,bar');
    expect(csv).toContain('1,midi,0x90,60,70,100.000,128.000,1010.000,,28.000,,');
    expect(csv).toContain('1,correct,,60,60,,,1010.000,1000.000,,10.000,1');
    expect(session().rows.filter((r) => r.kind === ROW_KIND.midi)).toHaveLength(3);
  });

  it('spread is half the middle two thirds, unmoved by one wild value', () => {
    expect(spread([1])).toBeNull();
    const even = Array.from({ length: 101 }, (_, i) => i);
    expect(spread(even)).toBeCloseTo(34, 6);
    expect(spread([...even.slice(0, 100), 10_000])).toBeCloseTo(34, 0);
  });
});
