/**
 * `npm run story:check`: reads the adventure's parts in content/story, says where a student could get stuck (ft_1_84 rule 6),
 * and draws which puzzle comes after which in test-logs/story.svg.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { storyLines, storySvg } from './chart';
import { checkedStory } from './load';

const { story, report } = checkedStory();
for (const { at, message } of report.errors) console.error(`content/story/${at} ${message}`);
if (report.errors.length > 0) process.exitCode = 1;
else {
  for (const line of storyLines(story)) console.log(line);
  for (const id of report.alone) console.log(`note: nothing else is open beside "${id}", so a student stuck there has nowhere else to go`);
  mkdirSync('test-logs', { recursive: true });
  writeFileSync('test-logs/story.svg', storySvg(story));
  console.log('A student can only stand still at a wait. The chart: test-logs/story.svg');
}
