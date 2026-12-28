/**
 * `npm run piece:import` (ft_Y_04 slice 2, the game importer): a MusicXML file becomes a draft game piece, `piece.abc` and
 * `piece.meta.json` in a piece folder, checked exactly as the game loads it. The reading is `src/core/import/musicxml.ts`,
 * the writing `src/core/import/toAbc.ts`; this module only chooses the folder, the meta file and the level, and talks
 * through a small `ImportIo` so it is tested with fakes (`piece-cli.ts` wires it to the files and the terminal).
 *
 * The default folder is the gitignored `private/pieces/`: the pieces students wish for are mostly copyrighted, so they stay
 * on this machine (licence "NaN", like an own piece) and the game plays them from there. `--out content/pieces` is for
 * pieces with an open licence, given with `--license` and `--source`; such a piece must pass the linter at a level, so
 * the CI stays green.
 */
import { basename, join } from 'node:path';
import { parseArgs } from 'node:util';
import { sliceChart, type LevelDefinition } from '../../src/core/chart';
import { printedBar } from '../../src/core/chart/shortBars';
import type { MusicXmlResult } from '../../src/core/import/musicxml';
import { beginnerArrangement, chordsToKeep, wholeBars } from '../../src/core/import/beginner';
import { nearCopyLines } from '../../src/core/import/nearCopies';
import { chartToAbc } from '../../src/core/import/toAbc';
import { problemLabel } from '../../src/core/editor/fromChart';
import { cleanTitle } from '../../src/core/editor/abc';
import { layoutStaff } from '../../src/core/layout/staff';
import { checkPiece, type PieceCheck } from '../../src/core/piece/check';
import { formatDiagnostic } from '../../src/core/piece/diagnostics';
import { KNOWN_LICENSES } from '../../src/core/piece/lintRules';
import { unlimitedLevels } from '../../src/core/piece/levelsTable';
import { OWN_PIECE_LICENSE } from '../../src/core/chart/schema';
import type { CliArgs } from '../piece/cliArgs';
import { isPrivatePiecesDir } from '../piece/folder';
import { contentStyles } from '../piece/styles';

export const PRIVATE_PIECES = join('private', 'pieces');
const CONTENT_PIECES = join('content', 'pieces');

export const IMPORT_USAGE = [
  'usage: npm run piece:import -- <score.musicxml|.mxl|.xml|.gp|.gpx|.gp3|.gp4|.gp5> [--id <id>] [--title <title>] [--out <folder>]',
  '         [--license <licence> --source <where it is from>] [--rh <part>] [--lh <part>] [--force]',
  `  --out       the pieces folder (default ${PRIVATE_PIECES}, kept on this machine; content/pieces needs an open licence)`,
  `  --license   one of ${KNOWN_LICENSES.join(', ')} (needed for content/pieces)`,
  '  --rh, --lh  the part each hand plays, when the score has more than one (the refusal names them)',
  '  --force     replace a piece folder that is already there',
  '  --beginner  write a beginner arrangement: the --rh part\'s tune one note a beat (--grid eighth: an eighth; --rh p1,p3:',
  '              the next part where the first plays nothing), kept in G3 to C6, and with',
  '              --chords "Am7b5 D7 | G6 | %" a left hand of each chord\'s bass note (ft_1_58 rule 8);',
  '              the piece keeps them for its backing track (ft_1_81 rule 7)',
  '  --bars 9-40 keep only these bars, counted from the score\'s first bar as 1 (a head without its solos);',
  '              --chords still name the whole score\'s bars',
].join('\n');

export interface ImportArgs {
  file: string;
  out: string;
  id?: string;
  title?: string;
  license?: string;
  source?: string;
  rh?: string;
  lh?: string;
  force: boolean;
  beginner?: boolean;
  chords?: string;
  grid?: string;
  bars?: string;
}

