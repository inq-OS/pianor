import { describe, expect, it } from 'vitest';
import { chartWith } from '../../tests/helpers/charts';
import type { DayString } from '../../src/core/contracts';
import { fromLogScore, joinedScore, logScore } from '../../src/core/difficulty';
import { Random } from '../../src/core/random';
import type { AnchorsFile } from './anchors';
import { spearman } from './fitting';
import { OUR_SCORE, type Rating } from './oneModel';
import { boardRatings, checkOnSet, gradedPieces, gradeProblems, gradesFileSchema, LEAST_RATED, outsidePlace, outsidePlaces, sourceLines, type GradesFile } from './pieceGrades';
import { answersOf, pieceRatings, PLAYS, wholePieceAnswers, writtenBars, type Answer, type WrittenBars } from './playedDifficulty';
import { plantedPieceDays, type PlantedPiece } from './plantedPlays';

const url = 'https://example.org/syllabus';
const anchors = {
  schemaVersion: 1, scales: {}, ratchet: 0,
  anchors: [
    { id: 'known', title: 'Known', piece: 'x', band: { min: 1, max: 2 }, kind: 'x', sources: [{ grader: 'RCM', grade: 'Level 3', points: [27, 33], url, why: 'list' }, { grader: 'Henle', grade: 'level 4', points: [43, 43], url, whole: true, why: 'the whole sonatina' }, { grader: 'd138', grade: 'step 9', points: [17, 18], why: 'own' }] },
    { id: 'own-only', title: 'Own', piece: 'x', band: { min: 1, max: 2 }, kind: 'x', sources: [{ grader: 'd138', grade: 'step 1', points: [1, 2], why: 'own' }] },
  ],
} as AnchorsFile;
const file: GradesFile = { schemaVersion: 1, pieces: [{ ids: ['a', 'a-in-the-book'], grades: [{ grader: 'Henle', level: 2, url }] }, { ids: ['known', 'known-in-the-book'], anchor: 'known' }] };

const gauss = (r: Random) => Math.sqrt(-2 * Math.log(1 - r.next())) * Math.cos(2 * Math.PI * r.next());
/** Synthetic pieces: a true place each, our score off by `scoreNoise`, and two boards with scales of their own that know the first `graded`. */
function synthetic(seed: string, { pieces = 60, graded = 40, scoreNoise = 0.6 } = {}) {
  const r = new Random(seed);
  const truth = new Map(Array.from({ length: pieces }, (_, i) => [`p${i}`, gauss(r)] as const));
  const own = new Map([...truth].map(([id, t]) => [id, fromLogScore(3.3 + 0.3 * (t + scoreNoise * gauss(r)))] as const));
  const known = [...truth].slice(0, graded).map(([id, t]) => ({ ids: [id], grades: [{ grader: 'RCM', level: 5 + 2 * (t + 0.3 * gauss(r)) }, { grader: 'Henle', level: 3 + 1.2 * (t + 0.4 * gauss(r)) }] }));
  return { truth, own, known };
}
const order = (truth: ReadonlyMap<string, number>, of: ReadonlyMap<string, number>) => spearman([...truth.values()], [...truth.keys()].map((id) => of.get(id)!));

