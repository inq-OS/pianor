/**
 * Open score files as corpus pieces (core_08 rule 20): a MusicXML file that someone else encoded and gave away is kept
 * as the chart the game's reader read from it, `content/corpus/<book>/<id>/score.chart.json`, with a meta file that
 * says which piece of which book it is and where the file is from. Nothing is typed that is already free to take, and
 * no note is lost to the game's own notation, which cannot hold every score. Only the music is kept: none of the
 * file's own words (its title, names, dates) reach the repository. This module names the piece and writes both. Pure.
 */
import { basename } from 'node:path';
import { meterAt, printedNumbers, ticksPerBar, type Chart } from '../../src/core/chart/index.ts';
import type { MusicXmlResult } from '../../src/core/import/musicxml.ts';

/** The licences an open file may come with: given away (CC0) or marked as public domain. */
export const OPEN_LICENSES = ['CC0-1.0', 'public-domain'] as const;
export type OpenLicense = (typeof OPEN_LICENSES)[number];

/** The level every corpus piece names: the corpus is not in the song list, so the level only has to exist. */
const CORPUS_LEVEL = 7;

/** The tag of a piece a machine reader read from a print (core_08 rule 22): it may be replaced by a later, better reading. */
export const MACHINE_TAG = 'machine-read';

/** The name of the kept chart in a corpus piece's folder. */
export const OPEN_SCORE_FILE = 'score.chart.json';

export interface OpenBook {
  /** The short name every title starts with. */
  short: string;
  /** The composer and the work, as the source line names them. */
  work: string;
  style: 'exercise' | 'classical';
}

/**
 * The books open files are taken for: each is numbered alike in every edition, so a number names one piece. Beyer's
 * numbers differ between editions, so its work names the edition the typed pieces and its number index follow. Bartók's
 * For Children is numbered here as in its first edition, whose two books count from 1 each; the revision of 1945 is
 * another text with other numbers.
 */
export const OPEN_BOOKS: Readonly<Record<string, OpenBook>> = {
  'bartok-for-children-1': { short: 'Bartók, For Children 1', work: 'Béla Bartók, For Children, book 1, the first edition of 1909 (not the revision of 1945)', style: 'classical' },
  'bartok-for-children-2': { short: 'Bartók, For Children 2', work: 'Béla Bartók, For Children, book 2, the first edition of 1911 (not the revision of 1945)', style: 'classical' },
  'beyer-op101': { short: 'Beyer, Op. 101', work: 'Ferdinand Beyer, Vorschule im Klavierspiel Op. 101, numbered as in Edition Peters (ed. Adolf Ruthardt)', style: 'exercise' },
  'burgmuller-op100': { short: 'Burgmüller, Op. 100', work: 'Friedrich Burgmüller, 25 Études faciles et progressives Op. 100', style: 'classical' },
  'czerny-op599': { short: 'Czerny, Op. 599', work: 'Carl Czerny, Op. 599', style: 'exercise' },
  'czerny-op840': { short: 'Czerny, Op. 840', work: 'Carl Czerny, 50 Melodische Übungsstücke Op. 840', style: 'exercise' },
  'czerny-op792': { short: 'Czerny, Op. 792', work: 'Carl Czerny, 36 Exercices mélodieux et Étude des arpèges Op. 792', style: 'exercise' },
  'czerny-op821': { short: 'Czerny, Op. 821', work: 'Carl Czerny, 160 kurze Übungen Op. 821', style: 'exercise' },
  'duvernoy-op176': { short: 'Duvernoy, Op. 176', work: 'Jean-Baptiste Duvernoy, École primaire Op. 176', style: 'exercise' },
  'gurlitt-op82': { short: 'Gurlitt, Op. 82', work: 'Cornelius Gurlitt, The First Steps of the Young Pianist Op. 82', style: 'exercise' },
  'lemoine-op37': { short: 'Lemoine, Op. 37', work: 'Henry Lemoine, Études enfantines Op. 37', style: 'exercise' },
  'schumann-op68': { short: 'Schumann, Op. 68', work: 'Robert Schumann, Album für die Jugend Op. 68', style: 'classical' },
  'tchaikovsky-op39': { short: 'Tchaikovsky, Op. 39', work: 'Pyotr Ilyich Tchaikovsky, Album for the Young Op. 39', style: 'classical' },
};

/** One file to take: which piece of which book it is, and where it is from. */
export interface OpenPick {
  book: string;
  number: number;
  /** The score file, relative to the folder the files were fetched into. */
  file: string;
  license: OpenLicense;
  /** The collection the file is from, as the source line says it ("the PDMX dataset"). */
  origin: string;
  /** The name of a part that is not the student's and is left out: a duet's teacher part. */
  without?: string;
  /**
   * Set when the file is what a machine reader made of a print (core_08 rule 22): the reader and the pages it read, so the
   * source says the piece was read by machine and the piece is tagged `machine-read` instead of `open-file`.
   */
  machine?: { reader: string; pages: string };
}

export type OpenPiece = { ok: true; id: string; chart: string; meta: string; warnings: string[] } | { ok: false; reason: string };

