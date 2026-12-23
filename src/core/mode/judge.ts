/** What a wrong key missed on a tune turned minor or major (ft_1_76 rule 5), and whether a round counts (rule 6). Pure. */
import { diatonicIndex, midiToSpelling, spellingToMidi } from '../chart/pitch.ts';
import { transposeCounts } from '../transpose/judge.ts';
import { MODE_RULES } from './progress.ts';
import type { ModeRound } from './round.ts';

/** The note's own letter in the wrong colour, its sign what is missing; or the way to the right key, and how many letters. */
export type ModeMiss = { readonly miss: 'sign'; readonly alter: number } | { readonly miss: 'away'; readonly up: boolean; readonly letters: number };

/** What the key `played` missed for note `index`; `null` for the right key. */
export function modeMiss(round: ModeRound, index: number, played: number): ModeMiss | null {
  const { spelling, midi } = round.turned.notes[index]!;
  if (played === midi) return null;
  const letter = [-1, 0, 1].some((alter) => spellingToMidi({ ...spelling, alter }) === played);
  // E for E flat, or E flat for E; F for E is the next key and not E sharp
  if (letter && (played === round.written.notes[index]!.midi || spelling.alter !== 0)) return { miss: 'sign', alter: spelling.alter };
  return { miss: 'away', up: midi > played, letters: Math.max(1, Math.abs(diatonicIndex(midiToSpelling(played, spelling.alter < 0)) - diatonicIndex(spelling))) };
}

/** Whether a round counts: every changed note asked was right at the first key, and enough of the others. */
export function modeCounts(round: Pick<ModeRound, 'changed' | 'asked'>, missed: ReadonlySet<number>, rules: { readonly firstTry: number } = MODE_RULES): boolean {
  const changed = new Set(round.changed);
  return !round.asked.some((i) => changed.has(i) && missed.has(i)) && transposeCounts(round.asked.filter((i) => !changed.has(i)), missed, rules);
}
