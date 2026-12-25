// Covers ft_1_59.AC5, ft_1_59.AC6, ft_0_11.AC2, ft_1_02c.AC1, ft_1_12.AC10.
import { describe, expect, it } from 'vitest';
import { chartWith } from '../../tests/helpers/charts';
import type { Chart } from '../core/chart';
import { composersOf, groupsOf, isStudy, offeredPieces, piecesByComposer, piecesByStyle, stylesIn, surnameOf, piecesUnderBookmark, piecesThatAreOn, tunePieces, type Piece } from './pieceList';

const chart = (id: string, title = id): Chart => ({ ...chartWith([{ tick: 0, dur: 1920, midi: 60 }]), id, title });

const piece = (id: string, over: Partial<Piece> = {}): Piece => ({
  chart: chart(id), status: 'approved', level: 1, unlockLevel: 1, source: 'original', ...over,
});

/** Three play tracks: the grand staff cannot draw it, so the menu must not offer it. */
const undrawable = (): Chart => ({
  ...chartWith(
    [{ tick: 0, dur: 1920, midi: 60 }, { tick: 0, dur: 1920, midi: 48, track: 'lh' }, { tick: 0, dur: 1920, midi: 64, track: 'x' }],
    { tracks: [{ id: 'rh', role: 'play', hand: 'RH', clef: 'treble' }, { id: 'lh', role: 'play', hand: 'LH', clef: 'bass' }, { id: 'x', role: 'play', hand: null, clef: 'treble' }] },
  ),
  id: 'too-many-hands',
});

describe('offeredPieces', () => {
  const approved = piece('approved-one');
  const draft = piece('draft-one', { status: 'draft' });

  it('shows a student only approved pieces: drafts are hidden unless drafts are switched on (the dev server)', () => {
    expect(offeredPieces([approved, draft], false).map((p) => p.chart.id)).toEqual(['approved-one']);
    expect(offeredPieces([approved, draft], true).map((p) => p.chart.id).sort()).toEqual(['approved-one', 'draft-one']);
  });

  it('shows nothing when there are only drafts, rather than a draft by mistake', () => {
    expect(offeredPieces([draft, piece('another', { status: 'draft' })], false)).toEqual([]);
  });

  it('never offers a piece the staff cannot draw, drafts on or off', () => {
    const hidden = piece('too-many-hands', { chart: undrawable() });
    expect(offeredPieces([approved, hidden], false).map((p) => p.chart.id)).toEqual(['approved-one']);
    expect(offeredPieces([approved, hidden], true).map((p) => p.chart.id)).toEqual(['approved-one']);
  });

  it('offers a piece id once, the first one listed winning', () => {
    const first = piece('same', { source: 'compiled' });
    const second = piece('same', { source: 'dev sample' });
    expect(offeredPieces([first, second], true)).toEqual([first]);
  });

  it('orders easiest first: by the level that unlocks it, then its curriculum level, then its title', () => {
    const list = [
      piece('c', { chart: chart('c', 'Carrot'), unlockLevel: 2, level: 2 }),
      piece('b', { chart: chart('b', 'Banana'), unlockLevel: 1, level: 3 }),
      piece('a2', { chart: chart('a2', 'Apple'), unlockLevel: 1, level: 1 }),
      piece('a1', { chart: chart('a1', 'Almond'), unlockLevel: 1, level: 1 }),
    ];
    expect(offeredPieces(list, false).map((p) => p.chart.title)).toEqual(['Almond', 'Apple', 'Banana', 'Carrot']);
  });

  it('ft_1_59.AC5 lists the studies after the tunes at the same place, a book\'s numbers as they count', () => {
    const study = (id: string, unlockLevel: number) => piece(id, { chart: chart(id, id), unlockLevel, level: 6, styles: ['exercise'] });
    const list = [study('Beyer No. 10', 5), study('Beyer No. 2', 5), piece('Waltz', { unlockLevel: 5, level: 7 }), piece('Song', { unlockLevel: 6, level: 6 })];
    expect(offeredPieces(list, false).map((p) => p.chart.title)).toEqual(['Waltz', 'Beyer No. 2', 'Beyer No. 10', 'Song']);
  });

  it('does not change the list it is given', () => {
    const list = [draft, approved];
    offeredPieces(list, false);
    expect(list.map((p) => p.chart.id)).toEqual(['draft-one', 'approved-one']);
  });
});

describe('piecesThatAreOn', () => {
  const list = [piece('a'), piece('b'), piece('c', { own: true })];

  it('ft_1_02c.AC1: leaves out the pieces the player turned off, keeping the order of the rest', () => {
    expect(piecesThatAreOn(list, ['b']).map((p) => p.chart.id)).toEqual(['a', 'c']);
    expect(piecesThatAreOn(list, ['a', 'c']).map((p) => p.chart.id)).toEqual(['b']);
  });

  it('ft_1_02c.AC1: an own piece that is off is left out too, and turning every piece off leaves an empty list (the menu says so)', () => {
    expect(piecesThatAreOn(list, ['c']).map((p) => p.chart.id)).toEqual(['a', 'b']);
    expect(piecesThatAreOn(list, ['a', 'b', 'c'])).toEqual([]);
  });

  it('ft_1_02c.AC3: ignores ids that are not in the list, and with nothing turned off returns every piece', () => {
    expect(piecesThatAreOn(list, ['gone', 'also-gone'])).toEqual(list);
    expect(piecesThatAreOn(list, [])).toEqual(list);
  });

  it('does not change the list it is given', () => {
    const copy = [...list];
    piecesThatAreOn(list, ['a']);
    expect(list).toEqual(copy);
  });
});

