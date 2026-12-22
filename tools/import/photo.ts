/**
 * Photo import (ft_Y_04 slice 3): a scan, photo or PDF of a sheet becomes an own piece file the piece maker imports.
 * Audiveris (AGPL-3.0, a separate program the person installs; never bundled or copied) reads the image to MusicXML; the
 * slice 1 reader makes it a chart; `fromChart` makes that a piece of the piece maker and lists what it could not hold. A
 * MusicXML file (one Audiveris or MuseScore wrote) is taken as it is. Everything is written under the gitignored
 * `private/photo/`: school sheets are mostly copyrighted, so the result is an own piece (licence "NaN") and never committed.
 *
 * The menu (`photoMenu`) talks through a small `MenuIo`, so the whole flow is tested with fakes; `photo-cli.ts` only
 * wires it to the terminal, the file system and the Audiveris process.
 */
import { basename, extname, join } from 'node:path';
import type { MusicXmlResult, ScoreMarks } from '../../src/core/import/musicxml.ts';
import type { Chart } from '../../src/core/chart/schema.ts';
import { fromChart, problemLabel, type ImportProblem } from '../../src/core/editor/fromChart.ts';
import { ownIdFor } from '../../src/core/editor/pieceFile.ts';
import { ownPieceFile } from '../../src/core/import/studio.ts';
import type { EditorPiece } from '../../src/core/editor/model.ts';
import { photoLayout, type Cleaned } from './clean.ts';

/** Where the sheets are looked for and where the results go (both under the gitignored `private/`). */
export const PHOTO_IN = join('private', 'photo', 'in');
export const PHOTO_OUT = join('private', 'photo', 'out');

const IMAGE_EXTENSIONS = new Set(['.png', '.jpg', '.jpeg', '.tif', '.tiff', '.bmp', '.pdf']);
const SCORE_EXTENSIONS = new Set(['.mxl', '.musicxml', '.xml']);

/** What a file in the input folder is: an image for Audiveris, a score read as it is, or neither. */
export function sheetKind(name: string): 'image' | 'score' | null {
  const ext = extname(name).toLowerCase();
  if (IMAGE_EXTENSIONS.has(ext)) return 'image';
  if (SCORE_EXTENSIONS.has(ext)) return 'score';
  return null;
}

/** The sheets of a folder listing, in name order. */
export function sheetsIn(names: readonly string[]): string[] {
  return names.filter((n) => sheetKind(n) !== null).sort((a, b) => a.localeCompare(b));
}

/**
 * Where Audiveris may be, first match wins: the `AUDIVERIS` environment variable, the installer's folders on Windows, the
 * Linux package's folder, then each folder of the PATH.
 */
export function audiverisCandidates(platform: string, env: Readonly<Record<string, string | undefined>>): string[] {
  const list: string[] = [];
  if (env.AUDIVERIS) list.push(env.AUDIVERIS);
  if (platform === 'win32') {
    for (const root of [env.ProgramFiles ?? 'C:\\Program Files', env['ProgramFiles(x86)'], env.LOCALAPPDATA && `${env.LOCALAPPDATA}\\Programs`]) {
      if (root) list.push(`${root}\\Audiveris\\Audiveris.exe`);
    }
  } else {
    list.push('/opt/audiveris/bin/Audiveris', '/Applications/Audiveris.app/Contents/MacOS/Audiveris');
  }
  // then the PATH, each folder looked into, so a missing program is said before any page is sent (ft_Y_04.AC27)
  const windows = platform === 'win32';
  const path = (windows ? env.Path ?? env.PATH : env.PATH) ?? '';
  const names = windows ? ['Audiveris.exe'] : ['audiveris', 'Audiveris'];
  for (const dir of path.split(windows ? ';' : ':').filter(Boolean)) {
    for (const name of names) list.push(`${dir.replace(/[\\/]+$/, '')}${windows ? '\\' : '/'}${name}`);
  }
  return list;
}

/** Where a person gets Audiveris, said when it is not found. */
export const AUDIVERIS_HOME = 'https://audiveris.github.io/audiveris/';

