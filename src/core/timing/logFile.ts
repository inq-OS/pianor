/**
 * The MIDI timing log as it is saved (one record per session, ft_Y_27 rule 1) and as it is exported (one CSV file for every
 * saved session). Pure: the storage is in `io/debug/timingStore.ts`.
 */
import { SCORE_SEPARATOR } from './scoreText';
import { z } from 'zod';
import { median } from '../median';
import { describeFinding, describeSpot, repeatedSpots, reviewSession } from './review';
import { ROW_KIND, type IntervalStats, type LogSession, type RowKind } from './midiLog';

/** Version of a saved session; a change needs a migration step here. 2: the session's context (version 1 reads with none). */
export const LOG_SESSION_SCHEMA_VERSION = 2;

/**
 * A row on disk: `[kind, b0, b1, b2, stampMs, handledMs, songMs, expectedMs, bar]`, a time not known as null (JSON has no
 * NaN); version 1 rows have no bar.
 */
const rowSchema = z.tuple([z.number().int().min(0).max(3), z.number().int(), z.number().int(), z.number().int(), z.number().nullable(), z.number().nullable(), z.number().nullable(), z.number().nullable()], z.number().nullable());
const statsSchema = z.object({
  count: z.number(), intervals: z.number(), meanMs: z.number().nullable(), sdMs: z.number().nullable(), minMs: z.number().nullable(), maxMs: z.number().nullable(),
});
const sessionSchema = z.object({
  schemaVersion: z.union([z.literal(1), z.literal(LOG_SESSION_SCHEMA_VERSION)]),
  label: z.string(),
  context: z.record(z.string(), z.string()).optional(),
  startedAt: z.number(),
  rows: z.array(rowSchema),
  lost: z.number(),
  clock: statsSchema,
  activeSensing: statsSchema,
});

const orNull = (t: number) => (Number.isFinite(t) ? t : null);
const orNaN = (t: number | null) => (t === null ? NaN : t);

export function serializeLogSession(session: LogSession): string {
  return JSON.stringify({
    schemaVersion: LOG_SESSION_SCHEMA_VERSION, label: session.label, context: session.context, startedAt: session.startedAt, lost: session.lost,
    clock: session.clock, activeSensing: session.activeSensing,
    rows: session.rows.map((r) => [r.kind, r.b0, r.b1, r.b2, orNull(r.stampMs), orNull(r.handledMs), orNull(r.songMs), orNull(r.expectedMs), orNull(r.bar)]),
  });
}

/** A saved session, or null for a broken record or another version (an export skips it). */
export function parseLogSession(text: string | null): LogSession | null {
  if (text === null) return null;
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    return null;
  }
  const parsed = sessionSchema.safeParse(json);
  if (!parsed.success) return null;
  const s = parsed.data;
  return {
    // version 1 had no context: it migrates to none
    label: s.label, context: s.context ?? {}, startedAt: s.startedAt, lost: s.lost, clock: s.clock, activeSensing: s.activeSensing,
    rows: s.rows.map(([kind, b0, b1, b2, stamp, handled, song, expected, bar]) => ({
      kind: kind as RowKind, b0, b1, b2, stampMs: orNaN(stamp), handledMs: orNaN(handled), songMs: orNaN(song), expectedMs: orNaN(expected), bar: orNaN(bar ?? null),
    })),
  };
}

/** The numbers a session is read by at a glance. */
export interface SessionSummary {
  keys: number;
  /** Median of handled minus stamped (how long the browser held a message before our code ran), ms. */
  deliveryMedianMs: number | null;
  /** Tempo mode: median of played minus due over the right notes, ms (positive = late). */
  offsetMedianMs: number | null;
  /** Tempo mode: the spread of that offset (half the range of its middle two thirds), ms. */
  offsetSpreadMs: number | null;
}

const NOTE_ON = 0x90;
const TYPE_MASK = 0xf0;

/** The value at a share (0 to 1) of the sorted values, read between neighbours. */
export function quantile(sorted: readonly number[], share: number): number | null {
  if (sorted.length === 0) return null;
  const at = (sorted.length - 1) * share;
  const low = Math.floor(at);
  const high = Math.ceil(at);
  return sorted[low]! + (sorted[high]! - sorted[low]!) * (at - low);
}

/** Half the width of the middle two thirds (16th to 84th percentile): a standard deviation that a few wild values do not move. */
export function spread(values: readonly number[]): number | null {
  if (values.length < 2) return null;
  const sorted = [...values].sort((a, b) => a - b);
  return (quantile(sorted, 0.84)! - quantile(sorted, 0.16)!) / 2;
}

