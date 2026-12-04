import type { SkillTable, SkillValues } from '../knowledge/skills';
import type { Attempt, ProfileData, ProgressSummary } from './profile';

/**
 * The skill chart (ft_1_47 rule 6): six axes of what the student can do, each 0 to 100, read from what the save holds
 * today, so every number is an estimate until the knowledge document of core_14 exists (the teacher's screen says so).
 * Every value comes from evidence (AX-2.2): an axis without enough evidence is `null`, never a guess. The best value of an
 * axis is the highest its value ever stood, replayed from the attempt log, so it never shrinks (AX-1.1); the current value
 * is what the latest plays show and may fall. Pure.
 */

export const SKILL_AXES = ['reading', 'rhythm', 'technique', 'ear', 'theory', 'repertoire'] as const;
export type SkillAxisId = (typeof SKILL_AXES)[number];

/**
 * AX-3 provisional: the numbers, to move into content/curriculum/skills.json when core_14 is built (tagged in ft_1_47).
 * `window`: the latest this many plays that carry the measure give an axis its current value, and `minPlays` of them are
 * needed before it shows. `halfAt`: the count at which a counted axis stands at 50 (value = 100 x n / (n + halfAt), so it
 * climbs fast at first and never reaches 100).
 */
export const SKILL_RULES = {
  window: 10,
  minPlays: 3,
  halfAt: { theoryXp: 1500, earPoints: 1500, pieces: 8 },
} as const;

export interface SkillValue {
  /** The axis's id: one of `SKILL_AXES` on today's data, an entry of the skills table (core_14) once fed from it. */
  axis: string;
  /** The highest the value ever stood, 0 to 100; null while there is no evidence. */
  best: number | null;
  /** The value the latest evidence shows, 0 to 100, never above `best`; null while there is no evidence. */
  now: number | null;
  /** True when the axis is read from today's counters and plays, not from the knowledge document. */
  estimated?: boolean;
  /** What a press on the axis opens (rule 4): the id the skills table names, which the game maps to a screen. */
  opens?: string;
}

export interface SkillChart {
  axes: SkillValue[];
  /** True while the values are read from the counters and plays of today, not from the knowledge document (core_14). */
  estimated: boolean;
}

/** The share of 0 to 1 as a whole value of 0 to 100. */
const percent = (share: number): number => Math.round(Math.min(1, Math.max(0, share)) * 100);

/** A count that only grows as a value: 100 x n / (n + halfAt). */
export function countedValue(count: number, halfAt: number): number {
  if (count <= 0) return 0;
  return Math.round((100 * count) / (count + halfAt));
}

/**
 * A measure of the attempts as an axis: the share (0 to 1) each attempt shows, or null when it carries none. The current
 * value is the mean of the latest `window` that carry one; the best is the highest that mean ever stood once `minPlays`
 * of them existed.
 */
function measured(attempts: readonly Attempt[], share: (a: Attempt) => number | null): { best: number | null; now: number | null } {
  const { window, minPlays } = SKILL_RULES;
  const shares: number[] = [];
  let best: number | null = null;
  let now: number | null = null;
  for (const attempt of attempts) {
    const s = share(attempt);
    if (s === null) continue;
    shares.push(s);
    if (shares.length < minPlays) continue;
    const latest = shares.slice(-window);
    now = percent(latest.reduce((sum, v) => sum + v, 0) / latest.length);
    best = best === null ? now : Math.max(best, now);
  }
  return { best, now };
}

/** An axis that only grows: its current value is its best. */
function counted(count: number, halfAt: number): { best: number | null; now: number | null } {
  if (count <= 0) return { best: null, now: null };
  const value = countedValue(count, halfAt);
  return { best: value, now: value };
}

/**
 * The chart of one player from their save (`progress` as `deriveProgress` made it). `reading`: the notes right at the first
 * try, in plays with no note names shown; `rhythm`: the timing score of plays in Tempo mode; `technique`: the share of
 * both-hands notes that sounded together; `ear`: the ear trainer's points; `theory`: the XP of the note, chord and shape trainers
 * and the lessons; `repertoire`: the pieces learned bar by bar or played to five stars.
 */
export function skillChart(profile: ProfileData, progress: ProgressSummary): SkillChart {
  const attempts = profile.attempts;
  const learned = new Set(Object.entries(profile.learning ?? {}).filter(([, kept]) => kept.learnedAt !== undefined).map(([id]) => id));
  for (const [id, record] of Object.entries(progress.pieces)) if (record.bestGrade === 5) learned.add(id);
  const { halfAt } = SKILL_RULES;
  const by: Record<SkillAxisId, { best: number | null; now: number | null }> = {
    reading: measured(attempts, (a) => (a.result.notes > 0 && a.result.hints.noteNames === 0 ? a.result.firstTryCorrect / a.result.notes : null)),
    rhythm: measured(attempts, (a) => (a.result.timing && a.result.timing.played > 0 ? a.result.timing.score / 100 : null)),
    technique: measured(attempts, (a) => (a.result.bothHands.notes > 0 ? a.result.bothHands.together / a.result.bothHands.notes : null)),
    ear: counted(profile.earPoints, halfAt.earPoints),
    theory: counted(profile.trainerXp, halfAt.theoryXp),
    repertoire: counted(learned.size, halfAt.pieces),
  };
  return {
    axes: SKILL_AXES.map((axis) => ({ axis, best: by[axis].best, now: by[axis].now === null || by[axis].best === null ? null : Math.min(by[axis].now, by[axis].best) })),
    estimated: true,
  };
}

/**
 * The chart fed from the knowledge document (rule 1, core_14): one axis per entry of the skills table, in its order, its
 * best value from `best` (`skillBest`) and its current one from `now` (`currentSkills`, faded by recall), each rounded.
 * `AX-3 provisional:` an axis the document has not measured yet (its best is 0) reads the estimate on today's data
 * (rule 6), marked estimated, so a player who played before the document existed keeps their chart; and the estimate's
 * best stays the floor of a measured axis's best, so the solid shape never shrinks when the chart moves over (AC2).
 */
export function knowledgeSkillChart(table: Pick<SkillTable, 'axes'>, best: SkillValues, now: SkillValues, estimate: SkillChart): SkillChart {
  const axes = table.axes.map((entry): SkillValue => {
    const guess = estimate.axes.find((a) => a.axis === entry.id);
    const opens = entry.opens === undefined ? {} : { opens: entry.opens };
    const kept = Math.round(best[entry.id] ?? 0);
    if (kept <= 0) return { axis: entry.id, best: guess?.best ?? null, now: guess?.now ?? null, estimated: true, ...opens };
    const top = Math.max(kept, guess?.best ?? 0);
    return { axis: entry.id, best: top, now: Math.min(top, Math.round(now[entry.id] ?? 0)), estimated: false, ...opens };
  });
  return { axes, estimated: axes.some((a) => a.estimated === true) };
}
