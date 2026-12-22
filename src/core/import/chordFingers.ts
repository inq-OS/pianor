/**
 * The fingers of a chord read the right way up (core_08 rule 22). A chord's fingers stand in one column over or under it,
 * and some score files give that column to the notes from the wrong end, so the left hand's lowest note has its thumb. The
 * hand lies one way only on the keyboard (the right hand's thumb lowest, the left's highest), so a chord whose fingers all
 * run the other way had its column turned over: it is turned back. Any other odd fingering stays as the file has it, for the
 * linter to refuse. Pure.
 */
import type { Chart } from '../chart/schema.ts';

/** The notes with every turned-over column put right, and how many chords had one. */
export function chordFingersUpright(notes: readonly Chart['notes'][number][], handOf: (track: string) => 'LH' | 'RH' | null): { notes: Chart['notes']; turned: number } {
  const chords = new Map<string, number[]>();
  notes.forEach((n, i) => {
    if (n.finger === undefined) return;
    const key = `${n.track}|${n.tick}`;
    chords.set(key, [...(chords.get(key) ?? []), i]);
  });
  const out = notes.map((n) => ({ ...n }));
  let turned = 0;
  for (const chord of chords.values()) {
    const hand = handOf(notes[chord[0]!]!.track);
    if (chord.length < 2 || hand === null) continue;
    const up = [...chord].sort((a, b) => notes[a]!.midi - notes[b]!.midi);
    const fingers = up.map((i) => notes[i]!.finger!);
    if (!fingers.every((f, i) => i === 0 || (hand === 'RH' ? f < fingers[i - 1]! : f > fingers[i - 1]!))) continue;
    up.forEach((i, k) => (out[i]!.finger = fingers[fingers.length - 1 - k]!));
    turned++;
  }
  return { notes: out, turned };
}
