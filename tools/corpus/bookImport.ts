/**
 * A teaching book read by machine into the corpus (core_08 rule 22): the book's pages are read in chunks, one after
 * another, each chunk starting on a page that begins with a number, so a chunk holds whole numbers; the movements the
 * reader finds are cut into the chunk's numbers, and each number becomes a corpus piece (`openPiece`). Pure: the page
 * index and the read charts in, the chunks, the numbers and the report out. The files, the reader and the terminal are
 * `book-import-cli.ts`.
 */
import { sliceChart } from '../../src/core/chart/section.ts';
import { ticksPerBar, type Chart } from '../../src/core/chart/index.ts';
import type { ScoreMarks } from '../../src/core/import/musicxml.ts';

/** Where each number's heading stands: its page (from 1) and the top of the heading in points from the page's top. */
export interface NumberIndex {
  /** The print's page count, so the last number is read to its end. */
  readonly pages?: number;
  readonly numbers: Readonly<Record<string, { readonly page: number; readonly y: number }>>;
  /**
   * What the print has between numbers that is no number of its own, where it begins: an exercise or scale with no
   * number, the other player's part of a duet (Beyer Op. 101 Nos 63, 64: the teacher's part on the left page). The
   * reader reads it as a movement, which is passed over.
   */
  readonly others?: readonly { readonly page: number; readonly y: number; readonly what: string }[];
}

/**
 * `AX-3 provisional:` a heading this near the page's top (points) begins the page: nothing of the number before is on
 * it. Measured on the Czerny typeset: page-top headings at 82 to 94, the first page's under the title at 121.
 */
export const TOP_Y = 100;
/** `AX-3 provisional:` about this many pages to a chunk. */
export const CHUNK_PAGES = 5;

/** A chunk of the book: its pages (from 1, inclusive) and the numbers that start on them, in order. */
export interface Chunk {
  readonly first: number;
  readonly last: number;
  readonly numbers: readonly number[];
  /** Everything that starts on its pages in print order: the numbers, and the others by what they are. */
  readonly items: readonly (number | string)[];
}

/**
 * The book cut into chunks of about `size` pages, each starting on a page that a number begins at its top (or the first
 * number's page), so no number is split between chunks. A run of pages with no such page in reach stays one longer chunk.
 * Pages at a chunk's end or start that hold no number and open with an item without one are left out of it.
 */
export function bookChunks(index: NumberIndex, pageCount: number, size = CHUNK_PAGES): Chunk[] {
  const heads = Object.entries(index.numbers)
    .map(([n, at]) => ({ number: Number(n), ...at }))
    .filter((h) => Number.isInteger(h.number) && h.page >= 1 && h.page <= pageCount)
    .sort((a, b) => a.number - b.number);
  const firstHead = heads[0];
  if (!firstHead) return [];
  const others = (index.others ?? []).filter((o) => o.page >= 1 && o.page <= pageCount);
  const clean = new Set([firstHead.page, ...[...heads, ...others].filter((h) => h.y <= TOP_Y).map((h) => h.page)]);
  const starts = [...clean].sort((a, b) => a - b);
  const chunks: Chunk[] = [];
  for (let i = 0; i < starts.length; ) {
    let first = starts[i]!;
    // the furthest clean page in reach ends the chunk before it; none in reach: the next one
    let j = i + 1;
    while (j + 1 < starts.length && starts[j + 1]! <= first + size) j++;
    let last = j < starts.length ? starts[j]! - 1 : pageCount;
    // trailing pages that open with an item without a number and hold no number are not read: the number before ends
    // above them, and what is on them would only be cut and passed over (Beyer Op. 101 page 74, the chromatic scales)
    const onlyOthers = (page: number) => !heads.some((h) => h.page === page) && others.some((o) => o.page === page && o.y <= TOP_Y);
    i = j;
    // pages before the first number that hold no number are not read either (a second volume's title page), nor is a
    // chunk without a number at all (the words of the songs at a volume's end)
    if (!heads.some((h) => h.page >= first && h.page <= last)) continue;
    while (last > first && onlyOthers(last)) last--;
    while (first < last && onlyOthers(first) && clean.has(first + 1)) first++;
    const inside = <T extends { page: number }>(h: T) => h.page >= first && h.page <= last;
    const items = [...heads.filter(inside).map((h) => ({ ...h, item: h.number })), ...others.filter(inside).map((o) => ({ ...o, item: o.what }))]
      .sort((a, b) => a.page - b.page || a.y - b.y)
      .map((h) => h.item);
    chunks.push({ first, last, numbers: heads.filter(inside).map((h) => h.number), items });
  }
  return chunks;
}

