/**
 * Where a score read by machine or typed by a stranger may hold a misread note (ft_Y_04): easy music repeats its bars, so a
 * bar that is another one note for note but for a single note is either the composer's small change or a misreading. A hint
 * for whoever has the print, never a verdict: nothing is changed or refused by it. Pure.
 */
import type { Chart, ChartNote } from '../chart/schema.ts';
import { noteName } from '../chart/pitch.ts';
import { printedBar } from '../chart/shortBars.ts';

export interface NearCopy {
  /** Printed bar numbers, as the hints say them. */
  readonly bar: number;
  readonly track: string;
  readonly note: ChartNote;
  /** The bars that have `other` in its place and are the same in all else. */
  readonly copies: readonly number[];
  readonly other: ChartNote;
}

/** A bar of fewer notes than this is like another by chance. `AX-3 provisional:` */
const LEAST_NOTES = 3;

interface Bar { readonly notes: readonly ChartNote[]; readonly sounds: readonly string[] }

/** The notes of a bar left over when each note of the other has taken away one that sounds the same: a unison written twice counts as two. */
function left(bar: Bar, other: Bar): ChartNote[] {
  const sounds = [...other.sounds];
  return bar.notes.filter((_, i) => {
    const at = sounds.indexOf(bar.sounds[i]!);
    if (at >= 0) sounds.splice(at, 1);
    return at < 0;
  });
}

/**
 * Every bar of a hand that has no exact copy but is one note away from others: told once for the note it has in place of the
 * most of them. Two bars that differ from each other are told once, from the first. Chords are compared as sets of notes; ties
 * and fingers are not compared.
 */
export function nearCopies(chart: Chart): NearCopy[] {
  const found: NearCopy[] = [];
  for (const track of chart.tracks.filter((t) => t.role === 'play').map((t) => t.id)) {
    const bars = chart.bars.map(({ index, startTick }) => {
      const notes = chart.notes.filter((n) => n.track === track && n.bar === index);
      const at = (n: ChartNote) => `${n.tick - startTick}:${n.dur}`;
      return { index, notes, at, sounds: notes.map((n) => `${at(n)}:${n.midi}`), rhythm: notes.map(at).sort().join(' ') };
    }).filter((b) => b.notes.length >= LEAST_NOTES);
    const told = new Set<string>();
    for (const bar of bars) {
      const alike = bars.filter((b) => b !== bar && b.rhythm === bar.rhythm).map((b) => ({
        index: b.index, notes: left(bar, b), others: left(b, bar),
      }));
      if (alike.some((b) => b.notes.length === 0)) continue;
      const groups = new Map<string, { note: ChartNote; other: ChartNote; copies: number[] }>();
      for (const { index, notes: [note, ...more], others: [other] } of alike) {
        if (!note || !other || more.length > 0 || told.has(`${index} ${bar.index}`)) continue;
        const key = `${bar.at(note)}:${note.midi}:${other.midi}`;
        groups.set(key, { note, other, copies: [...(groups.get(key)?.copies ?? []), index] });
      }
      const most = [...groups.values()].sort((a, b) => b.copies.length - a.copies.length)[0];
      if (!most) continue;
      for (const index of most.copies) told.add(`${bar.index} ${index}`);
      found.push({ ...most, bar: printedBar(chart, bar.index), track, copies: most.copies.map((index) => printedBar(chart, index)) });
    }
  }
  return found;
}

const sameLetter = ({ note, other }: NearCopy) => note.spelling.step === other.spelling.step && note.spelling.octave === other.spelling.octave;

/** The hints as lines, those that differ only by a sharp or flat first. `before` is how many bars of the score were cut off in front. */
export function nearCopyLines(chart: Chart, before = 0): string[] {
  const hand = (id: string) => (chart.tracks.find((t) => t.id === id)?.hand === 'LH' ? 'left hand' : 'right hand');
  const near = nearCopies(chart);
  return [...near.filter(sameLetter), ...near.filter((n) => !sameLetter(n))].map((n) =>
    `bar ${n.bar + before} (${hand(n.track)}): ${noteName(n.note.spelling)}, where ${n.copies.length === 1 ? 'bar' : 'bars'} ${n.copies.map((b) => b + before).join(', ')}, otherwise the same, ${n.copies.length === 1 ? 'has' : 'have'} ${noteName(n.other.spelling)}`);
}
