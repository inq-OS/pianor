import type { Curriculum } from '../../core/curriculum/curriculum';
import { isStringKey, t } from '../../core/text/strings';

/**
 * A plan's name: its string key when the game ships it; the teacher's own copy of a template by the template's name and its
 * number past the first (`ownPlanId`); else its id.
 */
export function planName(id: string, curriculum?: Pick<Curriculum, 'plans'> | null): string {
  const key = `plan.${id}`;
  if (isStringKey(key)) return t(key);
  const own = curriculum?.plans?.find((p) => p.plan === id)?.own;
  if (own?.title !== undefined) return own.title;
  if (own?.template !== undefined) {
    const n = id.startsWith(`${own.template}-own-`) ? ` ${id.slice(own.template.length + 5)}` : '';
    return `${t('teacher.plans.own', { plan: planName(own.template) })}${n}`;
  }
  return id;
}