/** One movement as the reader wrote it: its chart and its printed marks. */
export interface ReadMovement {
  readonly chart: Chart;
  readonly marks: ScoreMarks;
}

/** One number of the chunk: the bars of the movement it was cut from (0-based, inclusive) and its chart. */
export interface ReadNumber {
  readonly number: number;
  readonly movement: number;
  readonly bars: readonly [number, number];
  readonly chart: Chart;
}

export type NumbersRead = { ok: true; numbers: ReadNumber[]; how: string } | { ok: false; reason: string };

/**
 * Where the chunk's pages are, for telling a true seam from a time signature restated at a page turn: the chunk's first
 * page and the pages an item of the index begins at the top of.
 */
export interface ChunkPages {
  readonly first: number;
  readonly last: number;
  readonly tops: ReadonlySet<number>;
}

/** The chunk's pages as the index gives them. */
export function chunkPages(index: NumberIndex, chunk: Pick<Chunk, 'first' | 'last'>): ChunkPages {
  const all = [...Object.values(index.numbers), ...(index.others ?? [])];
  return { first: chunk.first, last: chunk.last, tops: new Set(all.filter((h) => h.page >= chunk.first && h.page <= chunk.last && h.y <= TOP_Y).map((h) => h.page)) };
}

/** A bar's notes and rests reach this far past its start: what the reader put in it, whatever its meter says. */
function contentOf(chart: Chart, bar: number): number {
  const b = chart.bars[bar];
  if (!b) return 0;
  return Math.max(0, ...[...chart.notes, ...(chart.rests ?? [])].filter((x) => x.tick >= b.startTick && x.tick < b.endTick).map((x) => x.tick + x.dur - b.startTick));
}

/**
 * A time signature the reader made up (Beyer Op. 101 No. 57 bar 9: a 4/4 the print does not have, in a number in 3/4):
 * a change of meter whose bars after it, up to two, each hold about a bar of the meter before, within a quarter of
 * it and nearer it than a bar of the new one (No. 100 bar 9: a made-up 4/4 in 3/8, a dot misread on the left hand's
 * first eighth, so the bars hold 1.75 quarters for 1.5) (ft_Y_04.AC56).
 */
function falseMeter(chart: Chart, bar: number): boolean {
  const b = chart.bars[bar];
  if (!b || bar === 0) return false;
  const now = [...chart.meterMap].reverse().find((m) => m.tick <= b.startTick);
  const before = [...chart.meterMap].reverse().find((m) => m.tick < b.startTick);
  if (!now || !before || now.tick !== b.startTick || ticksPerBar(now) === ticksPerBar(before)) return false;
  const after = [bar, bar + 1].filter((i) => i < chart.bars.length);
  const old = ticksPerBar(before);
  const fresh = ticksPerBar(now);
  return after.every((i) => {
    const held = contentOf(chart, i);
    return Math.abs(held - old) * 4 <= old && Math.abs(held - old) < Math.abs(held - fresh);
  });
}

/**
 * A bar inside a movement where a number begins: a system that starts by printing the time signature again, or where a
 * part that starts late comes in while the piano part rests (ft_Y_04.AC54). A repeat
 * sign or double bar inside a number is no seam (measured on the Czerny typeset: every number is ||: 8 :||: 8 :||, and
 * Audiveris writes a time signature only where a number starts), nor is a time signature restated at a page turn the
 * index has nothing at the top of, or one the bars after it do not hold (ft_Y_04.AC56).
 */
function seamsIn(movement: ReadMovement, pageAt?: (bar: number) => number | undefined, tops?: ReadonlySet<number>): number[] {
  const { marks, chart } = movement;
  const shown = (marks.meterShown ?? []).filter((b) => {
    // a meter restated at a page turn, where the index has nothing at that page's top, is the print's courtesy (Beyer
    // Op. 101 No. 51 bar 5); a meter the bars after it do not hold is the reader's (No. 57 bar 9) (ft_Y_04.AC56)
    const page = (marks.newPages ?? []).includes(b) ? pageAt?.(b) : undefined;
    if (page !== undefined && tops && !tops.has(page)) return false;
    return !falseMeter(chart, b);
  });
  // a part that comes in late while the piano part rests is a further item glued on (ft_Y_04.AC54)
  const late = (marks.lateParts ?? []).filter((b) => b > 0 && b < chart.bars.length);
  return [...new Set([...marks.systemStarts.filter((b) => b > 0 && b < chart.bars.length && shown.includes(b)), ...late])].sort((a, b) => a - b);
}

