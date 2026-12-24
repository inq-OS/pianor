// Covers ft_1_39.AC8.
import { describe, expect, it } from 'vitest';
import majorScale from '../../../tests/fixtures/lessons-v1/major-scale.json';
import { knownMarks, packedNumerals, saysTerm } from './knownMarks';
import type { MarkKind } from './parts';

const LESSONS = [{ id: 'half-step', topic: 'D1' }, { id: 'whole-step', topic: 'D2' }, { id: 'major-scale', topic: 'E1' }];

describe('the marks a student knows from the lessons with a medal', () => {
  it('ft_1_39.AC8 knows none before a medal, then each step from the lesson that teaches it', () => {
    expect([...knownMarks(LESSONS, {})]).toEqual([]);
    expect([...knownMarks(LESSONS, { 'half-step': 'bronze' })]).toEqual(['half']);
    expect([...knownMarks(LESSONS, { 'whole-step': 'gold', 'half-step': 'gold' })]).toEqual(['half', 'whole']);
  });

  it('ft_1_39.AC8 learns no term from a lesson on another topic', () => {
    expect([...knownMarks(LESSONS, { 'major-scale': 'gold' })]).toEqual([]);
  });

  it('ft_1_39.AC8 says a new term in words in the whole major scale, and by its mark alone where it stands on every note', () => {
    const scale = majorScale.show.marks as { kind: MarkKind }[], everyNote = Array.from({ length: 10 }, () => ({ kind: 'half' as const }));
    expect([saysTerm('whole', scale, new Set()), saysTerm('half', scale, new Set())]).toEqual([true, true]);
    expect(saysTerm('whole', scale, new Set(['whole']))).toBe(false);
    expect(saysTerm('half', everyNote, new Set())).toBe(false);
    // the whole-tone scale: six whole steps have no room for their words
    expect(saysTerm('whole', Array.from({ length: 6 }, () => ({ kind: 'whole' as const })), new Set())).toBe(false);
  });

  it('ft_1_39.AC8 names the seven chords of a key in one packed row, and writes a scale up and down by its marks alone', () => {
    const chords = (['one', 'two', 'three', 'four', 'five', 'six', 'seven'] as const).map((kind) => ({ kind })), says = (kinds: readonly { kind: MarkKind }[]) => kinds.map(({ kind }) => saysTerm(kind, kinds, new Set()));
    expect(says(chords)).toEqual(chords.map(() => true));
    expect([packedNumerals(chords), packedNumerals(chords.slice(0, 4))]).toEqual([true, false]);
    expect(says((['whole', 'half', 'whole', 'whole', 'whole', 'whole', 'half', 'whole'] as const).map((kind) => ({ kind }))).some(Boolean)).toBe(false);
  });
});
