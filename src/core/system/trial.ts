/**
 * Trying values before keeping them (ft_1_62 rule 9): a change on the System config page goes live in the running game as a
 * trial and is saved only when the grown-up says so. Like a display's new resolution: after `minutes` the game asks to save,
 * revert or try longer, and reverts by itself when nobody answers within `answerSeconds`. Pure: the timers and the storage are
 * in `src/io/admin/trialKeeper.ts`.
 */
import { z } from 'zod';
import { parseSystemConfig, serializeSystemConfig, type SystemConfig } from './systemConfig';

/** How long a trial runs before the question, and how long the question waits before it reverts. */
export const TRIAL_RULES = { minutes: 15, answerSeconds: 60 };

/** Version of the stored trial; a change needs a migration step here. */
export const SYSTEM_TRIAL_SCHEMA_VERSION = 1;

/** The key the running trial is stored under, beside the saved record. */
export const SYSTEM_TRIAL_KEY = 'pianor-admin/system-config-trial';

export interface Trial {
  /** The whole record being tried, in place of the saved one. */
  config: SystemConfig;
  /** When the question comes (ms since 1970). */
  until: number;
}

/** Where a trial stands at `now`: running, asking (the question is up), or lapsed (unanswered: it reverts). */
export type TrialState = 'running' | 'asking' | 'lapsed';

/** A trial of `config` from `now`. */
export function startTrial(config: SystemConfig, now: number): Trial {
  return { config, until: now + TRIAL_RULES.minutes * 60_000 };
}

/** Another `minutes` from `now`, with the same values. */
export function extendTrial(trial: Trial, now: number): Trial {
  return { ...trial, until: now + TRIAL_RULES.minutes * 60_000 };
}

/** When an unanswered question reverts the trial. */
export function revertAt(trial: Trial): number {
  return trial.until + TRIAL_RULES.answerSeconds * 1000;
}

export function trialState(trial: Trial, now: number): TrialState {
  if (now < trial.until) return 'running';
  return now < revertAt(trial) ? 'asking' : 'lapsed';
}

/** The record the game runs on: the trial's while it has not lapsed, else the saved one. */
export function effectiveConfig(saved: SystemConfig, trial: Trial | null, now: number): SystemConfig {
  return trial && trialState(trial, now) !== 'lapsed' ? trial.config : saved;
}

const stored = z.object({ schemaVersion: z.literal(SYSTEM_TRIAL_SCHEMA_VERSION), until: z.number().finite(), config: z.unknown() });

export function serializeTrial(trial: Trial): string {
  return JSON.stringify({ schemaVersion: SYSTEM_TRIAL_SCHEMA_VERSION, until: trial.until, config: JSON.parse(serializeSystemConfig(trial.config)) as unknown });
}

/** Reads a stored trial; anything broken reads as no trial. Never throws. */
export function parseTrial(raw: string | null): Trial | null {
  if (raw === null) return null;
  try {
    const parsed = stored.safeParse(JSON.parse(raw));
    if (!parsed.success) return null;
    return { until: parsed.data.until, config: parseSystemConfig(JSON.stringify(parsed.data.config)) };
  } catch {
    return null;
  }
}