/** Audiveris's command line: transcribe without its window and export MusicXML (`.mxl`) into `outDir`. */
export function audiverisArgs(input: string, outDir: string): string[] {
  return ['-batch', '-export', '-output', outDir, '--', input];
}

/**
 * The MusicXML Audiveris wrote for `input`, from the files under its output folder: `<name>.mxl`, or for a book of several
 * movements the first one (`<name>.mvt1.mxl`). Undefined when there is none (Audiveris read no music).
 */
export function exportOf(input: string, files: readonly string[]): string | undefined {
  const base = basename(input, extname(input)).toLowerCase();
  const scores = files.filter((f) => sheetKind(f) === 'score' && basename(f).toLowerCase().startsWith(base)).sort((a, b) => a.length - b.length || a.localeCompare(b));
  return scores[0];
}

/**
 * Audiveris's switch that reads a run of triplets marked only in its first bar as triplets throughout (its "implicit
 * tuplets" book parameter): without it the later figures come out as plain eighths, some dropped (Czerny Op. 599 No. 31).
 */
export const IMPLICIT_TUPLETS = ['-option', 'org.audiveris.omr.sheet.ProcessingSwitches.implicitTuplets=true'];

/**
 * Audiveris's command line for a book: the chosen sheets (pages, from 1) of a PDF read as one score, exported as MusicXML,
 * with any further `options` (such as `IMPLICIT_TUPLETS`).
 */
export function audiverisBookArgs(input: string, outDir: string, sheets: readonly number[], options: readonly string[] = []): string[] {
  // no sheets: the whole PDF (Audiveris 5.11 with `-sheets` names every movement alike, so only the last one is kept)
  return ['-batch', '-export', ...options, '-output', outDir, ...(sheets.length > 0 ? ['-sheets', ...sheets.map(String)] : []), '--', input];
}

/** Every MusicXML Audiveris wrote for a book, in movement order (`<name>.mxl`, or `<name>.mvt1.mxl`, `.mvt2.mxl`, ...). */
export function exportsOf(input: string, files: readonly string[]): string[] {
  const base = basename(input, extname(input)).toLowerCase();
  const movement = (f: string): number => Number(/\.mvt(\d+)\.[^.]+$/i.exec(f)?.[1] ?? 0);
  return files.filter((f) => sheetKind(f) === 'score' && basename(f).toLowerCase().startsWith(base)).sort((a, b) => movement(a) - movement(b) || a.localeCompare(b));
}

/** The sheet (page) Audiveris says it is working on in a line of its log, if it names one (the word sheet, a hash sign, its number). */
export function sheetOfLine(line: string): number | undefined {
  const m = /sheet\s*#\s*(\d+)/i.exec(line);
  return m ? Number(m[1]) : undefined;
}

/** The scores of an earlier run in an output folder: removed before Audiveris runs, so a failed run never reports an old result. */
export function staleScores(files: readonly string[]): string[] {
  return files.filter((f) => sheetKind(f) === 'score');
}

/**
 * The Audiveris program to start, from the candidates and which of them exist. A set `AUDIVERIS` that does not exist is an
 * error, so a typo is not hidden behind the PATH. A `.bat` or `.cmd` cannot be started without a shell.
 */
export function pickAudiveris(candidates: readonly string[], exists: (path: string) => boolean, env: Readonly<Record<string, string | undefined>>): { ok: true; exe: string } | { ok: false; reason: string } {
  if (env.AUDIVERIS && !exists(env.AUDIVERIS)) return { ok: false, reason: `AUDIVERIS is set to ${env.AUDIVERIS}, which does not exist` };
  if (env.AUDIVERIS && /\.(bat|cmd)$/i.test(env.AUDIVERIS)) return { ok: false, reason: `AUDIVERIS must name the program itself (Audiveris.exe), not a .bat or .cmd file` };
  const exe = candidates.find((c) => exists(c));
  return exe ? { ok: true, exe } : { ok: false, reason: `Audiveris is not installed on this computer: get it from ${AUDIVERIS_HOME}, or set AUDIVERIS to the program` };
}

