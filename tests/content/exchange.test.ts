// The four simulated players over every shipped piece (ft_1_21.AC25, program-concepts section 7): the exchange's rules with
// Learn's Wait judge on the answers of the shipped pieces' sure pairs. The echoing player is the lasting test of the tug's failure.
import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { sliceChart, type Chart } from '../../src/core/chart';
import { answer, countAnswer, EXCHANGE_RULES, exchangeXp, startExchange, type ExchangeState } from '../../src/core/exchange/answer';
import { answerable, answerWorth } from '../../src/core/exchange/exchangePlay';
import { MOVES, moveTurn, type MovePair } from '../../src/core/exchange/moves';
import { pairBook, recordAnswers } from '../../src/core/exchange/pairBook';
import { pickQuestions } from '../../src/core/exchange/picker';
import { handsOf } from '../../src/core/learn/plan';
import { trainerAsks, trainerQuestions, trainerRules } from '../../src/core/exchange/trainer';
import { conceptQuestions, type ConceptDef } from '../../src/core/exchange/concept';
import { referenceWindows } from '../../src/core/generate/similarity';
import { madeSource, type MadeQuestion, type MadeSource } from '../../src/core/templates';
import { generatorContext } from '../../src/game/generatorContent';
import { abilityGrade, playPiece, wrongKey } from '../../src/core/autoplay';
import { buildSteps, WaitMode, type JudgeEvent, type NoteEvent } from '../../src/core/judge';
import { pairsForPlay, type Pair } from '../../src/core/phrases';
import { Random } from '../../src/core/random';
import { loadLevelsFile } from '../../tools/piece/levels';
import { checkPieceFolder } from '../../tools/piece/folder';

const root = join(import.meta.dirname, '../..');
const folder = join(root, 'content/pieces');
const { levels } = loadLevelsFile(join(root, 'content/curriculum/levels.json'));
const rules = { ...EXCHANGE_RULES };
const charts = new Map<string, Chart>();
const pairs: Pair[] = [];
for (const d of readdirSync(folder, { withFileTypes: true }).filter((e) => e.isDirectory())) {
  const chart = checkPieceFolder(folder, d.name, levels).compiled?.chart;
  if (!chart) continue;
  charts.set(d.name, chart);
  // as a visitor asks them: a pair whose answer repeats its question is left out
  pairs.push(...pairsForPlay(chart, d.name).filter((p) => answerable(chart, p)));
}
const byId = new Map(pairs.map((p) => [p.id, p]));
const weekPieces = [...new Set(pairs.map((p) => p.piece))];

/** A player answers one turn: the judge's events of the answer. Scripted scenarios press keys; the shared player model (ft_1_57) plays by grade. */
type Player = (answerChart: Chart, questionChart: Chart, random: Random) => JudgeEvent[];
const keysOf = (chart: Chart) => buildSteps(chart).map((s) => s.noteIndices.map((i) => chart.notes[i]!.midi));
/** The shared player model at a grade, through the real Wait judge (grade 5 never misses a key). */
const graded = (grade: number): Player => (a, _q, random) => playPiece(a, abilityGrade(grade), { seed: random.int(1, 2 ** 30), mode: 'wait' }).events;
const perfect = graded(5);
/** A neighbour key before the first note of every answer (the judge's own kind of slip), then the answer read. */
const slipper: Player = (a) => play(a, keysOf(a).flatMap((step, i) => (i === 0 ? [wrongKey('neighbour-key', step)!, ...step] : step)));
/** Plays the question back as the answer (the tug's failure), then reads the answer: never stuck. */
const echo: Player = (a, q) => play(a, [...keysOf(q).flat(), ...keysOf(a).flat()]);

/** Presses through Learn's Wait judge until the answer's last note; the events of the answer. */
function play(answerChart: Chart, keys: number[]): JudgeEvent[] {
  const mode = new WaitMode(answerChart);
  const events: JudgeEvent[] = [];
  keys.forEach((midi, i) => {
    if (events.some((e) => e.type === 'PieceCompleted')) return;
    const press: NoteEvent = { kind: 'on', midi, velocity: 80, timeMs: 1000 + i * 400, source: 'test' };
    events.push(...mode.handle(press), ...mode.handle({ ...press, kind: 'off', velocity: 0, timeMs: press.timeMs + 150 }));
  });
  return events;
}

