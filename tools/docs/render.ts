import { areaLevels, featureGroup, rate, summarize } from './completeness.ts';
import type { AuthoringMeta, DecisionMeta, FeatureMeta, PlaytestMeta } from './schemas.ts';

const cell = (text: string): string => text.replace(/[\\|]/g, '\\$&');
const row = (cells: string[]): string => `| ${cells.map(cell).join(' | ')} |`;
const table = (head: string[], rows: string[][]): string => [row(head), `|${head.map(() => '---').join('|')}|`, ...rows.map(row)].join('\n');

const byId = <T extends { meta: { id: string } }>(items: T[]): T[] =>
  [...items].sort((a, b) => (a.meta.id < b.meta.id ? -1 : a.meta.id > b.meta.id ? 1 : 0));

export { featureGroup };

export interface Listed<T> {
  meta: T;
  /** File name inside its folder, used as the link target (the index sits in the same folder). */
  file: string;
}

/**
 * One iteration's table of FEATURES.md. It holds only what rarely changes: how far a feature is moves with almost every
 * pull request, and a shared table that carried it made most open branches collide (`npm run features` prints it).
 */
export function renderFeatures(items: Listed<FeatureMeta>[], group: string): string {
  const rows = byId(items)
    .filter(({ meta }) => featureGroup(meta.id) === group)
    .map(({ meta, file }) => [`[${meta.id}](${file})`, meta.title, meta.scope, meta.effort]);
  return table(['ID', 'Feature', 'Scope', 'Effort'], rows);
}

const BAR_WIDTH = 20;
const bar = (value: number): string => {
  const filled = Math.round((value / 100) * BAR_WIDTH);
  return '#'.repeat(filled) + '.'.repeat(BAR_WIDTH - filled);
};

const percent = (value: number): string => `${String(value).padStart(3)}%`;

/** `npm run features`: how far each iteration and each area of the barrel is, for the terminal. `roadmap` holds the areas' table. */
export function featureReport(features: FeatureMeta[], roadmap: string): string {
  const rated = rate(features);
  const { levels, unknown, nowhere } = areaLevels(roadmap, rated);
  return [
    ...summarize(rated).map((s) => `${percent(s.value)}  ${bar(s.value)}  ${s.label} (${s.done} of ${s.total} at 100)`),
    '',
    'Areas of the barrel, lowest first:',
    ...levels.map((l) => `${percent(l.value)}  ${l.area}`),
    ...(nowhere.length > 0 ? [`in no area of the roadmap: ${nowhere.join(', ')}`] : []),
    ...(unknown.length > 0 ? [`the roadmap names features with no file: ${unknown.join(', ')}`] : []),
  ].join('\n');
}

/** `npm run features -- --list`: one line a feature. `human`: per id, how many criteria only a person can check (not counted in the percent). */
export function featureLines(features: FeatureMeta[], human: ReadonlyMap<string, number> = new Map()): string[] {
  const done = new Map(rate(features).map((r) => [r.id, r.value]));
  return byId(features.map((meta) => ({ meta }))).map(({ meta }) => {
    const open = human.get(meta.id) ?? 0;
    return `${percent(done.get(meta.id) ?? 0)}  ${meta.id}  ${meta.title} [${meta.effort}${open > 0 ? `, ${open} for a person` : ''}]: ${meta.status}`;
  });
}

export function renderDecisions(items: Listed<DecisionMeta>[]): string {
  const rows = byId(items).map(({ meta, file }) => [`[${meta.id}](${file})`, meta.title, meta.features.join(', ')]);
  return table(['ID', 'Decision', 'Features'], rows);
}

export function renderAuthoring(items: Listed<AuthoringMeta>[]): string {
  const rows = byId(items).map(({ meta, file }) => [`[${meta.id}](${file})`, meta.summary]);
  return table(['File', 'What it covers'], rows);
}

export function renderPlaytests(items: Listed<PlaytestMeta>[]): string {
  const rows = byId(items).map(({ meta, file }) => [`[${meta.id}](${file})`, meta.pieces, meta.finding]);
  return table(['ID', 'Pieces', 'Main finding'], rows.length > 0 ? rows : [['none yet', '', '']]);
}