describe('grades of exam boards for our own pieces (core_08 rule 26)', () => {
  it('core_08.AC40 every graded piece is read once, an anchor by its boards and never by the game’s own steps nor by the grade of the whole work it is a part of', () => {
    expect(gradedPieces(file, anchors)).toEqual([
      { ids: ['a', 'a-in-the-book'], grades: [{ grader: 'Henle', level: 2 }] },
      { ids: ['known', 'known-in-the-book'], grades: [{ grader: 'RCM', level: 3 }] },
    ]);
    expect(gradeProblems(file, anchors, () => true)).toEqual([]);
  });

  it('core_08.AC40 a piece we do not hold, one graded twice, an unknown board or level and an anchor nobody graded are faults; a grade without its address is refused', () => {
    const faulty: GradesFile = { schemaVersion: 1, pieces: [
      { ids: ['stranger'], grades: [{ grader: 'Henle', level: 2, url }] },
      { ids: ['known'], grades: [{ grader: 'Somebody', level: 1, url }, { grader: 'Henle', level: 10, url }, { grader: 'Henle', level: 2, url }] },
      { ids: ['own-only', 'b'], anchor: 'own-only' },
    ] };
    expect(gradeProblems(faulty, anchors, (id) => id !== 'stranger')).toEqual([
      'known: graded twice', 'stranger: not a piece of ours', 'own-only: no anchor with a board\'s grade',
      'known: Somebody has no level 1', 'known: Henle has no level 10', 'known: two grades of Henle',
    ]);
    expect(gradesFileSchema.safeParse({ schemaVersion: 1, pieces: [{ ids: ['a'], grades: [{ grader: 'Henle', level: 2 }] }] }).success).toBe(false);
  });

  it('core_08.AC41 the boards joined with the score order the graded pieces better than the score, and a piece nobody graded keeps its score', () => {
    for (const seed of ['a', 'b', 'c']) {
      const { truth, own, known } = synthetic(seed);
      const places = outsidePlaces(boardRatings(known, own), known);
      expect(Object.keys(places).sort()).toEqual(known.map((k) => k.ids[0]!).sort());
      const joined = new Map([...own].map(([id, s]) => [id, joinedScore(s, places[id])] as const));
      const graded = new Map([...truth].filter(([id]) => places[id]));
      expect(order(graded, joined)).toBeGreaterThan(order(graded, own) + 0.03);
      expect(order(truth, joined)).toBeGreaterThan(order(truth, own));
      expect(joined.get('p59')).toBe(own.get('p59'));
    }
  });

  it('core_08.AC41 the more boards know a piece the more they say, one that strays is heard less, and one with few pieces not at all', () => {
    const { own, known } = synthetic('a');
    const few = Array.from({ length: LEAST_RATED - 1 }, (_, i): Rating => ({ thing: `p${i}`, source: 'ABRSM', value: i }));
    const lines = sourceLines([...boardRatings(known, own), ...few]);
    expect([...lines.keys()].sort()).toEqual(['Henle', 'RCM', OUR_SCORE].sort());
    const say = (...ratings: { source: string; value: number; error?: number }[]) => outsidePlace(ratings, lines)!.weight;
    const rcm = { source: 'RCM', value: 5 }, henle = { source: 'Henle', value: 3 };
    expect(say(rcm, henle)).toBeGreaterThan(Math.max(say(rcm), say(henle)));
    expect(say({ ...rcm, error: 4 })).toBeLessThan(say(rcm) / 2);
    expect(outsidePlace([{ source: 'ABRSM', value: 3 }], lines)).toBeUndefined();
    expect(outsidePlace([{ source: OUR_SCORE, value: 3 }], lines)).toBeUndefined();
  });

  it('core_08.AC41 a board nobody was fitted on is ordered better by the joined place than by the score', () => {
    const { truth, own, known } = synthetic('b');
    const r = new Random('hidden');
    const lines = sourceLines(boardRatings(known, own));
    const hidden = [...truth].slice(0, 40).map(([thing, t]): Rating => ({ thing, source: 'Hidden', value: Math.round(4 + 2 * (t + 0.2 * gauss(r))) }));
    const [board, ...rest] = checkOnSet([...boardRatings(known, own), ...hidden], lines);
    expect(rest).toEqual([]);
    expect(board).toMatchObject({ board: 'Hidden', pieces: 40 });
    expect(board!.joined).toBeGreaterThan(board!.alone + 0.02);
  });
});