/** A MusicXML text without the parts of that name (a duet's teacher part), their music and their line in the part list. */
export function withoutPart(xml: string, name: string): string {
  const ids = [...xml.matchAll(/<score-part\s+id="([^"]+)"[^>]*>([\s\S]*?)<\/score-part>/g)].filter(([, , inside]) => inside!.includes(`<part-name>${name}</part-name>`)).map(([, id]) => id!);
  return ids.reduce((text, id) => text.replace(new RegExp(`<(score-part|part)\\s+id="${id}"[^>]*>[\\s\\S]*?</\\1>`, 'g'), ''), xml);
}

/** The id of a book's piece: the book and the number in two digits or more. */
export function openPieceId(book: string, number: number): string {
  return `${book}-${String(number).padStart(2, '0')}`;
}

/** Phrases of four bars, as the typed pieces have them; a last bar left alone joins the phrase before it. */
export function phrasesOf(bars: number): { name: string; bars: [number, number] }[] {
  const phrases: { name: string; bars: [number, number] }[] = [];
  for (let start = 1; start <= bars; ) {
    let end = Math.min(start + 3, bars);
    if (bars - end === 1) end = bars;
    phrases.push({ name: `Bars ${start}-${end}`, bars: [start, end] });
    start = end + 1;
  }
  return phrases;
}

/** The repeats as the meta holds them ("1-8,9-16": printed bars, counted from 1 after a pick-up), or null when none. */
function repeatsOf(chart: Chart, numbers: readonly number[]): string | null {
  const isShort = ({ startTick, endTick }: Chart['bars'][number]) => endTick - startTick < ticksPerBar(meterAt(chart.meterMap, startTick), chart.ppq);
  // a repeat takes the pick-up with it only where it ends inside a bar (core_09.AC116)
  const spans = (chart.repeats ?? []).map((r) => `${isShort(chart.bars[r.endBar]!) ? numbers[r.startBar]! : Math.max(1, numbers[r.startBar]!)}-${numbers[r.endBar]!}`);
  return spans.length > 0 ? spans.join(',') : null;
}

/** A chart as text: one line for each note, rest and bar, so a change shows as the lines it touches. */
function chartText(chart: Chart): string {
  const fields = Object.entries(chart).map(([key, value]) =>
    Array.isArray(value) && value.length > 1 ? `${JSON.stringify(key)}: [\n${value.map((item) => `  ${JSON.stringify(item)}`).join(',\n')}\n]` : `${JSON.stringify(key)}: ${JSON.stringify(value)}`,
  );
  return `{\n${fields.join(',\n')}\n}\n`;
}

/**
 * The corpus piece of one open file as the game's reader read it, or why it is left out: a file the reader refuses, or
 * one that is not for two hands, is not taken.
 */
export function openPiece(pick: OpenPick, read: MusicXmlResult): OpenPiece {
  const book = OPEN_BOOKS[pick.book];
  if (!book) return { ok: false, reason: `"${pick.book}" is not a book open files are taken for (${Object.keys(OPEN_BOOKS).join(', ')})` };
  if (!Number.isInteger(pick.number) || pick.number < 1) return { ok: false, reason: `the number in the book must be 1 or more, not ${pick.number}` };
  if (!OPEN_LICENSES.includes(pick.license)) return { ok: false, reason: `licence "${pick.license}" is not one an open file is taken with (${OPEN_LICENSES.join(', ')})` };
  if (!read.ok) return { ok: false, reason: `not read: ${read.reason}` };
  const { chart } = read;
  const hands = (['RH', 'LH'] as const).filter((hand) => chart.tracks.some((t) => t.hand === hand && chart.notes.some((n) => n.track === t.id)));
  if (chart.tracks.length > 2 || hands.length === 0) return { ok: false, reason: `${chart.tracks.length} parts: not a piece for two hands` };

  const id = openPieceId(pick.book, pick.number);
  const title = `${book.short} No. ${pick.number}`;
  // every printed bar once (rule 19): the repeat signs are named in the meta, both endings stay in the bars
  const once: Chart = { ...chart, id, title, level: CORPUS_LEVEL };
  delete once.repeats;
  delete once.roadMap;
  delete once.titles;
  // numbered from the chart the corpus keeps, which has no signs of its own
  const numbers = printedNumbers(once);
  const repeats = repeatsOf(chart, numbers);
  const meta = {
    id, title, level: CORPUS_LEVEL, status: 'draft', hands, phrases: phrasesOf(numbers.at(-1)!), styles: [book.style], tags: [pick.book, pick.machine ? MACHINE_TAG : 'open-file'],
    source: pick.machine
      ? `${book.work}, No. ${pick.number}; read by machine (${pick.machine.reader}) from ${pick.origin}, ${pick.machine.pages}, and not checked against a print`
      : `${book.work}, No. ${pick.number}; an open score file from ${pick.origin} (${basename(pick.file)})${pick.without ? ', the student\'s part of a duet' : ''}, read by the game's reader and not checked against a print`,
    license: pick.license,
    generator: { kind: 'import', params: { book: pick.book, number: pick.number, part: 1, format: 'musicxml', file: basename(pick.file), ...(pick.machine ? { reader: pick.machine.reader } : {}), ...(repeats ? { repeats } : {}) } },
  };
  return { ok: true, id, chart: chartText(once), meta: `${JSON.stringify(meta, null, 2)}\n`, warnings: [...read.warnings] };
}
