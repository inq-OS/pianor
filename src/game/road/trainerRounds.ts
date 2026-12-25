import type { PlanTrainer } from '../../core/plans/plan';
import type { ProfileData } from '../../core/progression/profile';

/** The rounds of each trainer a plan may ask for, as a player's save counts them; none when it cannot be read. */
export function trainerRounds(profile: ProfileData | null): Record<PlanTrainer, number> {
  return { sight: profile?.sight?.passages.length ?? 0, ear: (profile?.trainerSessions ?? []).filter((s) => s.trainer === 'ear').length, rhythm: profile?.rhythm?.rounds ?? 0 };
}
