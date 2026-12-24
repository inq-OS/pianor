/**
 * The marks a student already knows (ft_1_39.AC8): once the lesson that teaches a term (a half step in D1, a skip in
 * B7) has its medal, every lesson's Show writes its mark alone (½, 3) and no longer the term in words (d312). Pure.
 */
import type { MarkKind } from './parts';

/** The catalog topic that teaches each mark's term. */
const TAUGHT_BY: Readonly<Record<MarkKind, string>> = {
  half: 'D1', whole: 'D2', second: 'B7', third: 'B7', octave: 'A3', fourth: 'F1', fifth: 'F1', sixth: 'F1', seventh: 'F1', sharp: 'D3', flat: 'D3', majorThird: 'F2', minorThird: 'F2', perfectFourth: 'F3', perfectFifth: 'F3', major: 'G1', minor: 'G1', diminished: 'G2', augmented: 'G2', same: 'D5', augmentedSecond: 'E10',
  dominantSeventh: 'G5', majorSeventh: 'G6', minorSeventh: 'G7', tonic: 'E6', supertonic: 'E6', mediant: 'E6', subdominant: 'E6', dominant: 'E6', submediant: 'E6', leading: 'E6', one: 'H2', four: 'H2', five: 'H2',
};

export function knownMarks(lessons: readonly { id: string; topic: string }[], medals: Readonly<Record<string, unknown>>): ReadonlySet<MarkKind> {
  const learned = new Set(lessons.filter((l) => medals[l.id] !== undefined).map((l) => l.topic));
  return new Set((Object.keys(TAUGHT_BY) as MarkKind[]).filter((kind) => learned.has(TAUGHT_BY[kind])));
}

/** More marks of one kind than this on one staff are written alone: their words would run into each other. The major scale's five whole steps still have room. */
const MOST_IN_WORDS = 5;

/** Whether a mark in Show says its term in words: until the lesson that teaches it has its medal, where the staff has room for the words. */
export const saysTerm = (kind: MarkKind, marks: readonly { kind: MarkKind }[], known: ReadonlySet<MarkKind>): boolean =>
  !known.has(kind) && marks.filter((mark) => mark.kind === kind).length <= MOST_IN_WORDS;
