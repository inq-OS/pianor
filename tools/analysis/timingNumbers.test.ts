// The timing lab's CSV read back, and the numbers it checks found again when planted (core_24.AC1, AC4, AC5): every session
// here is made up (`synthetic`) and goes through the CSV the game writes.
import { describe, expect, it } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';
import { logCsv } from '../../src/core/timing/logFile';
import { ROW_KIND, type LogRow, type LogSession } from '../../src/core/timing/midiLog';
import { measureNumber } from './realPlay';
import { timingSessions } from './timingCsv';
import { keyedOnly, TIMING_NUMBERS, type TimedSession } from './timingNumbers';

const NONE = { count: 0, intervals: 0, meanMs: null, sdMs: null, minMs: null, maxMs: null };
const row = (kind: LogRow['kind'], key: number, awaited: number, songMs: number, expectedMs = NaN): LogRow =>
  ({ kind, b0: 0, b1: key, b2: awaited, stampMs: NaN, handledMs: NaN, songMs, expectedMs, bar: 0 });
const press = (key: number, songMs: number): LogRow => ({ kind: ROW_KIND.midi, b0: 0x90, b1: key, b2: 70, stampMs: songMs, handledMs: songMs + 28, songMs, expectedMs: NaN, bar: NaN });

/** Forty notes a second apart, each `lateMs` after its due time; after some a wrong key, `wrongAfter` from the right one. */
function session(n: number, { lateMs = 0, clockSd = 1, wrongs = 0, wrongAfter = 100, wrongKey = 0, mode = 'tempo', keyboard = true }): LogSession {
  const rows = Array.from({ length: 40 }, (_, i) => {
    const due = 1000 * (i + 1), at = due + lateMs + ((i % 5) - 2) * 8;
    const wrong = i < wrongs ? [press(60 + wrongKey, at + wrongAfter), row(ROW_KIND.wrong, 60 + wrongKey, 64, at + wrongAfter)] : [];
    return [press(60, at), row(ROW_KIND.correct, 60, 60, at, due), ...wrong];
  }).flat().filter((r) => keyboard || r.kind !== ROW_KIND.midi);
  return { label: `tempo:synthetic-${n}`, context: { screen: 'practice', mode, midiLateMs: '0' }, startedAt: Date.UTC(1999, 0, 1 + n), rows, lost: 0, clock: { ...NONE, count: 2000, intervals: 1999, meanMs: 22.3, sdMs: clockSd, minMs: 20, maxMs: 25 }, activeSensing: NONE };
}
const sessions = (count: number, change: (n: number) => Parameters<typeof session>[1]) => timingSessions(logCsv(Array.from({ length: count }, (_, n) => session(n, change(n)))));
const daily = (of: LogSession[]): TimedSession[] => of.map((s) => ({ day: new Date(s.startedAt).toISOString().slice(0, 10), session: s }));
const measured = (id: string, of: TimedSession[]) => measureNumber(TIMING_NUMBERS.find((n) => n.id === id)!, [of])[0]!;
const found = (id: string, of: LogSession[]) => measured(id, daily(of));

describe('the timing CSV read back (core_24.AC5)', () => {
  it('core_24.AC5 gives the sessions as the game wrote them, several in one file', () => {
    const own = [session(1, { wrongs: 2 }), session(2, { clockSd: 3 })];
    const read = timingSessions(logCsv(own));
    expect(read.map(({ label, context, startedAt, rows }) => ({ label, context, startedAt, rows }))).toEqual(own.map(({ label, context, startedAt, rows }) => ({ label, context, startedAt, rows })));
    expect(read.map((s) => [s.clock.count, s.clock.sdMs])).toEqual([[2000, 1], [2000, 3]]);
  });

  it('core_24.AC5 refuses a file that is no timing log', () => {
    expect(() => timingSessions('a,b\n1,2\n')).toThrow(/not a timing log/);
  });
});

