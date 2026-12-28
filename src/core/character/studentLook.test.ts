import { describe, expect, it } from 'vitest';
import student from '../../../content/actors/student.json';
import { DEFAULT_STUDENT_LOOK, LOOK_CHOICES, studentFeatures, studentLookSchema, withLook } from './studentLook';

describe('the look a player chooses for the student (d154, ft_1_07.AC18)', () => {
  it('starts as the student of the scenes', () => {
    expect(studentFeatures(DEFAULT_STUDENT_LOOK)).toEqual(student.template.features);
  });

  it('changes one part and leaves the rest', () => {
    expect(withLook(DEFAULT_STUDENT_LOOK, { hat: 'beret' })).toEqual({ ...DEFAULT_STUDENT_LOOK, hat: 'beret' });
  });

  it('refuses the bobble hat with orange stripes, whichever is chosen last, and nothing else', () => {
    const refused: string[] = [];
    for (const hat of LOOK_CHOICES.hat) for (const stripes of LOOK_CHOICES.stripes) {
      if (withLook({ ...DEFAULT_STUDENT_LOOK, stripes }, { hat }) === null) refused.push(`${hat} ${stripes}`);
      expect(withLook({ ...DEFAULT_STUDENT_LOOK, hat }, { stripes }) === null).toBe(withLook({ ...DEFAULT_STUDENT_LOOK, stripes }, { hat }) === null);
    }
    expect(refused).toEqual(['bobble rust']);
  });

  it('reads only what the page offers', () => {
    expect(studentLookSchema.safeParse({ ...DEFAULT_STUDENT_LOOK, hat: 'peaked' }).success).toBe(false);
  });
});
