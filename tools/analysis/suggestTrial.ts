/**
 * The suggestion of what to play next tried on simulated students (core_26): whether every day has something to play, whether
 * it repeats itself, how big its steps are and whether it leaves a skill behind. How long a piece takes is played out by the
 * simulated learner (`learnPiece`, ft_1_71); who takes a suggestion and when the later stages are won are set per student.
 * Invented students (AX-3 provisional): read a direction, not a day count.
 */
import { readdirSync, readFileSync } from 'node:fs';
import { GAME_GATE, learnPiece, type LearnerNumbers, type LearnerTheory } from '../../src/core/autoplay';
import { nextNumber } from '../../src/core/books/originalBook';
import { bookPlace } from '../../src/core/books/place';
import type { Chart, PieceMeta } from '../../src/core/chart';
import { demandOf, playsTogether, readingBranches, type Ladder } from '../../src/core/concepts';
import { difficultyOf } from '../../src/core/difficulty';
import { shiftDay } from '../../src/core/plans/give';
import { Random } from '../../src/core/random';
import { exerciseToday, lagsOf, pieceAsks, suggestable, suggestToday, withDone, withTaken, workedOn, type OfferedPiece, type Suggested, type SuggestedExercise } from '../../src/core/suggest';
import { loadChordContent } from '../../src/core/trainer/chordTrainer';
import { nextNoteLevel } from '../../src/core/trainer/readingRound';
import { isStudy } from '../../src/game/pieceList';
import { approvedNumbers, gameNumber } from '../corpus/gameNumber';
import { loadLevelsFile } from '../piece/levels';
import { contentStyles } from '../piece/styles';
import { pieceChart } from './labelledSet';

const CHORDS = loadChordContent(JSON.parse(readFileSync('content/trainer/chords.json', 'utf8')));

/** A piece of the trial; `place`: its place in an old book that stands on the shelf; `shelved`: found on that page alone, so only as the book's next number (ft_1_59 rule 11). */
export type TrialPiece = OfferedPiece & { readonly chart: Chart; readonly place?: { readonly book: string; readonly number: number }; readonly shelved?: boolean };

/** The approved numbers of these old books that `content/pieces` does not hold, as the game's build takes them; each at its place, or, not `placed`, as any piece. */
export function bookNumbers(books: readonly string[], ladders: readonly Ladder[], held: readonly string[], placed = true): TrialPiece[] {
  const { levels } = loadLevelsFile('content/curriculum/levels.json'), taken = new Set(held);
  return approvedNumbers('content/corpus').filter((p) => books.includes(p.book) && !taken.has(p.folder)).flatMap((number) => {
    const made = gameNumber(number, { levels, styles: contentStyles });
    const { chart, meta } = made.ok ? made.check.compiled : {}, place = meta && bookPlace(meta);
    return chart && meta && place ? [{ id: meta.id, chart, demand: demandOf(chart, ladders).demand, points: difficultyOf(chart).points, study: isStudy(meta), together: playsTogether(chart), ...(placed ? { place, shelved: true } : {}) }] : [];
  });
}

/** The approved pieces the suggestion may name, as the game offers them; `shelf`: the old books that stand open. */
export function offeredPieces(ladders: readonly Ladder[], dir = 'content/pieces', shelf: readonly string[] = []): TrialPiece[] {
  return readdirSync(dir, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name).sort().flatMap((id) => {
    const meta = JSON.parse(readFileSync(`${dir}/${id}/piece.meta.json`, 'utf8')) as { status: string; tags?: string[]; styles?: string[]; generator: PieceMeta['generator'] };
    const at = bookPlace(meta), place = at && shelf.includes(at.book) ? at : null;
    const chart = meta.status === 'approved' && suggestable(meta) ? pieceChart(id) : null;
    return chart ? [{ id, chart, demand: demandOf(chart, ladders).demand, points: difficultyOf(chart).points, study: isStudy(meta), together: playsTogether(chart), ...(place ? { place, shelved: isStudy(meta) } : {}) }] : [];
  });
}

export interface SuggestStudent {
  readonly name: string;
  readonly levels: Readonly<Record<string, number>>;
  /** The share of days with a suggestion on which it is taken. */
  readonly takes: number;
  /** Days after its notes a piece's later stages are all won; null: never. */
  readonly stagesIn: number | null;
}

