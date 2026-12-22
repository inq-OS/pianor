/**
 * The timing lab's CSV read back (ft_Y_27 rule 1, core_24): the sessions as `logCsv` wrote them, as far as the readers of
 * `timingNumbers.ts` need them. The notes awaited (`score`) are not read, and a file from before the start's time was written reads it as 0. Pure.
 */
import { ROW_KIND, type IntervalStats, type LogRow, type LogSession } from '../../src/core/timing/midiLog';

const NO_STATS: IntervalStats = { count: 0, intervals: 0, meanMs: null, sdMs: null, minMs: null, maxMs: null };
const HEADER = 'session,kind,status,data1,data2,stamp_ms,handled_ms,song_ms,due_ms,delivery_ms,offset_ms,bar';

const timeOf = (text: string | undefined) => (text ? Number(text) : NaN);

function rowOf(line: string): { session: number; row: LogRow } {
  const [session, kind, status, b1, b2, stamp, handled, song, due, , , bar] = line.split(',');
  if (!(kind! in ROW_KIND)) throw new Error(`no row of a timing log: ${line}`);
  return {
    session: Number(session),
    row: { kind: ROW_KIND[kind as keyof typeof ROW_KIND], b0: Number(status), b1: Number(b1), b2: Number(b2), stampMs: timeOf(stamp), handledMs: timeOf(handled), songMs: timeOf(song), expectedMs: timeOf(due), bar: timeOf(bar) - 1 },
  };
}

/** The sessions of one CSV file; throws when it is none of the timing lab's. */
export function timingSessions(csv: string): LogSession[] {
  const lines = csv.split(/\r?\n/);
  if (!lines.includes(HEADER)) throw new Error('not a timing log of Pianor');
  const sessions = new Map<number, LogSession>();
  const session = (n: number): LogSession => {
    const found = sessions.get(n) ?? { label: '', context: {}, startedAt: 0, rows: [], lost: 0, clock: NO_STATS, activeSensing: NO_STATS };
    sessions.set(n, found);
    return found;
  };
  for (const line of lines.slice(0, lines.indexOf(HEADER))) {
    const [, n, rest] = /^# session (\d+) (.*)$/.exec(line) ?? [];
    if (n === undefined || rest === undefined) continue;
    const label = /^"([^"]*)": /.exec(rest)?.[1];
    if (label !== undefined) session(Number(n)).label = label;
    if (rest.startsWith('context: ')) session(Number(n)).context = Object.fromEntries(rest.slice('context: '.length).split('; ').map((pair) => [pair.slice(0, pair.indexOf('=')), pair.slice(pair.indexOf('=') + 1)]));
    if (rest.startsWith('started: ')) session(Number(n)).startedAt = Date.parse(rest.slice('started: '.length));
    const clock = /^MIDI clock: (\d+) messages, interval mean (\S+) ms, sd (\S+) ms/.exec(rest);
    if (clock) session(Number(n)).clock = { ...NO_STATS, count: Number(clock[1]), meanMs: clock[2] === '-' ? null : Number(clock[2]), sdMs: clock[3] === '-' ? null : Number(clock[3]) };
  }
  for (const line of lines.slice(lines.indexOf(HEADER) + 1)) {
    if (line === '') continue;
    const { session: n, row } = rowOf(line);
    session(n).rows.push(row);
  }
  return [...sessions.values()];
}
