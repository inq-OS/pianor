// Covers ft_1_49.AC11: the teacher's page sets a focus and passages a day, or asks nothing.
import { describe, expect, it } from 'vitest';
import type { Curriculum } from '../../core/curriculum/curriculum';
import { sightChanged, sightDraft, stepKey, withSight } from './sightForm';

const empty: Curriculum = { base: 85, pieces: [], calendar: [] };

describe("the teacher's First sight page", () => {
  it('ft_1_49.AC11 writes the task into the curriculum, and leaves it out when nothing is asked', () => {
    const asked = withSight(empty, { perDay: 3, focus: { kind: 'rhythm' } });
    expect(asked).toEqual({ ...empty, sight: { perDay: 3, focus: { kind: 'rhythm' } } });
    expect(withSight(asked, { ...sightDraft(asked.sight), perDay: null })).toEqual(empty);
  });

  it('ft_1_49.AC11 has something to save only when what is asked changes', () => {
    expect(sightChanged(undefined, sightDraft(undefined))).toBe(false);
    expect(sightChanged(undefined, { perDay: null, focus: { kind: 'rhythm' } })).toBe(false);
    expect(sightChanged(undefined, { perDay: 1, focus: { kind: 'piece' } })).toBe(true);
    const saved = { perDay: 3, focus: { kind: 'any' } } as const;
    expect(sightChanged(saved, sightDraft(saved))).toBe(false);
    expect(sightChanged(saved, { ...sightDraft(saved), perDay: null })).toBe(true);
  });

  it('ft_1_49.AC11 steps the key round the circle of fifths, held at seven', () => {
    const c = stepKey({ kind: 'any' }, 0);
    expect(c).toEqual({ kind: 'key', fifths: 0, chromatic: false });
    expect(stepKey({ kind: 'any' }, 1)).toEqual({ kind: 'key', fifths: 1, chromatic: false });
    expect(stepKey(c, -1)).toMatchObject({ fifths: -1 });
    expect(stepKey({ kind: 'key', fifths: 7, chromatic: true }, 1)).toEqual({ kind: 'key', fifths: 7, chromatic: true });
  });
});
