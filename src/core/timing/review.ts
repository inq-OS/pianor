/**
 * The review of a logged pass (ft_Y_27 rule 8): reads a session of the MIDI timing log and finds the notes the judge marked
 * missed or wrong although the key was pressed: late after its window, early before it, a late key counted as a wrong key of
 * the next note, or a key the keyboard sent twice. What is left is a note truly not played or a truly other key.
 * Pure: it reads the rows the game saved, nothing else.
 */
import { midiToSpelling, noteName } from '../chart/pitch';
import { ROW_KIND, type LogRow, type LogSession } from './midiLog';

/**
 * - `late`: a missed note whose key came after its window closed (ignored, or taken as a wrong key of the next note).
 * - `early`: a missed note whose key came before its window opened (ignored too).
 * - `unplayed`: a missed note with no press of its key near it.
 * - `late-into-next`: a wrong key that is the missed note before it, pressed late into the next note's window.
 * - `double`: a wrong key that repeats a right key (of a chord too), within `DOUBLE_MS` (a key bounce or a second strike).
 * - `other-key`: a wrong key that is none of these.
 */
export type FindingKind = 'late' | 'early' | 'unplayed' | 'late-into-next' | 'double' | 'other-key';

export interface Finding {
  kind: FindingKind;
  /** When the judge said it (song clock, ms): a missed note's window end, a wrong key's press. */
  songMs: number;
  /** The key the finding is about (pressed, or awaited for a missed note). */
  key: number;
  /** The key the judge awaited. */
  awaited: number;
  /** The bar of the note (0-based), when the log knows it. */
  bar: number | null;
  /** The press against `songMs` (late/early) or against the press before it (late-into-next, double), ms; null when none. */
  deltaMs: number | null;
}

export interface PassReview {
  counts: { correct: number; wrong: number; missed: number };
  findings: Finding[];
  /** Findings where the key was pressed but the judge did not take it as right: every kind but `unplayed` and `other-key`. */
  misjudged: number;
}

/** How long after a missed note's window a press of its key is still taken as that note played late, ms. */
export const LATE_LOOK_MS = 1000;
/** How long before a missed note's window ended a press of its key is still taken as that note played early, ms. */
export const EARLY_LOOK_MS = 1500;
/** A wrong key that repeats the right key judged this soon before it is a double, ms. */
export const DOUBLE_MS = 150;

const NOTE_ON = 0x90;
const barOf = (r: LogRow): number | null => (Number.isFinite(r.bar) ? r.bar : null);
const isPress = (r: LogRow) => r.kind === ROW_KIND.midi && (r.b0 & 0xf0) === NOTE_ON && r.b2 > 0;

export function reviewSession(session: LogSession): PassReview {
  const rows = session.rows;
  // each judged key took the newest press of that key before it; a press no right note took (ignored, or judged wrong) may
  // still be a missed note's key
  const used = new Set<number>();
  const usedRight = new Set<number>();
  rows.forEach((r, i) => {
    if (r.kind !== ROW_KIND.correct && r.kind !== ROW_KIND.wrong) return;
    for (let j = i - 1; j >= 0; j--) {
      if (isPress(rows[j]!) && rows[j]!.b1 === r.b1 && !used.has(j)) {
        used.add(j);
        if (r.kind === ROW_KIND.correct) usedRight.add(j);
        return;
      }
    }
  });
  const notRight = rows.map((r, i) => (isPress(r) && !usedRight.has(i) ? r : null)).filter((r): r is LogRow => r !== null);

  const counts = { correct: 0, wrong: 0, missed: 0 };
  const findings: Finding[] = [];
  const lateMissed: { key: number; songMs: number }[] = [];
  const lastRight = new Map<number, LogRow>();
  for (const r of rows) {
    if (r.kind === ROW_KIND.correct) {
      counts.correct++;
      lastRight.set(r.b1, r);
    } else if (r.kind === ROW_KIND.missed) {
      counts.missed++;
      const key = r.b2;
      const near = notRight
        .filter((p) => p.b1 === key && p.songMs - r.songMs <= LATE_LOOK_MS && r.songMs - p.songMs <= EARLY_LOOK_MS)
        .sort((a, b) => Math.abs(a.songMs - r.songMs) - Math.abs(b.songMs - r.songMs))[0];
      if (!near) findings.push({ kind: 'unplayed', songMs: r.songMs, key, awaited: key, deltaMs: null, bar: barOf(r) });
      else {
        const deltaMs = near.songMs - r.songMs;
        findings.push({ kind: deltaMs >= 0 ? 'late' : 'early', songMs: r.songMs, key, awaited: key, deltaMs, bar: barOf(r) });
        if (deltaMs >= 0) lateMissed.push({ key, songMs: r.songMs });
      }
    } else if (r.kind === ROW_KIND.wrong) {
      counts.wrong++;
      const spilled = lateMissed.find((m) => m.key === r.b1 && r.songMs >= m.songMs && r.songMs - m.songMs <= LATE_LOOK_MS);
      const before = lastRight.get(r.b1);
      if (spilled) findings.push({ kind: 'late-into-next', songMs: r.songMs, key: r.b1, awaited: r.b2, deltaMs: r.songMs - spilled.songMs, bar: barOf(r) });
      else if (before && r.songMs - before.songMs <= DOUBLE_MS) {
        findings.push({ kind: 'double', songMs: r.songMs, key: r.b1, awaited: r.b2, deltaMs: r.songMs - before.songMs, bar: barOf(r) });
      } else findings.push({ kind: 'other-key', songMs: r.songMs, key: r.b1, awaited: r.b2, deltaMs: null, bar: barOf(r) });
    }
  }
  const misjudged = findings.filter((f) => f.kind !== 'unplayed' && f.kind !== 'other-key').length;
  return { counts, findings, misjudged };
}

