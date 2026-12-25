// Covers ft_1_83.AC1: the questions the traveler asks: the openings of their own ballads, each stopping in the air.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { answerRound, questionsSchema } from '../../src/core/band/answerRound';
import { callChart } from '../../src/core/band/birdCall';
import { PERSUADE_RULES } from '../../src/core/band/persuade';
import { voiceTunes } from '../../tools/voices/files';

const { questions } = questionsSchema.parse(JSON.parse(readFileSync('content/band/questions.json', 'utf-8')));
const book = new Map(voiceTunes('traveller').map((tune) => [tune.id, tune.chart]));

describe('the traveler\'s questions as content', () => {
  it.each(questions.map((q) => [q.tune, q] as const))('ft_1_83.AC1 %s asks with the first two bars of its ballad, and stops away from home', (tune, question) => {
    const chart = callChart(question), { notes, bars } = book.get(tune)!;
    // a pick-up is left out
    const first = bars.find((b, i) => b.endTick - b.startTick === (bars[i + 1]!.endTick - bars[i + 1]!.startTick))!;
    const opening = notes.filter((n) => n.tick >= first.startTick && n.tick < first.startTick + 2 * (first.endTick - first.startTick));
    const shape = (all: typeof notes) => all.map((n) => [n.tick - all[0]!.tick, n.midi - all[0]!.midi, n.dur]);
    // the last note may be held where the ballad already runs on to its next line
    const asks = shape(chart.notes), sung = shape(opening).slice(0, asks.length), held = asks.pop()!, end = sung.pop()!;
    expect(asks).toEqual(sung);
    expect(held.slice(0, 2)).toEqual(end.slice(0, 2));
    expect(held[2]).toBeGreaterThanOrEqual(end[2]!);
    // home sounds in it, or nobody could tell where it is
    expect(chart.notes.map((n) => (n.midi - question.fifths * 7 + 120) % 12)).toContain(0);
    expect(new Set(chart.notes.map((n) => n.midi)).size).toBeGreaterThan(2);
    expect(chart.bars).toHaveLength(2);
    expect((chart.notes.at(-1)!.midi - question.fifths * 7 + 120) % 12).not.toBe(0);
    expect(chart.range.low).toBeGreaterThanOrEqual(60);
    expect(chart.range.high).toBeLessThanOrEqual(79);
  });

  it('ft_1_83.AC1 every round has more than one question, asks for more notes than the one before, and only the last has a sharp or a flat', () => {
    const rounds = Array.from({ length: PERSUADE_RULES.rounds }, (_, i) => questions.filter((q) => q.round === i + 1));
    const missing = rounds.map((round, i) => round.map((q) => answerRound([q], i, 's')!.missing.length));
    for (const counts of missing) expect(counts.length).toBeGreaterThan(1);
    for (const [i, counts] of missing.slice(1).entries()) expect(Math.min(...counts)).toBeGreaterThan(Math.max(...missing[i]!));
    expect(rounds.map((round) => round.every((q) => Math.abs(q.fifths) === 1))).toEqual([false, false, true]);
    for (const q of rounds.slice(0, 2).flat()) expect(q.fifths).toBe(0);
  });
});
