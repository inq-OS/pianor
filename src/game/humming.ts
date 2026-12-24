/** What the characters hum and play with (ft_1_82), as the game ships it: every voice of `content/voices/` with its lines and its nature. */
import { pieceTitle } from '../core/text/pieceTitle';
import { TITLE_FITS, type Hummed } from '../core/dialogue/recall';
import type { Hum, PlaceNow } from '../core/sound/sceneVoices';
import { humFrom, linesHeard, mannerNow, parseManner, parseSayings, playsAs, playsPlainly, type Line, type Plays } from '../core/voices';
import { piecesThatAreOn, tunePieces, type Piece } from './pieceList';

const sayingsFiles = import.meta.glob<unknown>('../../content/voices/*/sayings.json', { eager: true, import: 'default' });
const mannerFiles = import.meta.glob<unknown>('../../content/voices/*/manner.json', { eager: true, import: 'default' });

const repertoires = new Map(Object.entries(sayingsFiles).map(([path, lines]) => {
  const sayings = parseSayings(lines);
  return [sayings.id, { sayings, manner: parseManner(mannerFiles[path.replace('sayings.json', 'manner.json')]) }];
}));

/** The characters' figures; `yours` gives the lines of the student's own tunes now, which every one of them picks up (rule 13). */
export function shippedHum(yours?: () => readonly Line[]): Hum {
  return humFrom(repertoires, yours);
}

/** What a tune the student has learned is known by among the characters', before its piece's id. */
const YOURS = 'yours:';
/** So many of the tunes learned last go round the island. `AX-3 provisional.` */
const NEWEST = 5;

/** The lines of the tunes the student learned last: no studies, none turned off, none a character knows anyway or whose name does not fit in what it says. */
export function yourLines(pieces: readonly Piece[], hidden: readonly string[], learning: Readonly<Record<string, { readonly learnedAt?: string }>>): readonly Line[] {
  const own = new Set([...repertoires.values()].flatMap(({ sayings }) => Object.values(sayings.titles ?? {})));
  return tunePieces(piecesThatAreOn(pieces, hidden))
    .flatMap(({ chart }) => { const at = learning[chart.id]?.learnedAt; return at === undefined || own.has(chart.title) || pieceTitle(chart).length > TITLE_FITS ? [] : [{ chart, at }]; })
    .sort((a, b) => (a.at < b.at ? 1 : -1))
    .slice(0, NEWEST)
    .flatMap(({ chart }) => linesHeard(`${YOURS}${chart.id}`, chart));
}

/** How a character with this voice plays written music here and now (rule 11); one without a voice plays it plainly. */
export function playsLike(voice: string | undefined, now: PlaceNow, options?: { keepsTime?: boolean }): Plays {
  const own = voice === undefined ? undefined : repertoires.get(voice);
  return own ? playsAs(mannerNow(own.manner, now), options) : playsPlainly;
}

/** The title of a tune a character hums, by its id. */
function tuneTitle(tune: string): string | null {
  for (const { sayings } of repertoires.values()) {
    const title = sayings.titles?.[tune];
    if (title !== undefined) return title;
  }
  return null;
}

/** What a character says of a tune it hummed, by its id: one it has from the student, one the student's book shows too (none of `hidden`), by the title written there, or one of its own. */
export function toldOf(tune: string, pieces: readonly Piece[], hidden: readonly string[]): Hummed | null {
  const yours = tune.startsWith(YOURS) ? pieces.find(({ chart }) => chart.id === tune.slice(YOURS.length)) : undefined;
  if (yours) return { title: pieceTitle(yours.chart), as: 'hummedYours' };
  const title = tuneTitle(tune);
  if (title === null) return null;
  const own = piecesThatAreOn(pieces, hidden).find(({ chart }) => chart.title === title)?.chart;
  return own ? { title: pieceTitle(own), as: 'hummedBook' } : { title, as: 'hummed' };
}
