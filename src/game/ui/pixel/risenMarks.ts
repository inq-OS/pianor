import type { ProgressSummary } from '../../../core/progression/profile';
import { skillRises } from '../../../core/progression/skillLevels';
import type { MarkPart } from './PixelScene';
import { rankBadge } from './rankArt';
import { symbolBitmap, type SkillLook } from './skillArt';

/**
 * What rose between two progress summaries (ft_0_17.AC12, ft_1_79), each as marks for `markLine`: a new rank's shield, then
 * each skill's symbol, with the number reached.
 */
export function risenMarks(before: ProgressSummary, after: ProgressSummary, look: SkillLook = 'card'): MarkPart[][] {
  const rank = after.level.level;
  return [
    ...(rank > before.level.level ? [[{ fine: rankBadge(rank) }, String(rank)]] : []),
    ...skillRises(before.skills, after.skills).map(({ skill, to }) => [symbolBitmap(skill, true, look), String(to)]),
  ];
}
