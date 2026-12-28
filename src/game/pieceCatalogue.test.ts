import { describe, expect, it, vi } from 'vitest';
import { chartWith } from '../../tests/helpers/charts';
import type { PieceMeta } from '../core/chart';
import { difficultyOf } from '../core/difficulty';
import { layoutStaff } from '../core/layout/staff';
import { bundledPieceSources } from './content';
import { PieceCatalogue, type PieceCatalogueSources, type PieceFile } from './pieceCatalogue';
import type { Piece } from './pieceList';

vi.mock('../core/layout/staff', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../core/layout/staff')>();
  return { ...actual, layoutStaff: vi.fn(actual.layoutStaff) };
});

const tune = (id: string) => ({ ...chartWith([{ tick: 0, dur: 1920, midi: 60 }]), id, title: id });
const file = (id: string, status: 'draft' | 'approved'): PieceFile =>
  ({ meta: { id, status, level: 1, source: 'test' } as PieceMeta, chart: tune(id) });
const own = (id: string): Piece => ({ chart: tune(id), status: 'draft', level: 1, unlockLevel: 1, source: 'own', own: true });

const catalogue = (over: Partial<PieceCatalogueSources> = {}) => new PieceCatalogue({
  files: [file('approved-tune', 'approved'), file('draft-tune', 'draft')],
  omittedIds: [],
  devCharts: [tune('dev-sample')],
  ownPieces: () => [],
  showDrafts: true,
  ...over,
});

const ids = (pieces: readonly Piece[]) => pieces.map((p) => p.chart.id).sort();

