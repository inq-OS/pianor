/**
 * How hard a piece is, as the player sees it (d157, core_08.AC5): 0 to 100 points in five grades of 20, Beginner to
 * Master, each with five stars of 4 points that fill partly. Pure.
 */

/** The five grades, easiest first; their names are the string keys `grade.<id>`. */
export const GRADES = ['beginner', 'intermediate', 'advanced', 'expert', 'master'] as const;
export type Grade = (typeof GRADES)[number];
export const GRADE_POINTS = 20;
/** Stars shown for a grade. */
export const COMPLEXITY_STARS = 5;

export interface Complexity {
  grade: Grade;
  /** Stars inside the grade, 0 to `COMPLEXITY_STARS`, in quarter stars (one point each). */
  stars: number;
}

/**
 * The grade and its stars for points 0 to 100. A grade's top is its own, so 20 points is Beginner with five stars and 21
 * Intermediate with a quarter star (the top of one grade is the bottom of the next). A harder piece
 * is never in a lower grade, nor fewer stars in the same grade.
 */
export function complexityOf(points: number): Complexity {
  const p = Math.min(100, Math.max(0, points));
  const index = p <= 0 ? 0 : Math.min(GRADES.length - 1, Math.ceil(p / GRADE_POINTS) - 1);
  const stars = Math.round(((p - index * GRADE_POINTS) / (GRADE_POINTS / COMPLEXITY_STARS)) * 4) / 4;
  return { grade: GRADES[index]!, stars };
}

/** The metal of a grade's stars. */
export type InsigniaMetal = 'bronze' | 'silver' | 'gold';

/** What a grade's insignia shows around its five stars (ft_1_12 rule 7). */
export interface Insignia {
  metal: InsigniaMetal;
  laurel: boolean;
  wings: boolean;
}

/**
 * The grades' insignia, like an officer's rank: each grade up adds one sign and takes none away (bronze, then laurel,
 * silver, wings, gold), so a harder grade always looks richer.
 */
export const GRADE_INSIGNIA: Readonly<Record<Grade, Insignia>> = {
  beginner: { metal: 'bronze', laurel: false, wings: false },
  intermediate: { metal: 'bronze', laurel: true, wings: false },
  advanced: { metal: 'silver', laurel: true, wings: false },
  expert: { metal: 'silver', laurel: true, wings: true },
  master: { metal: 'gold', laurel: true, wings: true },
};
