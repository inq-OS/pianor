import { describe, expect, it } from 'vitest';
import { WORKSETS } from '../../../core/progression/worksets';
import { RIBBON_SLIDE, WORKSET_ICON, solidNumeral, worksetAddIcon } from '../../menu/worksetIcons';
import type { Bitmap } from '../pixel/bitmap';
import { BUBBLE, DUMBBELL, ICONS, PENCIL, newPieceArt } from '../pixel/iconArt';
import { iconNameOf } from '../pixel/iconId';
import { hatPicture } from '../pixel/menuArt';
import { TOOL_ICONS } from '../pixel/toolArt';
import { BOOK_ICONS } from './bookIcons';
import { inkFrame } from './inkShapes';
import { partBounds, shapeColours } from './shapes';
import { sharpIcon } from './sharpIcons';

/** Every symbol of the piece book: its bookmarks and tools, the buttons and signs on a card, the worksets' numerals and ribbons, the new piece's staff. */
const BOOK: readonly Bitmap[] = [
  TOOL_ICONS.more, TOOL_ICONS.bookOpen, ICONS.maker, TOOL_ICONS.teacherHat, TOOL_ICONS.head, TOOL_ICONS.draftSeal,
  TOOL_ICONS.order, TOOL_ICONS.composer, TOOL_ICONS.style, TOOL_ICONS.pieces, TOOL_ICONS.songs,
  TOOL_ICONS.orderBook, TOOL_ICONS.orderAchieved, TOOL_ICONS.orderDeadline, TOOL_ICONS.steps, TOOL_ICONS.orderTitle, TOOL_ICONS.orderRecent,
  TOOL_ICONS.cardMore, TOOL_ICONS.toWorkset, TOOL_ICONS.fromWorkset, TOOL_ICONS.pin, TOOL_ICONS.tick, TOOL_ICONS.close,
  PENCIL, DUMBBELL, BUBBLE, hatPicture(),
  ...WORKSETS.flatMap((n) => [WORKSET_ICON[n], solidNumeral(WORKSET_ICON[n]), worksetAddIcon(n), ...Array.from({ length: RIBBON_SLIDE + 1 }, (_, slide) => worksetAddIcon(n, true, slide))]),
  newPieceArt(40), newPieceArt(136),
];

describe('the piece book\'s sharp icons (d338)', () => {
  it('every symbol of the book has a sharp shape in its pixel icon\'s box and colours, inside the box', () => {
    for (const bitmap of BOOK) {
      const id = iconNameOf(bitmap)?.id ?? 'an unnamed icon';
      const sharp = sharpIcon(id);
      expect(sharp, id).not.toBeNull();
      expect([sharp!.width, sharp!.height], id).toEqual([bitmap.width, bitmap.height]);
      const colours = new Set(bitmap.pixels);
      for (const colour of shapeColours(sharp!)) expect(colours.has(colour), `${id} colour ${colour}`).toBe(true);
      for (const part of sharp!.parts) {
        const b = partBounds(part);
        expect(Math.min(b.left, b.top), `${id} ${part.kind}`).toBeGreaterThanOrEqual(-0.05);
        expect(b.right, `${id} ${part.kind}`).toBeLessThanOrEqual(sharp!.width + 0.05);
        expect(b.bottom, `${id} ${part.kind}`).toBeLessThanOrEqual(sharp!.height + 0.05);
      }
    }
  });

  it('no shape is drawn for the book that it does not show', () => {
    const shown = new Set(BOOK.map((b) => iconNameOf(b)?.id));
    // the tidy card joins two ribbons itself
    expect(Object.keys(BOOK_ICONS).filter((id) => !shown.has(id))).toEqual(['tool.fromWorkset.all']);
  });

  it('a button with no box shows nothing at rest and a line under it while the pointer is on it', () => {
    const look = { ink: 1, box: false, filled: false, active: false };
    expect(inkFrame(47, 18, { ...look, hover: false }).parts).toEqual([]);
    expect(inkFrame(47, 18, { ...look, hover: true }).parts).toHaveLength(1);
    expect(inkFrame(47, 18, { ...look, box: true, hover: false }).parts).toHaveLength(1);
  });
});