describe('PieceCatalogue', () => {
  it('ft_0_11.AC5 lays out no bundled piece whose build said whether the staff draws it, and leaves out one it cannot draw', () => {
    vi.mocked(layoutStaff).mockClear();
    const built = catalogue({ files: [{ ...file('drawn', 'approved'), drawn: true }, { ...file('not-drawn', 'approved'), drawn: false }], devCharts: [], showDrafts: false });
    expect(ids(built.list())).toEqual(['drawn']);
    expect(layoutStaff).not.toHaveBeenCalled();
    // a file with no answer, and the student's own piece, are still asked here
    expect(ids(catalogue({ files: [file('unasked', 'approved')], devCharts: [], ownPieces: () => [{ ...own('mine'), status: 'approved' }] }).list())).toEqual(['mine', 'unasked']);
    expect(layoutStaff).toHaveBeenCalledTimes(2);
  });

  it('offers drafts and the dev samples only when built to show drafts', () => {
    expect(ids(catalogue().list())).toEqual(['approved-tune', 'dev-sample', 'draft-tune']);
    const production = catalogue({ showDrafts: false });
    expect(ids(production.list())).toEqual(['approved-tune']);
    expect(production.find('draft-tune')).toBeUndefined();
    expect(production.find('approved-tune')?.chart.id).toBe('approved-tune');
  });

  it('ft_0_11.AC4 lists the drafts for the Drafts bookmark, finds one to play, and offers a draft approved on this device to every player', () => {
    let approved = new Set<string>();
    const production = catalogue({ showDrafts: false, approved: () => approved });
    expect(ids(production.drafts())).toEqual(['draft-tune']);
    expect(production.find('draft-tune')).toBeUndefined();
    expect(production.draft('draft-tune')?.chart.id).toBe('draft-tune');
    approved = new Set(['draft-tune']);
    production.refresh();
    expect(ids(production.list())).toEqual(['approved-tune', 'draft-tune']);
    expect(production.find('draft-tune')?.status).toBe('approved');
    expect(production.drafts()).toEqual([]);
  });

  it('ft_1_36.AC6 a whole song found by its chart id has the difficulty of its notes, and one with no note yet has none', () => {
    const song = { ...own('song:morning'), own: false }, blank = { ...song, chart: { ...tune('song:blank'), notes: [] } };
    const built = catalogue({ songPiece: (id) => [song, blank].find((p) => p.chart.id === id) });
    expect(built.find('song:morning')?.difficulty).toBe(difficultyOf(song.chart).points);
    expect(built.find('song:blank')?.difficulty).toBeUndefined();
    expect(ids(built.list())).not.toContain('song:morning');
  });

  it('ft_1_83 finds a part of a band tune by its id and leaves it out of every list to pick from', () => {
    const part = (id: string, status: 'draft' | 'approved'): PieceFile => ({ ...file(id, status), meta: { ...file(id, status).meta, generator: { kind: 'band' } } });
    const built = catalogue({ files: [file('approved-tune', 'approved'), part('shanty-bass', 'approved'), part('shanty-chords', 'draft')], showDrafts: false });
    expect(built.find('shanty-bass')?.chart.id).toBe('shanty-bass');
    expect(built.find('shanty-chords')).toBeUndefined();
    expect(ids(built.list())).toEqual(['approved-tune']);
    expect(built.drafts()).toEqual([]);
    expect(built.handWrittenCharts().map((c) => c.id)).toEqual(['approved-tune', 'shanty-bass', 'shanty-chords']);
    expect(built.bundledIds()).toContain('shanty-bass');
  });

  it('still reserves the ids of the pieces the build left out, and those of the dev samples', () => {
    const production = catalogue({ files: [file('approved-tune', 'approved')], omittedIds: ['draft-tune'], devCharts: [] });
    expect(production.bundledIds().sort()).toEqual(['approved-tune', 'draft-tune']);
    expect(catalogue().bundledIds().sort()).toEqual(['approved-tune', 'dev-sample', 'draft-tune']);
  });

  it('parses the dev samples once and skips one that does not parse', () => {
    const pieces = catalogue({ devCharts: [tune('dev-sample'), { not: 'a chart' }] });
    expect(pieces.devSamples().map((c) => c.id)).toEqual(['dev-sample']);
    expect(pieces.devSamples()).toBe(pieces.devSamples());
  });

  it('lays out each piece once: a second call, and find, reuse the list', () => {
    const pieces = new PieceCatalogue({ ...bundledPieceSources(), ownPieces: () => [], showDrafts: true });
    const spy = vi.mocked(layoutStaff);
    const first = pieces.list();
    expect(first.length).toBeGreaterThan(0);
    spy.mockClear();
    const second = pieces.list();
    expect(second.map((p) => p.chart.id)).toEqual(first.map((p) => p.chart.id));
    expect(second).not.toBe(first); // a caller may sort or filter its copy
    expect(pieces.find(first[0]!.chart.id)?.chart).toBe(first[0]!.chart);
    expect(spy).not.toHaveBeenCalled();
  });

  it('core_08.AC41 an own piece has the points of its notes, on the scale of every other piece; one with no note yet has none', () => {
    const empty: Piece = { ...own('empty'), chart: { ...tune('empty'), notes: [] } };
    const pieces = catalogue({ ownPieces: () => [own('mine'), empty] });
    expect(pieces.find('mine')?.difficulty).toBe(difficultyOf(tune('mine')).points);
    expect(pieces.find('empty')?.difficulty).toBeUndefined();
  });

  it('a change to the own pieces builds the list again, laying out only the new piece', () => {
    let mine: Piece[] = [];
    const pieces = catalogue({ ownPieces: () => [...mine] }); // like OwnPieces.pieces(): a new array each call, the same charts
    pieces.list();
    const spy = vi.mocked(layoutStaff);
    spy.mockClear();
    mine = [own('my-own-tune')];
    expect(ids(pieces.list())).toContain('my-own-tune');
    expect(spy).toHaveBeenCalledTimes(1);
    spy.mockClear();
    pieces.list(); // same own pieces in a new array: nothing laid out again
    expect(spy).not.toHaveBeenCalled();
    mine = [];
    expect(ids(pieces.list())).not.toContain('my-own-tune');
  });

  it('ft_1_59.AC9 finds the numbers of an old teaching book without listing them, each once on its book\'s page', () => {
    const number = (id: string, n: number, part?: number, book = 'old-book'): PieceFile => {
      const made = file(id, 'approved');
      return { ...made, meta: { ...made.meta, generator: { name: 'book', params: { book, number: n, ...(part === undefined ? {} : { part }) } } } as unknown as PieceMeta };
    };
    const built = catalogue({ files: [number('approved-tune', 1, 1, 'a-third-book'), number('book-2b', 2, 2), number('book-2a', 2, 1)], numbers: [number('book-3', 3), number('book-1', 1)], devCharts: [], showDrafts: false });
    expect(ids(built.list())).toEqual(['approved-tune', 'book-2a', 'book-2b']);
    // no screen has a page for them yet, so nobody is offered one
    expect(built.numbers()).toEqual([]);
    expect(built.all().map((p) => p.chart.id).sort()).toEqual(['approved-tune', 'book-2a', 'book-2b']);
    expect(built.shelvedAt('book-3')).toBeUndefined();
    expect(built.find('book-3')?.chart.id).toBe('book-3');
    expect([...built.bookNumbers('old-book')].map(([n, parts]) => [n, ids(parts)])).toEqual([[1, ['book-1']], [2, ['book-2a', 'book-2b']], [3, ['book-3']]]);
    expect(built.bookNumbers('another-book').size).toBe(0);
    expect(built.bundledIds()).toContain('book-1');
  });

  it('ft_1_59.AC13 a study leaves the list for its book on the shelf, a waltz out of the same book stays, and the book off the shelf brings its studies back', () => {
    const from = (id: string, n: number, styles: string[]): PieceFile => {
      const made = file(id, 'approved');
      return { ...made, meta: { ...made.meta, styles, generator: { params: { book: 'old-book', number: n } } } as unknown as PieceMeta };
    };
    const files = [from('waltz', 9, ['classical']), from('study-2', 2, ['exercise']), from('tuneful-study', 1, ['exercise', 'classical'])];
    const shelved = catalogue({ files, numbers: [from('number-3', 3, ['exercise'])], shelf: ['old-book'], devCharts: [], showDrafts: false });
    expect(ids(shelved.list())).toEqual(['waltz']);
    expect(shelved.numbers().map((p) => p.chart.id)).toEqual(['tuneful-study', 'study-2', 'number-3']);
    expect(shelved.all().map((p) => p.chart.id)).toEqual(['waltz', 'tuneful-study', 'study-2', 'number-3']);
    expect(shelved.shelvedAt('study-2')).toMatchObject({ book: 'old-book', number: 2 });
    expect(shelved.shelvedAt('waltz')).toBeUndefined();
    expect([...shelved.bookNumbers('old-book').keys()]).toEqual([1, 2, 3, 9]);
    expect(shelved.find('study-2')?.chart.id).toBe('study-2');
    expect(ids(catalogue({ files, devCharts: [], showDrafts: false }).list())).toEqual(['study-2', 'tuneful-study', 'waltz']);
  });
});

describe("the tunes of the student's band (ft_1_83)", () => {
  it('ft_1_83.AC5 every tune with all its parts is there whatever the level, the easiest first, none told apart by its parts', () => {
    const pieces = new PieceCatalogue({ ...bundledPieceSources(), ownPieces: () => [], showDrafts: false });
    const tunes = pieces.bandTunes(), levels = tunes.map((id) => pieces.find(`${id}-tune`)!.level);
    expect(tunes.length).toBeGreaterThanOrEqual(12);
    expect(new Set(tunes).size).toBe(tunes.length);
    expect(levels).toEqual([...levels].sort((a, b) => a - b));
    expect(tunes.some((id) => id.endsWith('-full'))).toBe(false);
  });
});
