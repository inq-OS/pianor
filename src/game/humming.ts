/** What the characters hum with (ft_1_82), as the game ships it: every voice of `content/voices/` with its lines and its nature. */
import type { Hum } from '../core/sound/sceneVoices';
import { humFrom, parseManner, parseSayings, type Repertoire } from '../core/voices';
import { SHIPPED_VOICES } from './generatorContent';

const sayingsFiles = import.meta.glob<unknown>('../../content/voices/*/sayings.json', { eager: true, import: 'default' });
const mannerFiles = import.meta.glob<unknown>('../../content/voices/*/manner.json', { eager: true, import: 'default' });

export function shippedHum(): Hum {
  return humFrom(new Map([...SHIPPED_VOICES].flatMap(([id, { moves }]): [string, Repertoire][] => {
    const sayings = sayingsFiles[`../../content/voices/${id}/sayings.json`];
    const manner = mannerFiles[`../../content/voices/${id}/manner.json`];
    return sayings && manner ? [[id, { moves, sayings: parseSayings(sayings), manner: parseManner(manner) }]] : [];
  })));
}
