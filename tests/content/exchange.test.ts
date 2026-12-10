// The four simulated players over every shipped piece (ft_1_21.AC25, program-concepts section 7): the exchange's rules with
// Learn's Wait judge on the answers of the shipped pieces' sure pairs. The echoing player is the lasting test of the tug's failure.
import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import rulesJson from '../../content/exchange/rules.json';
import { sliceChart, type Chart } from '../../src/core/chart';
import { answer, countAnswer, exchangeRulesSchema, exchangeXp, startExchange, type ExchangeState } from '../../src/core/exchange/answer';
import { pairBook, recordAnswers } from '../../src/core/exchange/pairBook';
import { pickQuestions } from '../../src/core/exchange/picker';
import { buildSteps, WaitMode, type JudgeEvent, type NoteEvent } from '../../src/core/judge';
import { pairsForPlay, type Pair } from '../../src/core/phrases';
import { Random } from '../../src/core/random';
import { loadLevelsFile } from '../../tools/piece/levels';
import { checkPieceFolder } from '../../tools/piece/folder';

const root = join(import.meta.dirname, '../..');
const folder = join(root, 'content/pieces');
const { levels } = loadLevelsFile(join(root, 'content/curriculum/levels.json'));
const rules = exchangeRulesSchema.parse(rulesJson);
const charts = new Map<string, Chart>();
const pairs: Pair[] = [];
for (const d of readdirSync(folder, { withFileTypes: true }).filter((e) => e.isDirectory())) {
  const chart = checkPieceFolder(folder, d.name, levels).compiled?.chart;
  if (!chart) continue;
  charts.set(d.name, chart);
  pairs.push(...pairsForPlay(chart, d.name));
}
const byId = new Map(pairs.map((p) => [p.id, p]));
const weekPieces = [...new Set(pairs.map((p) => p.piece))];

type Player = (answerChart: Chart, questionChart: Chart, random: Random) => number[];
const keysOf = (chart: Chart) => buildSteps(chart).map((s) => s.noteIndices.map((i) => chart.notes[i]!.midi));
const notAwaited = (step: number[]) => [step[0]! + 1, step[0]! - 1, step[0]! + 2].find((k) => !step.includes(k))!;
/** Each entry is one press time's keys; a player is the list of what it presses, read from the staff. */
const perfect: Player = (a) => keysOf(a).flat();
const slipper: Player = (a) => keysOf(a).flatMap((step, i) => (i === 0 ? [notAwaited(step), ...step] : step));
/** Plays the question back as the answer (the tug's failure), then reads the answer: never stuck. */
const echo: Player = (a, q) => [...keysOf(q).flat(), ...keysOf(a).flat()];
const randomPlayer: Player = (a, _q, random) => keysOf(a).flatMap((step) => [...Array.from({ length: random.int(0, 4) }, () => step[0]! + random.int(-3, 3)), ...step]);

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

function run(player: Player, week: string): { state: ExchangeState; finished: boolean[]; rightFirst: number } {
  const questions = pickQuestions({ askable: pairs, weekPiece: week, rules, seed: `sim|wanderer|${week}` })!;
  let state = startExchange({ visitor: 'wanderer', seed: week, questions }, rules);
  const finished: boolean[] = [];
  let rightFirst = 0;
  const random = new Random(`random#${week}`);
  while (!state.done) {
    const pair = byId.get(state.questions[state.turns.length]!)!;
    const chart = charts.get(pair.piece)!;
    const a = sliceChart(chart, pair.answer.bars.from, pair.answer.bars.to);
    const q = sliceChart(chart, pair.question.bars.from, pair.question.bars.to);
    const events = play(a, player(a, q, random));
    finished.push(events.some((e) => e.type === 'PieceCompleted'));
    rightFirst += events.filter((e) => e.type === 'NoteJudged' && e.verdict === 'correct' && e.firstTry).length;
    state = answer(state, countAnswer(events), rules);
  }
  return { state, finished, rightFirst };
}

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

  it.each(weekPieces)('ft_1_21.AC25 the echoing player loses, is never stuck, and is paid for every right note (%s)', (week) => {
    const { state, finished, rightFirst } = run(echo, week);
    expect(finished.every(Boolean)).toBe(true);
    expect(state.done).toBe('lost');
    expect(exchangeXp(state)).toBe(rightFirst);
    const world = recordAnswers({ flags: [], items: [], met: {}, teacherVisits: [] }, state.turns, '2000-01-01');
    const asked = state.turns.map((t) => byId.get(t.pair)!);
    expect(pairBook({ pairs: asked, learnedOn: {}, world }).map((b) => b.state)).toEqual(asked.map(() => 'heard'));
  });

  it.each(weekPieces)('ft_1_21.AC25 the random player ends every exchange (%s)', (week) => {
    const { state, finished } = run(randomPlayer, week);
    expect(finished.every(Boolean)).toBe(true);
    expect(['won', 'lost']).toContain(state.done);
    expect(state.turns.length).toBeLessThanOrEqual(5);
  });
});
