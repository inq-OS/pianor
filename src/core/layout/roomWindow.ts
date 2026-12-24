import { ART_DETAIL } from './frame';
import type { Rect } from './rect';
import { pieceCorners, projectBounds, ROOM, roomCamera } from './room';

/** The lighthouse window's button in layout cells from the picture's top-left corner: pressed while it stands open (ft_1_66 rule 14). */
export function windowButton(): Rect {
  const { x, y, w, h } = projectBounds(roomCamera(), pieceCorners('left', ROOM.windowSide, ROOM.lean.windowSide));
  const left = Math.floor(x / ART_DETAIL), top = Math.floor(y / ART_DETAIL);
  return { x: left, y: top, w: Math.ceil((x + w) / ART_DETAIL) - left, h: Math.ceil((y + h) / ART_DETAIL) - top };
}
