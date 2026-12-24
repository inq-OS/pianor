/** What the characters hum with (ft_1_82), as the game ships it: every voice of `content/voices/` with its lines and its nature. */
import { pieceTitle } from '../core/text/pieceTitle';
import type { Hum } from '../core/sound/sceneVoices';
import { humFrom, parseManner, parseSayings } from '../core/voices';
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
