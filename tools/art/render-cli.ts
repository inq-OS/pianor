import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { SKY_PHASES, type SkyPhase } from '../../src/core/sky/skyPhase.ts';
import { pngBytes } from './png.ts';
import { KIT_FAMILIES, type KitFamily } from '../../src/game/ui/pixel/keri/kit/kit.ts';
import { kitSheet } from './kitSheet.ts';
import { letteringSheet } from './letteringSheet.ts';
import { titleSheet } from './titleSheet.ts';
import { figureSheet } from './figureSheet.ts';
import { PICTURES } from './pictures.ts';
import { UI_SHEETS, uiSheet, type UiSheet } from './stripSheet.ts';
import { errandExports, errandMock } from './errandSheet.ts';
import { rgbaPng } from './png.ts';
import { VISITOR_IDS, type VisitorId } from '../../src/game/ui/pixel/actors/visitors.ts';
import { join } from 'node:path';

/**
 * `npm run art:render -- <picture> [hour] [file] [zoom]`: paints one of Keri's pictures and writes it as a PNG, so it
 * can be looked at without starting the game (docs/art-direction.md, "Look at it"). A picture is `room`, `map` or
 * `knoll`; an hour is `day` (the default), `dawn`, `dusk` or `night`; the file defaults to `test-logs/art/<picture>-<hour>.png`
 * (a folder git ignores); the zoom defaults to 1, which is all an agent needs to look at it (a pixel more is only
 * more tokens; zoom a crop for detail, or pass 3 for the maintainer's 1920 x 1080). What moves in the game is shown in one of its looks.
 *
 * `npm run art:render -- kit [family] [hour] [file] [zoom]` paints the painter's kit instead: every type of every
 * family (or of one: `kit stones`) in every variant, to pick from (`kitSheet.ts`, d124); its zoom defaults to 3.
 *
 * `npm run art:render -- ui <practice|note|scene|kit> [file] [zoom]` paints the bubble's, the strip's and the backpack's sheet
 * on a mock screen (`stripSheet.ts`, ft_1_20); its zoom defaults to 3, which is 1920 x 1080.
 *
 * `npm run art:render -- lettering [file]` paints the display lettering's sample sheet at 1920 x 1080 (`letteringSheet.ts`, d321).
 *
 * `npm run art:render -- title [file]` paints the game's name on a sheet of sky at 1920 x 1080 (`titleSheet.ts`, d321).
 *
 * `npm run art:render -- figures [hour] [file] [zoom]` paints the template character's sheet: the sample people in every
 * state and a row of generated islanders (`figureSheet.ts`, d144); its zoom defaults to 3.
 *
 * `npm run art:render -- errands <room|desk|kit|board> [hour] [visitor] [file] [zoom]` paints errands from home (ft_Y_17) on a mock
 * screen (`errandSheet.ts`): the room with a visitor in the doorway and the list open, or every picture of the feature;
 * its zoom defaults to 3. `npm run art:render -- errands png [folder] [zoom]` writes the parent's phone page's pictures
 * (the errand pictures, the coin, the tokens) as PNG files with a clear background, zoom 4 by default.
 */

