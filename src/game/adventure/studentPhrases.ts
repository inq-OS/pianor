/** The student's phrase book as a screen opens it, in a place on Keri or in the room (ft_1_22.AC13, AC18, AC20). */
import type Phaser from 'phaser';
import { sliceChart, type Chart } from '../../core/chart';
import type { DayString, PieceId } from '../../core/contracts';
import { cleanPlayDays } from '../../core/curriculum/fromLog';
import { dayString } from '../../io/teacher/teacherDesk';
import { phraseBook } from '../../core/exchange/phraseBook';
import { pairBarPlays, turnCharts } from '../../core/exchange/exchangePlay';
import { studentBook, type StudentBook } from '../../core/exchange/studentBook';
import type { WorldState } from '../../core/island/worldState';
import type { Rect } from '../../core/layout/rect';
import type { PracticeLog } from '../../core/progression/practiceLog';
import { pieceTitle } from '../../core/text/pieceTitle';
import { contextOf } from '../context';
import { startScene } from '../scenes';
import type { PlaceReturn } from '../songReturn';
import type { RgbaArt } from '../ui/pixel/PixelObjects';
import { actorFace } from './actorFace';
import { actorOf } from './scenesData';
import type { ExchangeStaff } from './exchangeView';
import { rectStaff } from './pageStaves';
import { PhraseBookView, type BookPairEntry, type BookTuneEntry } from './phraseBookView';

/** How much of a taught tune the book shows: enough to know it by. AX-3 provisional. */
const TUNE_START_BARS = 2;

/** A piece's chart as the book counts its bars: a whole song with every written part, also one switched off for playing (ft_1_36 rule 15). */
const chartOf = (scene: Phaser.Scene) => (id: PieceId): Chart | undefined => {
  const { pieces, songs } = contextOf(scene);
  return songs.everyPartChart(id) ?? pieces.find(id)?.chart;
};

/** The last book read, by what it was read from: a screen asks at every drawing, and the whole practice log goes into it. */
let last: { readonly from: readonly unknown[]; readonly book: StudentBook } | null = null;

/**
 * The student's pairs (ft_1_22.AC11): the sure pairs of their learned pieces, of the pieces taught them and of pairs met
 * in exchanges, each with its chart, and the book's states of them.
 */
export function studentPairs(scene: Phaser.Scene, world: WorldState | null): StudentBook {
  const { profiles, pieces } = contextOf(scene), { profile } = profiles;
  // each of these is a new object once it changes
  const from = [profile.id, profile.learning, profile.practice, world, pieces];
  if (last?.from.every((one, i) => one === from[i])) return last.book;
  const book = studentBook({ learning: profile.learning ?? {}, practice: profile.practice, world, chartOf: chartOf(scene), dayOf: (iso) => dayString(new Date(iso)) });
  last = { from, book };
  return book;
}

/** The days a piece was played whole with no wrong key, read from `practice`. */
export function cleanDaysOf(scene: Phaser.Scene, practice: PracticeLog): (piece: PieceId) => DayString[] {
  const chart = chartOf(scene);
  return (piece) => cleanPlayDays(practice, piece, chart(piece)?.bars.length ?? 0, (iso) => dayString(new Date(iso)));
}

/** The phrase book's pairs (ft_1_22.AC13), each with its charts and its piece's title. */
function bookPairs(scene: Phaser.Scene, world: WorldState | null): BookPairEntry[] {
  const { pairs, book } = studentPairs(scene, world);
  const byId = new Map(pairs.map((p) => [p.pair.id, p]));
  return book.flatMap((b) => {
    const found = byId.get(b.pair);
    if (!found) return [];
    return [{ pair: b.pair, piece: found.pair.piece, title: pieceTitle(found.chart), state: b.state, kind: found.pair.kind, turn: turnCharts(found.chart, found.pair) }];
  });
}

const faceOf = (character: string) => (side: number): RgbaArt | null => {
  const actor = actorOf(character);
  return actor ? actorFace(actor, side) : null;
};

/** Who has a taught tune from the student too, and who still waits for it (ft_1_95.AC6). */
const friendsOf = (world: WorldState, from: string, piece: PieceId): BookTuneEntry['friends'] => (world.carried ?? [])
  .filter((c) => c.from === from && c.piece === piece).map((c) => ({ id: c.to, waits: c.heardAt === undefined, face: faceOf(c.to) }));

/** The tunes the characters taught the student (ft_1_22.AC18), by character, heard until played clean on a later day. */
function bookTunes(scene: Phaser.Scene, world: WorldState | null): BookTuneEntry[] {
  const { profiles } = contextOf(scene), charts = chartOf(scene);
  if (!world) return [];
  return phraseBook(world, cleanDaysOf(scene, profiles.profile.practice)).flatMap(({ character, piece, state }) => {
    const chart = charts(piece);
    if (!chart) return [];
    const start = sliceChart(chart, 0, Math.min(TUNE_START_BARS, chart.bars.length) - 1);
    return [{ id: `${character}:${piece}`, piece, title: pieceTitle(chart), state, start, face: faceOf(character), friends: friendsOf(world, character, piece) }];
  });
}

/** Whether the student's phrase book has anything in it: then it lies in the backpack. */
export function hasPhrases(scene: Phaser.Scene, world: WorldState | null): boolean {
  const { pieces } = contextOf(scene);
  return Object.values(world?.met ?? {}).some(({ taught }) => taught.some((piece) => pieces.find(piece))) || studentPairs(scene, world).book.length > 0;
}

/** The phrase book over a screen: the taught tunes, then the pairs by piece, heard and mine apart. */
export function phraseBookOver(scene: Phaser.Scene, layer: Phaser.GameObjects.Container, given: {
  readonly world: WorldState | null;
  /** The pages it opens at. */
  readonly at: number;
  readonly area: Rect;
  /** The big staff a pair is played on. */
  readonly big: (chart: Chart) => ExchangeStaff;
  readonly place: { readonly area: { readonly w: number; readonly h: number } };
  readonly door?: Rect;
  /** The screen it lies over, where Back from a tune at the piano leads. */
  readonly from: PlaceReturn['place'] | undefined;
  readonly ended: () => void;
}): PhraseBookView {
  const context = contextOf(scene), { profiles } = context, player = profiles.profile.id, { from, ended } = given;
  return new PhraseBookView(scene, layer, {
    entries: bookPairs(scene, given.world), tunes: bookTunes(scene, given.world), at: given.at, area: given.area,
    staff: (chart, rect, perLine) => (rect ? rectStaff(scene, chart, rect, perLine) : given.big(chart)),
    devices: { keyboard: context.keyboard, naming: profiles.noteNaming },
    place: given.place, ...(given.door ? { door: given.door } : {}),
  }, {
    // a pair played is practice of its piece's bars, its notes right first try XP by the lesson rule (AX-3 provisional)
    played: (events, turn, firstTry) => {
      if (profiles.profile.id !== player) return;
      void profiles.recordBarPlays(pairBarPlays(events, turn, new Date().toISOString()));
      if (firstTry > 0) void profiles.addTrainerXp('repertoire', firstTry);
    },
    // the piano on the tune, a piece like any other; Back leads here again, to the same pages
    tune: (piece, book) => { if (from) startScene(scene, 'practice', { chartId: piece, fromSong: { place: from, book } }); },
    ended,
  });
}