export function parseImportArgs(args: string[]): CliArgs<ImportArgs> {
  const options = {
    id: { type: 'string' }, title: { type: 'string' }, out: { type: 'string' }, license: { type: 'string' }, source: { type: 'string' },
    rh: { type: 'string' }, lh: { type: 'string' }, force: { type: 'boolean' },
    beginner: { type: 'boolean' }, chords: { type: 'string' }, grid: { type: 'string' }, bars: { type: 'string' }, help: { type: 'boolean', short: 'h' },
  } as const;
  try {
    const { values, positionals } = parseArgs({ args, options, allowPositionals: true, strict: true });
    if (values.help) return { kind: 'help' };
    if (positionals.length !== 1) return { kind: 'error', message: positionals.length === 0 ? 'name the score file to import' : `one score at a time: ${positionals.join(' ')}` };
    const { force, out, ...rest } = values;
    const given = Object.fromEntries(Object.entries(rest).filter(([k, v]) => k !== 'help' && v !== undefined)) as Omit<ImportArgs, 'file' | 'out' | 'force'>;
    return { kind: 'ok', file: positionals[0]!, out: out ?? PRIVATE_PIECES, force: force === true, ...given };
  } catch (e) {
    return { kind: 'error', message: e instanceof Error ? e.message : String(e) };
  }
}

/** A piece id from a title or file name: lowercase words joined by dashes. */
export function pieceIdOf(text: string): string {
  return text.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40).replace(/-+$/, '') || 'imported-piece';
}

export interface ImportIo {
  readScore: (path: string) => MusicXmlResult;
  exists: (path: string) => boolean;
  write: (path: string, text: string) => void;
  levels: readonly LevelDefinition[];
  say: (line: string) => void;
}

/** True when the staff can draw the chart (the game leaves out a piece it cannot), else the reason. */
function drawProblem(check: PieceCheck): string | null {
  try {
    layoutStaff(check.compiled.chart!, { viewport: { width: 1280, height: 720 } });
    return null;
  } catch (e) {
    return e instanceof Error ? e.message : String(e);
  }
}

/** Who may receive the piece: an open licence and a source for the shared folder, none needed for the private one. */
function licenceProblem(args: ImportArgs, privateFolder: boolean): string | null {
  if (privateFolder) return null;
  if (!args.license || !KNOWN_LICENSES.includes(args.license)) {
    return `${args.out} is committed and shared, so it needs --license (one of ${KNOWN_LICENSES.join(', ')}) and --source; a piece that may not be shared goes in ${PRIVATE_PIECES} (the default)`;
  }
  if (!args.source) return `${args.out} needs --source: where the score comes from (a web page, a book, "own arrangement")`;
  return null;
}

type Written = Extract<ReturnType<typeof chartToAbc>, { ok: true }>;
type Read = Extract<MusicXmlResult, { ok: true }>;

/** The beginner arrangement of the score (`--beginner`), or null after saying why not. */
function arrange(read: Read, args: ImportArgs, io: ImportIo): Read['chart'] | null {
  if (args.grid !== undefined && args.grid !== 'quarter' && args.grid !== 'eighth') return io.say('Not imported: --grid is quarter or eighth.'), null;
  if (args.lh !== undefined) return io.say('Not imported: a beginner arrangement takes its left hand from --chords, not from --lh.'), null;
  try {
    const made = beginnerArrangement(read.chart, { grid: args.grid === 'eighth' ? 240 : 480, ...(args.chords ? { chords: args.chords } : {}), ...(args.rh ? { lead: args.rh.split(',') } : {}) });
    for (const w of made.warnings) io.say(`  warning: ${w}`);
    return made.chart;
  } catch (e) {
    io.say(`Not imported: ${e instanceof Error ? e.message : String(e)}.`);
    for (const [id, name] of Object.entries(read.partNames ?? {})) io.say(`  ${id}: ${name}`);
    return null;
  }
}

/** The chart cut to `--bars first-last` (counted from 1), keeping its own id and title; the chart itself without it; null after saying why not. */
function cutBars(chart: Read['chart'], args: ImportArgs, io: ImportIo): Read['chart'] | null {
  if (args.bars === undefined) return chart;
  const m = /^(\d+)-(\d+)$/.exec(args.bars.trim());
  const first = m ? Number(m[1]) : NaN;
  const last = m ? Number(m[2]) : NaN;
  if (!(first >= 1 && first <= last && last <= chart.bars.length)) {
    return io.say(`Not imported: --bars ${args.bars} is not first-last inside the score's ${chart.bars.length} bars.`), null;
  }
  return { ...sliceChart(chart, first - 1, last - 1), id: chart.id, title: chart.title };
}

