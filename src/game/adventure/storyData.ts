import { parseStory, partsFor, solvedIn, spotsIn, thingsOf, type Puzzle, type Story, type StorySpot, type StoryText } from '../../core/story';
import { language } from '../../core/text/language';

const files = import.meta.glob<string>('../../../content/story/*.story', { eager: true, query: '?raw', import: 'default' });

/** The adventure's parts of `content/story/` (ft_1_84), read once. A mistake leaves its thing out and is told in the console; CI refuses it. */
const STORY: Story = (() => {
  const { story, issues } = parseStory(Object.entries(files).map(([path, text]) => [path.split('/').at(-1)!, text]));
  for (const { at, message } of issues) console.error(`content/story/${at} ${message}`);
  return story;
})();

export const storyLine = (text: StoryText): string => text[language()];

export const storyPuzzle = (id: string): Puzzle | undefined => thingsOf(STORY).find((thing): thing is Puzzle => thing.kind === 'puzzle' && thing.id === id);

/** What of the story stands in `scene` for a player with these flags; the parts not open yet only for one who sees all of Keri. */
export const storySpots = (scene: string, flags: readonly string[], seesAll: boolean): StorySpot[] => spotsIn(partsFor(STORY, seesAll), solvedIn(flags), scene);

/** Whether the adventure has begun for a student: some part is open to them. Until then its tools are not in the backpack. */
export const storyBegun = (seesAll: boolean): boolean => partsFor(STORY, seesAll).parts.length > 0;
