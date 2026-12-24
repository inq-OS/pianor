/** What the characters hum and play with (ft_1_82), as the game ships it: every voice of `content/voices/` with its lines and its nature. */
import tunesJson from '../../content/music/tunes.json';
import voicesJson from '../../content/music/voices.json';
import { dialsOf, type Dials, type Nature } from '../core/character/nature';
import { AUDITION, soundsAlike } from '../core/sound/audition';
import { tunesFileSchema } from '../core/sound/music';
import { voicesFileSchema, type Hum, type PlaceNow } from '../core/sound/sceneVoices';
import { pieceTitle } from '../core/text/pieceTitle';
import { humFrom, mannerNow, parseManner, parseSayings, playsAs, playsPlainly, type Plays, type Repertoire } from '../core/voices';
import { piecesThatAreOn, type Piece } from './pieceList';

const sayingsFiles = import.meta.glob<unknown>('../../content/voices/*/sayings.json', { eager: true, import: 'default' });
const mannerFiles = import.meta.glob<unknown>('../../content/voices/*/manner.json', { eager: true, import: 'default' });

const repertoires: ReadonlyMap<string, Repertoire> = new Map(Object.entries(sayingsFiles).map(([path, lines]) => {
  const sayings = parseSayings(lines);
  return [sayings.id, { sayings, manner: parseManner(mannerFiles[path.replace('sayings.json', 'manner.json')]) }];
}));

/** The scene's voices as the game ships them (ft_1_41). */
export const SCENE_VOICES = voicesFileSchema.parse(voicesJson).voices;

/** `natureOf`: the dials the admin turned for a character (ft_1_50), over its own. */
export function shippedHum(natureOf?: (character: string) => Nature | undefined): Hum {
  return humFrom(repertoires, natureOf);
}

/** The dials a character has of its own (`manner.json`); none for one who makes no music of its own. */
export function shippedDials(character: string): Dials | undefined {
  const tunes = SCENE_VOICES.find((v) => v.character === character)?.tunes;
  const own = tunes === undefined ? undefined : repertoires.get(tunes)?.manner;
  return own && dialsOf(own, undefined);
}

/** The dials a character has now: its own with those the admin turned over them, moved by the hour and the wind as its music is (ft_1_24.AC13). */
export function dialsNow(character: string, nature: Nature | undefined, now: PlaceNow): Dials | undefined {
  const tunes = SCENE_VOICES.find((v) => v.character === character)?.tunes;
  const own = tunes === undefined ? undefined : repertoires.get(tunes)?.manner;
  return own && dialsOf(mannerNow({ ...own, ...nature }, now), undefined);
}

/** Whether a character's audition (ft_1_82.AC14) is the same by two settings of its dials: the change is not heard there. */
export function auditionAlike(character: string, a: Dials, b: Dials): boolean {
  const voice = SCENE_VOICES.find((v) => v.character === character);
  const tune = tunesFileSchema.parse(tunesJson).tunes.find((t) => t.id === AUDITION.tune);
  return voice === undefined || tune === undefined || soundsAlike(tune, voice, a, b, shippedHum());
}

/** How a character with this voice plays written music here and now (rule 11), `nature` the dials the admin turned for it; one without a voice plays it plainly. */
export function playsLike(voice: string | undefined, now: PlaceNow, { nature, keepsTime = false }: { nature?: Nature | undefined; keepsTime?: boolean } = {}): Plays {
  const own = voice === undefined ? undefined : repertoires.get(voice);
  return own ? playsAs(mannerNow({ ...own.manner, ...nature }, now), { keepsTime }) : playsPlainly;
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