describe('plays as one more source (core_08 rule 26, synthetic students)', () => {
  const dayOf = (iso: string): DayString => iso.slice(0, 10);
  const written = (bars: number, hand: 'LH' | 'RH' | 'both' = 'both'): WrittenBars => new Map(Array.from({ length: bars }, (_, b) => [b, hand]));
  const play = (seed: string, weeks: number, students: number) => {
    const set = synthetic(seed, { pieces: 40, graded: 14 });
    const r = new Random(`${seed} bars`);
    const pieces: PlantedPiece[] = [...set.truth].map(([id, hard], i) => ({ id, hard, bars: r.int(8, 24), ...(i % 4 === 0 ? { hand: 'RH' as const } : {}) }));
    const answers = Array.from({ length: students }, (_, i) => answersOf(`${i}`, plantedPieceDays(pieces, { weeks, seed: `${seed}${i}` }), dayOf, 'auto').answers).flat();
    const barsOf = (id: string) => {
      const piece = pieces.find((p) => p.id === id);
      return piece ? written(piece.bars, piece.hand) : null;
    };
    return { ...set, plays: pieceRatings(answers, barsOf) };
  };
  const joinedBy = (ratings: readonly Rating[], own: ReadonlyMap<string, number>) => {
    const places = outsidePlaces(ratings, []);
    return new Map([...own].map(([id, s]) => [id, joinedScore(s, places[id])] as const));
  };

  it('core_08.AC42 plays enter beside the boards with nothing changed, and the pieces nobody graded move towards how hard they were to play', () => {
    for (const seed of ['a', 'b', 'c']) {
      const { truth, own, known, plays } = play(seed, 8, 3);
      const boards = boardRatings(known, own);
      const ungraded = new Map([...truth].slice(14));
      expect(sourceLines([...boards, ...plays]).has(PLAYS)).toBe(true);
      expect(order(ungraded, joinedBy([...boards, ...plays], own))).toBeGreaterThan(order(ungraded, joinedBy(boards, own)) + 0.02);
    }
  });

  it('core_08.AC42 one student’s first weeks move little and spoil nothing', () => {
    const gains = ['a', 'b', 'c', 'd', 'e', 'f'].map((seed) => {
      const { truth, own, known, plays } = play(seed, 3, 1);
      const boards = boardRatings(known, own);
      return order(truth, joinedBy([...boards, ...plays], own)) - order(truth, joinedBy(boards, own));
    });
    expect(gains.reduce((s, g) => s + g, 0)).toBeGreaterThan(0);
    expect(Math.min(...gains)).toBeGreaterThan(-0.03);
  });

  it('core_08.AC42 only a day that played nearly all of a piece as written speaks of the piece, and a grown player counts as a new one', () => {
    const answer = (bar: string, day: DayString): Answer => ({ player: '1', bar, day, notes: 4, right: 3, speed: 0, timed: 0, seen: 0 });
    const whole = (day: DayString) => [0, 1, 2, 3, 4].map((b) => answer(`tune#${b}`, day));
    const read = (answers: Answer[]) => wholePieceAnswers(answers, (id) => (id === 'tune' ? written(5) : id === 'right-hand' ? written(5, 'RH') : null));
    expect(read(whole('2000-01-01'))).toEqual([{ ...answer('tune', '2000-01-01'), player: '1/0', notes: 20, right: 15 }]);
    expect(read(whole('2000-01-01').slice(0, 3))).toEqual([]);
    expect(read(whole('2000-01-01').map((a) => ({ ...a, bar: `${a.bar} RH` })))).toEqual([]);
    // a log names the hand of a bar written for one hand: that is the whole bar, the other hand's name is not
    const oneHand = (hand: string) => whole('2000-01-01').map((a) => ({ ...a, bar: `${a.bar.replace('tune', 'right-hand')} ${hand}` }));
    expect(read(oneHand('RH')).map((a) => [a.bar, a.notes])).toEqual([['right-hand', 20]]);
    expect(read(oneHand('LH'))).toEqual([]);
    expect(read(whole('2000-01-01').map((a) => ({ ...a, bar: a.bar.replace('tune', 'gone') })))).toEqual([]);
    expect(read([...whole('2000-01-01'), ...whole('2000-01-28'), ...whole('2000-01-29')]).map((a) => a.player)).toEqual(['1/0', '1/0', '1/1']);
    expect(pieceRatings([], () => written(5))).toEqual([]);
  });

  it('core_08.AC42 a piece says which hand each bar is written for, bars with nothing to play, notes tied on and the accompaniment left out', () => {
    const chart = chartWith([{ tick: 0, dur: 480, midi: 60 }, { tick: 3840, dur: 480, midi: 62 }]);
    const [right] = chart.tracks;
    const two = { ...chart, tracks: [right!, { ...right!, id: 'left', hand: 'LH' as const }, { ...right!, id: 'band', role: 'accompaniment' as const }], notes: [...chart.notes, { ...chart.notes[1]!, track: 'left' }, { ...chart.notes[0]!, track: 'band', bar: 1 }] };
    expect([...writtenBars(two)]).toEqual([[0, right!.hand], [2, 'both']]);
    const held = chartWith([{ tick: 0, dur: 1920, midi: 60 }, { tick: 1920, dur: 1920, midi: 60 }]);
    expect([...writtenBars(held).keys()]).toEqual([0, 1]);
    expect([...writtenBars({ ...held, notes: held.notes.map((n, i) => (i === 0 ? { ...n, tieNext: true } : n)) }).keys()]).toEqual([0]);
  });

  it('core_08.AC41 logScore and fromLogScore undo each other and never give a score below nothing', () => {
    expect(fromLogScore(logScore(17.5))).toBeCloseTo(17.5, 9);
    expect(fromLogScore(-3)).toBe(0);
  });
});
