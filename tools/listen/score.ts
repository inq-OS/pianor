/**
 * Scores what the listener (`src/core/listen`, ft_Y_25) heard in a recording against the keys that were really struck, as a
 * player piano wrote them down. Pure: `measure-cli.ts` reads the files and runs the listener.
 */
import type { HeardNote } from '../../src/core/listen/listener';

/** A key really struck, in ms from the start of the recording. */
export interface TrueNote {
  midi: number;
  onMs: number;
  offMs: number;
}

/** Keys struck together: what a Wait mode step awaits. */
export interface TrueStep {
  onMs: number;
  keys: number[];
}

/** What the listener is told to await: the right keys, keys a whole tone off them (does it invent them?), or nothing. */
export type AwaitedMode = 'right' | 'off' | 'none';

/** How an invented key stands to the keys struck at that moment. */
export type InventedKind = 'again' | 'octave' | 'overtone' | 'neighbour' | 'other' | 'noStrike';

export interface ListenScore {
  notes: number;
  found: number;
  missed: number;
  steps: number;
  /** Steps heard with all their keys and no other. */
  cleanSteps: number;
  invented: Partial<Record<InventedKind, number>>;
  /** Heard strike less the true one, for each note found (ms). */
  errorsMs: number[];
}

/** Notes this close together are one step (ms). */
const TOGETHER_MS = 50;
/** A heard key belongs to a true one within this of it (ms): the player piano's own delay is part of it. */
const MATCH_MS = 150;
/** The next step's keys are awaited this long after a step's strike (ms), when the listener has surely answered. */
const STEP_OVER_MS = 300;

/** Reads lines of `onset offset midi` in seconds (the MAPS set's labels), in order of onset. */
export function parseKeyList(text: string): TrueNote[] {
  return text.split(/\r?\n/).map((line) => line.trim().split(/\s+/).map(Number))
    .filter((f) => f.length >= 3 && f.slice(0, 3).every(Number.isFinite))
    .map(([on, off, midi]) => ({ midi: midi!, onMs: Math.round(on! * 1e6) / 1000, offMs: Math.round(off! * 1e6) / 1000 }))
    .sort((a, b) => a.onMs - b.onMs || a.midi - b.midi);
}

export function stepsOf(notes: readonly TrueNote[]): TrueStep[] {
  const steps: TrueStep[] = [];
  for (const { midi, onMs } of notes) {
    const last = steps.at(-1);
    if (last && onMs - last.onMs <= TOGETHER_MS) last.keys.push(midi);
    else steps.push({ onMs, keys: [midi] });
  }
  return steps;
}

export function awaitedAt(steps: readonly TrueStep[], ms: number, mode: AwaitedMode): number[] {
  const step = steps.find((s) => s.onMs + STEP_OVER_MS > ms);
  if (!step || mode === 'none') return [];
  return mode === 'right' ? step.keys : step.keys.map((k) => k + 2);
}

function kindOf(midi: number, keys: readonly number[]): InventedKind {
  if (keys.length === 0) return 'noStrike';
  if (keys.includes(midi)) return 'again';
  const gaps = keys.map((k) => midi - k);
  if (gaps.some((g) => Math.abs(g) % 12 === 0)) return 'octave';
  if (gaps.some((g) => Math.abs(g) <= 2)) return 'neighbour';
  return gaps.some((g) => [19, 28, 31, 34].includes(Math.abs(g))) ? 'overtone' : 'other';
}

export function scoreHeard(truth: readonly TrueNote[], heard: readonly HeardNote[]): ListenScore {
  const steps = stepsOf(truth);
  const stepOf = new Map(truth.map((n) => [n, steps.filter((s) => s.onMs <= n.onMs).at(-1)!]));
  const open = new Set(truth);
  const spoiled = new Set<TrueStep>();
  const score: ListenScore = { notes: truth.length, found: 0, missed: 0, steps: steps.length, cleanSteps: 0, invented: {}, errorsMs: [] };
  for (const { kind, midi, timeMs } of heard) {
    if (kind !== 'on') continue;
    const distance = (n: { onMs: number }) => Math.abs(timeMs - n.onMs);
    const match = [...open].filter((n) => n.midi === midi && distance(n) <= MATCH_MS).sort((a, b) => distance(a) - distance(b))[0];
    if (match) {
      open.delete(match);
      score.found++;
      score.errorsMs.push(timeMs - match.onMs);
      continue;
    }
    const near = steps.filter((s) => distance(s) <= MATCH_MS);
    near.forEach((s) => spoiled.add(s));
    const what = kindOf(midi, near.flatMap((s) => s.keys));
    score.invented[what] = (score.invented[what] ?? 0) + 1;
  }
  score.missed = open.size;
  open.forEach((n) => spoiled.add(stepOf.get(n)!));
  score.cleanSteps = steps.length - spoiled.size;
  return score;
}

export function sumScores(scores: readonly ListenScore[]): ListenScore {
  const total: ListenScore = { notes: 0, found: 0, missed: 0, steps: 0, cleanSteps: 0, invented: {}, errorsMs: [] };
  for (const s of scores) {
    for (const key of ['notes', 'found', 'missed', 'steps', 'cleanSteps'] as const) total[key] += s[key];
    for (const [kind, n] of Object.entries(s.invented) as [InventedKind, number][]) total.invented[kind] = (total.invented[kind] ?? 0) + n;
    total.errorsMs.push(...s.errorsMs);
  }
  return total;
}