/** The `chords` of the new piece's meta file: those its left hand was made from, for the bars that were kept (ft_1_81 rule 7). */
function keptChords(score: Read['chart'], written: Read['chart'] | null, args: ImportArgs, io: ImportIo): { chords?: string } {
  if (!args.beginner || !args.chords || !written) return {};
  const [first, last] = args.bars === undefined ? [] : args.bars.trim().split('-').map((n) => Number(n) - 1);
  const kept = chordsToKeep(score, args.chords, { first, last, written: wholeBars(written).length });
  if ('chords' in kept) return kept;
  io.say(`  warning: the chords are not kept for the backing track, which reads its own from the notes: ${kept.reason}`);
  return {};
}

/** The bars to compare with the score first (`nearCopies`), by their printed numbers there also when `--bars` cut the piece. */
function placesToCompare(piece: Read['chart'], score: Read['chart'], args: ImportArgs): string[] {
  const first = args.bars === undefined ? 0 : parseInt(args.bars, 10) - 1;
  return nearCopyLines(piece, printedBar(score, first) - printedBar(piece, 0));
}

/** The score read and written as ABC, or null after saying why not. */
function writeScore(args: ImportArgs, io: ImportIo, privateFolder: boolean): { read: Read; written: Written } | null {
  const read = io.readScore(args.file);
  if (!read.ok) return io.say(`Not imported: ${args.file} could not be read: ${read.reason}`), null;
  const tracks = { ...(args.rh ? { RH: args.rh } : {}), ...(args.lh ? { LH: args.lh } : {}) };
  // AX-3 provisional: a piece kept on this machine keeps a bar it cannot write as rests to fill (often a machine reading's
  // misread bar); a shared piece must be whole, so such a bar refuses it. TODO(R2) in ft_Y_04.
  // the arrangement is made from the whole score, then cut, so --chords name the score's bars and the tune keeps its band
  const arranged = args.beginner ? arrange(read, args, io) : null;
  if (args.beginner && !arranged) return null;
  const chart = cutBars(arranged ?? read.chart, args, io);
  if (!chart) return null;
  const written = arranged
    ? chartToAbc(chart, { ...(args.title ? { title: args.title } : {}), gaps: privateFolder })
    : chartToAbc(chart, { ...(args.title ? { title: args.title } : {}), tracks, gaps: privateFolder });
  if (written.ok) return { read, written };
  io.say(`Not imported: ${written.reason}.`);
  for (const p of written.problems) io.say(`  ${problemLabel(p)}`);
  if (written.reason.includes('more than one part')) {
    for (const [id, name] of Object.entries(read.partNames ?? {})) io.say(`  ${id}: ${name}`);
    io.say('  Choose with --rh <part> and --lh <part>.');
  }
  if (written.problems.length > 0) io.say('Fix these in the score (MuseScore opens MusicXML) and import it again.');
  return null;
}

/** The piece's folder, or null after saying why the id cannot be used. */
function folderOf(args: ImportArgs, io: ImportIo, id: string, privateFolder: boolean): string | null {
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(id)) return io.say(`Not imported: the id "${id}" must be lowercase words joined by dashes.`), null;
  const folder = join(args.out, id);
  if (io.exists(folder) && !args.force) return io.say(`Not imported: ${folder} is already there (--force replaces it, or give another --id).`), null;
  if (privateFolder && io.exists(join(CONTENT_PIECES, id))) return io.say(`Not imported: the game already has a piece "${id}" (give another --id).`), null;
  return folder;
}

/** False after saying why the checked piece cannot go into its folder: it does not compile, fails the linter in the shared folder, or cannot be drawn. */
function usable(check: PieceCheck, args: ImportArgs, io: ImportIo, privateFolder: boolean): boolean {
  if (!check.compiled.chart) {
    io.say('Not imported: the written piece does not compile (a fault in the importer, please report it):');
    for (const d of check.diagnostics) io.say(`  ${formatDiagnostic(d)}`);
    return false;
  }
  const errors = check.lint.filter((d) => d.severity === 'error');
  if (!privateFolder && errors.length > 0) {
    io.say(`Not imported: it fits no level of the curriculum, so piece:lint would fail on it in ${args.out}. Level ${check.level?.level} says:`);
    for (const d of errors) io.say(`  ${formatDiagnostic(d)}`);
    io.say(`A piece outside the curriculum goes in ${PRIVATE_PIECES} (the default), where the game plays it without the level limits.`);
    return false;
  }
  const drawn = drawProblem(check);
  if (drawn) return io.say(`Not imported: the staff cannot draw it yet (${drawn}), so the game would leave it out.`), false;
  return true;
}

