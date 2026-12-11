/**
 * A MusicXML file on disk as a chart (ft_Y_04 slice 1): `.musicxml` or `.xml` as text, `.mxl` unzipped with Node's zlib.
 * A Guitar Pro tab (`.gp`, `.gpx`, `.gp3` to `.gp5`) is first written as MusicXML by `tools/import/guitarpro.ts` (ft_1_58).
 * The reading itself is `src/core/import/musicxml.ts`.
 */
import { readFileSync } from 'node:fs';
import { basename, extname } from 'node:path';
import { inflateRawSync } from 'node:zlib';
import { musicXmlToChart, mxlScoreText, scoreText, type MusicXmlResult } from '../../src/core/import/musicxml.ts';
import { guitarProToMusicXml, isGuitarProFile, readGuitarPro } from '../import/guitarpro.ts';
import { MAX_ENTRY_BYTES, zipEntries, type ZipEntry } from '../../src/core/import/zip.ts';

function entryBytes(entry: ZipEntry): Uint8Array {
  if (entry.method === 0) return entry.data;
  if (entry.method === 8) return new Uint8Array(inflateRawSync(entry.data, { maxOutputLength: MAX_ENTRY_BYTES }));
  throw new Error(`${entry.name} is compressed with method ${entry.method}, which this reader does not know`);
}

/** The score text inside a compressed MusicXML archive. */
export function mxlText(bytes: Uint8Array): string {
  return mxlScoreText(zipEntries(bytes), entryBytes);
}

/** A Guitar Pro tab as a chart, the tab's own warnings first. */
function readGuitarProFile(bytes: Uint8Array, id: string): MusicXmlResult {
  const tab = readGuitarPro(bytes);
  if (!tab.ok) return { ok: false, reason: `not a readable Guitar Pro file: ${tab.reason}` };
  const score = guitarProToMusicXml(tab.song);
  const read = musicXmlToChart(score.xml, id);
  return read.ok ? { ...read, warnings: [...tab.warnings, ...score.warnings, ...read.warnings] } : read;
}

/** Read a `.musicxml`, `.xml`, `.mxl` or Guitar Pro file; the id is its name without the extension. */
export function readMusicXmlFile(path: string): MusicXmlResult {
  const id = basename(path, extname(path));
  try {
    const bytes = new Uint8Array(readFileSync(path));
    if (isGuitarProFile(path)) return readGuitarProFile(bytes, id);
    return musicXmlToChart(extname(path).toLowerCase() === '.mxl' ? mxlText(bytes) : scoreText(bytes), id);
  } catch (e) {
    return { ok: false, reason: e instanceof Error ? e.message : String(e) };
  }
}