/**
 * homr (AGPL-3.0, a separate program the person installs, never bundled) reads phone photos far better than Audiveris: on
 * the import test set 63% of the photos' bars right against none, though Audiveris stays ahead on scans and typeset pages
 * (ft_Y_04.AC34). It is used for a single picture only when `HOMR` names its program; unset, nothing changes. A set `HOMR`
 * that does not exist is an error, so a typo is not hidden.
 */
export function pickHomr(env: Readonly<Record<string, string | undefined>>, exists: (path: string) => boolean): { ok: true; exe: string } | { ok: false; reason: string } | undefined {
  if (!env.HOMR) return undefined;
  if (!exists(env.HOMR)) return { ok: false, reason: `HOMR is set to ${env.HOMR}, which does not exist` };
  return { ok: true, exe: env.HOMR };
}

/** Which program reads a sheet: homr for a picture where `HOMR` is set (a PDF stays with Audiveris), else Audiveris. */
export function readerFor(image: string, env: Readonly<Record<string, string | undefined>>, exists: (path: string) => boolean): { ok: true; reader: 'homr'; exe: string } | { ok: true; reader: 'audiveris' } | { ok: false; reason: string } {
  const homr = extname(image).toLowerCase() === '.pdf' ? undefined : pickHomr(env, exists);
  if (!homr) return { ok: true, reader: 'audiveris' };
  return homr.ok ? { ok: true, reader: 'homr', exe: homr.exe } : homr;
}

/**
 * What an earlier read of one sheet left that a new one must not show: its scores, its bar map and its cleaned picture
 * (a homr read writes neither, so an old map would be drawn behind its bars).
 */
export function staleSheetFiles(files: readonly string[]): string[] {
  return files.filter((f) => sheetKind(f) === 'score' || basename(f) === PHOTO_MAP || /-cleaned\.png$/i.test(f));
}

/** The MusicXML homr wrote for `image`: `<name>.musicxml` beside the picture. Undefined when there is none. */
export function homrScore(image: string, files: readonly string[]): string | undefined {
  const want = `${basename(image, extname(image))}.musicxml`.toLowerCase();
  const dir = image.slice(0, image.length - basename(image).length);
  return files.find((f) => basename(f).toLowerCase() === want && f.slice(0, f.length - basename(f).length) === dir);
}

/**
 * What to do when Audiveris read no music, from its log: the known failures in plain words, else nothing. "No regularly
 * spaced lines" means it found no staff spacing to trust, usually a photo taken at an angle: the lines are wider apart
 * at the near edge of the page than at the far one (measured on the first test photo: 36 to 49 pixels).
 */
export function audiverisHint(log: string): string | undefined {
  if (log.includes('No regularly spaced lines')) {
    return 'Audiveris found no evenly spaced staff lines. The photo is probably taken at an angle, so the lines are further apart at one edge than at the other. Scan the page flat (a flatbed scanner, or a phone scanning app that straightens the page, saved as PDF or JPG) and read it again.';
  }
  return undefined;
}

/** The title a sheet starts with: its file name, as words. */
export function titleOf(file: string): string {
  return basename(file, extname(file)).replace(/[_-]+/g, ' ').trim() || 'Imported piece';
}

export interface Imported {
  id: string;
  piece: EditorPiece;
  /** The piece file's text, ready to write. */
  file: string;
  fileName: string;
  problems: ImportProblem[];
  warnings: string[];
}

/** A read score as an own piece file, or why it cannot be one. */
export function importScore(read: MusicXmlResult, title: string): { ok: true; imported: Imported } | { ok: false; reason: string } {
  if (!read.ok) return { ok: false, reason: read.reason };
  const made = fromChart(read.chart, { title });
  if (!made.ok) return { ok: false, reason: made.reason };
  const own = ownPieceFile(made.piece, 'photo import');
  return { ok: true, imported: { id: own.id, piece: made.piece, file: own.text, fileName: own.fileName, problems: made.problems, warnings: [...read.warnings, ...made.warnings] } };
}

