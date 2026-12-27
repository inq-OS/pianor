/** The story and Keri's scenes from the files, for the check here and in the tests (ft_1_84). */
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { checkStory, parseStory, pieceAsked, thingsOf, type Story, type StoryReport } from '../../src/core/story';
import type { Chart } from '../../src/core/chart';
import { compilePiece } from '../../src/core/piece/compile';
import { openScenes } from '../../src/core/world/openScenes';
import { loadWorld } from '../../src/core/world/world';

const STORY = 'content/story', PIECES = 'content/pieces';

/** An approved piece's chart; undefined for one that is not there, not approved or broken. */
export function approvedPiece(id: string): Chart | undefined {
  const [abc, meta] = ['piece.abc', 'piece.meta.json'].map((file) => join(PIECES, id, file)) as [string, string];
  if (!existsSync(abc) || !existsSync(meta)) return undefined;
  const { chart, meta: read } = compilePiece({ abc: readFileSync(abc, 'utf-8'), meta: readFileSync(meta, 'utf-8'), abcFile: abc, metaFile: meta });
  return read?.status === 'approved' ? chart ?? undefined : undefined;
}


export function checkedStory(): { story: Story; report: StoryReport } {
  const files = readdirSync(STORY).filter((file) => file.endsWith('.story')).map((file) => [file, readFileSync(join(STORY, file), 'utf-8')] as const);
  const { story, issues } = parseStory(files), { scenes = [] } = loadWorld(JSON.parse(readFileSync('content/world/keri.json', 'utf-8')));
  // a thing with a mistake is left out, so what hangs on it would be told as missing too
  if (issues.length > 0) return { story, report: { errors: issues, alone: [] } };
  const pieces = new Map(thingsOf(story).flatMap((thing) => {
    if (thing.kind !== 'puzzle' || thing.play.kind !== 'piece') return [];
    const { piece } = thing.play, chart = approvedPiece(piece);
    return chart ? [[piece, pieceAsked(chart).bars.length] as const] : [];
  }));
  return { story, report: checkStory(story, { pieces, all: new Set(openScenes(scenes, true)), open: new Set(openScenes(scenes)) }) };
}
