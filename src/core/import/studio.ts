/**
 * The import studio (ft_Y_24): what every way of bringing a piece in has in common, between the piece maker and the readers
 * that turn a photo, a PDF, a score file or a recording into notes. A source is a kind of file; every source goes through the
 * same steps (choose, prepare, read, check, open) and ends as the same thing, a draft: a piece of the piece maker, the places
 * it could not hold, and what was left out. The check step (key, clefs, readiness) and the own piece file are shared, so a new
 * source adds only its own prepare and read. Pure.
 */
import { toAbc, toMeta } from '../editor/abc.ts';
import type { ImportProblem } from '../editor/fromChart.ts';
import type { EditorPiece } from '../editor/model.ts';
import { exportPieceFile, ownIdFor, pieceFileName } from '../editor/pieceFile.ts';
import { problemBars, readiness } from './readiness.ts';

export type SourceKind = 'photo' | 'pdf' | 'score' | 'midi' | 'audio';

/** The steps a source goes through, in order; a source with nothing to prepare skips that step. */
export type StudioStep = 'choose' | 'prepare' | 'read' | 'check' | 'open';

export interface SourceInfo {
  /** File name endings, lower case, with the dot. */
  extensions: readonly string[];
  /** The steps this source goes through. */
  steps: readonly StudioStep[];
  /** Whether reading needs a program on the computer (Audiveris reads photos and PDFs); the others read in the browser. */
  needsProgram: boolean;
  /** Whether the studio takes it today; the rest are planned (ft_Y_24). */
  built: boolean;
}

export const SOURCES: Readonly<Record<SourceKind, SourceInfo>> = {
  photo: { extensions: ['.jpg', '.jpeg', '.png'], steps: ['choose', 'prepare', 'read', 'check', 'open'], needsProgram: true, built: true },
  pdf: { extensions: ['.pdf'], steps: ['choose', 'prepare', 'read', 'check', 'open'], needsProgram: true, built: true },
  score: { extensions: ['.musicxml', '.xml', '.mxl'], steps: ['choose', 'read', 'check', 'open'], needsProgram: false, built: true },
  midi: { extensions: ['.mid', '.midi'], steps: ['choose', 'prepare', 'read', 'check', 'open'], needsProgram: false, built: false },
  audio: { extensions: ['.mp3', '.wav', '.ogg', '.m4a', '.flac'], steps: ['choose', 'prepare', 'read', 'check', 'open'], needsProgram: false, built: true },
};

/** The kind of source a file name is, or null. */
export function sourceOf(name: string): SourceKind | null {
  const lower = name.toLowerCase();
  for (const kind of Object.keys(SOURCES) as SourceKind[]) {
    if (SOURCES[kind].extensions.some((ext) => lower.endsWith(ext))) return kind;
  }
  return null;
}

/** What a source ends as: a piece of the piece maker, what it could not hold, and what was left out, said in words. */
export interface Draft {
  kind: SourceKind;
  piece: EditorPiece;
  problems: readonly ImportProblem[];
  warnings: readonly string[];
}

/** The check step's numbers: the bars, the bars with something to fix by hand in order, and the share that came in whole. */
export function checkOf(draft: Draft): { bars: number; problemBars: number[]; readiness: number } {
  return { bars: draft.piece.bars, problemBars: problemBars(draft.piece.bars, draft.problems), readiness: readiness(draft.piece.bars, draft.problems) };
}

/** A piece as an own piece file (licence `NaN`, private) that the piece maker's Import takes, whatever source it came from. */
export function ownPieceFile(piece: EditorPiece, author: string): { id: string; fileName: string; text: string } {
  const id = ownIdFor(piece.title);
  const meta = toMeta(piece, { id, level: 1, author });
  const text = exportPieceFile({ id, author, contentVersion: 1, piece, abc: toAbc(piece), meta: `${JSON.stringify(meta, null, 2)}\n` });
  return { id, fileName: pieceFileName(id), text };
}