describe('the timing numbers against planted sessions (core_24.AC1)', () => {
  it('core_24.AC1 press.double: second touches judged wrong', () => {
    expect(found('press.double', sessions(30, () => ({}))).verdict).toBe('holds');
    expect(found('press.double', sessions(30, (n) => ({ wrongs: n % 2 === 0 ? 3 : 1 })))).toMatchObject({ value: 0.05, verdict: 'over' });
  });

  it('core_24.AC1 press.slip: neighbour keys inside the window or beyond it; a wrong key far off is no slip', () => {
    expect(found('press.slip', sessions(30, () => ({ wrongs: 2, wrongKey: 2, wrongAfter: 20 })))).toMatchObject({ value: 1, verdict: 'holds' });
    expect(found('press.slip', sessions(30, () => ({ wrongs: 2, wrongKey: 2, wrongAfter: 90 })))).toMatchObject({ value: 0, verdict: 'under' });
    expect(found('press.slip', sessions(30, () => ({ wrongs: 2, wrongKey: 7, wrongAfter: 20 }))).answers).toBe(0);
  });

  it('core_24.AC1 pulse.floor: the spread of the clock', () => {
    expect(found('pulse.floor', sessions(10, (n) => ({ clockSd: 2 + (n % 3) }))).verdict).toBe('holds');
    expect(found('pulse.floor', sessions(10, (n) => ({ clockSd: 20 + (n % 3) }))).verdict).toBe('over');
  });

  it('core_24.AC1 tempo.offset: keys judged late or early, apart by the delay already taken off', () => {
    const at = (lateMs: number) => found('tempo.offset', sessions(12, (n) => ({ lateMs: lateMs + ((n % 3) - 1) * 6 })));
    expect(at(0)).toMatchObject({ part: '0 ms taken off', verdict: 'holds' });
    expect(at(85).verdict).toBe('over');
    expect(at(85).value).toBeCloseTo(85, 0);
    expect(at(-85).verdict).toBe('under');
  });

  it('ft_0_07.AC7 tempo.offset: passes with the click on the keyboard are read apart from those with it on the speakers', () => {
    const onKeyboard = sessions(12, () => ({ lateMs: 20 })).map((s) => ({ ...s, context: { ...s.context, click: 'keyboard' } }));
    expect(found('tempo.offset', onKeyboard).part).toBe('0 ms taken off, click on the keyboard');
  });

  it('core_24.AC1 tempo.offset: the clock that follows the player hides a delay, so its passes are not read', () => {
    expect(found('tempo.offset', sessions(12, () => ({ mode: 'tempo-follow' })))).toMatchObject({ answers: 0, verdict: 'few' });
  });

  it('core_24.AC1 many laps of one day are one day, and too little', () => {
    expect(measured('press.double', sessions(30, () => ({ wrongs: 3 })).map((s) => ({ day: '1999-01-01', session: s })))).toMatchObject({ groups: 1, verdict: 'few' });
  });

  it('core_24.AC1 a press the judge passed over does not lend itself to a key played later without a keyboard', () => {
    const s: LogSession = { ...session(0, { keyboard: false }), rows: [press(60, 500), row(ROW_KIND.correct, 60, 60, 1000, 1000), press(60, 2000), row(ROW_KIND.correct, 60, 60, 2000, 2000)] };
    expect(keyedOnly(s).rows.filter((r) => r.kind === ROW_KIND.correct).map((r) => r.songMs)).toEqual([2000]);
  });

  it.each(['press.double', 'press.slip', 'tempo.offset'])('core_24.AC1 %s: keys with no MIDI message behind them (the auto-player, the screen) are not counted', (id) => {
    expect(found(id, sessions(30, () => ({ wrongs: 2, wrongKey: 1, wrongAfter: 20, keyboard: false }))).answers).toBe(0);
  });

  it.each(TIMING_NUMBERS.map((n) => [n.id, n.doc] as const))('core_24.AC4 the file that holds the guess names %s', (id, doc) => {
    const file = readdirSync('docs/features').find((name) => name.startsWith(`${doc}-`))!;
    expect(readFileSync(`docs/features/${file}`, 'utf8').includes(`\`${id}\``)).toBe(true);
  });
});