export function suggestStudents(ladders: readonly Ladder[]): SuggestStudent[] {
  const all = Object.fromEntries(ladders.filter((l) => l.kind !== 'hands').map((l) => [l.id, l.levels.length]));
  const book = { 'reading-c4': 8, 'reading-c3': 5, 'reading-g4': 2, 'reading-c5': 5, values: 8, intervals: 6 };
  return [
    { name: 'new, wins every stage at once', levels: {}, takes: 1, stagesIn: 0 },
    { name: 'new, never wins the later stages', levels: {}, takes: 1, stagesIn: null },
    { name: 'new, takes one in five', levels: {}, takes: 0.2, stagesIn: 3 },
    { name: 'read a first book', levels: book, takes: 1, stagesIn: 3 },
    { name: 'reads everything', levels: all, takes: 1, stagesIn: 0 },
  ];
}

/** The pieces a day's suggestion chooses from: of each book on the shelf only its next number (ft_1_59 rule 1). */
export function openOn(offered: readonly TrialPiece[], known: ReadonlySet<string>, levels: Readonly<Record<string, number>>): TrialPiece[] {
  const books = new Set(offered.flatMap((p) => p.place?.book ?? []));
  const next = new Map([...books].map((book) => [book, nextNumber(offered.flatMap((p) => (p.place?.book === book ? [{ number: p.place.number, demand: p.demand, learned: known.has(p.id) }] : [])), levels)]));
  return offered.filter((p) => !p.place || !p.shelved || next.get(p.place.book) === p.place.number);
}

export interface SuggestRow {
  readonly days: number;
  /** Days with neither a piece being worked on nor a suggestion. */
  readonly empty: number;
  readonly learned: readonly string[];
  /** The most days in a row the same piece was suggested. */
  readonly sameInARow: number;
  /** Pieces suggested, each once. */
  readonly named: number;
  /** The biggest step taken, and the day, from 1, the first piece of each skill was taken (the left hand alone, both hands together); null for never. */
  readonly biggest: number;
  readonly leftHand: number | null;
  readonly twoHands: number | null;
  /** Days with an exercise suggested beside the piece, and how many levels the reading and the ear still lag at the end. */
  readonly exerciseDays: number;
  /** Of them, those on a scale or a chord of the piece. */
  readonly pieceDays: number;
  readonly noteLag: number;
  readonly earLag: number;
}

/** Sessions of a trainer that raise its skill a level. `AX-3 provisional`: invented; a level asks forty answers over two days (`LEVEL_RISE`). */
export const SESSIONS_A_LEVEL = 3;
/** Sessions that use up a scale's or a chord's XP: a clean one on the first day and on three later ones (`EXERCISE_PAY`). */
const SESSIONS_AN_ITEM = 4;

/** The share of a piece right at first sight, the less the bigger the step. `AX-3 provisional`: invented. */
const firstSight = (step: number) => Math.max(0.4, 0.85 - 0.015 * step);

