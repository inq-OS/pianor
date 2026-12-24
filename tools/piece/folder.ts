import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';
import type { LevelDefinition } from '../../src/core/chart/index.ts';
import { checkPiece, type PieceCheck } from '../../src/core/piece/check.ts';
import type { CompileResult } from '../../src/core/piece/compile.ts';
import type { Diagnostic } from '../../src/core/piece/diagnostics.ts';
import { contentStyles } from './styles.ts';

/** Folders of `piecesDir` that hold a `piece.abc`, in name order. */
export function listPieceFolders(piecesDir: string): string[] {
  // a file beside the folders (the corpus keeps its book index there) holds no pieces
  if (!existsSync(piecesDir) || !statSync(piecesDir).isDirectory()) return [];
  return readdirSync(piecesDir)
    .filter((name) => statSync(join(piecesDir, name)).isDirectory() && existsSync(join(piecesDir, name, 'piece.abc')))
    .sort();
}

/** True for a `private/pieces` folder (the gitignored home of own pieces), however the path is written. */
export function isPrivatePiecesDir(piecesDir: string): boolean {
  const dir = resolve(piecesDir);
  return basename(dir) === 'pieces' && basename(dirname(dir)) === 'private';
}

export interface PieceFolderCheck extends Omit<PieceCheck, 'compiled'> {
  folder: string;
  /** The compile result; null when the meta file is missing. */
  compiled: CompileResult | null;
}

/** Checked folders by path, the newest `MOST_KEPT`: the whole book takes seconds to check, and a test run or a dev server asks for it again and again. */
const kept = new Map<string, { asked: string; check: PieceFolderCheck }>();
const MOST_KEPT = 500;
const levelsText = new WeakMap<readonly LevelDefinition[], string>();

function textOf(levels: readonly LevelDefinition[]): string {
  const text = levelsText.get(levels) ?? JSON.stringify(levels);
  levelsText.set(levels, text);
  return text;
}

/** A kept check goes to more than one caller, so none may change it. */
function frozen<T>(value: T): T {
  if (typeof value === 'object' && value !== null && !Object.isFrozen(value)) {
    Object.freeze(value);
    Object.values(value).forEach(frozen);
  }
  return value;
}

/**
 * Read `<piecesDir>/<folder>/piece.abc` and `piece.meta.json` and check them (`checkPiece`). The one place that turns a
 * piece folder into a checked piece (the CLIs and the dev server use it); the check itself works on text, and one whose texts
 * and levels are as last time is not done again.
 */
export function checkPieceFolder(piecesDir: string, folder: string, levels: readonly LevelDefinition[]): PieceFolderCheck {
  const abcFile = `${folder}/piece.abc`;
  const metaFile = `${folder}/piece.meta.json`;
  const metaPath = join(piecesDir, folder, 'piece.meta.json');
  if (!existsSync(metaPath)) {
    const missing: Diagnostic = { severity: 'error', file: metaFile, message: 'missing: every piece needs a piece.meta.json next to piece.abc' };
    return { folder, abcFile, metaFile, compiled: null, diagnostics: [missing], lint: [], level: null, fitsLevels: [], difficulty: null, ok: false };
  }
  const abc = readFileSync(join(piecesDir, folder, 'piece.abc'), 'utf-8'), meta = readFileSync(metaPath, 'utf-8');
  const privatePiece = isPrivatePiecesDir(piecesDir);
  const path = resolve(piecesDir, folder), asked = JSON.stringify([abc, meta, textOf(levels), privatePiece]);
  const known = kept.get(path);
  if (known?.asked === asked) return known.check;
  const check = frozen({ ...checkPiece({ styles: contentStyles, folder, levels, abc, meta, ...(privatePiece ? { privatePiece } : {}) }), folder });
  kept.delete(path);
  kept.set(path, { asked, check });
  if (kept.size > MOST_KEPT) kept.delete(kept.keys().next().value!);
  return check;
}
