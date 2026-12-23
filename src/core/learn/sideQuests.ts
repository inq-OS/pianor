import type { DayString } from '../contracts';
import { median } from '../median';
import { rightShare, type SightLog } from '../sight/log';
import type { SightRules } from '../sight/rules';
import type { QuestStatus } from './pieceMap';
import type { LearnProgress } from './progress';

/**
 * Learn's side quests (ft_1_68, d373): small quests beside a stage, shown only on a piece they fit and never needed to win it.
 * Pure. Imports from `progress.ts` are types only: that module keeps the quests in its schema.
 */

/**
 * `AX-3 provisional` (ft_1_68 rule 5), tunables of the System config page's Learn group: the First sight quest is won with
 * `sightPassages` counted passages of the piece's focus; a Touch run counts with `touchCount` of the asked notes in band, is
 * silver from `touchSilver` and wins with `touchWins` counted runs; after `touchHelpAfter` that did not count the chunks come on their own.
 * The Ear quest clears a step with `slipRow` rounds in a row, has a step only with `slipChoices` different slips, and lights the notes in
 * its first `slipLitSteps` steps with a wrong key and its first `timeLitSteps` with a wrong length; a bar played in the wrong rhythm is
 * asked again until it was played `timeTries` times. The Mend quest clears a step with `mendRow` rounds in a row, has a step only with `mendChoices` different
 * answers, counts a round with `mendRight` of its notes right at the first key, and lights the notes in its first `mendLitSteps` steps
 * with missing notes and its first `signLitSteps` with a wrong signature.
 */
export const SIDE_QUEST_RULES = { sightPassages: 10, touchCount: 0.9, touchSilver: 0.95, touchWins: 2, touchHelpAfter: 3, slipRow: 3, slipChoices: 3, slipLitSteps: 1, timeLitSteps: 1, timeTries: 3, mendRow: 3, mendChoices: 3, mendRight: 0.75, mendLitSteps: 5, signLitSteps: 3 };

/** Where the First sight quest's reference came from: the player's own passages at the level, a baseline, or the staircase's step up. */
export type SightReferenceFrom = 'own' | 'baseline' | 'staircase';

export interface FirstSightQuest {
  /** Counted passages of the piece's focus, at most `sightPassages`, of `sightPassages`. */
  done: number;
  of: number;
  /** The median share right on time of the latest of them; null with none. */
  median: number | null;
  /** The player's own median at their level, which that median must reach. */
  reference: number;
  from: SightReferenceFrom;
  won: boolean;
}

/**
 * The First sight quest of a piece (ft_1_68 rule 2) from the player's First sight log: the latest `sightPassages` counted
 * passages with the piece's focus (`piece-<id>`) at the level of the latest of them, and their median share right on time
 * against the player's own median at that level, from their other counted passages there. `AX-3 provisional:` with none
 * there, the latest baseline at that level, else the staircase's step-up share (`rules.up.rightOnTime`).
 */
export function firstSightQuest(log: SightLog, pieceId: string, rules: SightRules): FirstSightQuest {
  const focus = `piece-${pieceId}`;
  const of = SIDE_QUEST_RULES.sightPassages;
  // the piece's passages at the latest one's level only: a piece whose level moved keeps no count from the level before
  const piece = log.passages.filter((r) => r.focus === focus);
  const level = piece.at(-1)?.level;
  const mine = piece.filter((r) => r.level === level).slice(-of);
  const own = level === undefined ? [] : log.passages.filter((r) => r.focus !== focus && r.level === level).map(rightShare);
  const baseline = level === undefined ? undefined : log.baselines?.filter((b) => b.level === level).at(-1);
  const ref: { reference: number; from: SightReferenceFrom } = own.length > 0
    ? { reference: median(own)!, from: 'own' }
    : baseline ? { reference: baseline.rightOnTime, from: 'baseline' } : { reference: rules.up.rightOnTime, from: 'staircase' };
  const middle = median(mine.map(rightShare));
  return { done: mine.length, of, median: middle, ...ref, won: mine.length >= of && middle !== null && middle >= ref.reference - 1e-9 };
}

/** The learning progress after a First sight passage of the piece's focus (rule 2): a won quest kept from its first day, never taken away. */
export function afterFirstSight(progress: LearnProgress, quest: Pick<FirstSightQuest, 'won'>, today: DayString): LearnProgress {
  if (!quest.won || progress.quests?.firstSight !== undefined) return progress;
  return { ...progress, quests: { ...progress.quests, firstSight: today } };
}

/**
 * The First sight quest as the map shows it (ft_1_68 rules 1 and 2): won once kept in the learning progress (or won by the
 * log now), and its count of the piece's passages.
 */
export function firstSightStatus(log: SightLog, pieceId: string, rules: SightRules, kept: LearnProgress): QuestStatus {
  const quest = firstSightQuest(log, pieceId, rules);
  return { won: kept.quests?.firstSight !== undefined || quest.won, numbers: [{ kind: 'count', done: quest.done, of: quest.of }] };
}
