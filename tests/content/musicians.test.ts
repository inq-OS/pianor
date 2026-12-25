// Covers ft_1_83.AC1, ft_1_83.AC2, ft_1_83.AC4: the musicians the game ships, each with a tune its parts are written for, and the beat the fisherman asks.
import { readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { chartSchema } from '../../src/core/chart';
import { characterDefSchema } from '../../src/core/character/character';
import { DEFAULT_PRESENCE_RULES, presence } from '../../src/core/island/presenceRules';
import { danceRound } from '../../src/core/band/danceRound';
import { duetRound } from '../../src/core/band/duetRound';
import { memoryRound } from '../../src/core/band/memoryRound';
import { softRound } from '../../src/core/band/softRound';
import { mayStandIn } from '../../src/core/island/haunts';
import { haulRound } from '../../src/core/band/haul';
import { BAND_MOMENTS, EVENING_STAGES, WISH_MOMENTS, type BandMoment } from '../../src/core/band/evening';
import { ASKINGS, PERSUADE_RULES, isUnderTune, parseMusicians, musicianPart } from '../../src/core/band/persuade';
import { TUNE_KINDS, type TuneKind } from '../../src/core/band/tune';
import { instrumentShape } from '../../src/game/ui/sharp/wishShapes';
import { STEADY_STEPS } from '../../src/core/steady';
import { BAND_DIR, checkBandTune } from '../../tools/piece/band';
import { loadLevelsFile } from '../../tools/piece/levels';

const { levels } = loadLevelsFile('content/curriculum/levels.json');
const read = (file: string): unknown => JSON.parse(readFileSync(file, 'utf-8'));
const musicians = [...parseMusicians(read(`${BAND_DIR}/musicians.json`)).values()];
const chartsOf = (tune: string) => new Map(checkBandTune(BAND_DIR, tune, levels).pieces.map((p) => [p.meta.id, p.chart]));

describe('the musicians of the island', () => {
  it('ft_1_83.AC1 the accordionist turns up on the island once the fisherman\'s evening was played, and never before', () => {
    const characters = ['fisherman', 'accordionist'].map((id) => characterDefSchema.parse(read(`content/characters/${id}.json`)));
    const days = Array.from({ length: 14 }, (_, i) => `1998-11-${i + 10}`);
    const metOn = (evening: { on: string; playedOn?: string }) => days.filter((day) => presence({
      day, characters, practiceMinutes: 100, practiceMinutesToday: 10, statuses: [], cleanPlaysSinceLostTug: {}, curriculum: { base: 85, pieces: [], calendar: [] },
      world: { flags: [], items: [], met: {}, teacherVisits: [], band: { musicians: {}, evenings: { fisherman: evening } } },
    }, DEFAULT_PRESENCE_RULES).characters['accordionist']!.where.at === 'scene');
    expect(metOn({ on: '1998-11-08' })).toEqual([]);
    const met = metOn({ on: '1998-11-08', playedOn: '1998-11-12' });
    expect(met.length).toBeGreaterThan(2);
    expect(met.every((day) => day > '1998-11-12')).toBe(true);
  });

  it.each(musicians.map((m) => [m.character, m] as const))('ft_1_83.AC1 %s is a character, and shows a part of an approved tune for each of its jobs', (id, musician) => {
    expect(read(`content/characters/${id}.json`)).toMatchObject({ id });
    expect(read(`${BAND_DIR}/${musician.tune}/tune.meta.json`)).toMatchObject({ status: 'approved' });
    for (const job of musician.jobs) expect(chartsOf(musician.tune).has(musicianPart(musician, job))).toBe(true);
  });

  it.each(musicians.map((m) => [m.character, m] as const))('ft_1_83.AC1 %s has something to say wherever the student stands with the band', (id, musician) => {
    const { nodes } = read(`content/conversations/${id}.json`) as { nodes: Record<string, { when?: unknown }> };
    const said = Object.values(nodes).map((node) => JSON.stringify(node.when ?? null));
    // what the others ask, and what only an evening or a tune played under brings, is not its to speak of
    const { asks, evening } = musician, under = isUnderTune(asks), own = evening?.own === true;
    const silent = new Set<BandMoment>([
      ...ASKINGS.filter((s) => s !== asks), ...(under ? [] : ['more' as const]), ...(under || own ? [] : ['apart' as const]),
      ...(own ? ['member' as const] : [...EVENING_STAGES, 'played' as const]), ...(evening ? [] : WISH_MOMENTS),
    ]);
    for (const stage of BAND_MOMENTS.filter((s) => !silent.has(s))) expect(said.some((when) => when.includes(`{"band":"${stage}"}`)), stage).toBe(true);
  });

  it.each(musicians.filter((m) => m.evening && !m.evening.own).map((m) => [m.character] as const))('ft_1_83.AC4 %s still plays with the student for its own sake while it has an evening to speak of', (id) => {
    const { nodes } = read(`content/conversations/${id}.json`) as { nodes: Record<string, { choices?: { next: string }[]; effects?: { band?: string }[] }> };
    const leads = (from: string, seen = new Set<string>()): boolean => {
      if (seen.has(from)) return false;
      seen.add(from);
      const { effects = [], choices = [] } = nodes[from]!;
      return effects.some((e) => e.band === 'rehearse') || choices.some(({ next }) => leads(next, seen));
    };
    for (const node of ['wishes', 'wish-nears', 'wish-ready']) expect(leads(node), node).toBe(true);
  });

  it.each(musicians.flatMap((m) => (m.evening ? [[m.character, m.evening.at, m.evening.hour] as const] : [])))('ft_1_83.AC4 the evening of %s is at %s, where every musician of the band who may come has a place to stand', (_, at) => {
    // who never leaves another scene is heard, not seen (the oak spirit)
    const come = musicians.map(({ character }) => characterDefSchema.parse(read(`content/characters/${character}.json`))).filter((def) => mayStandIn(def, at));
    const { places } = read(`content/scenes/${at}.json`) as { places: { id: string }[] };
    const spots = come.map((def) => def.places?.[at] ?? places.at(-1)!.id);
    expect(new Set(spots).size).toBe(come.length);
    for (const spot of spots) expect(places.map(({ id }) => id)).toContain(spot);
  });

  it('ft_1_83.AC4 every instrument of the band and every kind of tune has a picture, and a tune to be wished for', () => {
    for (const { character, instrument } of musicians) expect(instrumentShape(instrument), character).not.toBeNull();
    const all = readdirSync(BAND_DIR, { withFileTypes: true }).filter((entry) => entry.isDirectory()).map(({ name }) => (read(`${BAND_DIR}/${name}/tune.meta.json`) as { kind: TuneKind }).kind);
    for (const kind of TUNE_KINDS) expect(all, kind).toContain(kind);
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

  it.each(musicians.filter((m) => m.asks === 'duet').map((m) => [m.character, m] as const))('ft_1_83.AC1 the voice %s asks for goes under the tune, slower than it and never on the same keys, half of the dance, the other half, then all', (_, { tune }) => {
    const charts = chartsOf(tune), second = charts.get(`${tune}-second`)!, over = charts.get(`${tune}-tune`)!;
    const rounds = Array.from({ length: PERSUADE_RULES.rounds }, (_, i) => duetRound({ second, tune: over }, i));
    expect(rounds.map((r) => r.second.bars.length)).toEqual([over.bars.length / 2, over.bars.length / 2, over.bars.length]);
    for (const { second: asked, tune: sounds } of rounds) {
      expect(chartSchema.safeParse(asked).error?.issues).toBeUndefined();
      expect(asked.notes.length).toBeLessThan(sounds.notes.length);
      for (const note of asked.notes) for (const other of sounds.notes.filter((n) => n.tick < note.tick + note.dur && note.tick < n.tick + n.dur)) expect(other.midi, `bar ${note.bar + 1}`).toBeGreaterThan(note.midi);
    }
  });

  it.each(musicians.filter((m) => m.asks === 'soft').map((m) => [m.character, m] as const))('ft_1_83.AC1 the tune %s asks for softly comes in lines that stand whole: two of them, each as ever and then softly, then all of it', (_, { tune }) => {
    const chart = chartsOf(tune).get(`${tune}-tune`)!, lines = chart.phrases.map(({ startBar, endBar }) => `${startBar}-${endBar}`);
    const rounds = Array.from({ length: PERSUADE_RULES.rounds }, (_, i) => softRound(chart, i));
    for (const { bars } of rounds.slice(0, 2)) expect(lines).toContain(`${bars.from}-${bars.to}`);
    expect(rounds.map((r) => r.tune.bars.length)).toEqual([8, 8, chart.bars.length]);
    expect(new Set(rounds.slice(0, 2).map((r) => r.tune.notes.map((n) => n.midi).join())).size).toBe(2);
    // no note is tied over from the student's own touch into the soft part
    for (const { tune: asked, softFrom } of rounds) expect(asked.notes[softFrom - 1]!.tieNext).toBeUndefined();
  });

  it.each(musicians.filter((m) => m.asks === 'memory').map((m) => [m.character, m] as const))('ft_1_83.AC1 the tune %s asks for from memory comes in lines, more of it gone each round, and half of its first line stands at first', (_, { tune }) => {
    const chart = chartsOf(tune).get(`${tune}-tune`)!;
    const rounds = Array.from({ length: PERSUADE_RULES.rounds }, (_, i) => memoryRound(chart, i)!);
    for (const { written } of rounds) expect(chartSchema.safeParse(written).error?.issues).toBeUndefined();
    const [half, line, two] = rounds.map((r) => r.missing.length) as [number, number, number];
    expect(half).toBeGreaterThan(3);
    expect(line).toBe(rounds[0]!.written.notes.length);
    expect(half).toBeLessThan(line);
    expect(two).toBeGreaterThan(line * 1.5);
  });
});
