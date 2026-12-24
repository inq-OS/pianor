// Covers ft_1_83.AC1, ft_1_83.AC2, ft_1_83.AC4: the musicians the game ships, each with a tune its parts are written for, and the beat the fisherman asks.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { chartSchema } from '../../src/core/chart';
import { danceRound } from '../../src/core/band/danceRound';
import { haulRound } from '../../src/core/band/haul';
import { BAND_MOMENTS, EVENING_STAGES, type BandMoment } from '../../src/core/band/evening';
import { ASKINGS, PERSUADE_RULES, parseMusicians, musicianPart } from '../../src/core/band/persuade';
import { STEADY_STEPS } from '../../src/core/steady';
import { BAND_DIR, checkBandTune } from '../../tools/piece/band';
import { loadLevelsFile } from '../../tools/piece/levels';

const { levels } = loadLevelsFile('content/curriculum/levels.json');
const read = (file: string): unknown => JSON.parse(readFileSync(file, 'utf-8'));
const musicians = [...parseMusicians(read(`${BAND_DIR}/musicians.json`)).values()];
const chartsOf = (tune: string) => new Map(checkBandTune(BAND_DIR, tune, levels).pieces.map((p) => [p.meta.id, p.chart]));

describe('the musicians of the island', () => {
  it.each(musicians.map((m) => [m.character, m] as const))('ft_1_83.AC1 %s is a character, and shows a part of an approved tune for each of its jobs', (id, musician) => {
    expect(read(`content/characters/${id}.json`)).toMatchObject({ id });
    expect(read(`${BAND_DIR}/${musician.tune}/tune.meta.json`)).toMatchObject({ status: 'approved' });
    for (const job of musician.jobs) expect(chartsOf(musician.tune).has(musicianPart(musician, job))).toBe(true);
  });

  it.each(musicians.map((m) => [m.character, m] as const))('ft_1_83.AC1 %s has something to say wherever the student stands with the band', (id, musician) => {
    if (musician.evening !== undefined) expect(read(`content/scenes/${musician.evening}.json`)).toMatchObject({ id: musician.evening });
    const { nodes } = read(`content/conversations/${id}.json`) as { nodes: Record<string, { when?: unknown }> };
    const said = Object.values(nodes).map((node) => JSON.stringify(node.when ?? null));
    // what the others ask, and what only an evening or a dance brings, is not its to speak of
    const asked = ASKINGS.filter((s) => s !== musician.asks), evenings = musician.evening === undefined ? [...EVENING_STAGES, 'played' as const] : [];
    const silent = new Set<BandMoment>(['member', ...asked, ...evenings, ...(musician.asks === 'dance' ? [] : ['more' as const])]);
    for (const stage of BAND_MOMENTS.filter((s) => !silent.has(s))) expect(said.some((when) => when.includes(`{"band":"${stage}"}`)), stage).toBe(true);
  });

  it.each(musicians.filter((m) => m.asks === 'beat').map((m) => [m.character, m] as const))('ft_1_83.AC1 the beat %s asks grows from half the tune to all of it, and the tune sounds over it', (_, { tune }) => {
    const charts = chartsOf(tune), bass = charts.get(`${tune}-bass`)!, over = charts.get(`${tune}-tune`)!;
    const rounds = Array.from({ length: PERSUADE_RULES.rounds }, (_, i) => haulRound({ bass, tune: over }, i, STEADY_STEPS[0]!, `s${i}`)!);
    expect(rounds.map((r) => r.bars)).toEqual([{ from: 0, to: 3 }, { from: 4, to: 7 }, { from: 0, to: 7 }]);
    for (const round of rounds) {
      for (const chart of [round.tune, round.swaying, round.together]) expect(chartSchema.safeParse(chart).error?.issues).toBeUndefined();
      // two keys at most, so the hands know them and the beat is all there is to mind
      expect(new Set(round.tune.notes.map((n) => n.midi)).size).toBeLessThanOrEqual(2);
      expect(round.together.notes).toHaveLength(round.tune.notes.length + over.notes.filter((n) => n.bar >= round.bars.from && n.bar <= round.bars.to).length);
      round.together.notes.forEach((note, i) => expect(round.tune.notes[round.beatOf[i]!]!.tick).toBeLessThanOrEqual(note.tick));
    }
  });

  it.each(musicians.filter((m) => m.asks === 'beat').map((m) => [m.character, m] as const))('ft_1_83.AC1 a step of the steady beat that the bass of %s cannot ask has an easier one before it that it can', (_, { tune }) => {
    const charts = chartsOf(tune), parts = { bass: charts.get(`${tune}-bass`)!, tune: charts.get(`${tune}-tune`)! };
    const asked = STEADY_STEPS.map((step) => Array.from({ length: PERSUADE_RULES.rounds }, (_, i) => haulRound(parts, i, step, 's') !== null));
    expect(asked[0]).toEqual([true, true, true]);
    // no round of one step and the next of another: a step serves the whole haul or none of it
    for (const rounds of asked) expect(new Set(rounds).size).toBe(1);
  });

  it.each(musicians.filter((m) => m.asks === 'dance').map((m) => [m.character, m] as const))('ft_1_83.AC1 the chords %s asks for grow by a key a round, in one hand that moves a step at most, under a tune as long', (_, { tune }) => {
    const charts = chartsOf(tune), chords = charts.get(`${tune}-chords`)!, over = charts.get(`${tune}-tune`)!;
    expect(over.bars).toEqual(chords.bars);
    const rounds = Array.from({ length: PERSUADE_RULES.rounds }, (_, i) => danceRound({ chords, tune: over }, i).chords);
    expect(rounds.map((r) => r.bars.length)).toEqual([over.bars.length / 2, over.bars.length / 2, over.bars.length]);
    for (const [i, round] of rounds.entries()) {
      expect(chartSchema.safeParse(round).error?.issues).toBeUndefined();
      expect(round.notes).toHaveLength(round.bars.length * (i + 1));
      // the lowest key asked never leaps
      const lowest = round.bars.map((_, bar) => Math.min(...round.notes.filter((n) => n.bar === bar).map((n) => n.midi)));
      lowest.slice(1).forEach((midi, bar) => expect(Math.abs(midi - lowest[bar]!)).toBeLessThanOrEqual(2));
    }
  });
});