const KEY_NAMES = ['Cb', 'Gb', 'Db', 'Ab', 'Eb', 'Bb', 'F', 'C', 'G', 'D', 'A', 'E', 'B', 'F#', 'C#'];
const MINOR_NAMES = ['Ab', 'Eb', 'Bb', 'F', 'C', 'G', 'D', 'A', 'E', 'B', 'F#', 'C#', 'G#', 'D#', 'A#'];

/** The report shown in the terminal and written beside the piece file. */
export function reportLines(imported: Imported, savedAt: string): string[] {
  const p = imported.piece;
  const hands = p.hands === 'both' ? 'both hands' : p.hands === 'RH' ? 'right hand' : 'left hand';
  const key = p.mode === 'major' ? `${KEY_NAMES[p.fifths + 7]} major` : `${MINOR_NAMES[p.fifths + 7]} minor`;
  const lines = [`"${p.title}": ${p.bars} bars, ${hands}, ${p.beats}/4, ${key}, ${p.bpm ?? 80} a minute, ${p.notes.length} notes taken.`];
  if (imported.problems.length === 0) lines.push('Nothing left to fill by hand: check every bar against the paper anyway.');
  else {
    lines.push(`To fill by hand (${imported.problems.length}):`);
    for (const pr of imported.problems) lines.push(`  ${problemLabel(pr)}`);
  }
  if (imported.warnings.length > 0) {
    lines.push('Also:');
    for (const w of imported.warnings) lines.push(`  ${w}`);
  }
  lines.push(`Saved: ${savedAt}`, 'Open the piece maker, press Import, choose that file, fix it against the paper and save.');
  return lines;
}

/** A sheet read: its first movement's MusicXML, every movement's when there are more (`scores`), and the cleaning. */
export type Recognised = { ok: true; score: string; scores?: string[]; cleaned?: { file: string; result: Cleaned } } | { ok: false; reason: string };

/** The name of the bar map written beside a cleaned photo: where each bar of the piece is on it (ft_Y_04.AC16). */
export const PHOTO_MAP = 'photo.json';

/** The bar map of a cleaned photo, as written: the picture's file name and its layout. */
export interface PhotoMap {
  readonly image: string;
  readonly layout: ReturnType<typeof photoLayout>;
}

/** A sheet of several numbers (ft_Y_04.AC37): every movement read, and the picture they were read from. */
export interface SeveralRead {
  readonly movements: { chart: Chart; marks: ScoreMarks; warnings: string[] }[];
  readonly picture: string;
}

/**
 * Whether a sheet's reading is several numbers, to cut into a song's parts as a book is (ft_Y_04.AC37): more than one
 * movement, or one whose meter or key changes, which one piece of the piece maker cannot hold.
 */
export function isSeveral(charts: readonly Chart[]): boolean {
  return charts.length > 1 || charts.some((c) => c.meterMap.length > 1 || c.keyMap.length > 1);
}

/**
 * What reading one sheet gave: the piece and its report, several numbers to cut, or why there is none (`code`: the reader gave
 * nothing, or the piece maker cannot hold what it read).
 */
export type SheetResult = { ok: true; imported: Imported; lines: string[]; saved: string; stavesUneven?: boolean } | { ok: true; several: SeveralRead } | { ok: false; code: 'unread' | 'untaken'; reason: string };

/**
 * Reads one sheet into an own piece file and its report in `outDir` (and, for a cleaned photo, the bar map beside the
 * cleaned picture): what the menu and the piece maker's photo import both do.
 */
