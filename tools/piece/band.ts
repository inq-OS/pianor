/** Reads the tunes of the student's band (`content/band/<id>/tune.abc` and `tune.meta.json`, ft_1_83) as the pieces their parts are. */
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Chart, LevelDefinition, PieceMeta } from '../../src/core/chart/index.ts';
import { bandProblems, type BandParts } from '../../src/core/band/fit.ts';
import { bandTuneMetaSchema, partPieces, type PartId } from '../../src/core/band/tune.ts';
import { formatIssues } from '../../src/core/issues.ts';
import { checkPiece, type PieceCheck } from '../../src/core/piece/check.ts';
import type { Diagnostic } from '../../src/core/piece/diagnostics.ts';
import { contentStyles } from './styles.ts';

export const BAND_DIR = 'content/band';

export interface BandPiece { readonly meta: PieceMeta; readonly chart: Chart; readonly check: PieceCheck }
export interface BandTuneCheck { readonly id: string; readonly pieces: readonly BandPiece[]; readonly diagnostics: readonly Diagnostic[] }

/** Advice for a piece that stands alone: a part goes round and round, and the bass says little for the others to say more. */
const PIECE_ONLY: readonly string[] = ['no-cadence', 'identical-bars', 'repeated-bars'];

/** The folders of `dir` that hold a tune, in name order. */
export function listBandTunes(dir: string = BAND_DIR): string[] {
  return existsSync(dir) ? readdirSync(dir).filter((name) => existsSync(join(dir, name, 'tune.abc'))).sort() : [];
}

/** One tune, its parts compiled and linted as pieces and held against each other; no pieces when anything is wrong with it. */
export function checkBandTune(dir: string, folder: string, levels: readonly LevelDefinition[]): BandTuneCheck {
  const abcFile = `${folder}/tune.abc`, metaFile = `${folder}/tune.meta.json`;
  const failed = (message: string): BandTuneCheck => ({ id: folder, pieces: [], diagnostics: [{ severity: 'error', file: metaFile, message }] });
  if (!existsSync(join(dir, metaFile))) return failed('missing: every tune of the band needs a tune.meta.json next to tune.abc');
  let json: unknown;
  try {
    json = JSON.parse(readFileSync(join(dir, metaFile), 'utf-8'));
  } catch (error) {
    return failed(`not JSON: ${error instanceof Error ? error.message : String(error)}`);
  }
  const read = bandTuneMetaSchema.safeParse(json);
  if (!read.success) return failed(formatIssues(read.error).join('; '));
  if (read.data.id !== folder) return failed(`id "${read.data.id}" must match the folder name "${folder}"`);
  const checked = partPieces(read.data, readFileSync(join(dir, abcFile), 'utf-8')).map(({ part, id, abc, meta }) => {
    const check = checkPiece({ folder: id, abc, meta, levels, styles: contentStyles });
    // the author reads one file, so its problems name that file and the part
    const file = (d: Diagnostic): Diagnostic => ({ ...d, file: d.file === check.abcFile ? abcFile : metaFile, message: `${part}: ${d.message}` });
    return { part, check, diagnostics: check.diagnostics.filter((d) => !PIECE_ONLY.includes(d.rule ?? '')).map(file) };
  });
  const diagnostics = checked.flatMap((c) => c.diagnostics);
  if (checked.some((c) => !c.check.ok)) return { id: folder, pieces: [], diagnostics };
  const parts = Object.fromEntries(checked.map((c): [PartId, Chart] => [c.part, c.check.compiled.chart!])) as BandParts;
  const rubs = bandProblems(parts, read.data.chords).map((message): Diagnostic => ({ severity: 'error', file: abcFile, message, rule: 'band' }));
  if (rubs.length > 0) return { id: folder, pieces: [], diagnostics: [...diagnostics, ...rubs] };
  return { id: folder, pieces: checked.map(({ check }) => ({ meta: check.compiled.meta!, chart: check.compiled.chart!, check })), diagnostics };
}
