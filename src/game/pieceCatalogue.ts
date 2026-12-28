import { bookPlace, type BookPlace } from '../core/books/place';
import type { LessonTie } from '../core/books/lessonTies';
import { parseChart, type Chart, type PieceMeta } from '../core/chart';
import { difficultyOf } from '../core/difficulty';
import { GENERATOR_KINDS } from '../core/generate/generators';
import { PARTS, isBandPart, partPieceId } from '../core/band/tune';
import { isStudy, offeredPieces, setDrawable, type Piece } from './pieceList';

/** One compiled piece file as `virtual:pieces` gives it (`tools/vite-pieces.ts`). */
export interface PieceFile {
  meta: PieceMeta;
  chart: Chart;
  difficulty?: number;
  /** Whether the staff can draw the chart, asked once when the game is built; absent, the game asks itself. */
  drawn?: boolean;
  /** The lessons a number of an old book leads to (ft_1_59 rule 12). */
  lessons?: readonly LessonTie[];
}

/** What a catalogue is built from: everything the composition root knows about this page load, passed in once. */
export interface PieceCatalogueSources {
  /** The compiled pieces of this build, drafts too (they are offered only with `showDrafts`, or approved here). */
  files: readonly PieceFile[];
  /** The approved numbers of the old teaching books beside the pieces (ft_1_59 rule 7): found, and on their book's pages, never listed. */
  numbers?: readonly PieceFile[];
  /** The old books that stand open to the student: a study out of one is found there, and no more among the pieces (rule 11). Taking a book off brings its studies back. */
  shelf?: readonly string[];
  /** Ids of pieces this build left out: still taken, so a piece file cannot claim one. */
  omittedIds: readonly string[];
  /** The hand-written dev sample charts, unparsed; empty in a production build. */
  devCharts: readonly unknown[];
  /** The pieces written in the editor on this device, read on every call so a save, import or removal shows at once. */
  ownPieces: () => readonly Piece[];
  /** Offer drafts and the dev samples (the dev server). */
  showDrafts: boolean;
  /** The drafts approved on this device (ft_0_11 rule 5): offered as approved pieces. */
  approved?: () => ReadonlySet<string>;
  /** A whole song as a piece, by its chart id (`song:<id>`, ft_1_36): found, never listed. */
  songPiece?: (chartId: string) => Piece | undefined;
}

/** Scores already worked out: a chart is never changed in place. */
const ownPoints = new WeakMap<Chart, number>();

/** An own piece with the points of its notes (core_08 rule 26), so its stars stand on the scale of every other piece; one without a note has none. */
function scored(piece: Piece): Piece {
  if (piece.difficulty !== undefined || piece.chart.notes.length === 0) return piece;
  const points = ownPoints.get(piece.chart) ?? difficultyOf(piece.chart).points;
  ownPoints.set(piece.chart, points);
  return { ...piece, difficulty: points };
}

const samePieces = (a: readonly Piece[], b: readonly Piece[]): boolean =>
  a.length === b.length && a.every((p, i) => p.chart === b[i]!.chart && p.source === b[i]!.source);

/**
 * The pieces the game offers, built once by the composition root and handed to scenes in `GameContext`. The offered
 * list is built on first use and kept: the menu, the results screens and every profile save ask for it. Whether the
 * staff draws a bundled piece the build has said (`drawn`); only the student's own pieces are laid out here (and the dev server's samples). It is built again when the own pieces are not the ones it was built with.
 */
export class PieceCatalogue {
  private readonly sources: PieceCatalogueSources;
  private samples: Chart[] | null = null;
  private handWritten: Chart[] | null = null;
  private lessons: ReadonlyMap<string, readonly LessonTie[]> | null = null;
  private placed: ReadonlyMap<string, BookPlace> | null = null;
  private offered: { own: readonly Piece[]; list: Piece[]; byId: Map<string, Piece>; numbers: Piece[]; candidates: Piece[]; drafts?: Piece[] } | null = null;

  constructor(sources: PieceCatalogueSources) {
    this.sources = sources;
    for (const { chart, drawn } of [...sources.files, ...(sources.numbers ?? [])]) if (drawn !== undefined) setDrawable(chart, drawn);
  }

