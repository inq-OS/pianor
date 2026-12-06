import { describe, expect, it } from 'vitest';
import { bubbleLayout, cellSpan, PIN_ROWS } from '../../../core/layout/bubble';
import { inkCount, type Bitmap } from './bitmap';
import { BACKPACK, BUBBLE_ALPHA, choicesSausage, centrePlate, NEW_ITEM_DOT, bagPaper, bagPatch, bagSide, BAG_CELL, BAG_PAD, ERRAND_CORNER, OPTION_PLATE, OPTION_SIZE, optionFocus, optionPlate, PIN_CELL_SIZE, pinCell, pressRing, STRIP_ROWS, stripBitmap, wornChip, wornInk, type PlateLook } from './bubbleArt';
import { ICONS } from './iconArt';
import { C } from './palette';
import { TOOL_ICONS } from './toolArt';

const at = (b: Bitmap, x: number, y: number) => b.pixels[y * b.width + x]!;
const same = (a: Bitmap, b: Bitmap) => a.width === b.width && a.height === b.height && a.pixels.every((p, i) => p === b.pixels[i]);
const LOOKS: PlateLook[] = ['plain', 'hover', 'down', 'on', 'off', 'main', 'armed'];

describe('the bubble, the strip and the backpack (ft_1_20, d282): their look fits the layout', () => {
  it('ft_1_20.AC19 an option is a round plate a little larger than its box, centred on it, with no dark line round it', () => {
    const layout = bubbleLayout({ at: { x: 160, y: 90 }, options: 8, screen: { w: 320, h: 180 } });
    expect(layout.options[0]!.w).toBe(OPTION_SIZE);
    expect(OPTION_PLATE).toBeGreaterThan(OPTION_SIZE);
    expect((OPTION_PLATE - OPTION_SIZE) % 2).toBe(0);
    expect(centrePlate().width).toBe(OPTION_PLATE);
    const plate = optionPlate();
    expect(plate.width).toBe(OPTION_PLATE);
    // round: the corners are clear; no dark outline, the rim is the plate's light and shade
    expect(at(plate, 0, 0)).toBe(0);
    expect(at(plate, OPTION_PLATE - 1, OPTION_PLATE - 1)).toBe(0);
    expect(plate.pixels.some((p) => p === C.groove)).toBe(false);
    expect(at(plate, OPTION_PLATE >> 1, OPTION_PLATE >> 1)).toBe(C.panel);
    // the bubble is mostly solid, the staff showing faintly through it
    expect(BUBBLE_ALPHA).toBeGreaterThan(0.5);
    expect(BUBBLE_ALPHA).toBeLessThan(1);
  });

  it('every look of a plate is told apart from the others', () => {
    for (const make of [optionPlate, (l: PlateLook) => pinCell(1, l)]) {
      const all = LOOKS.map(make);
      for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) expect(same(all[i]!, all[j]!)).toBe(false);
    }
  });

  it('ft_1_20.AC20 an option\'s choices lie in one sausage curved along the outer ring, round every choice, the one in use lit', () => {
    const layout = bubbleLayout({ at: { x: 160, y: 90 }, options: 8, screen: { w: 320, h: 180 }, open: { option: 0, choices: 5 } });
    const { picture, x, y } = choicesSausage(layout.centre, layout.choices);
    // every choice's middle lies on the sausage, and so does the room between neighbours: it is one piece
    for (const r of layout.choices) expect(at(picture, r.x + (r.w >> 1) - x, r.y + (r.h >> 1) - y)).not.toBe(0);
    for (let i = 1; i < layout.choices.length; i++) {
      const [a, b] = [layout.choices[i - 1]!, layout.choices[i]!];
      expect(at(picture, ((a.x + b.x + a.w) >> 1) - x, ((a.y + b.y + a.h) >> 1) - y)).not.toBe(0);
    }
    // curved, not straight: over the top option it bows up, so the middle of its box's foot, toward the bubble, is clear
    expect(at(picture, picture.width >> 1, picture.height - 1)).toBe(0);
    // no dark line, no gold until a choice is in use
    expect(picture.pixels.some((p) => p === C.groove)).toBe(false);
    expect(picture.pixels.some((p) => p === C.gold || p === C.goldLight)).toBe(false);
    const lit = choicesSausage(layout.centre, layout.choices, 1).picture;
    expect(same(lit, picture)).toBe(false);
    expect(same(lit, choicesSausage(layout.centre, layout.choices, 0).picture)).toBe(false);
    expect(choicesSausage(layout.centre, []).picture.width).toBe(1);
  });

  it('ft_1_20.AC21 the strip is as high as the layout\'s strip and a cell spans as the layout spans it', () => {
    expect(STRIP_ROWS).toBe(PIN_ROWS);
    expect(stripBitmap(320).height).toBe(PIN_ROWS);
    expect(pinCell(1).width).toBe(PIN_CELL_SIZE.w);
    expect(pinCell(1).height).toBe(PIN_CELL_SIZE.h);
    expect(pinCell(cellSpan(70, PIN_CELL_SIZE.w)).width).toBe(3 * PIN_CELL_SIZE.w + 2);
  });

  it('every picture of an action fits a cell of the strip with a cell\'s room round it', () => {
    for (const icon of Object.values(TOOL_ICONS)) {
      expect(icon.height).toBeLessThanOrEqual(PIN_CELL_SIZE.h - 4);
      expect(icon.width).toBeLessThanOrEqual(PIN_CELL_SIZE.w - 4);
    }
  });

  it('the pictures made for the bubble fit inside an option\'s round plate', () => {
    for (const id of ['more', 'analyse', 'speed', 'scale', 'triad', 'handLeft', 'handRight', 'bug', 'learn', 'sectionShort', 'click', 'circle', 'statsPane', 'tempo'] as const) {
      expect(TOOL_ICONS[id].width, id).toBeLessThanOrEqual(OPTION_SIZE - 4);
      expect(TOOL_ICONS[id].height, id).toBeLessThanOrEqual(OPTION_SIZE - 4);
    }
  });

  it('a long press fills its ring as it goes on, full at the end', () => {
    const gold = (b: Bitmap) => b.pixels.filter((p) => p === C.goldLight).length;
    expect(gold(pressRing(0))).toBe(0);
    expect(gold(pressRing(0.3))).toBeLessThan(gold(pressRing(0.6)));
    expect(gold(pressRing(1))).toBe(gold(pressRing(2)));
    expect(gold(pressRing(1))).toBeGreaterThan(0);
  });

  it('a worn option that is on shows its picture on a gold chip at least as high as a cell', () => {
    const chip = wornChip(TOOL_ICONS.fingers);
    expect(chip.height).toBe(PIN_CELL_SIZE.h);
    expect(chip.width).toBeGreaterThanOrEqual(TOOL_ICONS.fingers.width + 4);
    expect(chip.pixels.some((p) => p === C.gold)).toBe(true);
  });

  it('a worn option that is on keeps its picture readable: the ink inside it (the finger numbers) stays clear, not a solid block', () => {
    for (const icon of [TOOL_ICONS.fingers, TOOL_ICONS.noteNames, TOOL_ICONS.noteNamesOn]) {
      const ink = wornInk(icon);
      icon.pixels.forEach((p, i) => expect(ink.pixels[i]).toBe(p === 0 || p === C.ink ? 0 : C.groove));
    }
    const fingers = wornInk(TOOL_ICONS.fingers);
    const digitRow = fingers.pixels.slice(3 * fingers.width, 4 * fingers.width); // a row through the numbers
    expect(digitRow.some((p) => p === 0)).toBe(true);
    expect(digitRow.some((p) => p === C.groove)).toBe(true);
  });

  it('ft_1_20.AC23 the backpack is no larger than the gear beside it, wears a dot when an item is new, and opens into a bag seen into, with no words on it', () => {
    expect(BACKPACK.width).toBeLessThanOrEqual(ICONS.settings.width);
    expect(BACKPACK.height).toBeLessThanOrEqual(ICONS.settings.height + 1);
    expect(inkCount(BACKPACK)).toBeGreaterThan(100);
    expect(NEW_ITEM_DOT.pixels.some((p) => p === C.red)).toBe(true);
    // opened, at the size of its grid of items: the bag's dark inside where the items lie, the stitched leather round them, a brass buckle
    for (const [cols, rows] of [[2, 1], [4, 2], [4, 5]] as const) {
      const w = cols * 30 + (cols - 1) * 2 + 2 * BAG_PAD, h = rows * 24 + (rows - 1) * 2 + 2 * BAG_PAD;
      const bag = bagPaper(w, h);
      expect([bag.width, bag.height]).toEqual([w * 2, h * 2]);
      for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
        const x = (BAG_PAD + c * 32 + 15) * 2, y = (BAG_PAD + r * 26 + 12) * 2;
        expect([C.groove, C.umberDeep, C.umberDark, C.brownDark]).toContain(bag.pixels[y * bag.width + x]);
      }
      const colours = new Set(bag.pixels);
      for (const leather of [C.brown, C.brownLight, C.brownDark, C.umberDeep, C.honey, C.gold]) expect(colours.has(leather)).toBe(true);
    }
    // an item lies on the lining with nothing under it, until the pointer comes
    expect(inkCount(bagPatch(60, 48, 'plain'))).toBe(0);
    expect(inkCount(bagPatch(60, 48, 'hover'))).toBeGreaterThan(0);
    // the empty bag's greyed entry leaves the lining bare: no box where nothing lies
    expect(inkCount(bagPatch(60, 48, 'off'))).toBe(0);
    // square, growing with what it holds, and the largest fits under the corner on the smallest screen (180 rows)
    expect([0, 1, 9, 10, 16, 17, 25, 40].map(bagSide)).toEqual([3, 3, 3, 4, 4, 5, 5, 5]);
    expect(5 * BAG_CELL.h + 4 * 2 + 2 * BAG_PAD + 20).toBeLessThanOrEqual(180);
    // the errand list's shortcut is the backpack's size
    expect([ERRAND_CORNER.width, ERRAND_CORNER.height]).toEqual([BACKPACK.width, BACKPACK.height]);
    expect(optionFocus().width).toBe(OPTION_PLATE + 4);
  });
});
