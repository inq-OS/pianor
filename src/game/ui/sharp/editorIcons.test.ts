import { describe, expect, it } from 'vitest';
import { HELP_CARDS } from '../../../core/editor/help';
import { iconNameOf } from '../pixel/iconId';
import { ITEM_SIGNS, ITEM_SIZE, itemPicture, signOnly } from '../pixel/itemArt';
import { GESTURE_SIZE, HELP_ARROW, SKETCH_SIZE, gesturePicture, staffSketch } from '../pixel/mouseArt';
import { TOOL_ICONS, type ToolIconId } from '../pixel/toolArt';
import { EDITOR_ICONS, HELP_ARROW_SHAPE, gestureShape, sketchShape } from './editorIcons';
import { ITEM_ICONS } from './itemShapes';
import { sharpIcon } from './sharpIcons';
import { partBounds, shapeColours, type SharpIcon } from './shapes';

/** The tools of the piece maker and of the song pages (d338 piece 4) that have a sharp icon here; import and export are the admin set's (`adminIcons.ts`). */
const EDITOR_TOOLS: readonly ToolIconId[] = [
  'undo', 'redo', 'copy', 'paste', 'tie', 'tieAll', 'slur', 'grace', 'blank', 'timePanel', 'meter', 'shortTap',
  'pointerStill', 'pointerFollow', 'wheelPitch', 'wheelLength', 'insertBars', 'noteBeside', 'secondAbove', 'secondBelow', 'pickAlike', 'pickHands', 'moveEarlier', 'moveLater', 'beatEarlier', 'beatLater', 'otherHand', 'halfLengths', 'twiceLengths', 'asInKey', 'pickRest', 'circle', 'folded', 'unfolded',
  'keyFrom', 'timeFrom', 'graceRemove', 'trill', 'upperMordent', 'lowerMordent', 'turn',
];
/** The bubble's and the strip's boxes for an item's sign alone (`PixelScene` `BUBBLE_SIGN`, `STRIP_SIGN`). */
const CUTS = [24, 22] as const;

function inside(id: string, shape: SharpIcon): void {
  for (const part of shape.parts) {
    const b = partBounds(part);
    expect(b.left, `${id} ${part.kind}`).toBeGreaterThanOrEqual(-0.05);
    expect(b.top, `${id} ${part.kind}`).toBeGreaterThanOrEqual(-0.05);
    expect(b.right, `${id} ${part.kind}`).toBeLessThanOrEqual(shape.width + 0.05);
    expect(b.bottom, `${id} ${part.kind}`).toBeLessThanOrEqual(shape.height + 0.05);
  }
}

describe('the piece maker\'s sharp icons (d338)', () => {
  it('every tool of the piece maker and the song pages has a sharp icon of its name, in its box and colours', () => {
    expect(Object.keys(EDITOR_ICONS).sort()).toEqual(EDITOR_TOOLS.map((id) => `tool.${id}`).sort());
    for (const id of EDITOR_TOOLS) {
      const bitmap = TOOL_ICONS[id];
      const shape = sharpIcon(iconNameOf(bitmap)!.id)!;
      expect(shape, id).not.toBeNull();
      expect([shape.width, shape.height], id).toEqual([bitmap.width, bitmap.height]);
      const colours = new Set(bitmap.pixels);
      for (const colour of shapeColours(shape)) expect(colours.has(colour), `${id} colour ${colour}`).toBe(true);
      inside(id, shape);
    }
  });

  it('every item is named and has a sharp item in its box on the fine grid, in the parchment\'s and the ink\'s colours', () => {
    expect(Object.keys(ITEM_ICONS).sort()).toEqual(ITEM_SIGNS.map((sign) => `item.${sign}`).sort());
    for (const sign of ITEM_SIGNS) {
      const picture = itemPicture(sign);
      const name = iconNameOf(picture)!.id;
      expect(name).toBe(`item.${sign}`);
      const shape = sharpIcon(name)!;
      expect([shape.width, shape.height], sign).toEqual([ITEM_SIZE.width, ITEM_SIZE.height]);
      const colours = new Set(picture.pixels);
      for (const colour of shapeColours(shape)) expect(colours.has(colour), `${sign} colour ${colour}`).toBe(true);
      inside(sign, shape);
    }
  });

  it('no two items look alike', () => {
    const drawn = ITEM_SIGNS.map((sign) => JSON.stringify(sharpIcon(`item.${sign}`)!.parts));
    expect(new Set(drawn).size).toBe(drawn.length);
  });

  it('an item\'s sign alone, as the bubble and the strip cut it, is sharp in the cut\'s box and white, so the cell tints it', () => {
    for (const sign of ITEM_SIGNS.filter((s) => s !== 'blank')) {
      for (const size of CUTS) {
        const cut = signOnly(itemPicture(sign), size, size);
        const name = iconNameOf(cut)!.id;
        expect(name).toBe(`item.${sign}.sign.${size}x${size}`);
        const shape = sharpIcon(name)!;
        expect([shape.width, shape.height], name).toEqual([cut.width, cut.height]);
        expect([...shapeColours(shape)], name).toEqual([...new Set(cut.pixels)].filter((c) => c !== 0));
        inside(name, shape);
      }
    }
    // the dynamic item with no mark has no sign to cut: it keeps its empty pixel cut
    expect(iconNameOf(signOnly(itemPicture('blank'), 24, 24))).toBeUndefined();
  });

  it('the F1 help\'s mouse, staff sketches and arrow are sharp in their pixel pictures\' boxes', () => {
    for (const card of HELP_CARDS) {
      const mouse = gestureShape(card.gesture);
      expect([mouse.width, mouse.height]).toEqual([gesturePicture(card.gesture).width, GESTURE_SIZE.h]);
      inside(`mouse ${card.gesture}`, mouse);
      for (const sketch of [card.before, card.after]) {
        const shape = sketchShape(sketch);
        expect([shape.width, shape.height]).toEqual([staffSketch(sketch).width, SKETCH_SIZE.h]);
        inside('sketch', shape);
      }
    }
    expect([HELP_ARROW_SHAPE.width, HELP_ARROW_SHAPE.height]).toEqual([HELP_ARROW.width, HELP_ARROW.height]);
    inside('arrow', HELP_ARROW_SHAPE);
    // each gesture lights its own part of the mouse
    const gestures = ['left', 'middle', 'right', 'wheelUp', 'drag'] as const;
    expect(new Set(gestures.map((g) => JSON.stringify(gestureShape(g).parts))).size).toBe(gestures.length);
  });
});