/**
 * The chunk's movements cut into its numbers, in order. A movement per number is taken as it is. With fewer movements
 * than numbers, a movement is cut further where a number begins (`seamsOf`), but only when the seams found are
 * exactly the cuts missing; anything else is refused with what was found, so the reader is mended rather than the
 * numbers guessed.
 */
export function numbersOf(movements: readonly ReadMovement[], items: readonly (number | string)[], pages?: ChunkPages): NumbersRead {
  const cut = cutMovements(movements, items, pages);
  if (!cut.ok) return cut;
  // the others (an unnumbered exercise, a duet's other part) are cut like a number and passed over
  const passed = cut.numbers.length - cut.numbers.filter((n) => typeof n.number === 'number').length;
  const numbers = cut.numbers.filter((n): n is ReadNumber => typeof n.number === 'number');
  return { ok: true, numbers, how: passed > 0 ? `${cut.how}; ${passed} without a number passed over` : cut.how };
}

function cutMovements(movements: readonly ReadMovement[], numbers: readonly (number | string)[], pages?: ChunkPages): { ok: true; numbers: (Omit<ReadNumber, 'number'> & { number: number | string })[]; how: string } | { ok: false; reason: string } {
  // the page a bar is on: the chunk's first page, and one on at each new page the reader marks (but the chunk's very first bar)
  const newPages = movements.map((m, i) => (m.marks.newPages ?? []).filter((b) => i > 0 || b > 0));
  // more new pages than the chunk has: the count is not to be trusted, so no seam is dropped for a page
  if (pages && pages.first + newPages.reduce((n, ps) => n + ps.length, 0) > pages.last) pages = undefined;
  const pageAt = (i: number) => (bar: number) => (pages ? pages.first + newPages.slice(0, i).reduce((n, ps) => n + ps.length, 0) + newPages[i]!.filter((b) => b <= bar).length : undefined);
  const seamsOf = (m: ReadMovement): number[] => seamsIn(m, pageAt(movements.indexOf(m)), pages?.tops);
  const shape = movements.map((m, i) => `movement ${i + 1}: ${m.chart.bars.length} bars${seamsOf(m).length > 0 ? `, seams before bars ${seamsOf(m).map((b) => b + 1).join(', ')}` : ''}`).join('; ');
  if (movements.length === numbers.length) {
    // the count can match by luck: a movement with a seam inside holds two items glued (Beyer Op. 101 No. 64 and the
    // exercise after it, where another item was read apart), so the cut is refused rather than trusted
    const glued = movements.map((m, i) => (seamsOf(m).length > 0 ? i + 1 : 0)).filter((i) => i > 0);
    if (glued.length > 0) return { ok: false, reason: `as many movements as items, but movement ${glued.join(', ')} has a seam inside (${shape})` };
    return { ok: true, how: 'a movement per number', numbers: movements.map((m, i) => ({ number: numbers[i]!, movement: i, bars: [0, m.chart.bars.length - 1], chart: m.chart })) };
  }
  if (movements.length > numbers.length) return { ok: false, reason: `${movements.length} movements for ${numbers.length} ${numbers.every((n) => typeof n === 'number') ? 'numbers' : 'numbers and others'} (${shape})` };
  const seams = movements.reduce((n, m) => n + seamsOf(m).length, 0);
  const missing = numbers.length - movements.length;
  // too few: a number whose time signature the reader missed still starts the system after a final barline (Gurlitt
  // Op. 82 Nos 37 and 40, after a 3/4 number in common time); taken only when that gives exactly the cuts missing
  const finalSeams = (m: ReadMovement): number[] => {
    const found = seamsOf(m);
    const after = (m.marks.finalBars ?? []).map((b) => b + 1).filter((b) => b > 0 && b < m.chart.bars.length && m.marks.systemStarts.includes(b));
    return [...new Set([...found, ...after])].sort((a, b) => a - b);
  };
  const withFinals = seams < missing ? movements.reduce((n, m) => n + finalSeams(m).length, 0) : seams;
  if (seams !== missing && withFinals !== missing) {
    return { ok: false, reason: `${movements.length} movements and ${seams} seams inside them for ${numbers.length} numbers (${shape})` };
  }
  const cutsOf = seams === missing ? seamsOf : finalSeams;
  const out: (Omit<ReadNumber, 'number'> & { number: number | string })[] = [];
  movements.forEach((m, i) => {
    const cuts = [0, ...cutsOf(m), m.chart.bars.length];
    for (let k = 0; k + 1 < cuts.length; k++) {
      const bars: [number, number] = [cuts[k]!, cuts[k + 1]! - 1];
      out.push({ number: numbers[out.length]!, movement: i, bars, chart: sliceChart(m.chart, bars[0], bars[1]) });
    }
  });
  return { ok: true, how: seams === missing ? 'movements cut where a system prints the time signature again' : 'movements cut where a system prints the time signature again or opens after a final barline', numbers: out };
}

