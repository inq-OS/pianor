/**
 * A printed number fitted to the keys every supported keyboard has (ft_1_59 rule 2), where it enters the game: the
 * corpus keeps the print's true heights (core_08 rule 19), the game plays only the 61 keys. Pure.
 */
import { PIECE_HIGH, PIECE_LOW, spellingToMidi, type Spelling } from '../chart/pitch.ts';
import type { Chart } from '../chart/schema.ts';

export interface KeyboardFit {
  chart: Chart;
  /** Octaves the whole number moved (up is positive); 0 when it fitted or had to be folded. */
  octaves: number;
  /** Notes, graces and ornament notes moved by octaves into the keys when no whole octave fits the number (a note folded onto a key its chord already holds is dropped, and counted). */
  folded: number;
}

const OCTAVE = 12;

/**
 * The number as the game plays it on the 61 keys. A number that fits is returned as it is. One that fits once moved
 * moves whole by the fewest octaves, so every interval stays. One that no whole octave fits keeps its height and only the notes
 * outside them move by octaves to the nearest key of the same name. `AX-3 provisional:` whole octaves first, then
 * folding (TODO(R2) in ft_1_59 rule 2).
 */
export function fitToKeyboard(chart: Chart): KeyboardFit {
  const pitches = [...chart.notes.map((n) => n.midi), ...(chart.graces ?? []).map((g) => g.pitch.midi), ...(chart.ornaments ?? []).flatMap((o) => [o.upper?.midi, o.lower?.midi].filter((m): m is number => m !== undefined))];
  if (pitches.length === 0) return { chart, octaves: 0, folded: 0 };
  const low = Math.min(...pitches);
  const high = Math.max(...pitches);
  if (low >= PIECE_LOW && high <= PIECE_HIGH) return { chart, octaves: 0, folded: 0 };
  // the fewest whole octaves that bring every pitch onto the keys, if any do (a span of 61 keys fits only from a C)
  const octaves = low < PIECE_LOW ? Math.ceil((PIECE_LOW - low) / OCTAVE) : -Math.ceil((high - PIECE_HIGH) / OCTAVE);
  if (low + octaves * OCTAVE >= PIECE_LOW && high + octaves * OCTAVE <= PIECE_HIGH) return { chart: moved(chart, () => octaves, () => octaves), octaves, folded: 0 };
  let folded = 0;
  const into = (midi: number) => (midi < PIECE_LOW ? Math.ceil((PIECE_LOW - midi) / OCTAVE) : midi > PIECE_HIGH ? -Math.ceil((midi - PIECE_HIGH) / OCTAVE) : 0);
  // a grace or an ornament's note moves with its main note, so it stays above or below it, and alone only if still outside
  const mains = new Map<string, number>();
  for (const n of chart.notes) if (!mains.has(placeOf(n))) mains.set(placeOf(n), into(n.midi));
  const fold = (midi: number, main = 0): number => {
    const by = main + into(midi + main * OCTAVE);
    if (by !== 0) folded++;
    return by;
  };
  return { chart: moved(chart, (m) => fold(m), (m, place) => fold(m, mains.get(place) ?? 0)), octaves: 0, folded };
}

const placeOf = (x: { track: string; voice: number; tick: number }) => `${x.track}|${x.voice}|${x.tick}`;

/** The chart with every note moved by `note(midi)` octaves and every grace and ornament note by `near(midi, its main note's place)`, its range following the notes. */
function moved(chart: Chart, note: (midi: number) => number, near: (midi: number, place: string) => number): Chart {
  const shift = <P extends { midi: number; spelling: Spelling }>(p: P, octaves: number): P => {
    if (octaves === 0) return p;
    const spelling = { ...p.spelling, octave: p.spelling.octave + octaves };
    return { ...p, spelling, midi: spellingToMidi(spelling) };
  };
  // folding can lay two notes sounding together in one hand on one key: it is pressed once, so the moved one goes
  const shifted = chart.notes.map((n) => shift(n, note(n.midi)));
  const keyOf = (n: Chart['notes'][number]) => `${placeOf(n)}|${n.midi}`;
  const sounding = new Set(shifted.filter((n, i) => n === chart.notes[i]).map(keyOf));
  const notes = shifted.filter((n, i) => {
    if (n === chart.notes[i]) return true;
    if (sounding.has(keyOf(n))) return false;
    sounding.add(keyOf(n));
    return true;
  });
  const midis = notes.map((n) => n.midi);
  return {
    ...chart,
    notes,
    ...(chart.graces ? { graces: chart.graces.map((g) => ({ ...g, pitch: shift(g.pitch, near(g.pitch.midi, placeOf(g))) })) } : {}),
    ...(chart.ornaments ? { ornaments: chart.ornaments.map((o) => ({ ...o, ...(o.upper ? { upper: shift(o.upper, near(o.upper.midi, placeOf(o))) } : {}), ...(o.lower ? { lower: shift(o.lower, near(o.lower.midi, placeOf(o))) } : {}) })) } : {}),
    range: midis.length > 0 ? { low: Math.min(...midis), high: Math.max(...midis) } : chart.range,
  };
}
