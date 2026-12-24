/**
 * The phrase the student has just played, found in the keys they pressed (ft_1_82 rule 15): what a character answers. Its
 * rhythm in beats, a beat being the note length they played most, so it says nothing of how well it was played. Pure.
 */
import type { Phrase } from '../sound/sceneVoices.ts';
import { MS_PER_SECOND } from '../chart/index.ts';

/** AX-3 provisional, all of them. */
const LAST_PHRASE = {
  /** Keys pressed within so many seconds are one chord: its top note is the tune's. */
  together: 0.06,
  /** A wait of so many beats ends a phrase, if it is this many seconds; one of the second number always does. */
  pauses: 3.5,
  pause: [1.5, 3],
  /** The fewest and the most notes of one. */
  notes: [4, 9],
  /** Lengths are read in parts of a beat this fine, so that an uneven hand is no odd rhythm. */
  grid: 0.5,
  /** The last note, whose length nobody waited for, in beats. */
  last: 2,
} as const;
/** So many presses are enough to find the last phrase in, chords and all. */
export const PRESSES_KEPT = 40;

export interface Press {
  readonly midi: number;
  readonly atMs: number;
}

/** The last phrase of `presses` (oldest first), or null where they hold none: too few notes, or none in one breath. */
export function lastPhrase(presses: readonly Press[]): Phrase | null {
  const { together, pause, pauses, notes: [fewest, most], grid, last } = LAST_PHRASE;
  const tune: { midi: number; at: number }[] = [];
  for (const { midi, atMs } of presses) {
    const at = atMs / MS_PER_SECOND, before = tune.at(-1);
    if (before && at - before.at <= together) before.midi = Math.max(before.midi, midi);
    else tune.push({ midi, at });
  }
  const near = tune.slice(-most - 1);
  const waits = near.slice(1).map((n, i) => n.at - near[i]!.at).sort((a, b) => a - b);
  const beat = waits[Math.floor(waits.length / 2)];
  if (beat === undefined) return null;
  // back from the end to a real pause; in playing that never stops, to the longest wait there is
  const wait = (i: number) => near[i]!.at - near[i - 1]!.at;
  const starts = near.flatMap((_, i) => (i > 0 && near.length - i >= fewest ? [i] : []));
  const paused = near.reduce((found, _, i) => (i > 0 && wait(i) > Math.min(pause[1], Math.max(pause[0], pauses * beat)) ? i : found), 0);
  const longest = starts.reduce<number | null>((best, i) => (best === null || wait(i) > wait(best) * 1.2 ? i : best), null);
  const start = paused > 0 ? paused : near.length > most ? longest! : 0;
  const phrase = near.slice(start);
  if (phrase.length < fewest) return null;
  let at = 0;
  return phrase.map(({ midi }, i) => {
    const len = i < phrase.length - 1 ? Math.max(grid, Math.round((phrase[i + 1]!.at - phrase[i]!.at) / beat / grid) * grid) : last;
    const note = { at, len, midi };
    at += len;
    return note;
  });
}
