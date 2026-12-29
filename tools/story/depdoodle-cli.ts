/**
 * `npm run story:chart` writes the story as a DepDoodle chart to sketch on (test-logs/pianor-puzzles.depdoodle);
 * `npm run story:chart -- <saved file>` says what was changed in it. The `.story` files are never written.
 */
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { chartChanges, storyChart, type ChartDoc } from './depdoodle';
import { checkedStory } from './load';

const { story, report } = checkedStory();
if (report.errors.length > 0) throw new Error('npm run story:check has errors; mend them first');
const texts = new Map(readdirSync('content/story').map((file) => [file, readFileSync(join('content/story', file), 'utf-8')]));
const made = storyChart(story, texts);
const saved = process.argv[2];
if (saved) {
  const changes = chartChanges(made, JSON.parse(readFileSync(saved, 'utf-8')) as ChartDoc);
  console.log(changes.length > 0 ? changes.join('\n') : 'Nothing but positions differs from the puzzles of today.');
} else {
  mkdirSync('test-logs', { recursive: true });
  writeFileSync('test-logs/pianor-puzzles.depdoodle', `${JSON.stringify(made, null, 2)}\n`);
  console.log('test-logs/pianor-puzzles.depdoodle');
}
