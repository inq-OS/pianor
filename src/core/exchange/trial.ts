/**
 * The home trial read from the game (ft_1_21.AC36, AC30): of what the trial sheet asks the maintainer to watch, the game
 * counts three itself. Keys pressed while the visitor plays (the turn), wrong keys that play the question again where the
 * answer differs (an echo, the tug's old failure), and an exchange left before its end; and from its records, whether the
 * student came back on other days. Pure.
 */
import type { Chart } from '../chart';
import type { DayString } from '../contracts';
import type { ExchangeRecord } from './answer';

export interface Onset {
  readonly tick: number;
  readonly midis: readonly number[];
  /** The phrase's note indexes that start here. */
  readonly notes: readonly number[];
}

/** A phrase's onsets: the keys of its played tracks that start together, in order (accompaniment is heard, never played). */
export function playOnsets(chart: Chart): Onset[] {
  const play = new Set(chart.tracks.filter((t) => t.role === 'play').map((t) => t.id));
  const byTick = new Map<number, { midis: number[]; notes: number[] }>();
  chart.notes.forEach((n, i) => {
    if (!play.has(n.track)) return;
    const at = byTick.get(n.tick) ?? { midis: [], notes: [] };
    at.midis.push(n.midi);
    at.notes.push(i);
    byTick.set(n.tick, at);
  });
  return [...byTick.entries()].sort((a, b) => a[0] - b[0]).map(([tick, o]) => ({ tick, ...o }));
}

/**
 * Whether a wrong key echoes the question: it is a key of the question's onset at the same place (counted in onsets) as the
 * answer's awaited onset. `awaiting` holds the answer's note indexes awaited now, as the judge gives them.
 */
export function isEcho(question: Chart, answer: Chart, awaiting: readonly number[], midi: number): boolean {
  const first = awaiting[0];
  if (first === undefined) return false;
  const place = playOnsets(answer).findIndex((o) => o.notes.includes(first));
  return place >= 0 && (playOnsets(question)[place]?.midis.includes(midi) ?? false);
}

/** What the grown-ups' table says of one player's last exchanges. */
export interface TrialReadout {
  /** The last `TRIAL_LAST` outcomes, newest first. */
  readonly last: readonly ExchangeRecord['outcome'][];
  /** Echoes and keys out of turn in those exchanges. */
  readonly echoes: number;
  readonly early: number;
  /** Days with an exchange in the last `TRIAL_DAYS` days, today's included. */
  readonly days: number;
}

/** `AX-3 provisional:` three exchanges, as the trial asks; a week back for coming back. */
export const TRIAL_LAST = 3;
export const TRIAL_DAYS = 7;

/** What the readout reads of a record: a saved one (its optional counts may read as undefined) or one just made. */
export type TrialRecord = Pick<ExchangeRecord, 'at' | 'outcome'> & { readonly turns: readonly { readonly outOfTurn?: number | undefined; readonly echoes?: number | undefined }[] };

/** The readout of a player's exchange records, or null when they have none. */
export function trialReadout(records: readonly TrialRecord[], today: DayString, dayOf: (iso: string) => DayString): TrialReadout | null {
  if (records.length === 0) return null;
  const newest = [...records].sort((a, b) => b.at.localeCompare(a.at));
  const last = newest.slice(0, TRIAL_LAST);
  const turns = last.flatMap((r) => r.turns);
  const back = (d: DayString) => Math.round((Date.parse(`${today}T00:00:00Z`) - Date.parse(`${d}T00:00:00Z`)) / 86_400_000);
  const days = new Set(records.map((r) => dayOf(r.at)).filter((d) => back(d) >= 0 && back(d) < TRIAL_DAYS));
  return {
    last: last.map((r) => r.outcome),
    echoes: turns.reduce((sum, t) => sum + (t.echoes ?? 0), 0),
    early: turns.reduce((sum, t) => sum + (t.outOfTurn ?? 0), 0),
    days: days.size,
  };
}
