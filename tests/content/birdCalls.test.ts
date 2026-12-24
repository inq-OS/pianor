// Covers ft_1_83.AC1: the calls the birdwatcher asks: the openings of their own bird tunes, each a little harder than the round before.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { Chart } from '../../src/core/chart';
import { birdCallsSchema, callChart, type BirdCall } from '../../src/core/band/birdCall';
import { PERSUADE_RULES } from '../../src/core/band/persuade';
import { voiceTunes } from '../../tools/voices/files';

const { calls } = birdCallsSchema.parse(JSON.parse(readFileSync('content/band/bird-calls.json', 'utf-8')));
const book = new Map(voiceTunes('birdwatcher').map((tune) => [tune.id, tune.chart]));
/** How `count` notes go from the first: when each comes, how long it is and how far it lies from the first. */
const shape = ({ notes }: Chart, count: number) => notes.slice(0, count).map((n) => [n.tick - notes[0]!.tick, n.dur, n.midi - notes[0]!.midi]);
/** The notes to find that are on another key than the one before. */
const moves = ({ notes }: BirdCall) => notes.flatMap(([midi]) => midi ?? []).filter((midi, i, all) => i > 0 && midi !== all[i - 1]).length;

describe('the birdwatcher\'s calls as content', () => {
  it.each(calls.map((c) => [c.tune, c] as const))('ft_1_83.AC1 %s opens as the tune in their book does, and stops on a note at rest in its key', (tune, call) => {
    const chart = callChart(call);
    expect(shape(chart, chart.notes.length)).toEqual(shape(book.get(tune)!, chart.notes.length));
    const home = (((call.fifths * 7) % 12) + 12) % 12;
    expect([0, 4, 7]).toContain((chart.notes.at(-1)!.midi - home) % 12);
    // under one hand by middle C
    expect(chart.range!.low).toBeGreaterThanOrEqual(60);
    expect(chart.range!.high - chart.range!.low).toBeLessThanOrEqual(12);
  });

  it('ft_1_83.AC1 every round has more than one call to ask, and the easiest of a round is harder than the hardest of the one before', () => {
    const rounds = Array.from({ length: PERSUADE_RULES.rounds }, (_, i) => calls.filter((c) => c.round === i + 1).map(moves));
    for (const round of rounds) expect(round.length).toBeGreaterThan(1);
    for (const [i, round] of rounds.slice(1).entries()) expect(Math.min(...round)).toBeGreaterThan(Math.max(...rounds[i]!));
  });
});
