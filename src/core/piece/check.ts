import type { LevelDefinition } from '../chart/index.ts';
import type { StyleList } from '../properties/styles.ts';
import { compilePiece, type CompileResult } from './compile.ts';
import { difficultyOf, type Difficulty } from '../difficulty/index.ts';
import { hasErrors, type Diagnostic } from './diagnostics.ts';
import { lintPiece } from './lintRules.ts';
import { beatQuarters, isCompound, type Meter } from '../chart/time.ts';

/** Half stars (d157; in the Beginner grade the steps of d138) between a confirmed difficulty and the estimator's proposal that earn a warning (core_08.AC4). */
export const DIFFICULTY_MISMATCH = 2;

export interface PieceTextInput {
  /** The folder the piece lives in; its name must equal the meta `id`. Null for text that is not saved yet (a scratch piece). */
  folder: string | null;
  abc: string;
  meta: string;
  levels: readonly LevelDefinition[];
  /** The closed style list (`content/pieces/styles.json`); the caller reads it, so this module stays free of content files. */
  styles: StyleList;
  /** The piece is an own piece kept in `private/pieces/` (or in the browser): licence "NaN" is accepted without a warning. */
  privatePiece?: boolean;
}

export interface PieceCheck {
  abcFile: string;
  metaFile: string;
  compiled: CompileResult;
  /** Everything reported in order: compile problems, folder and level problems, then the linter. */
  diagnostics: Diagnostic[];
  /** The linter's part of `diagnostics`; empty when the piece could not be linted. */
  lint: Diagnostic[];
  level: LevelDefinition | null;
  /** Levels the piece passes without errors; empty when it could not be linted. */
  fitsLevels: number[];
  difficulty: Difficulty | null;
  /** True when the piece compiled, belongs to its folder and level, and has no error of any kind. */
  ok: boolean;
}

/**
 * Compile and lint a piece from the text of its two files. Pure (no file access), so the CLIs, the dev server and the
 * preview page in the browser all run exactly the same check.
 */
export function checkPiece(input: PieceTextInput): PieceCheck {
  const name = input.folder ?? 'scratch';
  const abcFile = `${name}/piece.abc`;
  const metaFile = `${name}/piece.meta.json`;
  const compiled = compilePiece({ abc: input.abc, meta: input.meta, abcFile, metaFile });
  const check: PieceCheck = { abcFile, metaFile, compiled, diagnostics: [...compiled.diagnostics], lint: [], level: null, fitsLevels: [], difficulty: null, ok: false };
  const { chart, meta } = compiled;
  if (meta && input.folder !== null && meta.id !== input.folder) {
    check.diagnostics.push({ severity: 'error', file: metaFile, message: `id "${meta.id}" must match the folder name "${input.folder}"` });
    return check;
  }
  if (!chart || !meta || hasErrors(compiled.diagnostics)) return check;

  const level = input.levels.find((l) => l.level === meta.level) ?? null;
  if (!level) {
    check.diagnostics.push({ severity: 'error', file: metaFile, message: `level ${meta.level} is not defined in levels.json`, rule: 'level' });
    return check;
  }
  const lintAt = (l: LevelDefinition) => lintPiece({ chart, meta, level: l, sources: compiled.sources, abcFile, metaFile, styles: input.styles, ...(input.privatePiece ? { privatePiece: true } : {}) });
  check.level = level;
  check.lint = lintAt(level);
  check.diagnostics.push(...check.lint);
  check.fitsLevels = input.levels.filter((l) => !hasErrors(lintAt(l))).map((l) => l.level);
  check.difficulty = difficultyOf(chart);
  if (meta.difficulty !== undefined && Math.abs(meta.difficulty - check.difficulty.scale) >= DIFFICULTY_MISMATCH) {
    const lint = { severity: 'warning', file: metaFile, rule: 'difficulty', message: `difficulty ${meta.difficulty} is far from the estimator's ${check.difficulty.scale}: check the number, or tell core_08 what it missed` } as const;
    check.lint.push(lint);
    check.diagnostics.push(lint);
  }
  if (!input.privatePiece) {
    const lint = quarterTempos(input.abc, chart.meterMap).map((d) => ({ ...d, file: abcFile }));
    check.lint.push(...lint);
    check.diagnostics.push(...lint);
  }
  check.ok = !hasErrors(check.diagnostics);
  return check;
}

/**
 * The `Q:` lines that count quarters in a piece whose meters all beat in threes (6/8, 9/8, 12/8, 6/4, 12/16): the number is easily
 * meant for the beat, and the piece then goes at another speed (two thirds of it in 6/8). The chart keeps quarters only, so the text is read.
 */
function quarterTempos(abc: string, meters: readonly Meter[]): Omit<Diagnostic, 'file'>[] {
  if (!meters.every(isCompound)) return [];
  const { den } = meters[0]!, beat = { 4: 'dotted half', 8: 'dotted quarter', 16: 'dotted eighth' }[den] ?? 'beat of three notes';
  return abc.split('\n').flatMap((line, i): Omit<Diagnostic, 'file'>[] => {
    const quarters = /^Q:\s*(?:"[^"]*"\s*)?(?:1\/4\s*=\s*)?(\d+(?:\.\d+)?)\s*(?:%.*)?$/.exec(line)?.[1];
    if (quarters === undefined) return [];
    const beats = Math.round((Number(quarters) * 10) / beatQuarters(meters[0]!)) / 10;
    return [{ severity: 'warning', line: i + 1, column: 1, rule: 'tempo-beat', message: `the tempo counts quarters, but the beat here is a ${beat}: ${quarters} quarters are ${beats} beats a minute; write the beat, Q:3/${den}=..., or its notes, Q:1/${den}=...` }];
  });
}