/**
 * The corpus folders that together are a number's typed key, in print order: the number's own folder, then the parts
 * typed apart as `<id>-part2`, `<id>-part3` and so on (Beyer Op. 101 No. 51, bars 1-4 and the rest; Gurlitt Op. 82
 * No. 25), counted as numbers so part 10 follows part 9. A reading is scored against the parts laid end to end.
 */
export function keyFolders(folders: readonly string[], id: string): string[] {
  const parts = folders
    .map((f) => ({ f, part: f.startsWith(`${id}-part`) ? Number(f.slice(`${id}-part`.length)) : NaN }))
    .filter((x) => Number.isInteger(x.part) && x.part >= 2)
    .sort((a, b) => a.part - b.part)
    .map((x) => x.f);
  return folders.includes(id) ? [id, ...parts] : [];
}

/** One number's line in the chunk's report. */
export interface NumberRow {
  readonly number: number;
  readonly bars: number;
  readonly notes: number;
  /** What happened to it: written, kept as it was (a typed or open piece), or left out and why. */
  readonly outcome: string;
  /** Against the answer key, when the number has one: bars and notes read right. */
  readonly score?: { readonly bars: number; readonly barsRight: number; readonly notes: number; readonly notesRight: number };
  /** The game's notation: written back note for note, or what it refuses. */
  readonly notation: string;
  readonly warnings: number;
  /** The bars read wrong against the key, each with the notes missing and the notes extra. */
  readonly wrong?: readonly string[];
  /** The bars that are another bar but for one note, where a misread note is likeliest (`nearCopies`). */
  readonly near?: readonly string[];
  /** For a number kept as its key: why the holds would have kept its reading back, or null when they would have written it. */
  readonly wouldHold?: string | null;
}

/**
 * The bars of a reading that differ from its key, bar for bar (a number's reading and its key start at the same bar),
 * each as `bar N: missing ...; extra ...` in the scorer's marks (hand:key@onset/length), printed bars counted from 1.
 */
export function wrongBars(key: readonly (readonly string[])[], read: readonly (readonly string[])[]): string[] {
  const out: string[] = [];
  for (let i = 0; i < Math.max(key.length, read.length); i++) {
    const k = new Set(key[i] ?? []);
    const r = new Set(read[i] ?? []);
    const missing = [...k].filter((m) => !r.has(m));
    const extra = [...r].filter((m) => !k.has(m));
    if (missing.length > 0 || extra.length > 0) out.push(`bar ${i + 1}: missing ${missing.join(' ') || '-'}; extra ${extra.join(' ') || '-'}`);
  }
  return out;
}

const pct = (a: number, b: number) => (b === 0 ? '-' : `${Math.round((100 * a) / b)}%`);