export function suggestJourney(offered: readonly TrialPiece[], ladders: readonly Ladder[], student: SuggestStudent, options: { readonly days: number; readonly seed: number; readonly theory: LearnerTheory; readonly numbers: LearnerNumbers; readonly exercises?: boolean }): SuggestRow {
  const { days, seed, theory, numbers } = options;
  const random = new Random(`suggest#${seed}`);
  const levelled = new Set(ladders.filter((l) => l.kind !== 'hands').map((l) => l.id));
  const start = '1999-01-01';
  const known = new Set<string>(), won = new Set<string>();
  const wins = new Map<number, string>();
  let log: readonly Suggested[] = [], hand: { piece: string; learnedOn: number } | null = null;
  let empty = 0, biggest = 0, sameInARow = 0, row = 0, before = '';
  const first: Record<string, number> = {};
  const levels: Record<string, number> = { ...student.levels }, sessions = { note: 0, ear: 0 }, shown = new Map<string, number>();
  const branches = readingBranches(ladders.filter((l) => l.kind === 'reading')), ears = ladders.find((l) => l.kind === 'ear')!;
  const tops = { reading: branches.map((l) => ({ id: l.id, top: l.levels.length })), ear: { id: ears.id, top: ears.levels.length } };
  const lagging = () => ({ played: offered.filter((p) => known.has(p.id) || p.id === hand?.piece).map((p) => p.demand), levels, ...tops, open: { shape: openOf('shape').length, chord: openOf('chord').length } });
  /** The scales or chords of the piece in hand not used up yet. */
  const openOf = (kind: 'shape' | 'chord') => {
    const chart = offered.find((p) => p.id === hand?.piece)?.chart;
    return chart ? pieceAsks(chart, CHORDS)[kind].filter((item) => (shown.get(item) ?? 0) < SESSIONS_AN_ITEM) : [];
  };
  let exercises: readonly SuggestedExercise[] = [], exerciseDays = 0, pieceDays = 0;
  /** The day's exercise beside a piece being worked on, done as often as a suggestion is taken. */
  const exercise = (today: string) => {
    const asked = exerciseToday({ ...lagging(), left: () => true, doneToday: () => false, log: exercises, today });
    if (asked === null) return;
    exercises = asked.log;
    exerciseDays++;
    const { trainer } = asked.shown;
    if (trainer === 'shape' || trainer === 'chord') pieceDays++;
    if (random.next() >= student.takes) return;
    exercises = withDone(exercises, trainer, today);
    if (trainer === 'shape' || trainer === 'chord') {
      // a scale is a session of its own, a round of chords asks several
      for (const item of openOf(trainer).slice(0, trainer === 'shape' ? 1 : undefined)) shown.set(item, (shown.get(item) ?? 0) + 1);
      return;
    }
    if (++sessions[trainer] % SESSIONS_A_LEVEL !== 0) return;
    const next = trainer === 'ear' ? { ladder: ears.id, level: Math.min(tops.ear.top, (levels[ears.id] ?? 0) + 1) } : nextNoteLevel(branches, levels);
    if (next) levels[next.ladder] = next.level;
  };
  for (let day = 0; day < days; day++) {
    if (hand && hand.learnedOn <= day) known.add(hand.piece);
    const done = wins.get(day);
    if (done) won.add(done);
    const today = shiftDay(start, day);
    if (hand && workedOn({ lastDay: shiftDay(start, Math.min(day, hand.learnedOn)), won: won.has(hand.piece) }, today)) {
      if (options.exercises !== false) exercise(today);
      continue;
    }
    // a learned number of a book is no longer offered and only shows what the student can do, as in the game
    const open = openOn(offered, known, levels), beside = offered.filter((p) => known.has(p.id) && !open.includes(p));
    const found = suggestToday({ offered: open, beside, levels, levelled, known: new Set(open.filter((p) => known.has(p.id)).map((p) => p.id)), won, inHand: hand?.piece, log, today });
    if (found === null) { empty++; continue; }
    log = found.log;
    row = found.shown.piece === before ? row + 1 : 1;
    before = found.shown.piece;
    sameInARow = Math.max(sameInARow, row);
    if (random.next() >= student.takes) continue;
    log = withTaken(log, found.shown.piece, today);
    const piece = offered.find((p) => p.id === found.shown.piece)!;
    biggest = Math.max(biggest, found.shown.step);
    if ((piece.demand.hands ?? 0) === 2) first.left ??= day + 1;
    if (piece.together) first.two ??= day + 1;
    const took = known.has(piece.id) ? 0 : learnPiece(piece.chart, { pieceId: piece.id, numbers, theory, seed: seed * 100 + known.size, gate: GAME_GATE, days: days - day, firstSight: firstSight(found.shown.step) }).learnedOn ?? days;
    hand = { piece: piece.id, learnedOn: day + took };
    if (student.stagesIn !== null) wins.set(day + Math.max(1, took + student.stagesIn), piece.id);
  }
  return { days, empty, learned: [...known], sameInARow, named: new Set(log.map((s) => s.piece)).size, biggest, leftHand: first.left ?? null, twoHands: first.two ?? null, exerciseDays, pieceDays, noteLag: lagsOf(lagging()).note, earLag: lagsOf(lagging()).ear };
}
