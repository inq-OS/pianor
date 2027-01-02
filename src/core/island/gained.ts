import { SKILL_AXES } from '../progression/skillChart.ts';
import type { Skill, SkillStandings } from '../progression/skillLevels.ts';
import { rightMark } from '../text/marks.ts';

/** What the student holds that a game with a character can add to. */
export interface Holdings {
  readonly xp: number;
  /** The world's items, the newest last. */
  readonly items: readonly string[];
}

/** What a game with a character gave: its XP, and the thing won, if one was. */
export interface Gained {
  readonly xp: number;
  readonly item: string | null;
}

/** What `now` has over `before`. */
export function gained(before: Holdings, now: Holdings): Gained {
  return { xp: Math.max(0, Math.round(now.xp - before.xp)), item: now.items.length > before.items.length ? now.items.at(-1)! : null };
}

/** The game's end in marks and numbers (d312): what came right of all there was, then the XP it paid (`xp`, in words of the catalog); null with nothing to tell. */
export function endMarks(result: { readonly right: number; readonly of: number } | null, xp: string | null): string | null {
  const parts = [...(result && result.of > 0 ? [rightMark(result.right, result.of)] : []), ...(xp === null ? [] : [xp])];
  return parts.length > 0 ? parts.join('  ') : null;
}

/** The skill most of a game's XP went into (ft_1_79): what was practised; null when it paid none. */
export function trainedMost(before: SkillStandings, now: SkillStandings): Skill | null {
  const paid = (skill: Skill) => now[skill].xp - before[skill].xp;
  const most = SKILL_AXES.reduce((best, skill) => (paid(skill) > paid(best) ? skill : best));
  return paid(most) > 0 ? most : null;
}
