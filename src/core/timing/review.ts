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
 * - `double`: a wrong key that repeats the right key just judged, within `DOUBLE_MS` (a key bounce or a second strike).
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
  let lastRight: LogRow | null = null;
  for (const r of rows) {
    if (r.kind === ROW_KIND.correct) {
      counts.correct++;
      lastRight = r;
    } else if (r.kind === ROW_KIND.missed) {
      counts.missed++;
      const key = r.b2;
      const near = notRight
        .filter((p) => p.b1 === key && p.songMs - r.songMs <= LATE_LOOK_MS && r.songMs - p.songMs <= EARLY_LOOK_MS)
        .sort((a, b) => Math.abs(a.songMs - r.songMs) - Math.abs(b.songMs - r.songMs))[0];
      if (!near) findings.push({ kind: 'unplayed', songMs: r.songMs, key, awaited: key, deltaMs: null });
      else {
        const deltaMs = near.songMs - r.songMs;
        findings.push({ kind: deltaMs >= 0 ? 'late' : 'early', songMs: r.songMs, key, awaited: key, deltaMs });
        if (deltaMs >= 0) lateMissed.push({ key, songMs: r.songMs });
      }
    } else if (r.kind === ROW_KIND.wrong) {
      counts.wrong++;
      const spilled = lateMissed.find((m) => m.key === r.b1 && r.songMs >= m.songMs && r.songMs - m.songMs <= LATE_LOOK_MS);
      if (spilled) findings.push({ kind: 'late-into-next', songMs: r.songMs, key: r.b1, awaited: r.b2, deltaMs: r.songMs - spilled.songMs });
      else if (lastRight && lastRight.b1 === r.b1 && r.songMs - lastRight.songMs <= DOUBLE_MS) {
        findings.push({ kind: 'double', songMs: r.songMs, key: r.b1, awaited: r.b2, deltaMs: r.songMs - lastRight.songMs });
      } else findings.push({ kind: 'other-key', songMs: r.songMs, key: r.b1, awaited: r.b2, deltaMs: null });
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