/** What was written, the level and difficulty, every warning, and what the person does next. */
function report(check: PieceCheck, title: string, folder: string, warnings: readonly string[], hands: readonly string[], near: readonly string[], io: ImportIo, privateFolder: boolean): void {
  const chart = check.compiled.chart!;
  const level = check.level!.level;
  io.say(`Imported ${title} into ${folder}: ${chart.bars.length} bars, ${chart.notes.length} notes, ${hands.join(' and ')}.`);
  io.say(`Level ${level}${check.fitsLevels.length > 0 ? '' : ' (it fits no level: the level limits are shown, the game plays it anyway)'}; difficulty ${check.difficulty ? `${check.difficulty.points} points of 100` : 'not estimated'}.`);
  for (const w of warnings) io.say(`  warning: ${w}`);
  if (near.length > 0) io.say(`  Look at these bars in the score first (by its own bar numbers): each is another bar but for one note, so a note may be misread (or the composer meant it).`);
  for (const line of near) io.say(`    ${line}`);
  if (privateFolder) {
    // outside the curriculum the level limits only describe the piece: counted, not listed one by one
    const counts = new Map<string, number>();
    for (const d of check.lint.filter((x) => x.severity === 'error')) counts.set(d.rule ?? 'other', (counts.get(d.rule ?? 'other') ?? 0) + 1);
    if (counts.size > 0) io.say(`  past the limits of level ${level}: ${[...counts].map(([rule, n]) => `${rule} ${n}`).join(', ')}`);
  } else for (const d of check.lint) io.say(`  ${formatDiagnostic(d)}`);
  io.say(`It is a draft: \`npm run dev\` shows it. A person who has played it through sets "status": "approved" in ${join(folder, 'piece.meta.json')}, and the student's game has it.`);
}

/** Import one score; true when the piece folder was written. Says every step, refusal and warning through `io.say`. */
export function importPiece(args: ImportArgs, io: ImportIo): boolean {
  const privateFolder = isPrivatePiecesDir(args.out);
  const refusal = licenceProblem(args, privateFolder);
  if (refusal) return io.say(`Not imported: ${refusal}`), false;
  const score = writeScore(args, io, privateFolder);
  if (!score) return false;
  const { read, written } = score;
  // the reader names a score without a title after its file
  const title = cleanTitle(args.title ?? read.chart.title);
  const id = args.id ?? pieceIdOf(title);
  const folder = folderOf(args, io, id, privateFolder);
  if (!folder) return false;

  const levels = privateFolder ? unlimitedLevels(io.levels) : io.levels;
  const meta = (level: number, chords: { chords?: string } = {}) => JSON.stringify({
    id, title, level, ...(privateFolder ? { unlockLevel: 1 } : {}), status: 'draft', hands: written.hands, phrases: [], ...chords, styles: [], tags: ['imported'],
    source: args.source ?? `${args.beginner ? 'beginner arrangement of' : 'imported from'} ${basename(args.file)}`, license: privateFolder ? args.license ?? OWN_PIECE_LICENSE : args.license!,
    generator: { kind: 'import', params: { format: 'musicxml', file: basename(args.file) } },
  }, null, 2);
  const check = (level: number, chords?: { chords?: string }) => checkPiece({ folder: id, abc: written.abc, meta: meta(level, chords), levels, styles: contentStyles, ...(privateFolder ? { privatePiece: true } : {}) });
  const first = check(levels[0]!.level);
  const level = first.fitsLevels[0] ?? levels[levels.length - 1]!.level;
  const chords = keptChords(read.chart, first.compiled.chart, args, io);
  const best = level === levels[0]!.level && !chords.chords ? first : check(level, chords);
  if (!usable(best, args, io, privateFolder)) return false;
  io.write(join(folder, 'piece.abc'), written.abc);
  io.write(join(folder, 'piece.meta.json'), `${meta(level, chords)}\n`);
  report(best, title, folder, [...read.warnings, ...written.warnings], written.hands, args.beginner ? [] : placesToCompare(best.compiled.chart!, read.chart, args), io, privateFolder);
  if (written.gaps.length > 0) {
    const bars = [...new Set(written.gaps.map((g) => g.bar))];
    io.say(`${bars.length === 1 ? 'Bar' : 'Bars'} ${bars.join(', ')} ${bars.length === 1 ? 'is' : 'are'} left as rests: fill ${bars.length === 1 ? 'it' : 'them'} from the score (the warnings say why), then play it through.`);
  }
  return true;
}
