/**
 * The phrase generator in a character's voice (ft_1_70 rule 2): the same templates, levels and checks, with the chance of
 * every cell, figure, form and cadence mixed between the books and the voice's own tunes, so the voice changes how a
 * phrase sounds and never what it asks. A shape only the voice plays joins the draw stating what it adds (core_21 rule 26),
 * so it too waits for its levels. Pure.
 */
import {
  cadenceIdOf, cellIdOf, figureIdOf, formIdOf, loadsOf, madeSource, poolFor, thingsOfCell, thingsOfFigure, withoutFound,
  type MadeRequest, type MadeSource, type MakingRepository, type PoolContext, type PoolRequest, type PoolResult,
} from '../templates/index.ts';
import { modeShares, type VoicePack, type Voices } from './pack.ts';

/** What of a voice is drawn, each 0 for not at all. */
export interface Mix {
  /** How strongly its counts are mixed into the books'. */
  readonly share: number;
  /** How far a shape's own mark on the voice (`lift`) moves its chance: 1, its count times its lift. */
  readonly apart: number;
  /** How strongly the moves between degrees that its tunes like choose among the drawn tunes. */
  readonly moves: number;
}

/** AX-3 provisional: both marks in full, as `voices:measure` tells the characters apart best with a level's load kept. */
export const VOICE_MARKS: Omit<Mix, 'share'> = { apart: 1, moves: 1 };

type Counted = { readonly id: string; readonly from: { readonly pieces: number; readonly places: { piece: string; bar: number }[] } };
interface Said<T> {
  readonly template: Omit<T, 'from'> & { readonly id: string };
  readonly tunes: number;
  readonly lift?: number;
}

/**
 * The templates of one kind with their counts mixed: `(1 - share)` of the books' part and `share` of the voice's, over the
 * books' total, so the numbers keep their size beside those that are not counted (a cell entered by hand).
 */
function mixed<T extends Counted>(books: readonly T[], voice: readonly Said<T>[], { share, apart }: Mix, set: string): T[] {
  const all = books.reduce((sum, t) => sum + t.from.pieces, 0);
  const weight = (v: Said<T>) => v.tunes * (v.lift ?? 1) ** apart;
  const said = voice.reduce((sum, v) => sum + weight(v), 0);
  if (said === 0 || all === 0) return [...books];
  const own = new Map(voice.map((v) => [v.template.id, (share * weight(v) * all) / said]));
  const known = new Set(books.map((t) => t.id));
  const places = [{ piece: set, bar: 1 }];
  return [
    ...books.map((t) => ({ ...t, from: { ...t.from, pieces: (1 - share) * t.from.pieces + (own.get(t.id) ?? 0) } })),
    ...voice.filter((v) => !known.has(v.template.id)).map((v) => ({ ...v.template, from: { pieces: own.get(v.template.id)!, places } }) as unknown as T),
  ];
}

/** The repository as a voice draws from it; a cell entered by hand that the voice plays is drawn as the voice's own. */
export function voicedRepository(repo: MakingRepository, pack: VoicePack, mix: Mix): MakingRepository {
  const cells = pack.cells.map(({ tunes, lift, ...c }) => ({ template: { ...c, id: cellIdOf(c.meter, c.lengths), adds: thingsOfCell(c) }, tunes, lift }));
  const figures = (of: VoicePack['figures']) => of.map(({ steps, tunes, lift }) => ({ template: { id: figureIdOf(steps), steps, adds: thingsOfFigure(steps) }, tunes, lift }));
  const played = new Set(cells.map((c) => c.template.id));
  return {
    ...repo,
    cells: mixed(repo.cells, cells, mix, pack.id),
    ...(repo.handCells ? { handCells: repo.handCells.filter((c) => !played.has(c.id)) } : {}),
    figures: mixed(repo.figures, figures(pack.figures), mix, pack.id),
    beatFigures: mixed(repo.beatFigures, figures(pack.beatFigures), mix, pack.id),
    forms: mixed(repo.forms, pack.forms.map(({ tunes, ...f }) => ({ template: { ...f, id: formIdOf(f.bars, f.opening) }, tunes })), mix, pack.id),
    cadences: mixed(repo.cadences, pack.cadences.map(({ tunes, ...c }) => ({ template: { ...c, id: cadenceIdOf(c.role, c.degrees) }, tunes })), mix, pack.id),
  };
}

/** What a move the tunes never make counts for: seldom drawn, never impossible (the leap from the fourth degree to the seventh is one). */
const UNHEARD = 0.1;
/** The chance of each degree after each other in the voice's tunes. */
const chancesOf = (moves: VoicePack['moves']) => moves.map((row) => { const all = row.reduce((a, b) => a + b, 0); return row.map((n) => (n + UNHEARD) / (all + UNHEARD * row.length)); });
/** AX-3 provisional: how much likelier than in a plain draw a voice's phrase ends on a long note, as a song's lines do. */
const LONG_ENDINGS = 3;

/** The generator's context as a voice draws from it: its templates, each mode as often as its tunes stand in it, and its moves; `darker` moves the modes with its mood (`modeShares`). */
export function voicedContext(context: PoolContext, pack: VoicePack, mix: Mix, darker = 0): PoolContext {
  return { ...context, repo: voicedRepository(context.repo, pack, mix), taste: { modes: { shares: modeShares(pack, darker), weight: mix.share }, moves: { chances: chancesOf(pack.moves), weight: mix.moves }, rest: LONG_ENDINGS } };
}

/** The most a voice is mixed in: a level can need a shape its few tunes never play, so the books keep a word. */
export const MOST_SHARE = 0.95;

/** AX-3 provisional: how many plain pairs a level's usual load is read from. */
const PLAIN_PAIRS = 15;

/**
 * Draws a request in a voice, as hard as it would be without it (rule 2): the pairs kept are those nearest the usual load
 * of plain pairs at the same request, where the books give the level no band of their own.
 */
export function voicedPool(request: PoolRequest, context: PoolContext, voiced: PoolContext): PoolResult {
  const plain = poolFor({ ...request, count: PLAIN_PAIRS }, { ...context, selfBand: false });
  return poolFor(request, { ...(plain.held === 'none' ? withoutFound(voiced) : voiced), near: loadsOf(plain.pairs) });
}

/**
 * The made questions in the voice each request names (the seam of core_21 rule 27): a request with no voice, with one nobody
 * knows, or with none of it mixed in, is drawn as before. A question says the voice it was drawn in and how strongly.
 */
export function voicedSource(context: PoolContext, voices: Voices): MadeSource {
  const contexts = new Map<string, PoolContext>();
  const plain = madeSource(context);
  return (request: MadeRequest) => {
    const { voice } = request;
    const pack = voice && voices.get(voice.id);
    if (!pack || voice.share <= 0) return plain(request);
    const key = `${voice.id}/${voice.share}/${voice.colour ?? 0}`;
    const voiced = contexts.get(key) ?? voicedContext(context, pack, { share: Math.min(MOST_SHARE, voice.share), ...VOICE_MARKS }, voice.colour);
    contexts.set(key, voiced);
    return madeSource(context, (asked) => voicedPool(asked, context, voiced))(request).map((q) => ({ ...q, voice }));
  };
}