/** The chunk's report as Markdown: a line per number and the totals against the answer key. */
export function chunkReport(title: string, how: string, rows: readonly NumberRow[]): string {
  const keyed = rows.filter((r) => r.score);
  const sum = (f: (s: NonNullable<NumberRow['score']>) => number) => keyed.reduce((n, r) => n + f(r.score!), 0);
  const lines = [
    `## ${title}`,
    '',
    `Cut: ${how}.`,
    '',
    '| No. | bars | notes | against the key (bars, notes) | notation | reader notes | outcome |',
    '| --- | --- | --- | --- | --- | --- | --- |',
    ...rows.map((r) => `| ${r.number} | ${r.bars} | ${r.notes} | ${r.score ? `${r.score.barsRight}/${r.score.bars} (${pct(r.score.barsRight, r.score.bars)}), ${pct(r.score.notesRight, r.score.notes)}` : '-'} | ${r.notation} | ${r.warnings} | ${r.outcome}${r.wouldHold ? `; would be held: ${r.wouldHold}` : r.wouldHold === null ? '; would be written' : ''} |`),
    '',
  ];
  const wrong = rows.filter((r) => r.wrong && r.wrong.length > 0);
  if (wrong.length > 0) lines.push('Bars read wrong (marks are hand:key@ticks into the bar/whole length, 480 a quarter):', '', ...wrong.flatMap((r) => r.wrong!.map((w) => `- No. ${r.number} ${w}`)), '');
  const near = rows.flatMap((r) => (r.near ?? []).map((line) => `- No. ${r.number} ${line}`));
  if (near.length > 0) lines.push('Bars to compare with the print first (each is another bar but for one note: misread, or meant):', '', ...near, '');
  if (keyed.length > 0) lines.push(`Against the key: ${keyed.length} numbers, bars ${sum((s) => s.barsRight)}/${sum((s) => s.bars)} (${pct(sum((s) => s.barsRight), sum((s) => s.bars))}), notes ${pct(sum((s) => s.notesRight), sum((s) => s.notes))}.`, '');
  // how well the holds sort the keyed numbers: a reading they would write with a bar wrong is one they let through
  const judged = keyed.filter((r) => r.wouldHold !== undefined);
  if (judged.length > 0) {
    const held = judged.filter((r) => r.wouldHold !== null);
    const passed = judged.filter((r) => r.wouldHold === null);
    const through = passed.filter((r) => r.score!.barsRight < r.score!.bars);
    lines.push(`The holds on the keyed numbers: ${held.length} held, ${passed.length} would be written, ${through.length} of them with a bar wrong${through.length > 0 ? ` (No. ${through.map((r) => r.number).join(', ')})` : ''}.`, '');
  }
  return lines.join('\n');
}

/** A piece of the number already in the corpus: the file its notes are in and its tags. */
export interface Existing {
  readonly file: 'piece.abc' | 'score.chart.json';
  readonly tags: readonly string[];
}

/**
 * What becomes of a number read by machine: a typed piece or an open file of it is never replaced (it is the answer
 * key); an earlier machine reading is replaced; a new number is written.
 */
/** The tag of a machine reading corrected by hand against the print (core_08 rule 22). */
export const HAND_CORRECTED = 'hand-corrected';

export function fateOf(existing: Existing | undefined, machineTag: string): 'keep-typed' | 'keep-open' | 'keep-corrected' | 'replace' | 'write' {
  if (!existing) return 'write';
  if (existing.file === 'piece.abc') return 'keep-typed';
  // corrected by hand against the print (core_08 rule 22): a key like a typed piece, never replaced or taken out
  if (existing.tags.includes(HAND_CORRECTED)) return 'keep-corrected';
  return existing.tags.includes(machineTag) ? 'replace' : 'keep-open';
}

/**
 * The places in a number's bars where the reader lost a measure or made one up: its measure numbers skip
 * (ft_Y_04.AC46), a system the number has bars in falls short of its width, a measure left out and numbered on
 * (ft_Y_04.AC60), or a courtesy key at a system's end became a bar (ft_Y_04.AC62).
 */
export function lostMeasures(number: Pick<ReadNumber, 'bars'>, marks: { readonly numberGaps?: readonly number[]; readonly shortSystems?: readonly number[]; readonly systemStarts?: readonly number[]; readonly courtesyBars?: readonly number[] }): number {
  const inside = (b: number) => b >= number.bars[0] && b <= number.bars[1];
  const starts = [...(marks.systemStarts ?? [])].sort((a, b) => a - b);
  // a short system's bars run to the next system's start; the number may begin or end inside it
  const short = (marks.shortSystems ?? []).filter((first) => {
    const next = starts.find((b) => b > first) ?? Infinity;
    return first <= number.bars[1] && next - 1 >= number.bars[0];
  });
  return (marks.numberGaps ?? []).filter(inside).length + short.length + (marks.courtesyBars ?? []).filter(inside).length;
}

