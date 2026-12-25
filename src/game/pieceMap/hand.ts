import type { Chart } from '../../core/chart';
import { pieceDues, weekPiece } from '../../core/exchange/picker';
import { pieceInHand, type InHandFrom } from '../../core/learn/pieceMap';
import { pieceLearned } from '../../core/learn/route';
import { nextRoad, type PlayerRoad } from '../../core/plans/playerRoad';
import { dayString } from '../../io/teacher/teacherDesk';
import type { GameContext } from '../context';
import { loadRoad } from '../road/roadData';
import { idle, readSuggestion } from './suggestion';

type Context = Pick<GameContext, 'profiles' | 'pieces' | 'songs' | 'teacher'>;

/** The piece in hand as the room and the map show it (ft_1_62 rule 1): its chart and where it came from. */
export interface HeldPiece {
  readonly chart: Chart;
  readonly from: InHandFrom;
}

/** What lies on the room's map: the piece in hand, and beside it the piece suggested to play next, null while there is none (core_26). */
export interface Hand {
  readonly held: HeldPiece | null;
  readonly next: Chart | null;
}

const weekOf = (roads: readonly PlayerRoad[], now: Date) => weekPiece({ due: pieceDues(dayString(now), roads), today: dayString(now) });

/** The piece a plan's next step asks for, when that step is a piece: a teacher's piece past its day too. */
function planPiece(roads: readonly PlayerRoad[]): string | undefined {
  const next = nextRoad(roads);
  const node = next?.road.nodes.find((n) => n.id === next.road.suggested);
  return node?.kind === 'piece' ? node.ref : undefined;
}

/** What the active player's map held when it was last read. */
const seen = new WeakMap<Context['profiles'], { readonly player: string; readonly hand: Hand }>();

/** The pieces the active player has before them and is still to learn, as their map showed them last, without reading it anew: the one in hand, then the one suggested; none before the first look. */
export function comingPieces(profiles: Context['profiles']): Chart[] {
  const last = seen.get(profiles);
  if (last?.player !== profiles.profile.id) return [];
  return [last.hand.held?.chart, last.hand.next].filter((c) => c != null).filter((c) => !pieceLearned(c, profiles.learnProgressOf(c.id), profiles.learnSettings));
}

/**
 * The piece in hand as the active player's map showed it last, while the room reads it anew (ft_1_62.AC11); undefined before the
 * first look and once the student has chosen another piece since.
 */
export function handLeft({ profiles }: Pick<Context, 'profiles'>): HeldPiece | null | undefined {
  const last = seen.get(profiles);
  if (last?.player !== profiles.profile.id) return undefined;
  const { held } = last.hand;
  return profiles.chosenInHand === undefined || profiles.chosenInHand === held?.chart.id ? held : undefined;
}

/** `handNow`, remembered for `comingPieces` unless the player has left meanwhile. */
export async function readHand(context: Context, now: Date = new Date()): Promise<Hand> {
  const { profiles } = context, player = profiles.profile.id, hand = await handNow(context, now);
  if (profiles.profile.id === player) seen.set(profiles, { player, hand });
  return hand;
}

/**
 * The active player's piece in hand (ft_1_62 rule 1): the one last chosen, else the teacher's week piece read from the player's
 * road (the assigned piece due soonest, not past), else the piece a plan asks for next, else the suggested one, else null; and
 * the piece suggested beside a chosen one that is not being worked on. With a teacher's plan that has a next step nothing is
 * suggested (core_26 rule 1), nor when the road cannot be read, as a plan may be on it.
 */
async function handNow(context: Context, now: Date): Promise<Hand> {
  const { profiles, pieces } = context;
  const player = profiles.profile.id;
  // the first look builds the whole list, so with nothing chosen it waits until the room is drawn
  const chosen = profiles.chosenInHand === undefined ? undefined : pieces.find(profiles.chosenInHand)?.chart;
  if (chosen && !idle(context, chosen, now)) return { held: { chart: chosen, from: 'chosen' }, next: null };
  const roads = await loadRoad(context).then((r) => (r.unread ? null : r.roads)).catch(() => null);
  const suggest = (beside: Chart | null) => (roads === null || nextRoad(roads) !== null || profiles.profile.id !== player ? null : readSuggestion(context, beside, now));
  if (chosen) return { held: { chart: chosen, from: 'chosen' }, next: suggest(chosen) };
  const has = (id: string) => pieces.find(id) !== undefined;
  const held = pieceInHand({ week: roads === null ? undefined : weekOf(roads, now), plan: planPiece(roads ?? []), suggested: suggest(null)?.id, has });
  const chart = held ? pieces.find(held.piece)?.chart : undefined;
  return { held: held && chart ? { chart, from: held.from } : null, next: null };
}

/** The week piece when the student holds another by their own choice (ft_1_62 rule 1): the swap is marked with it; null when there is nothing to swap to. */
export async function readOtherWeekPiece(context: Context, held: HeldPiece, now: Date = new Date()): Promise<Chart | null> {
  if (held.from === 'week') return null;
  const week = await loadRoad(context).then((road) => weekOf(road.roads, now)).catch(() => undefined);
  return week === undefined || week === held.chart.id ? null : context.pieces.find(week)?.chart ?? null;
}
