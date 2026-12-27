/** The files of the voices (ft_1_70): their tunebooks and packs in content/voices. */
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { parseManner, parseSayings, parseVoicePack, type Manner, type Sayings, type Voices } from '../../src/core/voices';
import { readTunebook, type Tune } from './tunebook';

export const VOICES_DIR = 'content/voices';
const CHARACTERS_DIR = 'content/characters';

/** Every voice with a tunebook. */
export const voiceIds = (dir = VOICES_DIR): string[] => readdirSync(dir, { withFileTypes: true }).filter((e) => e.isDirectory() && existsSync(`${dir}/${e.name}/tunes.abc`)).map((e) => e.name).sort();

export const voiceTunes = (id: string, dir = VOICES_DIR): Tune[] => readTunebook(readFileSync(`${dir}/${id}/tunes.abc`, 'utf8'));

/** The voices a character asks its phrases in (`voice` in `content/characters/`): only these have a pack. The others only play in the music of a place. */
export function askingIds(dir = CHARACTERS_DIR): string[] {
  const files = readdirSync(dir).filter((f) => f.endsWith('.json')).map((f) => JSON.parse(readFileSync(`${dir}/${f}`, 'utf8')) as { voice?: string });
  return [...new Set(files.flatMap((c) => c.voice ?? []))].sort();
}

/** The built packs, by id. */
export const loadVoices = (dir = VOICES_DIR): Voices => new Map(askingIds().map((id) => [id, parseVoicePack(JSON.parse(readFileSync(`${dir}/${id}.json`, 'utf8')))]));

/** What a voice plays with in the music of a place (ft_1_82): its lines and its nature. */
export const loadHumming = (id: string, dir = VOICES_DIR): { sayings: Sayings; manner: Manner } => {
  const read = (name: string): unknown => JSON.parse(readFileSync(`${dir}/${id}/${name}.json`, 'utf8'));
  return { sayings: parseSayings(read('sayings')), manner: parseManner(read('manner')) };
};