const args = process.argv.slice(2);
const name = args.shift() ?? '';
if (name === 'errands') {
  const [what = '', ...rest] = args;
  if (what === 'png') {
    const [folder = 'test-logs/art/errands-png', zoom = '4'] = rest;
    mkdirSync(folder, { recursive: true });
    for (const [file, bytes] of Object.entries(errandExports(Number(zoom)))) writeFileSync(join(folder, file), bytes);
    console.log(`${folder}: the phone page's pictures at ${zoom}x`);
    process.exit(0);
  }
  const hour = SKY_PHASES.includes(rest[0] as SkyPhase) ? (rest.shift() as SkyPhase) : 'day';
  const visitor = VISITOR_IDS.includes(rest[0] as VisitorId) ? (rest.shift() as VisitorId) : 'ice-cream-seller';
  if (what !== 'room' && what !== 'desk' && what !== 'kit' && what !== 'board') {
    console.error(`usage: npm run art:render -- errands <room|desk|kit|board> [${SKY_PHASES.join('|')}] [${VISITOR_IDS.join('|')}] [file.png] [zoom]`);
    console.error('       npm run art:render -- errands png [folder] [zoom]');
    process.exit(2);
  }
  const [file = `test-logs/art/errands-${what}-${hour}${what !== 'kit' ? `-${visitor}` : ''}.png`, zoom = '3'] = rest;
  const mock = errandMock(what, hour, visitor);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, rgbaPng(mock.width, mock.height, mock.rgba, Number(zoom)));
  console.log(`${file}: ${mock.width} x ${mock.height} fine pixels at ${zoom}x`);
  process.exit(0);
}
if (name === 'lettering') {
  const [file = 'test-logs/art/lettering.png'] = args;
  const sheet = letteringSheet();
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, rgbaPng(sheet.width, sheet.height, sheet.rgba));
  console.log(`${file}: the display lettering's sample sheet, ${sheet.width} x ${sheet.height}`);
  process.exit(0);
}
if (name === 'title') {
  const [file = 'test-logs/art/title.png'] = args;
  const sheet = titleSheet();
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, rgbaPng(sheet.width, sheet.height, sheet.rgba));
  console.log(`${file}: the game's name on the sky, ${sheet.width} x ${sheet.height}`);
  process.exit(0);
}
if (name === 'ui') {
  const [sheetName = '', file, zoom = '3'] = args;
  if (!(sheetName in UI_SHEETS)) {
    console.error(`usage: npm run art:render -- ui <${Object.keys(UI_SHEETS).join('|')}> [file.png] [zoom]`);
    process.exit(2);
  }
  const sheet = uiSheet(sheetName as UiSheet);
  const out = file ?? `test-logs/art/ui-${sheetName}.png`;
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, pngBytes(sheet, Number(zoom)));
  console.log(`${out}: ${sheet.width} x ${sheet.height} fine pixels at ${zoom}x`);
  process.exit(0);
}
// the kit's sheet takes a family before the hour: `kit stones night`
const family = name === 'kit' && KIT_FAMILIES.includes(args[0] as KitFamily) ? args.shift() : undefined;
const [hour = 'day', file, zoom = name === 'kit' || name === 'figures' ? '3' : '1'] = args;
const paint = name === 'kit' ? (phase: SkyPhase) => kitSheet(phase, family) : PICTURES[name];
if (name === 'figures' && SKY_PHASES.includes(hour as SkyPhase)) {
  const sheet = figureSheet(hour as SkyPhase);
  const out = file ?? `test-logs/art/figures-${hour}.png`;
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, pngBytes(sheet, Number(zoom)));
  console.log(`${out}: ${sheet.width} x ${sheet.height} fine pixels at ${zoom}x, ${sheet.palette.length - 1} colours`);
  process.exit(0);
}
if (!paint || !SKY_PHASES.includes(hour as SkyPhase)) {
  console.error(`usage: npm run art:render -- <${Object.keys(PICTURES).join('|')}> [${SKY_PHASES.join('|')}] [file.png] [zoom]`);
  console.error(`       npm run art:render -- kit [${KIT_FAMILIES.join('|')}] [${SKY_PHASES.join('|')}] [file.png] [zoom]`);
  console.error(`       npm run art:render -- figures [${SKY_PHASES.join('|')}] [file.png] [zoom]`);
  process.exit(2);
}
const started = Date.now();
const { bitmap, palette } = paint(hour as SkyPhase);
const out = file ?? `test-logs/art/${[name, family, hour].filter(Boolean).join('-')}.png`;
mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, pngBytes({ width: bitmap.width, height: bitmap.height, pixels: bitmap.pixels, palette }, Number(zoom)));
console.log(`${out}: ${bitmap.width} x ${bitmap.height} fine pixels at ${zoom}x, ${palette.length} colours, painted in ${Date.now() - started} ms`);