/** The number's bars (from 1) where an 8va or 8vb sign starts (ft_Y_04.AC50). */
export function octaveSigns(number: ReadNumber, marks: { readonly octaveShifts?: readonly number[] }): number[] {
  return (marks.octaveShifts ?? []).filter((b) => b >= number.bars[0] && b <= number.bars[1]).map((b) => b - number.bars[0] + 1);
}

/**
 * The number's bars (from 1) where the key signature changes with no double bar or repeat sign before it: a key the
 * reader made up (Beyer Op. 101 No. 56, where the second system got a flat the print does not have, so every B in
 * eight bars came out B flat, ft_Y_04.AC58). A print changes key after a double bar; a key the reader restates
 * unchanged at a system start is no change. Also the bars where the reader gives one staff a key of its own: the print
 * has one key for both hands (Beyer Op. 101 Nos 81-83, ft_Y_04.AC61).
 */
export function unprintedKeys(number: Pick<ReadNumber, 'bars' | 'chart'>, marks: { readonly sectionEnds: readonly number[]; readonly staffKeys?: readonly number[] }): number[] {
  const { chart } = number;
  const barAt = (tick: number) => chart.bars.findIndex((b) => tick >= b.startTick && tick < b.endTick);
  const changes = chart.keyMap
    .slice(1)
    .map((k) => barAt(k.tick))
    .filter((bar) => bar > 0 && !marks.sectionEnds.includes(number.bars[0] + bar - 1));
  const oneStaff = (marks.staffKeys ?? []).filter((b) => b >= number.bars[0] && b <= number.bars[1]).map((b) => b - number.bars[0]);
  return [...new Set([...changes, ...oneStaff])].sort((a, b) => a - b).map((bar) => bar + 1);
}

/** The number's own bars (from 0) whose end line closes a section: a repeat sign or a double bar. */
export function sectionEndsIn(number: Pick<ReadNumber, 'bars'>, marks: { readonly sectionEnds: readonly number[] }): number[] {
  return marks.sectionEnds.filter((b) => b >= number.bars[0] && b <= number.bars[1]).map((b) => b - number.bars[0]);
}

/** The number's bars (from 1) where a dot was put back by guess. */
export function guessedDots(number: Pick<ReadNumber, 'bars'>, marks: { readonly guessedDots?: readonly number[] }): number[] {
  return (marks.guessedDots ?? []).filter((b) => b >= number.bars[0] && b <= number.bars[1]).map((b) => b - number.bars[0] + 1);
}

/** The bars longer than their meter allows: a sign the reader misread a rhythm (a run made triplets by mistake). */
export function overlongBars(chart: Chart): number {
  return chart.bars.filter((bar) => {
    const meter = [...chart.meterMap].reverse().find((m) => m.tick <= bar.startTick) ?? chart.meterMap[0]!;
    return bar.endTick - bar.startTick > ticksPerBar(meter);
  }).length;
}

/**
 * The bars where a hand that plays in the number has a stretch with no note and no rest of its own: a note or rest the
 * reader lost (Audiveris drops a whole note under another voice's rest, a dot, a closing rest: Beyer Op. 101 Nos 21, 26).
 * A lost rest and a lost dot look alike here, so both hold the number. A last bar both hands leave short by the opening
 * pick-up's length is the pick-up's other half, as printed, and so is such a bar that ends a section (`sectionEnds`).
 */
