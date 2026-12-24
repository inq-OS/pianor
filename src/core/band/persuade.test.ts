// Covers ft_1_83.AC1: how a musician is won, step by step, and that it stays.
import { describe, expect, it } from 'vitest';
import type { WorldState } from '../island/worldState';
import { worldDocument } from '../save/documents';
import { PERSUADE_RULES, askedRound, askedRounds, bandMembers, joinBand, parseMusicians, persuasion, type PartPlay } from './persuade';

const him = parseMusicians({ schemaVersion: 1, musicians: [{ character: 'fisherman', instrument: 'harmonica', jobs: ['tune', 'second'], tune: 'shanty', asks: 'beat' }] }).get('fisherman')!;
const met = (taught: string[]): WorldState => ({ flags: [], items: [], teacherVisits: [], met: { fisherman: { firstDay: '2000-01-01', lastDay: '2000-01-01', taught, tugs: { won: 0, lost: 0, bestLevel: 0 } } } });
const NEVER: PartPlay = { learnedOn: null, cleanOn: [], lastOn: null };
const plays = (of: Record<string, PartPlay>) => (part: string) => of[part] ?? NEVER;
const hauled = (rounds: number, day = '2000-01-02') => Array.from({ length: rounds }).reduce<WorldState>((world) => askedRound(world, 'fisherman', day), met(['fisherman-1']));

describe('winning a musician', () => {
  it('ft_1_83.AC1 a new game has no band, and a character who has taught the student nothing yet asks nothing', () => {
    expect(bandMembers(met([]))).toEqual([]);
    expect(persuasion(him, met([]), '2000-01-02', plays({}))).toBeNull();
  });

  it('ft_1_83.AC1 it asks for its beat until enough rounds counted, then offers its part', () => {
    for (let n = 0; n < PERSUADE_RULES.rounds; n++) {
      expect(askedRounds(hauled(n), 'fisherman')).toBe(n);
      expect(persuasion(him, hauled(n), '2000-01-02', plays({}))).toEqual({ stage: 'beat' });
    }
    expect(persuasion(him, hauled(PERSUADE_RULES.rounds), '2000-01-02', plays({}))).toEqual({ stage: 'part' });
    // more rounds change nothing of the day it was persuaded
    expect(hauled(PERSUADE_RULES.rounds + 2).band?.musicians.fisherman).toEqual({ rounds: PERSUADE_RULES.rounds, provenOn: '2000-01-02' });
    // where the teacher switched those rounds off, the part comes first
    expect(persuasion(him, met(['fisherman-1']), '2000-01-02', plays({}), { skipAsking: true })).toEqual({ stage: 'part' });
  });

  it('ft_1_83.AC1 one with nothing to teach asks for its own music as soon as the student has met it', () => {
    const player = { ...him, asks: 'dance' as const }, first = met([]), stranger = { ...first, met: {} };
    expect(persuasion(player, first, '2000-01-02', plays({}), { teaches: false })).toEqual({ stage: 'dance' });
    expect(persuasion(player, first, '2000-01-02', plays({}))).toBeNull();
    expect(persuasion(player, stranger, '2000-01-02', plays({}), { teaches: false })).toBeNull();
  });

  it('ft_1_83.AC1 a part begun and left is the one it speaks of, the one of the later day where both were', () => {
    const world = hauled(PERSUADE_RULES.rounds), begun = (lastOn: string): PartPlay => ({ ...NEVER, lastOn });
    expect(persuasion(him, world, '2000-01-05', plays({ 'shanty-second': begun('2000-01-03') }))).toEqual({ stage: 'begun', job: 'second' });
    expect(persuasion(him, world, '2000-01-05', plays({ 'shanty-second': begun('2000-01-04'), 'shanty-tune': begun('2000-01-03') }))).toEqual({ stage: 'begun', job: 'second' });
  });

  it('ft_1_83.AC1 it joins only once its part was played clean on a later day than it was learned', () => {
    const world = hauled(PERSUADE_RULES.rounds), on = (day: string, cleanOn: string[]) => persuasion(him, world, day, plays({ 'shanty-second': { learnedOn: '2000-01-03', cleanOn, lastOn: '2000-01-03' } }));
    expect(on('2000-01-03', ['2000-01-02', '2000-01-03'])).toEqual({ stage: 'waits', job: 'second' });
    expect(on('2000-01-04', ['2000-01-03'])).toEqual({ stage: 'play', job: 'second' });
    expect(on('2000-01-04', ['2000-01-03', '2000-01-04'])).toEqual({ stage: 'joins', job: 'second' });
  });

  it('ft_1_83.AC1 of two parts the one played clean counts, else the one learned on an earlier day', () => {
    const world = hauled(PERSUADE_RULES.rounds), tune: PartPlay = { learnedOn: '2000-01-05', cleanOn: [], lastOn: '2000-01-05' };
    expect(persuasion(him, world, '2000-01-05', plays({ 'shanty-tune': tune, 'shanty-second': { learnedOn: '2000-01-03', cleanOn: [], lastOn: '2000-01-03' } }))).toEqual({ stage: 'play', job: 'second' });
    expect(persuasion(him, world, '2000-01-05', plays({ 'shanty-tune': tune, 'shanty-second': { learnedOn: '2000-01-03', cleanOn: ['2000-01-04'], lastOn: '2000-01-04' } }))).toEqual({ stage: 'joins', job: 'second' });
  });

  it('ft_1_83.AC1 one who joined stays, on the job it joined with, whatever is played after, and the save holds it', () => {
    const world = joinBand(hauled(PERSUADE_RULES.rounds), 'fisherman', 'second', '2000-01-04');
    expect(persuasion(him, world, '2000-02-01', plays({}))).toEqual({ stage: 'member', job: 'second' });
    expect(joinBand(world, 'fisherman', 'tune', '2000-02-01')).toBe(world);
    expect(bandMembers(world)).toEqual([{ character: 'fisherman', job: 'second', joinedOn: '2000-01-04' }]);
    expect(worldDocument.parse(JSON.stringify({ schemaVersion: worldDocument.schemaVersion, ...world }))).toEqual(world);
    // a save from before the band has none, and reads as it was
    expect(worldDocument.parse(JSON.stringify({ schemaVersion: worldDocument.schemaVersion, ...met(['fisherman-1']) }))).toEqual(met(['fisherman-1']));
  });
});
