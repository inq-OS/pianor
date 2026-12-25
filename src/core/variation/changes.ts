/**
 * The changes that move notes of one hand (core_19 rule 3): `octave` and `widen`. Each takes a known phrase, its
 * argument and a seed, and returns the chart with the phrase's bars changed and the notes it moved, or a refusal. The gate
 * runs after, in `variation`. Pure.
 */
import type { ChartNote } from '../chart';
import { keyAt } from '../chart/key.ts';
import { diatonicIndex, spellingToMidi, type Spelling } from '../chart/pitch.ts';
import { Random } from '../random.ts';
import type { Change, KnownPhrase, Refusal } from './contract.ts';
import { notesIn } from './gate.ts';
import { handFor, inKey, keyNote, lineOf, rebuilt, refuse, shifted, tracksOf, type Changed } from './parts.ts';
import { mostlyOnLedgers, tuneProblem } from './tune.ts';

/** The widest interval `widen` makes: an octave (rule 3; the gate allows no wider leap). */
export const WIDEN_MAX = 8;

/** `octave`: every note of one hand in the phrase's bars an octave up (`arg` 1) or down (-1). */
export function octave(change: Extract<Change, { kind: 'octave' }>, phrase: KnownPhrase): Changed | Refusal {
  if (change.arg !== 1 && change.arg !== -1) return refuse('bad-argument', `octave takes 1 (up) or -1 (down), not ${String(change.arg)}`);
  const hand = handFor(change, phrase);
  const tracks = tracksOf(phrase.chart, hand);
  const notes = notesIn(phrase).filter((n) => tracks.has(n.track));
  if (notes.length === 0) return refuse('no-hand', `no ${hand} notes in bars ${phrase.bars.from + 1} to ${phrase.bars.to + 1}`);
  const to = new Map(notes.map((n) => [n, shifted(n.spelling, change.arg)]));
  if (mostlyOnLedgers(phrase.chart, to)) return refuse('ledger', `most of the ${hand} notes would stand on ledger lines they did not need`);
  return { hand, ...rebuilt(phrase.chart, to, { move: (n) => shifted(n.spelling, change.arg), fingers: true }) };
}

/**
 * `widen`: one step of the melody (a second between two notes of one hand) widened to the interval `arg` (3 a third ...
 * 8 an octave) by moving its second note away within the key; never the phrase's first or last note, never a note held
 * by a tie or sounding in a chord, nor one with an ornament (its neighbours belong to its place). The seed picks the step.
 */
export function widen(change: Extract<Change, { kind: 'widen' }>, phrase: KnownPhrase, seed: string): Changed | Refusal {
  if (!Number.isInteger(change.arg) || change.arg < 3 || change.arg > WIDEN_MAX) return refuse('bad-argument', `widen takes a third to an octave (3 to ${WIDEN_MAX}), not ${String(change.arg)}`);
  const chart = phrase.chart;
  const hand = handFor(change, phrase);
  const line = lineOf(phrase, tracksOf(chart, hand));
  if (line.length === 0) return refuse('no-hand', `no ${hand} notes in bars ${phrase.bars.from + 1} to ${phrase.bars.to + 1}`);
  const notes = line.map((l) => l.note);
  const others = chart.notes.filter((n) => tracksOf(chart, hand === 'RH' ? 'LH' : 'RH').has(n.track));
  const steps: { to: ChartNote; spelling: Spelling }[] = [];
  const ornamented = new Set((chart.ornaments ?? []).map((o) => `${o.track}@${o.tick}`));
  const spoilt = new Map<string, number>();
  for (let i = 1; i < line.length - 1; i++) {
    const a = line[i - 1]!;
    const b = line[i]!;
    if (!a.single || !b.single || b.note.tieNext || ornamented.has(`${b.note.track}@${b.note.tick}`)) continue;
    const size = diatonicIndex(b.note.spelling) - diatonicIndex(a.note.spelling);
    // a step of the key: both notes the key's own, so a chromatic neighbour is never taken for a step
    if (Math.abs(size) !== 1 || !inKey(chart, a.note) || !inKey(chart, b.note)) continue;
    const spelling = keyNote(keyAt(chart.keyMap, b.note.tick).fifths, diatonicIndex(a.note.spelling) + size * (change.arg - 1));
    const problem = tuneProblem(chart, notes, i, spellingToMidi(spelling), others);
    if (problem) spoilt.set(problem, (spoilt.get(problem) ?? 0) + 1);
    else steps.push({ to: b.note, spelling });
  }
  if (steps.length === 0) {
    const why = [...spoilt].map(([p, n]) => `${p} ${n}`).join(', ');
    return refuse('nothing-to-change', `no step of the ${hand} melody inside the phrase to widen${why ? ` without spoiling the tune (${why})` : ''}`);
  }
  const step = new Random(`variation#widen#${seed}`).pick(steps);
  return { hand, ...rebuilt(chart, new Map([[step.to, step.spelling]]), null) };
}