  /**
   * Pieces the game offers, easiest first (`offeredPieces` is the approval gate). Drafts and the dev samples show only
   * with `showDrafts`. Each call returns a new array of the same pieces, so a caller may sort or filter its copy.
   */
  list(): Piece[] {
    return [...this.build().list];
  }

  /** The offered piece with this id, if any; a part of a band's tune (ft_1_83), which the lists leave to the band; a song's chart id finds the whole song (ft_1_36 rule 7). */
  find(chartId: string): Piece | undefined {
    const piece = this.build().byId.get(chartId);
    if (piece) return piece;
    const song = this.sources.songPiece?.(chartId);
    // a whole song's difficulty is worked out from its notes, as an own piece's
    return song && scored(song);
  }

  /** The numbers of the old books on the shelf that are no pieces of the lists (ft_1_59 rules 7 and 11), each book's in its print's order. A number of another book has no page yet: only `find` knows it. */
  numbers(): Piece[] {
    return [...this.build().numbers];
  }

  /** Every piece that can be reached, the old books' numbers after the others: for what asks of any piece, and where any can be picked. */
  all(): Piece[] {
    return [...this.list(), ...this.numbers()];
  }

  /** The old book and the number a piece is found under and nowhere else; undefined for a piece of the lists. */
  shelvedAt(chartId: string): { book: string; number: number } | undefined {
    return this.build().numbers.some((p) => p.chart.id === chartId) ? this.places().get(chartId) : undefined;
  }

  /** The lessons a number of an old book leads to (ft_1_59 rule 12), the more telling first; none for any other piece. */
  lessonsOf(chartId: string): readonly LessonTie[] {
    this.lessons ??= new Map([...this.sources.files, ...(this.sources.numbers ?? [])].flatMap(({ meta, lessons }) => (lessons ? [[meta.id, lessons] as const] : [])));
    return this.lessons.get(chartId) ?? [];
  }

  /** Where the pieces and numbers out of the old books stand in them. */
  private places(): ReadonlyMap<string, BookPlace> {
    this.placed ??= new Map([...this.sources.files, ...(this.sources.numbers ?? [])].flatMap(({ meta }) => {
      const place = bookPlace(meta);
      return place ? [[meta.id, place] as const] : [];
    }));
    return this.placed;
  }

  /**
   * What the game has of the old teaching book `book` (ft_1_59), by number: the pieces out of it, wherever they are listed, and the
   * numbers beside them; a number in parts has them in their order.
   */
  bookNumbers(book: string): Map<number, Piece[]> {
    const { byId } = this.build(), found = new Map<number, { piece: Piece; part: number }[]>();
    for (const [id, place] of this.places()) {
      const piece = byId.get(id);
      if (piece && place.book === book) found.set(place.number, [...(found.get(place.number) ?? []), { piece, part: place.part }]);
    }
    return new Map([...found].sort(([a], [b]) => a - b).map(([number, parts]) => [number, parts.sort((a, b) => a.part - b.part).map(({ piece }) => piece)]));
  }

  /** The band's tunes whose four parts are all offered (ft_1_83), by id, the easiest tune part first. */
  bandTunes(): string[] {
    const { byId } = this.build(), end = '-tune';
    const tunes = this.sources.files.filter(({ meta }) => isBandPart(meta) && meta.id.endsWith(end)).map(({ meta }) => ({ id: meta.id.slice(0, -end.length), level: meta.level }));
    return tunes.filter(({ id }) => PARTS.every((part) => byId.has(partPieceId(id, part)))).sort((a, b) => a.level - b.level || a.id.localeCompare(b.id)).map(({ id }) => id);
  }

  /**
   * The drafts of this build not approved on this device, easiest first, whether or not drafts are offered: the book's
   * Drafts bookmark, shown to a superuser only (ft_0_11 rule 5). Charts the staff cannot draw are left out.
   */
  drafts(): Piece[] {
    return [...this.draftList()];
  }

  /** The drafts, laid out once per build and only when asked for (a player who is no superuser never pays for them). */
  private draftList(): Piece[] {
    const built = this.build();
    built.drafts ??= offeredPieces(built.candidates, true);
    return built.drafts;
  }

