import type { KeyLightUse } from '../judge/keyLightHint';
import type { PieceResult } from '../judge/types';
import { passGrade } from '../scoring/grade';
import { bothHandsMultiplier } from '../scoring/handsBonus';
import { starsFor, type Stars } from '../scoring/stars';
import type { ProgressionConfig } from './config';
import { factorFor, type HelpId, type ModifierTable } from './modifiers';

/** What happened before this attempt for this piece. */
export interface PieceHistory {
  completions: number;
  /** Best stars so far, 0 when never finished. */
  bestStars: 0 | Stars;
}

export type XpKind = 'first' | 'improved' | 'replay';

export interface XpBreakdown {
  kind: XpKind;
  /** XP for finishing. */
  completion: number;
  /** XP for accuracy. */
  accuracy: number;
  /** First-time bonus or improvement bonus (0 for a plain replay). */
  bonus: number;
  /** 1, or the replay factor for a repeat that did not improve. */
  replayFactor: number;
  /** 1 minus the hint discount, never below 0.5. */
  hintFactor: number;
  /** 1 plus the two-hands bonus. */
  bothHandsMultiplier: number;
  /** XP awarded: always at least 1 for finishing, never negative. */
  total: number;
}

const clamp01 = (n: number) => Math.min(1, Math.max(0, n));

/**
 * XP for finishing a piece by the rules before the reward signals (ft_0_10): stars and the accuracy part from the first-try
 * share, a first pass paying completion and the first-time bonus whatever its accuracy. Frozen: a v0 save's migration and the
 * attempts saved before each carried its own piece XP read it (`legacyPieceXp`). Pure and deterministic.
 * - First time: completion + accuracy + first-time bonus. Better stars than before: completion + accuracy + a bonus per extra star.
 *   Otherwise (a plain repeat): the base reduced by the replay factor, so grinding one piece pays little.
 * - Hints cost reward in proportion to how many notes were played with them, never more than half of it.
 * - Playing both hands together multiplies the reward (up to +50%).
 * - There is no way to lose XP, and finishing always earns at least 1.
 */
export function computeXp(result: PieceResult, previous: PieceHistory, config: Pick<ProgressionConfig, 'xp'>, starsOf: (grade: number) => Stars = starsFor): XpBreakdown {
  return xpFrom(result, previous, config, result.accuracy, 1, starsOf);
}

/**
 * XP for finishing a piece, today's rules (ft_0_10 reward signals; AX-1): as `computeXp`, except
 * - the stars and the accuracy part read the pass's grade (`passGrade`): in Tempo mode core_12's play score, so timing and
 *   tempo count; in Wait mode the first-try share as before;
 * - a first pass's completion and first-time bonus scale by the first-try share, so a piece finished by sweeping keys pays
 *   little. Finishing still always earns at least 1.
 */
export function computePassXp(result: PieceResult, previous: PieceHistory, config: Pick<ProgressionConfig, 'xp'>, tempoPercent: number): XpBreakdown {
  const first = previous.completions === 0;
  return xpFrom(result, previous, config, passGrade(result, tempoPercent), first ? clamp01(result.accuracy) : 1, starsFor);
}

function xpFrom(result: PieceResult, previous: PieceHistory, config: Pick<ProgressionConfig, 'xp'>, grade: number, firstShare: number, starsOf: (grade: number) => Stars): XpBreakdown {
  const stars = starsOf(grade);
  const accuracy = Math.round(config.xp.accuracy * clamp01(grade));

  const kind: XpKind = previous.completions === 0 ? 'first' : stars > previous.bestStars ? 'improved' : 'replay';
  const completion = kind === 'first' ? Math.round(config.xp.completion * firstShare) : config.xp.completion;
  const bonus =
    kind === 'first' ? Math.round(config.xp.firstTimeBonus * firstShare) : kind === 'improved' ? config.xp.improvementPerStar * (stars - previous.bestStars) : 0;
  const replayFactor = kind === 'replay' ? config.xp.replayFactor : 1;

  const notes = Math.max(1, result.notes);
  const hintDiscount =
    config.xp.hintDiscount.noteNames * clamp01(result.hints.noteNames / notes) + config.xp.hintDiscount.fingers * clamp01(result.hints.fingers / notes);
  const hintFactor = Math.max(0.5, 1 - hintDiscount);

  const multiplier = bothHandsMultiplier(result, config.xp.bothHandsMaxBonus);
  const total = Math.max(1, Math.round((completion + accuracy) * replayFactor * hintFactor * multiplier + bonus * hintFactor * multiplier));
  return { kind, completion, accuracy, bonus, replayFactor, hintFactor, bothHandsMultiplier: multiplier, total };
}

/**
 * XP of a play after the helps in force (core_07). Pure.
 * - The base is multiplied by factorFor(table, helps) and floored, so a help reduces XP and never zeroes it:
 *   a play that earned XP keeps at least 1. A base of 0 stays 0. No helps leaves the base unchanged.
 * - A key lit only after wrong presses (`litKeyLate`, ft_Y_06 rule 4) costs a share of `litKey`'s cost (half unless the table's
 *   `lateLightShare` says otherwise): its factor is 1 - (1 - f) x share, since the student tried first.
 * The small epsilon keeps a product that is exact in maths (e.g. 19.9999999999 for 19) from flooring one lower.
 */
export function applyHelpFactors(baseXp: number, helps: Iterable<HelpId>, table: ModifierTable, litKeyLate: boolean): number {
  if (baseXp <= 0) return 0;
  const reduced = Math.floor(baseXp * helpFactor(helps, table, litKeyLate) + 1e-9);
  return Math.max(1, reduced);
}

/** The share of XP the helps in force leave (core_07): their factors multiplied, a late key light costing only its share. */
export function helpFactor(helps: Iterable<HelpId>, table: ModifierTable, litKeyLate: boolean): number {
  const ids = new Set(helps);
  const halved = litKeyLate && ids.has('litKey');
  if (halved) ids.delete('litKey');
  return factorFor(table, ids) * (halved ? 1 - (1 - table.helps.litKey.factor) * (table.lateLightShare ?? 0.5) : 1);
}

/** The help ids and the late mark a play's key light gives its attempt (ft_Y_06): none, or `litKey`, late or not. */
export function keyLightHelps(use: KeyLightUse): { helps: HelpId[]; litKeyLate: boolean } {
  return use === 'none' ? { helps: [], litKeyLate: false } : { helps: ['litKey'], litKeyLate: use === 'late' };
}

export interface LevelInfo {
  level: number;
  /** XP earned since this level began. */
  xpIntoLevel: number;
  /** XP this level spans, or null at the top level. */
  xpForLevel: number | null;
  /** 0 to 1 towards the next level; 1 at the top level. */
  progress: number;
}

/** Player level for a total XP. The top level of the table is the maximum. */
export function levelForXp(totalXp: number, levels: readonly number[]): LevelInfo {
  const xp = Math.max(0, totalXp);
  let level = 1;
  for (let i = 1; i < levels.length; i++) if (xp >= levels[i]!) level = i + 1;
  const start = levels[level - 1]!;
  const next = levels[level];
  if (next === undefined) return { level, xpIntoLevel: xp - start, xpForLevel: null, progress: 1 };
  return { level, xpIntoLevel: xp - start, xpForLevel: next - start, progress: (xp - start) / (next - start) };
}
