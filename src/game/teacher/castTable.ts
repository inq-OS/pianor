import type { CharacterDef } from '../../core/character/character';
import type { PieceId } from '../../core/contracts';
import { castSettingOf, type CastHolder, type HourWindow } from '../../core/island/cast';
import { castValues, type CastFormRules, type CastKind } from './castForm';
import { WEEK_ORDER } from './testsForm';

/**
 * The admin's character dashboard (ft_1_50): what its table shows for one of the cast, and the step to an easier or a
 * harder piece. Pure; `AdminCastScene` draws it.
 */

/** A piece as the dashboard weighs it: its id and how hard it is, in points 0 to 100 (d157). */
export interface RankedPiece {
  readonly id: PieceId;
  readonly difficulty: number;
}

/** The pieces with a difficulty, easiest first (ties by id, so the order is the same every time). */
export function byDifficulty<P extends { readonly id: PieceId; readonly difficulty?: number | undefined }>(pieces: readonly P[]): (P & RankedPiece)[] {
  return pieces.filter((p): p is P & RankedPiece => p.difficulty !== undefined)
    .sort((a, b) => a.difficulty - b.difficulty || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
}

/**
 * The next piece easier (`by` -1) or harder (+1) than `current`: the nearest one in the difficulty order, never `current`
 * itself; undefined past either end, or when `current` has no difficulty.
 */
export function stepByDifficulty(ranked: readonly RankedPiece[], current: PieceId | undefined, by: -1 | 1): PieceId | undefined {
  const at = ranked.findIndex((p) => p.id === current);
  if (at < 0) return undefined;
  return ranked[at + by]?.id;
}

/** The pieces a character plays as its own, level by level (its `phrases`): level 1 first. */
export function ownPieces(def: Pick<CharacterDef, 'phrases'>): { level: number; piece: PieceId }[] {
  return Object.entries(def.phrases).map(([level, pieces]) => ({ level: Number(level), piece: pieces?.[0] }))
    .filter((p): p is { level: number; piece: PieceId } => p.piece !== undefined)
    .sort((a, b) => a.level - b.level);
}

/** One row of the dashboard's table: the member's settings as they stand in `holder`, and the pieces it plays now. */
export interface CastRow {
  readonly on: boolean;
  /** Its weekdays, Monday first; null for a wanderer, which comes only when sent. */
  readonly days: readonly number[] | null;
  /** How often, in whole per cent; null for a wanderer. */
  readonly often: number | null;
  /**
   * Its hours on its days (ft_1_50.AC8): the windows when every one of its days has the same, `byDay` when they differ; null
   * for a wanderer. `jitter`: the variance in minutes (AC9), null for a wanderer.
   */
  readonly hours: readonly HourWindow[] | 'byDay' | null;
  readonly jitter: number | null;
  /** The pieces it plays now: the one picked, else its own level by level (none for a wanderer, which asks for a learned one). */
  readonly pieces: readonly PieceId[];
  /** Whether the pieces are a pick in place of its own. */
  readonly picked: boolean;
  readonly needy: number;
  readonly shares: readonly number[];
}

export function castRow(holder: CastHolder, id: string, kind: CastKind, rules: CastFormRules, def?: Pick<CharacterDef, 'phrases'>): CastRow {
  const values = castValues(holder, id, kind, '1970-01-01', rules);
  const picked = castSettingOf(holder, id, rules.presence).piece;
  const own = def ? ownPieces(def).map((p) => p.piece) : [];
  return {
    on: values.on,
    days: kind === 'character' ? WEEK_ORDER.filter((d) => values.days.includes(d)) : null,
    often: kind === 'character' ? values.often : null,
    hours: kind === 'character' ? sameHours(values.days.map((d) => values.hours[d] ?? [])) : null,
    jitter: kind === 'character' ? values.jitter : null,
    pieces: picked !== undefined ? [picked] : own,
    picked: picked !== undefined,
    needy: values.needy,
    shares: values.shares,
  };
}

/** The windows every day has, or `byDay` when two days differ (no days: none). */
function sameHours(days: readonly (readonly HourWindow[])[]): readonly HourWindow[] | 'byDay' {
  const [first = []] = days;
  return days.every((d) => JSON.stringify(d) === JSON.stringify(first)) ? first : 'byDay';
}