export async function readSheet(io: Pick<MenuIo, 'recognise' | 'readScore' | 'write'>, path: string, title: string, outDir: string): Promise<SheetResult> {
  let score = path;
  let cleaned: { file: string; result: Cleaned } | undefined;
  const dir = join(outDir, ownIdFor(title));
  if (sheetKind(path) === 'image') {
    const run = await io.recognise(path, dir);
    if (!run.ok) return { ok: false, code: 'unread', reason: `The sheet could not be read: ${run.reason}` };
    score = run.score;
    cleaned = run.cleaned;
    const reads = (run.scores ?? [run.score]).map((s) => io.readScore(s));
    const first = reads[0];
    if (first && !first.ok) return { ok: false, code: 'untaken', reason: `Not taken: ${first.reason}` };
    // a later number the reader could not take is left out with a warning, never the whole sheet
    const dropped = reads.flatMap((r, i) => (r.ok ? [] : [`number ${i + 1} left out: ${r.reason}`]));
    const movements = reads.flatMap((r, i) => (r.ok ? [{ chart: r.chart, marks: r.marks, warnings: i === 0 ? [...r.warnings, ...dropped] : r.warnings }] : []));
    if (isSeveral(movements.map((m) => m.chart))) return { ok: true, several: { movements, picture: cleaned?.file ?? path } };
  }
  const result = importScore(io.readScore(score), title);
  if (!result.ok) return { ok: false, code: 'untaken', reason: `Not taken: ${result.reason}` };
  const saved = join(outDir, result.imported.fileName);
  const lines = reportLines(result.imported, saved);
  io.write(saved, result.imported.file);
  io.write(join(outDir, `${result.imported.id}.report.txt`), `${lines.join('\n')}\n`);
  let stavesUneven = false;
  if (cleaned?.result.straightened) {
    const perSystem = result.imported.piece.hands === 'both' ? 2 : 1;
    const map: PhotoMap = { image: basename(cleaned.file), layout: photoLayout(cleaned.result.image, cleaned.result.staves, perSystem) };
    io.write(join(dir, PHOTO_MAP), `${JSON.stringify(map)}\n`);
    // a staff missed or found twice puts every later system's bars off: the person is told to move the photo
    stavesUneven = cleaned.result.staves.length % perSystem !== 0;
  }
  return { ok: true, imported: result.imported, lines, saved, ...(stavesUneven ? { stavesUneven } : {}) };
}

/** The terminal, the files and Audiveris, as the menu sees them. */
export interface MenuIo {
  ask(question: string): Promise<string>;
  say(line: string): void;
  list(dir: string): string[];
  /** Runs Audiveris on an image (cleaned first); the MusicXML path it wrote and the cleaning, or why not. */
  recognise(image: string, outDir: string): Promise<Recognised>;
  readScore(path: string): MusicXmlResult;
  write(path: string, text: string): void;
}

/** The menu: choose a sheet, give it a title, read it, see the report; again, the next sheet or quit. */
export async function photoMenu(io: MenuIo, folder = PHOTO_IN, outDir = PHOTO_OUT): Promise<void> {
  io.say('Pianor photo import: a scan, photo or PDF of a sheet to a piece for the piece maker.');
  for (;;) {
    const sheets = sheetsIn(io.list(folder));
    io.say('');
    io.say(`Sheets in ${folder}:`);
    if (sheets.length === 0) io.say('  (none yet: put scans, photos, PDFs or MusicXML files there)');
    sheets.forEach((s, i) => io.say(`  ${i + 1}  ${s}`));
    io.say('  f  another folder    r  look again    q  quit');
    const answer = (await io.ask('Choose: ')).trim().toLowerCase();
    if (answer === 'q') return;
    if (answer === '' || answer === 'r') continue;
    if (answer === 'f') {
      const next = (await io.ask('Folder: ')).trim();
      if (next) folder = next;
      continue;
    }
    const sheet = sheets[Number(answer) - 1];
    if (!sheet) { io.say(`No sheet ${answer}.`); continue; }
    const title = (await io.ask(`Title [${titleOf(sheet)}]: `)).trim() || titleOf(sheet);
    for (;;) {
      await readOne(io, join(folder, sheet), title, outDir);
      const then = (await io.ask('a  read it again    n  another sheet    q  quit: ')).trim().toLowerCase();
      if (then === 'q') return;
      if (then !== 'a') break;
    }
  }
}

async function readOne(io: MenuIo, path: string, title: string, outDir: string): Promise<void> {
  if (sheetKind(path) === 'image') io.say('Reading the sheet with Audiveris (about a minute a page)...');
  const result = await readSheet(io, path, title, outDir);
  if (!result.ok) return io.say(result.reason);
  if ('several' in result) return io.say(`${result.several.movements.length} numbers or a change of meter or key: open the sheet in the piece maker's photo import, which cuts it into the parts of a song.`);
  for (const line of result.lines) io.say(line);
}
