import type { Chart } from '../core/chart';
import { layoutStaff } from '../core/layout/staff';

/** A piece the game can offer. */
export interface Piece {
  chart: Chart;
  status: 'draft' | 'approved';
  /** Curriculum level (what notes it uses). */
  level: number;
  /** Where it stands in the list, before the curriculum level (`offeredPieces` sorts by it); it locks nothing. */
  unlockLevel: number;
  source: string;
  /** The composer's name from the meta file, written under the title in the book (ft_1_12.AC14). */
  composer?: string;
  /** Style ids from the meta file (the closed list of `content/pieces/styles.json`). */
  styles?: readonly string[];
  /** Free technique and provenance words from the meta file. */
  tags?: readonly string[];
  /** How hard, in points 0 to 100 (d157): confirmed in the meta file, else the score of its notes joined with outside grades (core_08 rule 26); absent for the dev samples and a piece with no note. */
  difficulty?: number;
  /** Written in the game's editor on this device. */
  own?: boolean;
}

/** The style of a drill or a study out of an old teaching book (`content/pieces/styles.json`). */
const EXERCISE = 'exercise';

/** True for a study: the piece book marks it, so nobody takes it for a song (ft_1_59.AC5). */
export const isStudy = (piece: Pick<Piece, 'styles'>): boolean => piece.styles?.includes(EXERCISE) === true;

/**
 * The pieces that hold a tune (ft_1_59.AC6): all but the studies whose only style is `exercise`. What needs a tune to end,
 * transpose, colour or ask for (the tune trainers, the colour row, a visitor's wish) draws from these.
 */
export function tunePieces<P extends Pick<Piece, 'styles'>>(pieces: readonly P[]): P[] {
  return pieces.filter((p) => !isStudy(p) || p.styles!.some((s) => s !== EXERCISE));
}

/** The book's own order: easiest first, at one place the tunes before the studies (ft_1_59.AC5), a book's numbers as they count (No. 2 before No. 10). */
export const byPlace = (a: Piece, b: Piece): number =>
  a.unlockLevel - b.unlockLevel || Number(isStudy(a)) - Number(isStudy(b))
  || a.level - b.level || a.chart.title.localeCompare(b.chart.title, undefined, { numeric: true });

/** The screen size the drawability check lays a chart out for (it only asks whether the layout throws). */
const REFERENCE_VIEWPORT = { width: 1280, height: 720 } as const;

/** Charts already checked: a chart is never changed in place, so its answer stays true. */
const drawableCache = new WeakMap<Chart, boolean>();

/** True when the staff renderer can show this chart (it throws on notation it does not draw yet). Laid out once per chart. */
export function drawable(chart: Chart): boolean {
  const known = drawableCache.get(chart);
  if (known !== undefined) return known;
  let ok: boolean;
  try {
    layoutStaff(chart, { viewport: REFERENCE_VIEWPORT });
    ok = true;
  } catch {
    ok = false;
  }
  drawableCache.set(chart, ok);
  return ok;
}

/**
 * The pieces the game offers, easiest first (`byPlace`). This is the approval gate: only approved pieces reach a student, and drafts
 * show only when `showDrafts` is on (the dev server). Charts the staff cannot draw are always left out, and a piece id
 * is offered once, the first one listed winning.
 */
export function offeredPieces(candidates: readonly Piece[], showDrafts: boolean): Piece[] {
  const seen = new Set<string>();
  return candidates
    .filter((p) => (showDrafts || p.status === 'approved') && drawable(p.chart))
    .filter((p) => !seen.has(p.chart.id) && !!seen.add(p.chart.id))
    .sort(byPlace);
}

/**
 * The pieces a player sees in the menu and can play in an exchange: `pieces` without the ones turned off (`hidden` holds their ids,
 * and ids of pieces that no longer exist are ignored). The list screen still shows every piece, so one can be turned on again.
 */
export function piecesThatAreOn(pieces: readonly Piece[], hidden: readonly string[]): Piece[] {
  return pieces.filter((p) => !hidden.includes(p.chart.id));
}

/** The groups of the piece book's filter: own pieces, the teacher's curriculum, the characters' phrases. */
export const PIECE_GROUPS = ['own', 'curriculum', 'character'] as const;
export type PieceGroup = (typeof PIECE_GROUPS)[number];

/** The groups a piece is in: own when written in the editor, curriculum when in `curriculum`, character when a character teaches it. */
export function groupsOf(piece: Piece, curriculum: ReadonlySet<string>, characterPieces: ReadonlyMap<string, string>): PieceGroup[] {
  const id = piece.chart.id;
  return PIECE_GROUPS.filter((g) => (g === 'own' ? piece.own === true : g === 'curriculum' ? curriculum.has(id) : characterPieces.has(id)));
}

/** A bookmark of the piece book (ft_1_12.AC10): every piece, or one group's; or the drafts, a superuser's alone (ft_0_11 rule 5). */
export type Bookmark = 'all' | PieceGroup | 'drafts';
export const BOOKMARKS: readonly Bookmark[] = ['all', ...PIECE_GROUPS];
/** The bookmarks a superuser sees: the drafts last, under the others. */
export const SUPERUSER_BOOKMARKS: readonly Bookmark[] = [...BOOKMARKS, 'drafts'];

/** The bookmarks of the piece book's left page: the drafts too, or not. */
export const bookmarksFor = (drafts: boolean): readonly Bookmark[] => (drafts ? SUPERUSER_BOOKMARKS : BOOKMARKS);

/** A composer's surname: the last word of the name, with the number of a namesake ("Strauss II"). */
export function surnameOf(name: string): string {
  return /\S+(?: [IVX]+)?$/.exec(name)?.[0] ?? name;
}

/** The composers of `pieces`, each once, by surname (`surnameOf`) and then by the whole name (ft_1_12.AC15). */
export function composersOf(pieces: readonly Piece[]): string[] {
  const names = [...new Set(pieces.flatMap((p) => (p.composer === undefined ? [] : [p.composer])))];
  return names.sort((a, b) => surnameOf(a).localeCompare(surnameOf(b)) || a.localeCompare(b));
}

/** The pieces of one composer, or every piece when `composer` is null (the book's composer filter, ft_1_12.AC15). */
export function piecesByComposer(pieces: readonly Piece[], composer: string | null): Piece[] {
  return composer === null ? [...pieces] : pieces.filter((p) => p.composer === composer);
}

/** The ids of `styles` (the closed list, in its order) that some piece of `pieces` has: the choices of the book's style filter (core_05.AC6). */
export function stylesIn(pieces: readonly Pick<Piece, 'styles'>[], styles: readonly string[]): string[] {
  return styles.filter((id) => pieces.some((p) => p.styles?.includes(id)));
}

/** The pieces of one style (a piece may have several), or every piece when `style` is null (core_05.AC6). */
export function piecesByStyle(pieces: readonly Piece[], style: string | null): Piece[] {
  return style === null ? [...pieces] : pieces.filter((p) => p.styles?.includes(style));
}

/** The pieces the book shows at a bookmark: every piece at `all`, else the pieces in that group (a piece may be in two). */
export function piecesUnderBookmark(pieces: readonly Piece[], groups: (piece: Piece) => readonly PieceGroup[], mark: Bookmark): Piece[] {
  return mark === 'all' || mark === 'drafts' ? [...pieces] : pieces.filter((p) => groups(p).includes(mark));
}
