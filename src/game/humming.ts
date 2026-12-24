/** What the characters hum and play with (ft_1_82), as the game ships it: every voice of `content/voices/` with its lines and its nature. */
import { pieceTitle } from '../core/text/pieceTitle';
import type { Hum, PlaceNow } from '../core/sound/sceneVoices';
import { humFrom, mannerNow, parseManner, parseSayings, playsAs, playsPlainly, type Plays } from '../core/voices';
import { piecesThatAreOn, type Piece } from './pieceList';

const sayingsFiles = import.meta.glob<unknown>('../../content/voices/*/sayings.json', { eager: true, import: 'default' });
const mannerFiles = import.meta.glob<unknown>('../../content/voices/*/manner.json', { eager: true, import: 'default' });

const repertoires = new Map(Object.entries(sayingsFiles).map(([path, lines]) => {
  const sayings = parseSayings(lines);
  return [sayings.id, { sayings, manner: parseManner(mannerFiles[path.replace('sayings.json', 'manner.json')]) }];
}));

export function shippedHum(): Hum {
  return humFrom(repertoires);
}

/** How a character with this voice plays written music here and now (rule 11); one without a voice plays it plainly. */
export function playsLike(voice: string | undefined, now: PlaceNow, options?: { keepsTime?: boolean }): Plays {
  const own = voice === undefined ? undefined : repertoires.get(voice);
  return own ? playsAs(mannerNow(own.manner, now), options) : playsPlainly;
}

/** The title of a tune a character hums, by its id. */
export function tuneTitle(tune: string): string | null {
  for (const { sayings } of repertoires.values()) {
    const title = sayings.titles?.[tune];
    if (title !== undefined) return title;
  }
  return null;
}

/** A tune by its title as the student knows it: one of the `pieces` its book shows (none of `hidden`) goes by the title written there. */
export function asInBook(title: string, pieces: readonly Piece[], hidden: readonly string[]): { title: string; inBook: boolean } {
  const own = piecesThatAreOn(pieces, hidden).find(({ chart }) => chart.title === title)?.chart;
  return own ? { title: pieceTitle(own), inBook: true } : { title, inBook: false };
}