export function summarizeSession(session: LogSession): SessionSummary {
  const presses = session.rows.filter((r) => r.kind === ROW_KIND.midi && (r.b0 & TYPE_MASK) === NOTE_ON && r.b2 > 0);
  const delivery = session.rows.filter((r) => r.kind === ROW_KIND.midi && Number.isFinite(r.stampMs) && Number.isFinite(r.handledMs)).map((r) => r.handledMs - r.stampMs);
  const offsets = session.rows.filter((r) => r.kind === ROW_KIND.correct && Number.isFinite(r.expectedMs)).map((r) => r.songMs - r.expectedMs);
  return { keys: presses.length, deliveryMedianMs: median(delivery), offsetMedianMs: median(offsets), offsetSpreadMs: spread(offsets) };
}

/**
 * Whether a session is worth saving: a key pressed (a note-on above velocity 0) or a note judged. A session that holds only
 * releases and pedals is not: the last key's release reaches the log after the piece ended and its next session began.
 */
export function sessionWorthKeeping(session: LogSession): boolean {
  return session.rows.some((r) => r.kind !== ROW_KIND.midi || ((r.b0 & TYPE_MASK) === NOTE_ON && r.b2 > 0));
}

const KIND_NAMES: Record<RowKind, string> = { 0: 'midi', 1: 'correct', 2: 'wrong', 3: 'missed' };
const fixed = (t: number) => (Number.isFinite(t) ? t.toFixed(3) : '');
const statLine = (name: string, s: IntervalStats) => `# ${name}: ${s.count} messages, interval mean ${s.meanMs?.toFixed(3) ?? '-'} ms, sd ${s.sdMs?.toFixed(3) ?? '-'} ms, min ${s.minMs?.toFixed(3) ?? '-'} ms, max ${s.maxMs?.toFixed(3) ?? '-'} ms`;

/**
 * Every session as one CSV file: `#` lines carry each session's numbers (pandas reads it with `comment='#'`), then one line
 * per row. `delivery_ms` is handled minus stamped; `offset_ms` played minus due (Tempo mode's right notes).
 */
export function logCsv(sessions: readonly LogSession[]): string {
  const lines = ['# Pianor MIDI timing log (ft_Y_27). Times in ms: stamp and handled on the browser clock, song and due on the song clock.'];
  sessions.forEach((s, i) => {
    const sum = summarizeSession(s);
    lines.push(`# session ${i + 1} "${s.label.replace(/["\n]/g, ' ')}": ${s.rows.length} rows, ${sum.keys} key presses, ${s.lost} rows lost, delivery median ${sum.deliveryMedianMs?.toFixed(2) ?? '-'} ms, Tempo offset median ${sum.offsetMedianMs?.toFixed(2) ?? '-'} ms spread ${sum.offsetSpreadMs?.toFixed(2) ?? '-'} ms`);
    const context = Object.entries(s.context).filter(([k]) => k !== 'score').map(([k, v]) => `${k}=${v.replace(/[;\n]/g, ' ')}`).join('; ');
    if (context) lines.push(`# session ${i + 1} context: ${context}`);
    lines.push(`# session ${i + 1} started: ${new Date(s.startedAt).toISOString()}`);
    // the notes the judge awaited, bar by bar, so a wrong note is read against them without the piece
    for (const bar of (s.context['score'] ?? '').split(SCORE_SEPARATOR)) if (bar) lines.push(`# session ${i + 1} ${bar}`);
    lines.push(statLine(`session ${i + 1} MIDI clock`, s.clock), statLine(`session ${i + 1} active sensing`, s.activeSensing));
    const review = reviewSession(s);
    lines.push(`# session ${i + 1} review: ${review.counts.correct} right, ${review.counts.wrong} wrong, ${review.counts.missed} missed; ${review.misjudged} pressed but not counted right`);
    for (const f of review.findings) lines.push(`# session ${i + 1} at ${f.songMs.toFixed(0)} ms: ${describeFinding(f)}`);
  });
  for (const spot of repeatedSpots(sessions)) lines.push(`# repeated: ${describeSpot(spot)}`);
  lines.push('session,kind,status,data1,data2,stamp_ms,handled_ms,song_ms,due_ms,delivery_ms,offset_ms,bar');
  sessions.forEach((s, i) => {
    for (const r of s.rows) {
      const midi = r.kind === ROW_KIND.midi;
      lines.push([
        i + 1, KIND_NAMES[r.kind], midi ? `0x${r.b0.toString(16).toUpperCase().padStart(2, '0')}` : '', r.b1, r.b2,
        fixed(r.stampMs), fixed(r.handledMs), fixed(r.songMs), fixed(r.expectedMs), fixed(r.handledMs - r.stampMs), fixed(r.songMs - r.expectedMs),
        Number.isFinite(r.bar) ? r.bar + 1 : '',
      ].join(','));
    }
  });
  return `${lines.join('\n')}\n`;
}
