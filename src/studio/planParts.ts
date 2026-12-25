/**
 * What a plan can be made of on the plans desk (ft_1_43 rule 5): the piece book as every player finds it, read only once a
 * plan is opened, for the compiled pieces are by far the largest part of the game. `AX-3 provisional:` the pieces written in
 * the game's editor and the songs' parts are not offered.
 */
import { pieceTitle } from '../core/text/pieceTitle';
import { SHIPPED_PLANS } from '../game/road/shippedPlans';
import type { PlanParts } from './planDesk';

/** The prize a plan's milestone gives: the one the shipped plans give. `AX-3 provisional:` the story's own things are no prizes to hand out. */
export const PLAN_PRIZE: string | undefined = [...SHIPPED_PLANS.values()].flatMap((p) => p.nodes.flatMap((n) => n.prize ?? []))[0];

export async function readPieces(): Promise<NonNullable<PlanParts['pieces']>> {
  const [{ bundledPieceSources, bundledSongFiles }, { PieceCatalogue }, { SongCatalogue }] = await Promise.all([import('../game/content'), import('../game/pieceCatalogue'), import('../game/songCatalogue')]);
  const pieces = new PieceCatalogue({ ...bundledPieceSources(), ownPieces: () => [], showDrafts: false });
  const inSongs = new SongCatalogue({ files: bundledSongFiles(), showDrafts: false, piece: (id) => pieces.find(id), partsOff: () => [], own: () => [] }).pieceIds();
  return { list: pieces.list().filter((p) => !inSongs.has(p.chart.id)).map((p) => ({ id: p.chart.id, title: pieceTitle(p.chart) })), find: (id) => pieces.find(id) };
}
