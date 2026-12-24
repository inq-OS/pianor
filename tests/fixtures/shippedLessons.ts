import { readdirSync, readFileSync } from 'node:fs';

/** Every lesson file of `content/lessons/` as read (the catalog left out), by name: a new lesson joins the tests by itself. */
export function shippedLessonJsons(): unknown[] {
  const dir = new URL('../../content/lessons/', import.meta.url);
  return readdirSync(dir).filter((f) => f.endsWith('.json') && f !== 'catalog.json').sort().map((f) => JSON.parse(readFileSync(new URL(f, dir), 'utf8')) as unknown);
}