function run(player: Player, week: string, asked?: readonly string[]): { state: ExchangeState; finished: boolean[]; rightFirst: number } {
  const questions = asked ?? pickQuestions({ askable: pairs, weekPiece: week, rules, seed: `sim|wanderer|${week}` })!;
  let state = startExchange({ visitor: 'wanderer', seed: week, questions }, rules);
  const finished: boolean[] = [];
  let rightFirst = 0;
  const random = new Random(`random#${week}`);
  while (!state.done) {
    const id = state.questions[state.turns.length]!;
    const made = madeById.get(id);
    const pair = made?.pair ?? byId.get(id)!;
    const chart = made?.chart ?? charts.get(pair.piece)!;
    const a = sliceChart(chart, pair.answer.bars.from, pair.answer.bars.to);
    const q = sliceChart(chart, pair.question.bars.from, pair.question.bars.to);
    const events = player(a, q, random);
    finished.push(events.some((e) => e.type === 'PieceCompleted'));
    rightFirst += events.filter((e) => e.type === 'NoteJudged' && e.verdict === 'correct' && e.firstTry).length;
    state = answer(state, { ...countAnswer(events), worth: answerWorth(a, events) }, rules);
  }
  return { state, finished, rightFirst };
}

/** The phrase generator as the game asks it (core_21 rule 27), each request made once for every run below. */
const madeById = new Map<string, MadeQuestion>();
const generator = madeSource(generatorContext(referenceWindows([...charts.values()])));
const kept = new Map<string, readonly MadeQuestion[]>();
const made: MadeSource = (request) => {
  const key = `${request.level}|${request.count}|${request.seed.split('|').at(-1)}`;
  const questions = kept.get(key) ?? generator({ ...request, seed: `sim|${key}` });
  kept.set(key, questions);
  for (const q of questions) madeById.set(q.id, q);
  return questions;
};
const stepsAndLeaps: ConceptDef = { schemaVersion: 1, id: 'steps-and-leaps', ladder: 'intervals', change: { kind: 'widen', arg: 3 }, carrier: 'puuvaim', madeQuestions: 2, aheadQuestions: 2 };
const conceptRun = (player: Player, week: string) => {
  // a level from the ladder's first steps to its octave, two days' music at each
  const at = weekPieces.indexOf(week);
  const questions = conceptQuestions({ concept: stepsAndLeaps, level: 2 + (at % 6), top: 15, askable: pairs, weekPiece: week, rules, seed: `sim|puuvaim|${week}|${Math.floor(at / 6) % 2}`, made })!;
  expect(questions.filter((q) => q.kind === 'made')).toHaveLength(2);
  return run(player, week, questions.map((q) => (q.kind === 'book' ? q.id : q.made.id)));
};

/** Every answer's worth by the share of its notes right at the first key, whatever came of its token. */
const paidFor = ({ turns }: ExchangeState): number => {
  const xp = turns.reduce((sum, t) => sum + (t.worth! * t.firstTry) / t.notes, 0);
  return xp > 0 ? Math.max(1, Math.round(xp)) : 0;
};

describe('the four simulated players over the concept exchange (ft_1_52.AC3)', () => {
  it.each(weekPieces)('ft_1_52.AC3 the perfect player wins, the slipper cracks and finishes, the echo is never stuck, every grade ends (%s)', (week) => {
    const best = conceptRun(perfect, week).state;
    expect([best.done, best.student, best.visitorTokens]).toEqual(['won', 3, 0]);
    const slipped = conceptRun(slipper, week);
    expect(slipped.finished.every(Boolean)).toBe(true);
    expect(slipped.state.turns.every((t) => t.cracked && t.token === 'student')).toBe(true);
    const echoed = conceptRun(echo, week);
    expect(echoed.finished.every(Boolean)).toBe(true);
    expect(exchangeXp(echoed.state)).toBe(paidFor(echoed.state));
    for (const grade of [1, 2, 3, 4]) {
      const { state, finished } = conceptRun(graded(grade), week);
      expect(finished.every(Boolean)).toBe(true);
      expect(['won', 'lost']).toContain(state.done);
    }
  });
});

