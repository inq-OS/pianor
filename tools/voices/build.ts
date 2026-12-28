/**
 * Building a voice pack from a set of tunes (ft_1_70 rule 3, program-voices section 3): the shapes `mineTemplates` reads,
 * met in at least `MIN_TUNES` tunes with how far each sets the voice apart, and the colours. Pure; the CLI reads and writes.
 */
import { COLOURS, linesOf, SAYINGS_SCHEMA_VERSION, VOICE_PACK_SCHEMA_VERSION, type SayingsFile, type VoicePack } from '../../src/core/voices';
import type { MakingRepository } from '../../src/core/templates';
import { referenceWindows } from '../../src/core/generate/similarity';
import { mineTemplates } from '../analysis/templateMine';
import { BALLADS_SCHEMA_VERSION, balladIn, type BalladsFile } from '../../src/core/band/ballad';
import { colourOf, degreesOf, type Tune } from './tunebook';

/** AX-3 provisional: a shape belongs to a voice once two of its tunes play it; one tune's own turn is a quote, not a habit. */
export const MIN_TUNES = 2;

/** AX-3 provisional: a lift is held inside this, so a shape the others hardly play does not take the voice over. */
export const MOST_LIFT = 4;
/** What a shape nobody plays counts for, so a lift never divides by nothing. */
const UNSEEN = 0.5;

interface Counted {
  readonly id: string;
  readonly from: { readonly pieces: number };
}

/** How much larger a part of the voice's counts a shape is than of each of the others', their parts averaged. */
function liftsOf(own: readonly Counted[], others: readonly (readonly Counted[])[]): Map<string, number> {
  const part = (set: readonly Counted[], id: string) => ((set.find((t) => t.id === id)?.from.pieces ?? 0) + UNSEEN) / (set.reduce((sum, t) => sum + t.from.pieces, 0) + UNSEEN);
  return new Map(own.map(({ id }) => {
    const theirs = others.reduce((sum, set) => sum + part(set, id), 0) / others.length;
    return [id, Math.round(100 * Math.min(MOST_LIFT, Math.max(1 / MOST_LIFT, part(own, id) / theirs))) / 100];
  }));
}

/** How often each degree goes to each other in the tunes. */
function movesOf(tunes: readonly Tune[]): number[][] {
  const moves = Array.from({ length: 7 }, () => Array.from({ length: 7 }, () => 0));
  for (const { chart } of tunes) {
    const degrees = degreesOf(chart);
    degrees.slice(1).forEach((d, i) => { moves[degrees[i]!]![d]!++; });
  }
  return moves;
}

/** Two tunes with this part of the shorter one's runs of eight notes alike are one song; two songs can share a run of a scale. */
const SAME_SONG = 0.1;

/** Refuses a set that holds one song twice under two names: its turns would count as a habit (`MIN_TUNES`). */
function eachOnce(tunes: readonly Tune[]): void {
  const heard = tunes.map((t) => [t.id, referenceWindows([t.chart])] as const);
  heard.forEach(([id, runs], i) => {
    const twin = heard.slice(0, i).find(([, others]) => [...runs].filter((run) => others.has(run)).length > SAME_SONG * Math.min(runs.size, others.size));
    if (twin) throw new Error(`${id}: the same song as ${twin[0]} under another name; keep one`);
  });
}

type Mined = ReturnType<typeof mineTemplates>;
export const mineVoice = (tunes: readonly Tune[]): Mined => mineTemplates(tunes.map((t) => ({ id: t.id, tags: [], chart: t.chart })), MIN_TUNES);

/** The packs of all voices together: each is set against the books' templates and every other voice (rule 4). */
export function buildVoices(sets: ReadonlyMap<string, readonly Tune[]>, books: Pick<MakingRepository, 'cells' | 'figures' | 'beatFigures'>): VoicePack[] {
  for (const tunes of sets.values()) eachOnce(tunes);
  const mined = new Map([...sets].map(([id, tunes]) => [id, mineVoice(tunes)]));
  return [...sets].map(([id, tunes]) => {
    const own = mined.get(id)!;
    const others = [books, ...[...mined].filter(([other]) => other !== id).map(([, m]) => m)];
    const lifts = { cells: liftsOf(own.cells, others.map((o) => o.cells)), figures: liftsOf(own.figures, others.map((o) => o.figures)), beatFigures: liftsOf(own.beatFigures, others.map((o) => o.beatFigures)) };
    const colours = tunes.map((t) => colourOf(t.chart));
    return {
      schemaVersion: VOICE_PACK_SCHEMA_VERSION,
      id,
      set: tunes.map((t) => t.id),
      cells: own.cells.map((c) => ({ meter: c.meter, lengths: c.lengths, tunes: c.from.pieces, lift: lifts.cells.get(c.id)! })),
      figures: own.figures.map((f) => ({ steps: f.steps, tunes: f.from.pieces, lift: lifts.figures.get(f.id)! })),
      beatFigures: own.beatFigures.map((f) => ({ steps: f.steps, tunes: f.from.pieces, lift: lifts.beatFigures.get(f.id)! })),
      forms: own.forms.map((f) => ({ bars: f.bars, opening: f.opening, tunes: f.from.pieces })),
      cadences: own.cadences.map((c) => ({ role: c.role, degrees: c.degrees, tunes: c.from.pieces })),
      moves: movesOf(tunes),
      colours: Object.fromEntries(COLOURS.flatMap((c) => { const n = colours.filter((x) => x === c).length; return n > 0 ? [[c, n]] : []; })),
    };
  });
}

/** The lines a character hums in the music of a place (ft_1_82 rule 2): those of its tunes, one after the other. */
export const buildSayings = (id: string, tunes: readonly Tune[]): SayingsFile => ({ schemaVersion: SAYINGS_SCHEMA_VERSION, id, titles: Object.fromEntries(tunes.map((t) => [t.id, t.title])), lines: tunes.flatMap((t) => linesOf(t.id, t.chart)) });

/** The tunes of the tunebook that have their chords, to be played whole by one alone (ft_1_82 rule 23); null where none has. */
export function buildBallads(id: string, tunes: readonly Tune[]): BalladsFile | null {
  const ballads = tunes.flatMap((t) => balladIn(t.id, t.chart) ?? []);
  return ballads.length > 0 ? { schemaVersion: BALLADS_SCHEMA_VERSION, id, ballads } : null;
}
