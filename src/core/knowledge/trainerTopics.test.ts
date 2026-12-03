// Covers core_14.AC1, core_14.AC2.
import { describe, expect, it } from 'vitest';
import catalogJson from '../../../content/lessons/catalog.json';
import trainerTopicsJson from '../../../content/curriculum/trainer-topics.json';
import stepsJson from '../../../content/trainer/steps.json';
import chordsJson from '../../../content/trainer/chords.json';
import { catalogTopicIds, loadCatalog } from '../lessons/catalog.ts';
import { loadChordContent } from '../trainer/chordTrainer.ts';
import { loadTrainerSteps } from '../trainer/steps.ts';
import { loadTrainerTopics, trainerRound } from './trainerTopics.ts';

const topics = new Set(catalogTopicIds(loadCatalog(catalogJson)));
const table = loadTrainerTopics(trainerTopicsJson, topics);

describe('the topics of a trainer\'s setting (core_14 rule 2)', () => {
  it('core_14.AC2 has a row for every note-name step and every chord step', () => {
    expect(Object.keys(table.noteNames).sort()).toEqual(loadTrainerSteps(stepsJson).steps.map((s) => s.id).sort());
    expect(Object.keys(table.chords).sort()).toEqual(loadChordContent(chordsJson).steps.map((s) => s.id).sort());
  });

  it('core_14.AC1 refuses a topic the catalog does not know, naming it', () => {
    expect(() => loadTrainerTopics({ ...trainerTopicsJson, ear: { single: ['O1'], two: ['O77'] } }, topics)).toThrow(/O77/);
    expect(() => loadTrainerTopics({ ...trainerTopicsJson, schemaVersion: 2 }, topics)).toThrow();
  });

  it('core_14.AC2 names each round by its trainer and setting, with that setting\'s topics', () => {
    expect(trainerRound(table, { kind: 'noteNames', step: 't1' })).toEqual({ ref: 'noteNames:t1', topics: ['A2', 'B1', 'B2'] });
    expect(trainerRound(table, { kind: 'ear', mode: 'two' })).toEqual({ ref: 'ear:two', topics: ['O2'] });
    expect(trainerRound(table, { kind: 'chords', step: 'c3' })).toEqual({ ref: 'chords:c3', topics: ['G4', 'G5', 'G6', 'G7'] });
    expect(trainerRound(table, { kind: 'shape', shape: 'scale', mode: 'minor', fifths: -1, hand: 'LH' })).toEqual({ ref: 'shape:scale-minor:-1:LH', topics: ['E9'] });
    expect(trainerRound(table, { kind: 'switcher', hand: 'RH' })).toEqual({ ref: 'switcher:RH', topics: ['E2'] });
  });

  it('a setting with no row counts for no topic and writes nothing', () => {
    expect(trainerRound(table, { kind: 'noteNames', step: 't9' })).toBeNull();
  });
});
