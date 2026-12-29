/** The story's puzzle chart (ft_1_84 rule 7): what comes after what, as lines of text and as a picture. */
import { thingsOf, type Story, type Thing } from '../../src/core/story';

const told = (thing: Thing): string => [thing.scene, ...(thing.kind === 'puzzle' && thing.tool ? [`${thing.tool.id} ${thing.tool.step}`] : [])].join(', ');

export const storyLines = (story: Story): string[] => story.parts.flatMap((part) => [
  `part ${part.id} (${part.open ? 'open to students' : 'only a power user meets it'})`,
  ...part.things.map((thing) => `  ${thing.kind.padEnd(6)} ${thing.id.padEnd(24)} ${told(thing)}${thing.after.length > 0 ? `; after ${thing.after.join(', ')}` : ''}`),
]);

const BOX = { w: 170, h: 40, right: 60, down: 20, edge: 20 } as const;
const escaped = (text: string): string => text.replace(/&/g, '&amp;').replace(/</g, '&lt;');

/** Each thing's column, one after the last of those before it; what the check refuses (a circle, a name not there) stands in the first. */
export function columns(things: readonly Thing[]): ReadonlyMap<string, number> {
  const column = new Map<string, number>();
  for (let placed = -1; placed < column.size;) {
    placed = column.size;
    for (const { id, after } of things) if (!column.has(id) && after.every((up) => column.has(up))) column.set(id, Math.max(-1, ...after.map((up) => column.get(up)!)) + 1);
  }
  return new Map(things.map(({ id }) => [id, column.get(id) ?? 0]));
}

/** Left to right. Waits are rounded; what only a power user meets is dashed. */
export function storySvg(story: Story): string {
  const things = thingsOf(story), column = columns(things);
  const rows = new Map<number, number>(), at = new Map(things.map(({ id }) => {
    const across = column.get(id)!, row = rows.get(across) ?? 0;
    rows.set(across, row + 1);
    return [id, { x: BOX.edge + across * (BOX.w + BOX.right), y: BOX.edge + row * (BOX.h + BOX.down) }];
  }));
  const open = new Map(story.parts.map((part) => [part.id, part.open]));
  const lines = things.flatMap((thing) => thing.after.filter((up) => at.has(up)).map((up) => {
    const from = at.get(up)!, to = at.get(thing.id)!;
    return `<line x1="${from.x + BOX.w}" y1="${from.y + BOX.h / 2}" x2="${to.x}" y2="${to.y + BOX.h / 2}" stroke="#555" marker-end="url(#to)"/>`;
  }));
  const boxes = things.map((thing) => {
    const { x, y } = at.get(thing.id)!, wait = thing.kind === 'wait';
    return `<rect x="${x}" y="${y}" width="${BOX.w}" height="${BOX.h}" rx="${wait ? BOX.h / 2 : 3}" fill="${wait ? '#dde3ea' : '#fdf3d8'}" stroke="#333"${open.get(thing.part) ? '' : ' stroke-dasharray="5 3"'}/>`
      + `<text x="${x + BOX.w / 2}" y="${y + 17}" font-weight="bold">${escaped(thing.id)}</text><text x="${x + BOX.w / 2}" y="${y + 32}">${escaped(told(thing))}</text>`;
  });
  const wide = Math.max(...[...at.values()].map(({ x }) => x)) + BOX.w + BOX.edge, high = Math.max(...[...at.values()].map(({ y }) => y)) + BOX.h + BOX.edge;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${wide} ${high}" width="${wide}" height="${high}" font-family="sans-serif" font-size="12" text-anchor="middle">`
    + '<defs><marker id="to" viewBox="0 0 8 8" refX="8" refY="4" markerWidth="8" markerHeight="8" orient="auto"><path d="M0 0 8 4 0 8z" fill="#555"/></marker></defs>'
    + `<rect width="100%" height="100%" fill="#fff"/>${lines.join('')}${boxes.join('')}</svg>\n`;
}