const name = (midi: number) => noteName(midiToSpelling(midi));
const msText = (v: number) => `${Math.round(Math.abs(v))} ms`;

/** One finding in plain words, for the maintainer's timing page and the CSV. */
export function describeFinding(f: Finding): string {
  switch (f.kind) {
    case 'late': return `${name(f.key)} marked missed: its key came ${msText(f.deltaMs!)} after its window closed`;
    case 'early': return `${name(f.key)} marked missed: its key came before its window opened (${msText(f.deltaMs!)} before it closed)`;
    case 'unplayed': return `${name(f.key)} not played`;
    case 'late-into-next': return `${name(f.key)} pressed late, counted as a wrong key for ${name(f.awaited)}`;
    case 'double': return `${name(f.key)} sent twice within ${msText(f.deltaMs!)}, the second counted as a wrong key for ${name(f.awaited)}`;
    case 'other-key': return `${name(f.key)} instead of ${name(f.awaited)}`;
  }
}

/** A note marked wrong or missed in more than one pass of the same piece. */
export interface RepeatedSpot {
  /** The piece (the session's context, else its label). */
  piece: string;
  /** 0-based. */
  bar: number;
  /** The key awaited there. */
  awaited: number;
  /** Passes of the piece in which it was marked, and passes of the piece logged. */
  passes: number;
  of: number;
  /** Of those, passes in which its key was pressed after all (a finding other than not played or another key). */
  pressedAfterAll: number;
}

/**
 * The spots marked wrong or missed in two passes of a piece or more (ft_Y_27 rule 8): where to look first, with no one having
 * to say where it went wrong. Screen sessions are no passes. Most marked first.
 */
export function repeatedSpots(sessions: readonly LogSession[]): RepeatedSpot[] {
  const pieces = new Map<string, LogSession[]>();
  for (const s of sessions) {
    if (s.label.startsWith('screen:')) continue;
    const piece = s.context['piece'] ?? s.label.slice(s.label.indexOf(':') + 1);
    pieces.set(piece, [...(pieces.get(piece) ?? []), s]);
  }
  const spots: RepeatedSpot[] = [];
  for (const [piece, passes] of pieces) {
    const marked = new Map<string, { bar: number; awaited: number; passes: number; pressedAfterAll: number }>();
    for (const pass of passes) {
      const seen = new Map<string, boolean>();
      for (const f of reviewSession(pass).findings) {
        if (f.bar === null) continue;
        const key = `${f.bar}:${f.awaited}`;
        seen.set(key, (seen.get(key) ?? false) || (f.kind !== 'unplayed' && f.kind !== 'other-key'));
      }
      for (const [key, pressed] of seen) {
        const [bar, awaited] = key.split(':').map(Number) as [number, number];
        const spot = marked.get(key) ?? { bar, awaited, passes: 0, pressedAfterAll: 0 };
        spot.passes++;
        if (pressed) spot.pressedAfterAll++;
        marked.set(key, spot);
      }
    }
    for (const spot of marked.values()) if (spot.passes >= 2) spots.push({ piece, ...spot, of: passes.length });
  }
  return spots.sort((a, b) => b.passes - a.passes || a.piece.localeCompare(b.piece) || a.bar - b.bar);
}

/** One repeated spot in plain words. */
export function describeSpot(s: RepeatedSpot): string {
  return `${s.piece}, bar ${s.bar + 1}, ${name(s.awaited)}: marked in ${s.passes} of ${s.of} passes, its key pressed after all in ${s.pressedAfterAll}`;
}
