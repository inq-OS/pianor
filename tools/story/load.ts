/** The story and Keri's scenes from the files, for the check here and in the tests (ft_1_84). */
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { checkStory, parseStory, type Story, type StoryReport } from '../../src/core/story';
import { openScenes } from '../../src/core/world/openScenes';
import { loadWorld } from '../../src/core/world/world';

const STORY = 'content/story';

export function checkedStory(): { story: Story; report: StoryReport } {
  const files = readdirSync(STORY).filter((file) => file.endsWith('.story')).map((file) => [file, readFileSync(join(STORY, file), 'utf-8')] as const);
  const { story, issues } = parseStory(files), { scenes = [] } = loadWorld(JSON.parse(readFileSync('content/world/keri.json', 'utf-8')));
  // a thing with a mistake is left out, so what hangs on it would be told as missing too
  if (issues.length > 0) return { story, report: { errors: issues, alone: [] } };
  return { story, report: checkStory(story, { all: new Set(openScenes(scenes, true)), open: new Set(openScenes(scenes)) }) };
}
