import { playsTogether } from '../../core/concepts';
import type { Chart } from '../../core/chart';
import { lastPractised, suggestOn } from '../../core/learn/progress';
import { pieceLearned } from '../../core/learn/route';
import { pieceAfter, songLearning } from '../../core/song/learning';
import { songChartId } from '../../core/song/songChart';
import { SUGGEST_RULES, suggestable, suggestToday, workedOn, type OfferedPiece } from '../../core/suggest';
import { dayString } from '../../io/teacher/teacherDesk';
import type { GameContext } from '../context';
import { isStudy, piecesThatAreOn, type Piece } from '../pieceList';
import { demandOn, LEVELLED_IDS } from './demand';
import { bookStanding } from '../bookStanding';
import { ORIGINAL_BOOKS } from '../originalBooks';
import { gatesOf } from './pieceInHand';

const together = new WeakMap<Chart, boolean>();
/** Whether both hands play at once in a piece, found once as its demand is. */
function togetherIn(chart: Chart): boolean {
  const found = together.get(chart) ?? playsTogether(chart);
  together.set(chart, found);
  return found;
}
const offeredOf = (piece: Piece): OfferedPiece => ({ id: piece.chart.id, demand: demandOn(piece.chart), points: piece.difficulty ?? 0, study: isStudy(piece), together: togetherIn(piece.chart) });

type Context = Pick<GameContext, 'profiles' | 'pieces' | 'songs'>;

const allWon = (context: Pick<GameContext, 'profiles'>, chart: Chart) => gatesOf(context, chart).every((g) => g.state === 'won');

/** Whether the active player knows a piece: its notes are learned, or it was played whole nearly all right at the first key. */
export function knownTo({ profiles }: Pick<GameContext, 'profiles'>, chart: Chart): boolean {
  return pieceLearned(chart, profiles.learnProgressOf(chart.id), profiles.learnSettings) || (profiles.progress.pieces[chart.id]?.bestAccuracy ?? 0) >= SUGGEST_RULES.knownShare;
}

/** Whether a piece in hand leaves room for a suggestion: it is not being worked on, and the teacher left suggestions on. */
export function idle(context: Pick<GameContext, 'profiles'>, inHand: Chart, now: Date): boolean {
  const { profiles } = context;
  return suggestOn(profiles.learnSettings) && !workedOn({ since: profiles.inHandSince, lastDay: lastPractised(profiles.learnProgressOf(inHand.id)), won: allWon(context, inHand) }, dayString(now));
}

/** The part of a song that follows `inHand` once that part is won (ft_1_36 rule 15): the next one in song order with a stage to win; undefined for a piece of no song. */
function nextPart(context: Context, inHand: Chart | null, offered: readonly Piece[]): Piece | undefined {
  const song = inHand && allWon(context, inHand) ? context.songs.holding(inHand.id) : undefined;
  // a song turned off, and a part that is not offered on its own, are not suggested either
  if (!inHand || !song || !context.profiles.isPieceOn(songChartId(song.id))) return undefined;
  const won = (id: string) => {
    const chart = context.pieces.find(id)?.chart;
    return chart === undefined || allWon(context, chart);
  };
  const next = pieceAfter(songLearning(context.songs.resolved(song).rows, won, false), inHand.id, won);
  return offered.find((p) => p.chart.id === next);
}

/**
 * The piece suggested to the active player today (core_26), kept in their save so it stays the same all day; null when the
 * teacher switched the suggestion off or no piece is left. The caller has looked first whether a teacher's plan has a next
 * step, and whether the piece in hand is being worked on (`idle`).
 */
export function readSuggestion(context: Context, inHand: Chart | null, now: Date): Chart | null {
  const { profiles, pieces } = context;
  const today = dayString(now);
  if (!suggestOn(profiles.learnSettings)) return null;
  // of an old book on the shelf only its next number, so it is met in its order and crowds no tune out (ft_1_59 rule 11)
  const next = ORIGINAL_BOOKS.flatMap((book) => { const { held, next: n } = bookStanding(context, book); return n === null ? [] : held.get(n)?.chart.id ?? []; });
  const all = pieces.all(), open = [...pieces.list(), ...pieces.numbers().filter((p) => next.includes(p.chart.id))];
  const offered = piecesThatAreOn(open, profiles.hiddenPieces).filter((p) => p.status === 'approved' && suggestable(p)), isOffered = new Set(offered);
  // a phrase a character taught is no piece, and tells through the reading levels what it holds
  const beside = all.filter((p) => !isOffered.has(p) && !p.tags?.includes('phrase') && p.chart.notes.length > 0 && knownTo(context, p.chart)).map(offeredOf);
  const known = new Set(offered.map((p) => p.chart).filter((c) => knownTo(context, c)).map((c) => c.id));
  const won = new Set(offered.map((p) => p.chart).filter((c) => known.has(c.id) && allWon(context, c)).map((c) => c.id));
  const follows = nextPart(context, inHand, offered);
  const found = suggestToday({ offered: offered.map(offeredOf), levels: profiles.ladderLevels, levelled: LEVELLED_IDS, known, won, beside, inHand: inHand?.id, follows: follows && offeredOf(follows), log: profiles.suggestions, today });
  if (found === null) return null;
  // a save that fails costs only the record: the same piece is chosen again on the next visit
  void profiles.keepSuggestions(found.log);
  return pieces.find(found.shown.piece)?.chart ?? null;
}
