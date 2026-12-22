/**
 * The marks a student already knows (ft_1_39.AC8): once a lesson that teaches a step, half (D1) or whole (D2), has its
 * medal, every lesson's Show writes ½ or 1 alone and no longer the term in words (d312). Pure.
 */
import type { markSchema } from './parts';
import type { z } from 'zod';

export type MarkKind = z.infer<typeof markSchema>['kind'];

/** The catalog topic that teaches each mark's term. */
const TAUGHT_BY: Readonly<Record<MarkKind, string>> = { half: 'D1', whole: 'D2' };

export function knownMarks(lessons: readonly { id: string; topic: string }[], medals: Readonly<Record<string, unknown>>): ReadonlySet<MarkKind> {
  const learned = new Set(lessons.filter((l) => medals[l.id] !== undefined).map((l) => l.topic));
  return new Set((Object.keys(TAUGHT_BY) as MarkKind[]).filter((kind) => learned.has(TAUGHT_BY[kind])));
}