export function bareBars(chart: Chart, sectionEnds: readonly number[] = []): { bar: number; hand: string; ticks: number }[] {
  const tracks = chart.tracks.filter((t) => chart.notes.some((n) => n.track === t.id));
  const found: { bar: number; hand: string; ticks: number }[] = [];
  for (const bar of chart.bars) {
    for (const track of tracks) {
      const spans = [...chart.notes, ...(chart.rests ?? [])]
        .filter((x) => x.track === track.id)
        .map((x) => [Math.max(x.tick, bar.startTick), Math.min(x.tick + x.dur, bar.endTick)] as const)
        .filter(([from, to]) => to > from)
        .sort((a, b) => a[0] - b[0]);
      let reached = bar.startTick;
      let ticks = 0;
      for (const [from, to] of spans) {
        if (from > reached) ticks += from - reached;
        reached = Math.max(reached, to);
      }
      ticks += Math.max(0, bar.endTick - reached);
      if (ticks > 0) found.push({ bar: bar.index + 1, hand: track.hand ?? track.id, ticks });
    }
  }
  const first = chart.bars[0];
  const last = chart.bars.at(-1);
  if (!first || !last || chart.bars.length < 2) return found;
  // the closing bar lacks exactly what the opening pick-up holds (Beyer Op. 101 No. 58: a one-beat pick-up in 4/4, the
  // last bar three beats); the pick-up is a first bar shorter than its own meter's bar, the last bar a whole one
  const barOf = (tick: number) => ticksPerBar([...chart.meterMap].reverse().find((m) => m.tick <= tick) ?? chart.meterMap[0]!);
  const firstLength = first.endTick - first.startTick;
  const pickUp = firstLength < barOf(first.startTick) && last.endTick - last.startTick === barOf(last.startTick) ? firstLength : 0;
  // the same half closes a section ended by a repeat sign or double bar, the next starting with the pick-up again (Beyer
  // Op. 101 No. 67 bar 9) (sectionEnds: bar indexes, from 0, whose end line closes a section)
  const halves = [last.index, ...sectionEnds.filter((b) => b > 0 && b < last.index)].filter((b) => {
    const short = found.filter((f) => f.bar === b + 1);
    return pickUp > 0 && short.length === tracks.length && short.every((f) => f.ticks === pickUp);
  });
  return found.filter((f) => !halves.includes(f.bar - 1));
}

/**
 * The bars (from 1) where at least half the right hand's notes sound on the same key at the same time in the left hand,
 * in a stretch of two bars or more: one keyboard cannot be played so, and it is the trace of an 8va line the reader
 * wrote nothing for (Beyer Op. 101 Nos 86 and 87, the pupil's part of a duet, both hands an octave apart, read on the
 * same keys, ft_Y_04.AC63). Measured on the 339 corpus pieces: not one bar does it. A bar is named where a stretch starts.
 */
export function sameKeys(chart: Chart): number[] {
  const handOf = new Map(chart.tracks.map((t) => [t.id, t.hand]));
  const at = (n: Chart['notes'][number]) => `${n.tick}:${n.midi}`;
  const left = new Set(chart.notes.filter((n) => handOf.get(n.track) === 'LH').map(at));
  const doubled = chart.bars.map((bar) => {
    const right = chart.notes.filter((n) => handOf.get(n.track) === 'RH' && n.tick >= bar.startTick && n.tick < bar.endTick);
    return right.length > 0 && right.filter((n) => left.has(at(n))).length * 2 >= right.length;
  });
  return doubled.flatMap((d, i) => (d && !doubled[i - 1] && doubled[i + 1] ? [i + 1] : []));
}

/**
 * The bars (from 1) where the left hand's middle note comes to lie above the right hand's: a clef change the reader lost
 * (Beyer Op. 101 No. 54, where the left hand's bass clef is lost and it comes out 21 semitones high, over the right hand;
 * No. 84, where the return to the bass clef is lost after bars in the treble, so the hand rises less than a twelfth
 * from the bar before but still lands over the right hand). Measured on the 339 corpus pieces: only two real hand
 * crossings (Czerny Op. 599 No. 86, Lemoine Op. 37 No. 44) look the same, and a number held for one is checked by a
 * person. A bar is named where a crossing starts.
 */
export function crossedHands(chart: Chart): number[] {
  const handOf = new Map(chart.tracks.map((t) => [t.id, t.hand]));
  const middle = (bar: Chart['bars'][number], hand: string): number | undefined => {
    const keys = chart.notes.filter((n) => handOf.get(n.track) === hand && n.tick >= bar.startTick && n.tick < bar.endTick).map((n) => n.midi).sort((a, b) => a - b);
    return keys[Math.floor(keys.length / 2)];
  };
  const found: number[] = [];
  let crossed = false;
  for (const bar of chart.bars) {
    const rh = middle(bar, 'RH');
    const lh = middle(bar, 'LH');
    if (rh === undefined || lh === undefined) continue;
    if (lh > rh && !crossed) found.push(bar.index + 1);
    crossed = lh > rh;
  }
  return found;
}

