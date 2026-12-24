/** What the characters hum with (ft_1_82), as the game ships it: every voice of `content/voices/` with its lines and its nature. */
import voicesJson from '../../content/music/voices.json';
import { dialsOf, type Dials, type Nature } from '../core/character/nature';
import { voicesFileSchema, type Hum } from '../core/sound/sceneVoices';
import { humFrom, parseManner, parseSayings, type Repertoire } from '../core/voices';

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