describe('the piece book filter (ft_1_12.AC10)', () => {
  const mine = (id: string) => piece(id, { own: true });
  const curriculum = new Set(['taught', 'mine-taught']);
  const characters = new Map([['phrase', 'puuvaim']]);
  const pieces = [piece('plain'), mine('mine'), piece('taught'), piece('phrase'), mine('mine-taught')];
  const groups = (p: Piece) => groupsOf(p, curriculum, characters);

  it('ft_1_12.AC10 puts each piece in its groups: own, curriculum, character, or none', () => {
    expect(pieces.map((p) => groups(p))).toEqual([[], ['own'], ['curriculum'], ['character'], ['own', 'curriculum']]);
  });

  it('ft_1_12.AC10 a bookmark shows its group only (an own piece on the curriculum under both); All shows every piece', () => {
    const ids = (mark: Parameters<typeof piecesUnderBookmark>[2]) => piecesUnderBookmark(pieces, groups, mark).map((p) => p.chart.id);
    expect(ids('all')).toEqual(['plain', 'mine', 'taught', 'phrase', 'mine-taught']);
    expect(ids('own')).toEqual(['mine', 'mine-taught']);
    expect(ids('curriculum')).toEqual(['taught', 'mine-taught']);
    expect(ids('character')).toEqual(['phrase']);
  });
});

describe('the book filtered by composer (ft_1_12.AC15)', () => {
  const pieces = [
    piece('a', { composer: 'Carl Czerny' }),
    piece('b'),
    piece('c', { composer: 'J. S. Bach' }),
    piece('d', { composer: 'Carl Czerny' }),
    piece('e', { composer: 'Friedrich Burgmüller' }),
  ];

  it('ft_1_12.AC15 lists each composer once, by surname', () => {
    expect(composersOf(pieces)).toEqual(['J. S. Bach', 'Friedrich Burgmüller', 'Carl Czerny']);
  });

  it('ft_1_12.AC15 a namesake\'s number stays with the surname', () => {
    expect(['Johann Strauss II', 'J. S. Bach', 'Anonymous'].map(surnameOf)).toEqual(['Strauss II', 'Bach', 'Anonymous']);
  });

  it('ft_1_12.AC15 one composer is written one way in the bundled pieces, so the filter lists each once', () => {
    const files = Object.values(import.meta.glob<{ composer?: string }>('../../content/pieces/*/piece.meta.json', { eager: true, import: 'default' }));
    const names = [...new Set(files.flatMap((f) => f.composer ?? []))];
    const sameInitial = names.filter((a) => names.some((b) => a !== b && surnameOf(a) === surnameOf(b) && a[0] === b[0]));
    expect(sameInitial).toEqual([]);
  });

  it('ft_1_12.AC15 keeps only the chosen composer\'s pieces, in their order, and every piece with no composer chosen', () => {
    expect(piecesByComposer(pieces, 'Carl Czerny').map((p) => p.chart.id)).toEqual(['a', 'd']);
    expect(piecesByComposer(pieces, null).map((p) => p.chart.id)).toEqual(['a', 'b', 'c', 'd', 'e']);
  });
});

describe('the book filtered by style (core_05.AC6)', () => {
  const pieces = [piece('a', { styles: ['jazz'] }), piece('b'), piece('c', { styles: ['folk', 'exercise'] }), piece('d', { styles: ['folk'] })];

  it('core_05.AC6 offers the styles some piece has, in the closed list\'s order', () => {
    expect(stylesIn(pieces, ['folk', 'classical', 'jazz', 'exercise'])).toEqual(['folk', 'jazz', 'exercise']);
  });

  it('core_05.AC6 keeps every piece that has the style, one of several styles too, and every piece with no style chosen', () => {
    expect(piecesByStyle(pieces, 'folk').map((p) => p.chart.id)).toEqual(['c', 'd']);
    expect(piecesByStyle(pieces, 'exercise').map((p) => p.chart.id)).toEqual(['c']);
    expect(piecesByStyle(pieces, null).map((p) => p.chart.id)).toEqual(['a', 'b', 'c', 'd']);
  });
});

describe('studies', () => {
  const drill = piece('drill', { styles: ['exercise'] });
  const tuneful = piece('tuneful', { styles: ['exercise', 'folk'] });
  const song = piece('song', { styles: ['folk'] });
  const own = piece('own');

  it('ft_1_59.AC5 a piece with the exercise style is a study, whatever else it is', () => {
    expect([drill, tuneful, song, own].map(isStudy)).toEqual([true, true, false, false]);
  });

  it('ft_1_59.AC6 only a study with no other style holds no tune', () => {
    expect(tunePieces([drill, tuneful, song, own]).map((p) => p.chart.id)).toEqual(['tuneful', 'song', 'own']);
  });
});
