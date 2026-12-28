/**
 * The pieces the auto-player's check plays (ft_1_57 rule 9, `autoplay-sweep-cli.ts --check`), read from disk the way the
 * game would get them: a piece folder (`piece.abc` + `piece.meta.json`) compiled as written, a band's tune
 * (`tune.abc` + `tune.meta.json`, ft_1_83) as the pieces its parts are; a corpus score
 * (`score.chart.json`), a MusicXML file (`.mxl`, `.musicxml`, `.xml`) or a LilyPond file (`.ly`, through
 * `tools/import/lilypond/ly2xml.py`) first written as the game's ABC (`chartToAbc`) and compiled back, as an imported piece
 * is. A file that does not get that far is named with its reason: an import refusal, not a play finding.
 */
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, dirname, extname, join } from 'node:path';
import type { Chart } from '../../src/core/chart';
import { chartToAbc } from '../../src/core/import/toAbc.ts';
import { compilePiece } from '../../src/core/piece/compile.ts';
import { handsApart } from '../../src/core/band/bothHands.ts';
import { bandTuneMetaSchema, BOTH, bothPiece, BOTHS, partPieces, type BandTuneMeta } from '../../src/core/band/tune.ts';
import { readMusicXmlFile } from './scoreFile.ts';

export interface CheckInputs {
  pieces: { id: string; chart: Chart }[];
  /** Files that did not become a playable piece, and why. */
  refused: { id: string; reason: string }[];
}

const SCORE_EXTENSIONS = new Set(['.mxl', '.musicxml', '.xml', '.ly']);
const LY2XML = join('tools', 'import', 'lilypond', 'ly2xml.py');

/** Every playable piece under the given paths (folders are walked; a folder with a `piece.abc` or `score.chart.json` is one piece). */
export function readCheckInputs(paths: readonly string[], shard: Shard = { index: 0, count: 1 }): CheckInputs {
  const out: Walk = { pieces: [], refused: [], seen: 0, shard };
  for (const path of paths) walk(path, out);
  return { pieces: out.pieces, refused: out.refused };
}

/** One worker's share of the inputs (ft_1_57.AC15): every `count`th piece from `index`, in the walk's sorted order. */
export interface Shard {
  index: number;
  count: number;
}

interface Walk extends CheckInputs {
  seen: number;
  shard: Shard;
}

const PIECE_FILES = new Set(['piece.abc', 'piece.meta.json', 'score.chart.json', 'tune.abc', 'tune.meta.json']);

/** The piece folders whose own files are among the changed files (`npm run autoplay:changed`, part of `npm run check`). */
export function pieceFoldersOf(files: readonly string[]): string[] {
  const folders = files.filter((f) => /^content\/(pieces|corpus|band)\//.test(f) && PIECE_FILES.has(basename(f))).map((f) => dirname(f));
  return [...new Set(folders)].sort();
}

function walk(path: string, out: Walk): void {
  if (!existsSync(path)) return add(out, path, () => {
    throw new Error('no such file or folder');
  });
  if (statSync(path).isDirectory()) {
    if (existsSync(join(path, 'piece.abc')) && existsSync(join(path, 'piece.meta.json'))) return add(out, basename(path), () => fromAbc(path));
    if (existsSync(join(path, 'tune.abc')) && existsSync(join(path, 'tune.meta.json'))) return bandParts(path, out);
    if (existsSync(join(path, 'score.chart.json'))) return add(out, basename(path), () => fromChart(JSON.parse(readFileSync(join(path, 'score.chart.json'), 'utf-8')) as Chart));
    for (const name of readdirSync(path).sort()) walk(join(path, name), out);
    return;
  }
  const ext = extname(path).toLowerCase();
  if (!SCORE_EXTENSIONS.has(ext) || basename(path).startsWith('.')) return;
  const id = basename(path, extname(path));
  add(out, id, () => {
    const xml = ext === '.ly' ? lyToXml(path) : path;
    const read = readMusicXmlFile(xml);
    if (!read.ok) throw new Error(`MusicXML: ${read.reason}`);
    return fromChart(read.chart);
  });
}

function add(out: Walk, id: string, read: () => Chart): void {
  if (out.seen++ % out.shard.count !== out.shard.index) return;
  try {
    out.pieces.push({ id, chart: read() });
  } catch (error) {
    out.refused.push({ id, reason: error instanceof Error ? error.message : String(error) });
  }
}

function fromAbc(dir: string): Chart {
  return compiled(readFileSync(join(dir, 'piece.abc'), 'utf-8'), readFileSync(join(dir, 'piece.meta.json'), 'utf-8'));
}

/** The parts of a band's tune, each a piece of its own, and the tune with its chords; a meta file that cannot be read refuses the tune, not the check. */
function bandParts(dir: string, out: Walk): void {
  let tune: BandTuneMeta, text: string;
  try {
    tune = bandTuneMetaSchema.parse(JSON.parse(readFileSync(join(dir, 'tune.meta.json'), 'utf-8')));
    text = readFileSync(join(dir, 'tune.abc'), 'utf-8');
  } catch (error) {
    return add(out, basename(dir), () => {
      throw error;
    });
  }
  for (const { id, abc, meta } of partPieces(tune, text)) add(out, id, () => compiled(abc, meta));
  for (const both of BOTHS) {
    const { id, abc, meta } = bothPiece(tune, text, both, tune.levels[BOTH[both][0]]);
    add(out, id, () => handsApart(compiled(abc, meta)));
  }
}

function compiled(abc: string, meta: string): Chart {
  const { chart, diagnostics } = compilePiece({ abc, meta });
  if (!chart) throw new Error(diagnostics.filter((d) => d.severity === 'error').map((d) => d.message).slice(0, 3).join('; '));
  return chart;
}

/** A chart as an imported piece: written as the game's ABC and compiled back. */
function fromChart(chart: Chart): Chart {
  const written = chartToAbc(chart);
  if (!written.ok) throw new Error(`not written as ABC: ${written.reason}`);
  const meta = JSON.stringify({ id: 'checked', title: 'Checked', level: 1, status: 'draft', hands: written.hands, phrases: [], styles: [], tags: [], source: 'auto-player check', license: 'NaN', generator: { kind: 'manual' } });
  const back = compilePiece({ abc: written.abc, meta });
  if (!back.chart) throw new Error(`written ABC does not compile: ${back.diagnostics.filter((d) => d.severity === 'error').map((d) => d.message).slice(0, 3).join('; ')}`);
  return back.chart;
}

function lyToXml(path: string): string {
  const xml = join(mkdtempSync(join(tmpdir(), 'autoplay-ly-')), `${basename(path, '.ly')}.musicxml`);
  try {
    execFileSync('python3', [LY2XML, path, xml], { stdio: ['ignore', 'ignore', 'pipe'] });
  } catch (error) {
    // the reader's own last line says why (a Python traceback ends with it)
    const raw = (error as { stderr?: unknown }).stderr;
    const stderr = (raw instanceof Uint8Array ? Buffer.from(raw).toString('utf-8') : typeof raw === 'string' ? raw : '').trim().split('\n');
    throw new Error(`LilyPond reader: ${stderr.at(-1) || (error instanceof Error ? error.message : String(error))}`, { cause: error });
  }
  return xml;
}
