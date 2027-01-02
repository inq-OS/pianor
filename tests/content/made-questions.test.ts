// The concept characters' made questions over the shipped books' loads (core_21 rule 25, ft_1_52 rule 2): more books move
// the bands, and no student may lose a made question to one.
import { describe, expect, it } from 'vitest';
import { EXCHANGE_RULES } from '../../src/core/exchange/answer';
import { conceptClimbs, madeRequests, parseConcept } from '../../src/core/exchange/concept';
import { bandFor, companyOf, raisedLevels, withoutFound } from '../../src/core/templates';
import { VOICE_RULES, voicedSource } from '../../src/core/voices';
import { generatorContext, GENERATOR_LADDERS, SHIPPED_VOICES } from '../../src/game/generatorContent';
import values from '../../content/concepts/note-values.json';
import intervals from '../../content/concepts/steps-and-leaps.json';
import reading from '../../content/concepts/reading.json';

/** Students as they come: from the first notes to past a first book, even and lopsided. */
const STUDENTS: Readonly<Record<string, Readonly<Record<string, number>>>> = {
  'first notes': { 'reading-c4': 2, values: 1, intervals: 1 },
  'half notes': { 'reading-c4': 4, values: 2, intervals: 3 },
  'whole notes': { 'reading-c4': 4, 'reading-g4': 2, values: 3, intervals: 4 },
  'whole notes, no G4': { 'reading-c4': 4, values: 3, intervals: 4 },
  'rhythm ahead': { 'reading-c4': 4, 'reading-g4': 1, values: 5, intervals: 3 },
  'reading ahead': { 'reading-c4': 7, 'reading-g4': 3, 'reading-c3': 3, values: 3, intervals: 4, hands: 5 },
  'both hands': { 'reading-c4': 7, 'reading-c3': 4, values: 4, intervals: 4, hands: 6 },
  'a third position': { 'reading-c4': 7, 'reading-g4': 2, 'reading-c5': 3, values: 6, intervals: 5 },
  'past a first book': { 'reading-c4': 7, 'reading-c3': 5, 'reading-g4': 2, 'reading-c5': 5, values: 8, intervals: 6, hands: 8 },
  later: { 'reading-c4': 7, 'reading-c3': 5, 'reading-g4': 4, 'reading-c5': 6, 'reading-g2': 3, values: 11, intervals: 8, hands: 10 },
};
const CONCEPTS = [{ concept: values, voice: 'fisherman' }, { concept: intervals, voice: 'oak-spirit' }, { concept: reading, voice: undefined }];
const context = generatorContext();
const source = voicedSource(context, SHIPPED_VOICES);
const unheld = voicedSource(withoutFound(context), SHIPPED_VOICES);

/** What the concept characters ask for a student at these levels, where the books give a band. */
const banded = (levels: Readonly<Record<string, number>>) => CONCEPTS.flatMap(({ concept: file, voice }) => {
  const concept = parseConcept(file);
  const asks = conceptClimbs(concept, GENERATOR_LADDERS, levels)!;
  return madeRequests({ concept, ...asks, rules: EXCHANGE_RULES, seed: 'student', levels: companyOf(levels), ...(voice ? { voice: { id: voice, share: VOICE_RULES.share } } : {}) })
    .filter((request) => bandFor(context.found!, request.ladder, request.level, raisedLevels(request, GENERATOR_LADDERS)));
});

describe('the made questions of the concept characters', () => {
  it.each(Object.entries(STUDENTS))('core_21.AC45 the books\' bands cost no student a made question: %s', (_, levels) => {
    for (const request of banded(levels)) expect(source(request).length, `${request.ladder} ${request.level}`).toBe(unheld(request).length);
  }, 60_000);

  it('the students above do meet bands of the books', () => {
    expect(Object.values(STUDENTS).flatMap(banded).length).toBeGreaterThan(0);
  });
});
