/**
 * The bare piano's staff (ft_1_07.AC11): every key played stands on a grand staff as it sounds, a column after a column, with
 * its name, sharp or flat and ledger lines. Only pitch is written: heads without stems, no meter and no bar lines, since
 * nothing here measures time. Pure: the scene hands it the keys and draws the layout.
 */
import { PIECE_HIGH, PIECE_LOW, midiToSpelling, type Chart } from '../chart';
import { NOTE_TICKS, PPQ } from '../chart/time';
import { layoutStaff, type StaffLayout, type StaffLayoutOptions } from './staff';

/**
 * `columns`: how many the staff holds before it is cleared: a scale, each with room for the names of a chord; `togetherMs`: keys this close to the first of a column stand in it
 * as a chord, for a hand never lands at once. AX-3 provisional.
 */
export const BARE_PIANO = { columns: 8, togetherMs: 80 } as const;

/** The keys pressed at one moment, lowest first, and when the first of them was. */
export interface PlayedColumn {
  readonly atMs: number;
  readonly keys: readonly number[];
}

/** The staff after `midi` is pressed: in the last column when pressed with it, else in the next one; a full staff begins anew. */
export function pressBare(played: readonly PlayedColumn[], midi: number, atMs: number): readonly PlayedColumn[] {
  const last = played.at(-1);
  // either way: the audio clock may read two keys of one moment a few ms out of order
  if (last && Math.abs(atMs - last.atMs) <= BARE_PIANO.togetherMs) {
    if (last.keys.includes(midi)) return played;
    return [...played.slice(0, -1), { ...last, keys: [...last.keys, midi].sort((a, b) => a - b) }];
  }
  const column = { atMs, keys: [midi] };
  return played.length >= BARE_PIANO.columns ? [column] : [...played, column];
}

/** From middle C up on the treble staff, under it on the bass. */
const MIDDLE_C = 60;
/** A column's length in the chart: a whole note, laid out without a stem, so the staves stand no further apart than the heads and names need. */
const COLUMN = NOTE_TICKS.whole;
const trackOf = (midi: number): 'RH' | 'LH' => (midi >= MIDDLE_C ? 'RH' : 'LH');

function chartOf(columns: readonly (readonly number[])[]): Chart {
  const notes = columns.flatMap((keys, i) => keys.map((midi) => ({ tick: i * COLUMN, dur: COLUMN, midi, spelling: midiToSpelling(midi, false), track: trackOf(midi), voice: 1, bar: 0 })));
  const end = columns.length * COLUMN, midis = notes.map((n) => n.midi);
  return {
    schemaVersion: 2, id: 'bare-piano', contentVersion: 1, title: '', level: 1, ppq: PPQ,
    tempoMap: [{ tick: 0, bpm: 80 }],
    // one long bar, so a sharp holds to the end of the staff and a natural is printed after it, as in any bar
    meterMap: [{ tick: 0, num: end / PPQ, den: 4 }],
    keyMap: [{ tick: 0, fifths: 0, mode: 'major' }],
    tracks: [{ id: 'RH', role: 'play', hand: 'RH', clef: 'treble' }, { id: 'LH', role: 'play', hand: 'LH', clef: 'bass' }],
    notes, rests: [], bars: [{ index: 0, startTick: 0, endTick: end }],
    phrases: [{ name: 'played', startBar: 0, endBar: 0 }],
    range: { low: Math.min(...midis), high: Math.max(...midis) },
  };
}

/**
 * The staff with what was played. Its size and place are those of a staff that holds both end keys of the piano (`range`) and a
 * sharp in every column, so no key played moves or shrinks it: keys that are never drawn stand for the ends after the last column.
 */
export function bareLayout(played: readonly PlayedColumn[], options: StaffLayoutOptions, range: { low: number; high: number } | null): StaffLayout {
  const keys = played.flatMap((c) => c.keys);
  const low = Math.min(range?.low ?? PIECE_LOW, ...keys), high = Math.max(range?.high ?? PIECE_HIGH, ...keys);
  // the two keys at the middle keep the staves as far apart as they ever have to be
  const ends = [...new Set([low, MIDDLE_C - 1, MIDDLE_C, high])].sort((a, b) => a - b);
  const lay = (columns: readonly (readonly number[])[], staffSpace: number | 'auto') => {
    const chart = chartOf([...columns, ends]);
    return { chart, layout: layoutStaff(chart, { ...options, barsPerLine: 1, staffSpace }) };
  };
  const { staffSpace } = lay(Array.from({ length: BARE_PIANO.columns }, () => [MIDDLE_C + 1]), 'auto').layout;
  const { chart, layout } = lay(Array.from({ length: BARE_PIANO.columns }, (_, i) => played[i]?.keys ?? []), staffSpace);
  return {
    ...layout,
    notes: layout.notes.filter((n) => chart.notes[n.index]!.tick < BARE_PIANO.columns * COLUMN).map((n) => ({ ...n, filled: true })),
    // the line that joins the two staves at their left stays; the piece's end does not, for nothing ends here
    barlines: layout.barlines.filter((b) => b.x <= layout.systems[b.system]!.left),
    timeSignatures: [],
    rests: [],
  };
}
