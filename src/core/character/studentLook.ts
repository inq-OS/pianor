import { z } from 'zod';

/**
 * What a player may choose of how the student looks (d154): the shape of the red hat, the colour of the shirt's stripes, the hair.
 * The striped shirt, the hat's red and the rest are every student's. Pure; the figure is drawn from `studentFeatures`.
 */
export const STUDENT_HATS = ['stocking', 'bobble', 'beret', 'souwester', 'sunhat', 'kerchief', 'tricorn'] as const;
export const STUDENT_STRIPES = ['navy', 'sea', 'moss', 'mustard', 'rust', 'plum', 'rose', 'charcoal'] as const;
export const STUDENT_HAIR = ['short', 'long', 'curly', 'plaits'] as const;
export const STUDENT_HAIR_COLOURS = ['black', 'chestnut', 'auburn', 'blond'] as const;

export type StudentHat = (typeof STUDENT_HATS)[number];

export const studentLookSchema = z.object({
  hat: z.enum(STUDENT_HATS),
  stripes: z.enum(STUDENT_STRIPES),
  hair: z.enum(STUDENT_HAIR),
  hairColour: z.enum(STUDENT_HAIR_COLOURS),
});
export type StudentLook = z.infer<typeof studentLookSchema>;

/** The student of a player who has chosen nothing. */
export const DEFAULT_STUDENT_LOOK: StudentLook = { hat: 'stocking', stripes: 'navy', hair: 'short', hairColour: 'chestnut' };

/** Each thing to choose, in the order the page offers them. */
export const LOOK_CHOICES = { hat: STUDENT_HATS, stripes: STUDENT_STRIPES, hair: STUDENT_HAIR, hairColour: STUDENT_HAIR_COLOURS } as const;
export type LookPart = keyof StudentLook;

/** Whether `look` may be worn: the bobble hat with orange stripes is another well-known figure's dress. */
export const lookAllowed = (look: StudentLook): boolean => !(look.hat === 'bobble' && look.stripes === 'rust');

/** The look with one part chosen anew, or null where it may not be worn with the rest. */
export function withLook(look: StudentLook, change: Partial<StudentLook>): StudentLook | null {
  const next = { ...look, ...change };
  return lookAllowed(next) ? next : null;
}

/** The features the student's figure is drawn from (`content/actors/student.json` has the same for the default look). */
export function studentFeatures(look: StudentLook): Readonly<Record<string, string>> {
  return {
    age: 'child', skin: 'fair', hair: look.hair, hairColour: look.hairColour, headwear: look.hat, top: 'striped', topColour: 'sail',
    trimColour: look.stripes, accentColour: 'cherry', bottomColour: 'denim', feet: 'boots', feetColour: 'black',
  };
}
