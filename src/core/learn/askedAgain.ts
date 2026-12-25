import type { RunOutcome } from './progress';
import type { LearnRunVerdict } from './run';

/**
 * Why a learning run is asked again though no wrong key shows it (ft_1_32 rule 22): its pace was uneven, it sped up beyond the
 * baseline and was stopped, it had more slips than its length allows, or note names were shown, so it did not count.
 */
export type AskedAgain = { kind: 'uneven' } | { kind: 'rushed' } | { kind: 'names' } | { kind: 'slips'; slips: number; allowed: number };

/**
 * The cause the next run shows; null when the run counted, when a wrong key stopped it (the key stays on the staff), or when
 * a missed note's loop comes next (`startsLoop`): its frame shows what is to be mended. Pure.
 */
export function askedAgain(run: { outcome: RunOutcome; verdict: LearnRunVerdict; allowed: number; startsLoop: boolean }): AskedAgain | null {
  const { outcome, verdict, allowed } = run;
  if (run.startsLoop) return null;
  if (outcome === 'hinted') return { kind: 'names' };
  if (outcome === 'unsteady') return { kind: verdict.state === 'rushed' ? 'rushed' : 'uneven' };
  if (outcome === 'stopped' && verdict.state === 'flawed') return { kind: 'slips', slips: verdict.slips, allowed };
  return null;
}
