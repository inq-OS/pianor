/** The files of the voices (ft_1_70): their tunebooks and packs in content/voices. */
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { parseVoicePack, type Voices } from '../../src/core/voices';
import { readTunebook, type Tune } from './tunebook';

export const VOICES_DIR = 'content/voices';

/** Every voice with a tunebook. */
export const voiceIds = (dir = VOICES_DIR): string[] => readdirSync(dir, { withFileTypes: true }).filter((e) => e.isDirectory() && existsSync(`${dir}/${e.name}/tunes.abc`)).map((e) => e.name).sort();

export const voiceTunes = (id: string, dir = VOICES_DIR): Tune[] => readTunebook(readFileSync(`${dir}/${id}/tunes.abc`, 'utf8'));

/** The built packs, by id. */
export const loadVoices = (dir = VOICES_DIR): Voices => new Map(voiceIds(dir).map((id) => [id, parseVoicePack(JSON.parse(readFileSync(`${dir}/${id}.json`, 'utf8')))]));