/**
 * Of two readings of one number, the one with triplets read throughout (`withTuplets`) is kept unless it has more bars
 * longer than their meter than the plain one: Audiveris's implicit triplets mend a run marked only in its first bar
 * (Czerny Op. 599 No. 31) but now and then make a plain run in 6/8 a triplet (No. 23). Readings with different bar
 * counts are named in `disagree`, and the number is held back.
 */
export function pickReading(withTuplets: ReadNumber, plain: ReadNumber | undefined): { reading: ReadNumber; plain: boolean; disagree?: string } {
  // the two readings disagree on how many bars the number has: one lost or made a bar (Audiveris's plain reading of
  // No. 62 drops a measure), and which is right cannot be told without the print, so the number is held
  const counts = plain && plain.chart.bars.length !== withTuplets.chart.bars.length ? { disagree: `the two readings have ${withTuplets.chart.bars.length} and ${plain.chart.bars.length} bars` } : {};
  if (plain && overlongBars(withTuplets.chart) > overlongBars(plain.chart)) return { reading: plain, plain: true, ...counts };
  return { reading: withTuplets, plain: false, ...counts };
}

/**
 * Why a number read by machine is held back from the corpus, or undefined to write it: a bar longer than its meter
 * (a rhythm misread) or notation the game refuses or cannot build. The reading stays in the chunk's work folder and
 * the report; an earlier machine reading of the number is taken out, so the corpus never keeps a reading the latest
 * pass found wrong. Notation only changed by the round trip is written (the chart is what is kept). `lost` counts
 * the places in the number where the printed measure numbers skip: the reader lost a measure, and both readings may agree.
 */
export function heldFor(chart: Chart, notation: string, lost = 0, octaves: readonly number[] = [], keys: readonly number[] = [], sectionEnds: readonly number[] = [], dots: readonly number[] = []): string | undefined {
  if (lost > 0) return `the reader lost ${lost === 1 ? 'a measure' : `measures at ${lost} places`} (its measure numbers skip, a system's measures fall short of its width, or a courtesy key became a bar)`;
  // a piano part's two staves read as one-staff parts: which notes are which hand is unknown, and the checks below that
  // look at the hands see nothing (Beyer Op. 101 No. 86 read again in the cloud: two treble parts); a lone one-staff
  // part is one hand's piece (ft_Y_04.AC65)
  const played = chart.tracks.filter((t) => chart.notes.some((n) => n.track === t.id));
  if (played.length > 1 && played.some((t) => t.id !== 'rh' && t.id !== 'lh')) return 'the staves were read as separate parts, not as one piano part: the hands cannot be told';
  // the reader writes an 8va sign but not how far its line reaches, so the notes after it are an octave off in part
  if (octaves.length > 0) return `an 8va sign at bar ${octaves.join(', ')}: how far it reaches is not read`;
  // a key signature the print does not have changes every note of its letter from there on (Beyer Op. 101 No. 56)
  if (keys.length > 0) return `a key signature at bar ${keys.join(', ')} with no double bar before it, or on one staff only: a key the print does not show`;
  // both hands on the same keys at once: an 8va line the reader wrote nothing for (Beyer Op. 101 Nos 86 and 87)
  const same = sameKeys(chart);
  if (same.length > 0) return `the hands play the same keys at once from bar ${same.join(', ')}: an 8va line the reader lost`;
  // a lost clef moves a hand past the other, and every other check passes it (Beyer Op. 101 Nos 54 and 84)
  const clefs = crossedHands(chart);
  if (clefs.length > 0) return `the left hand lies over the right at bar ${clefs.join(', ')}: a clef change the reader lost`;
  const long = overlongBars(chart);
  if (long > 0) return `${long} bar${long === 1 ? '' : 's'} longer than the meter`;
  const bare = new Set(bareBars(chart, sectionEnds).map((b) => b.bar)).size;
  if (bare > 0) return `${bare} bar${bare === 1 ? '' : 's'} where a hand has no note or rest for a while (the reader lost one)`;
  // a dot the reader lost and a rest it lost look the same from the notes' places (ft_Y_04.AC68)
  if (dots.length > 0) return `a dot put back by guess at bar ${dots.join(', ')}: a rest may have been lost there instead`;
  if (notation.startsWith('refused') || notation === 'not compiled' || notation === 'not parsed') return `notation ${notation}`;
  return undefined;
}