  /** A draft of this build by its chart id, offered or not: what a superuser plays from the Drafts bookmark (ft_0_11 rule 5). Never a student's: only `find` is the gate. */
  draft(chartId: string): Piece | undefined {
    return this.build().candidates.find((p) => p.chart.id === chartId);
  }

  /** Builds the lists again on next use: a draft was approved or sent back on this device. */
  refresh(): void {
    this.offered = null;
  }

  /** Ids of the pieces that come with the game (not the player's own), shipped or not: a piece file must not claim one. */
  bundledIds(): string[] {
    return [...this.sources.files.map(({ meta }) => meta.id), ...(this.sources.numbers ?? []).map(({ meta }) => meta.id), ...this.sources.omittedIds, ...this.devSamples().map((chart) => chart.id)];
  }

  /** The charts of the bundled pieces no generator made: what a passage of First sight must not repeat eight notes of (ft_1_49 rule 1). */
  handWrittenCharts(): Chart[] {
    this.handWritten ??= this.sources.files.filter(({ meta }) => !(GENERATOR_KINDS as readonly string[]).includes(meta.generator?.kind ?? '')).map(({ chart }) => chart);
    return this.handWritten;
  }

  /** The hand-written dev samples that parse, parsed once (empty in a production build). */
  devSamples(): Chart[] {
    this.samples ??= this.sources.devCharts.flatMap((raw) => {
      const parsed = parseChart(raw);
      return parsed.ok ? [parsed.chart] : [];
    });
    return this.samples;
  }

  /** The shelf's order of the books, then each book's numbers and the parts of one. */
  private inPrintOrder(a: string, b: string): number {
    const shelf = this.sources.shelf ?? [], at = this.places().get(a), other = this.places().get(b);
    if (!at || !other) return a.localeCompare(b);
    return shelf.indexOf(at.book) - shelf.indexOf(other.book) || at.book.localeCompare(other.book) || at.number - other.number || at.part - other.part;
  }

  private build(): { list: Piece[]; byId: Map<string, Piece>; numbers: Piece[]; candidates: Piece[]; drafts?: Piece[] } {
    const own = this.sources.ownPieces();
    if (this.offered && samePieces(this.offered.own, own)) return this.offered;
    const { files, showDrafts } = this.sources;
    const approvedHere = this.sources.approved?.() ?? new Set<string>();
    const parts = new Set(files.filter(({ meta }) => isBandPart(meta)).map(({ meta }) => meta.id)), numbers = this.sources.numbers ?? [], shelf = this.sources.shelf ?? [];
    // a study of a book on the shelf left the lists for its page; a piece out of it that is no study (a waltz) stands in both
    const shelved = shelf.length === 0 ? [] : files.filter(({ meta }) => isStudy(meta) && shelf.includes(this.places().get(meta.id)?.book ?? '')).map(({ meta }) => meta.id);
    const inBooks = new Set([...shelved, ...numbers.map(({ meta }) => meta.id)]), beside = new Set([...parts, ...inBooks]), isBeside = (p: Piece) => beside.has(p.chart.id);
    const compiled: Piece[] = [...files, ...numbers].map(({ meta, chart, difficulty }) => ({
      chart, status: approvedHere.has(meta.id) ? 'approved' : meta.status, level: meta.level, unlockLevel: meta.unlockLevel ?? meta.level, source: meta.source,
      styles: meta.styles, tags: meta.tags, ...(meta.composer === undefined ? {} : { composer: meta.composer }), ...(difficulty === undefined ? {} : { difficulty }),
    }));
    const samples: Piece[] = showDrafts
      ? this.devSamples().map((chart) => ({ chart, status: 'draft' as const, level: chart.level, unlockLevel: chart.level, source: 'dev sample' }))
      : [];
    const offered = offeredPieces([...compiled, ...samples, ...own.map(scored)], showDrafts), list = offered.filter((p) => !isBeside(p));
    this.offered = { own, list, byId: new Map(offered.map((p) => [p.chart.id, p])), numbers: offered.filter((p) => inBooks.has(p.chart.id) && shelf.includes(this.places().get(p.chart.id)?.book ?? '')).sort((a, b) => this.inPrintOrder(a.chart.id, b.chart.id)), candidates: compiled.filter((p) => p.status === 'draft' && !isBeside(p)) };
    return this.offered;
  }
}
