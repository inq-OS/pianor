/**
 * The placing round tried on simulated students (ft_1_74 rule 6): what each kind of student is given against what they read,
 * how long it takes and how often a level is given too high. The students are invented (AX-3 provisional).
 */
import { offeredOn, placedAgainstTruth, placeStudent, type PhraseSource, type PlacedRun, type PlacingStudent } from '../../src/core/autoplay';
import { placedLadders } from '../../src/core/placing';
import type { Chart } from '../../src/core/chart';
import type { Ladder } from '../../src/core/concepts';

/** The kinds of student: what they read on each ladder, and for some how they play. */
export function placingStudents(ladders: readonly Ladder[]): PlacingStudent[] {
  const all = Object.fromEntries(ladders.map((l) => [l.id, l.levels.length]));
  const firstBook = { 'reading-c4': 8, 'reading-c3': 5, 'reading-g4': 2, 'reading-c5': 5, values: 8, intervals: 6 };
  return [
    { name: 'reads nothing', reads: {} },
    { name: 'first weeks', reads: { 'reading-c4': 3, values: 2, intervals: 3 } },
    { name: 'first months', reads: { 'reading-c4': 7, 'reading-c3': 3, 'reading-g4': 1, values: 6, intervals: 4 } },
    { name: 'a first book', reads: firstBook },
    { name: 'a second book', reads: { 'reading-c4': 10, 'reading-c3': 7, 'reading-g4': 3, 'reading-c5': 8, 'reading-g2': 3, 'reading-across': 2, values: 12, intervals: 8 } },
    { name: 'reads everything', reads: all },
    { name: 'treble staff only', reads: { 'reading-c4': 4, 'reading-g4': 3, 'reading-c5': 11, 'reading-c6': 5, values: 15, intervals: 10 } },
    { name: 'everything, careless', reads: all, rightShare: 0.9 },
    { name: 'everything, slowly', reads: all, tempoScale: 0.6 },
    { name: 'a first book, guesses well', reads: firstBook, guessShare: 0.85, thinkShare: 0.4 },
    { name: 'all notes, few lengths', reads: { ...all, values: 3 } },
  ];
}

export interface PlacingRow {
  readonly student: string;
  /** Levels given and levels read, over all ladders, on average. */
  readonly given: number;
  readonly reads: number;
  readonly minutes: number;
  readonly tunes: number;
  /** Per ladder: the level read, the mean level given and the highest one given. */
  readonly ladders: readonly { readonly ladder: string; readonly reads: number; readonly given: number; readonly most: number }[];
  /** Of the levels given: how many there were, those above what is read, and those above it by more than one. */
  readonly places: number;
  readonly over: number;
  readonly farOver: number;
}

const mean = (values: readonly number[]) => values.reduce((a, b) => a + b, 0) / Math.max(1, values.length);

/** Each student through `rounds` rounds on as many days, `runs` times; the minutes and tunes are the last round's. */
export function placingTrial(source: PhraseSource, ladders: readonly Ladder[], students: readonly PlacingStudent[], options: { readonly runs: number; readonly rounds: number; readonly seed: number }): PlacingRow[] {
  return students.map((student) => {
    const done = Array.from({ length: options.runs }, (_, r): PlacedRun => {
      let run = placeStudent(source, ladders, student, options.seed * 1000 + r);
      for (let n = 1; n < options.rounds; n++) run = placeStudent(source, ladders, student, options.seed * 1000 + r + n * 100_000, run.placed);
      return run;
    });
    const rows = done.map((run) => placedAgainstTruth(run, ladders));
    const places = rows.flat().filter((p) => p.placed > 0);
    return {
      student: student.name,
      given: mean(rows.map((r) => r.reduce((sum, p) => sum + p.placed, 0))),
      reads: rows[0]!.reduce((sum, p) => sum + p.reads, 0),
      minutes: mean(done.map((d) => d.state.ms)) / 60_000,
      tunes: mean(done.map((d) => d.state.asked.length)),
      ladders: placedLadders(ladders).map((l, i) => ({ ladder: l.id, reads: rows[0]![i]!.reads, given: mean(rows.map((r) => r[i]!.placed)), most: Math.max(...rows.map((r) => r[i]!.placed)) })),
      places: places.length,
      over: places.filter((p) => p.placed > p.reads).length,
      farOver: places.filter((p) => p.placed > p.reads + 1).length,
    };
  });
}

/** The trial as text: a line a student, its ladders under it, and how often a level was given too high. */
export function renderPlacingTrial(rows: readonly PlacingRow[]): string {
  const total = (of: (row: PlacingRow) => number) => rows.reduce((sum, row) => sum + of(row), 0);
  return [
    ...rows.flatMap((row) => [
      `${row.student}: given ${row.given.toFixed(1)} of ${row.reads} levels in ${row.minutes.toFixed(1)} min, ${row.tunes.toFixed(1)} tunes`,
      `    ${row.ladders.map((l) => `${l.ladder.replace('reading-', '')} ${l.given.toFixed(1)}/${l.reads}${l.most > l.reads ? ` (most ${l.most})` : ''}`).join(', ')}`,
    ]),
    `Of ${total((r) => r.places)} levels given ${total((r) => r.over)} were above what the student reads, ${total((r) => r.farOver)} by more than one.`,
  ].join('\n');
}

/** Per kind of student, the days on which Kiur would offer the round over `runs` students playing the pieces in order (ft_1_74 rule 7); null for never. */
export const offerTrial = (pieces: readonly Chart[], ladders: readonly Ladder[], students: readonly PlacingStudent[], runs: number, seed: number) =>
  students.map((student) => ({ student: student.name, days: Array.from({ length: runs }, (_, r) => offeredOn(pieces, ladders, student, seed * 1000 + r)) }));

export const renderOfferTrial = (rows: ReturnType<typeof offerTrial>): string => rows.map(({ student, days }) => {
  const offered = days.flatMap((d) => (d === null ? [] : [d])).sort((a, b) => a - b);
  return `${student}: offered to ${offered.length} of ${days.length}${offered.length ? `, usually on day ${offered[Math.floor(offered.length / 2)]!}` : ''}`;
}).join('\n');