describe('the four simulated players over every shipped piece (ft_1_21.AC25)', () => {
  it('the shipped pieces give enough sure pairs for an exchange', () => {
    expect(pairs.length).toBeGreaterThanOrEqual(rules.minPairs);
  });

  it.each(weekPieces)('ft_1_21.AC25 the perfect player wins three to nothing (week piece %s)', (week) => {
    const { state } = run(perfect, week);
    expect([state.done, state.student, state.visitorTokens]).toEqual(['won', 3, 0]);
    expect(state.turns.every((t) => !t.cracked)).toBe(true);
  });

  it.each(weekPieces)('ft_1_21.AC25 the player who slips on every first note cracks tokens, never loses a phrase, and finishes (%s)', (week) => {
    const { state, finished } = run(slipper, week);
    expect(finished.every(Boolean)).toBe(true);
    expect(state.done).toBe('won');
    expect(state.turns.every((t) => t.cracked && t.wrong === 1 && t.token === 'student' && t.firstTry < t.notes)).toBe(true);
  });

  it.each(weekPieces)('ft_1_21.AC25 the echoing player loses, is never stuck, and is paid for what was right at the first key (%s)', (week) => {
    const { state, finished } = run(echo, week);
    expect(finished.every(Boolean)).toBe(true);
    for (const t of state.turns) expect(t.wrong, t.pair).toBeGreaterThan(0);
    expect(state.done).toBe('lost');
    expect(exchangeXp(state)).toBe(paidFor(state));
    const world = recordAnswers({ flags: [], items: [], met: {}, teacherVisits: [] }, state.turns, '2000-01-01');
    const asked = state.turns.map((t) => byId.get(t.pair)!);
    expect(pairBook({ pairs: asked, learnedOn: {}, world }).map((b) => b.state)).toEqual(asked.map(() => 'heard'));
  });

  it('ft_1_21.AC28 an exchange about a first book\'s pieces pays on average what 1 XP a note right would, within a twentieth or more, whoever plays', () => {
    const first = weekPieces.filter((piece) => charts.get(piece)!.level <= 3);
    const easy = pairs.filter((p) => first.includes(p.piece));
    expect(first.length).toBeGreaterThan(5);
    for (const grade of [1, 2, 3, 4, 5]) {
      const runs = first.map((week) => run(graded(grade), week, pickQuestions({ askable: easy, weekPiece: week, rules, seed: `first|${week}` })!));
      const sum = (of: (r: (typeof runs)[number]) => number) => runs.reduce((all, r) => all + of(r), 0);
      expect(sum((r) => exchangeXp(r.state)), `grade ${grade}`).toBeGreaterThanOrEqual(0.95 * sum((r) => r.rightFirst));
    }
  });

  it.each(weekPieces)('ft_1_21.AC25 players of every grade of the shared player model end every exchange (%s)', (week) => {
    for (const grade of [1, 2, 3, 4]) {
      const { state, finished } = run(graded(grade), week);
      expect(finished.every(Boolean)).toBe(true);
      expect(['won', 'lost']).toContain(state.done);
      expect(state.turns.length).toBeLessThanOrEqual(5);
    }
  });
});

describe('the characters\' own moves over every shipped piece (ft_1_21.AC37)', () => {
  const book = pairs.map((pair): MovePair => ({ pair, chart: charts.get(pair.piece)! }));

  it.each(MOVES)('ft_1_21.AC37 %s: every pair it can ask is played to its end by a perfect player with no wrong key, and most pairs can be asked so', (move) => {
    const turns = book.flatMap((asked) => moveTurn(move, asked, book, 'day') ?? []);
    expect(turns.length / book.length).toBeGreaterThan(0.9);
    for (const { turn } of turns) {
      const events = perfect(turn.answer, turn.question, new Random('move'));
      expect(events.some((e) => e.type === 'PieceCompleted'), turn.piece).toBe(true);
      expect(countAnswer(events).wrong, turn.piece).toBe(0);
    }
  });

  it('ft_1_21.AC37 a beginner\'s book of three easy pieces already gives a second answer to choose from', () => {
    const easy = book.filter((p) => ['chord-steps', 'pebble-hop', 'cave-rumble'].includes(p.pair.piece));
    expect(easy.filter((asked) => moveTurn('known', asked, easy, 'day')).length).toBeGreaterThanOrEqual(1);
  });
});

describe('the exchange about one piece (ft_1_21.AC14)', () => {
  it('ft_1_21.AC14 Kiur can ask about every shipped piece, and each of his exchanges is played to its end', () => {
    const rules = trainerRules(), silent: string[] = [];
    for (const [piece, chart] of charts) {
      const questions = trainerQuestions(chart, piece, `kiur|${piece}`);
      if (!questions) { silent.push(`${piece} (${chart.bars.length} bars)`); continue; }
      const state = questions.reduce((s, { turn }) => {
        if (s.done) return s;
        const events = perfect(turn.answer, turn.question, new Random(piece));
        expect(events.some((e) => e.type === 'PieceCompleted'), piece).toBe(true);
        return answer(s, countAnswer(events), rules);
      }, startExchange({ visitor: 'kiur', seed: piece, questions: questions.map((q) => q.pair) }, rules));
      expect(state.done, piece).toBe('won');
    }
    expect(silent).toEqual([]);
  });

  it('ft_1_21.AC14 a piece learned with one hand is asked about in that hand, or left out of the book', () => {
    const left = [...charts].flatMap(([piece, chart]) => (['RH', 'LH'] as const)
      .filter((hand) => handsOf(chart).length === 2 && !trainerAsks(chart, hand)).map((hand) => `${piece} ${hand}`));
    expect(left).toEqual(['standchen-lass-auch-dir LH', 'standchen-postlude RH']);
  });
});
