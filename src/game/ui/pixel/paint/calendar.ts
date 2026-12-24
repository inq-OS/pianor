import type { Rect } from '../../../../core/layout/rect';
import { createBitmap, type Bitmap } from '../bitmap';

/** The teacher's calendar in ink on her plain page (ft_1_26.AC4). Pure: imports neither Phaser nor the DOM. */

/** Place 0 is never painted; then the rules, three tints of practice, the red, the blue, the green, the brown, the ink. */
export const CALENDAR_PALETTE: readonly number[] = [0x000000, 0x8c9aa8, 0xd9e8bf, 0xb7d596, 0x8fbf6d, 0x9c1f2e, 0x2f6f8f, 0x2f7a35, 0x6b5a48, 0x14142a];
const RULE = 1, RED = 5, BLUE = 6, GREEN = 7, BROWN = 8, INK = 9;

export type DayMark = 'due' | 'test' | 'lesson' | 'note';
/** The marks tell apart by their shape too: a flag, a ticked box, a full dot, written lines. */
const MARK: Readonly<Record<DayMark, { ink: number; rows: readonly string[] }>> = {
  due: { ink: RED, rows: ['#......', '####...', '#######', '####...', '#......', '#......', '#......'] },
  test: { ink: BLUE, rows: ['#######', '#.....#', '#....##', '##..#.#', '#.##..#', '#.....#', '#######'] },
  lesson: { ink: GREEN, rows: ['..###..', '.#####.', '#######', '#######', '#######', '.#####.', '..###..'] },
  note: { ink: BROWN, rows: ['#######', '.......', '#######', '.......', '#######', '.......', '####...'] },
};
export const MARK_SIZE = 7;

export function dayMark(mark: DayMark): Bitmap {
  const out = createBitmap(MARK_SIZE, MARK_SIZE);
  const { ink, rows } = MARK[mark];
  rows.forEach((row, y) => { for (let x = 0; x < MARK_SIZE; x++) if (row[x] === '#') out.pixels[y * MARK_SIZE + x] = ink; });
  return out;
}

export interface DayBox {
  /** In fine pixels from the picture's corner. */
  readonly box: Rect;
  readonly tint: 0 | 1 | 2 | 3;
  readonly marks: readonly DayMark[];
  readonly today: boolean;
  readonly chosen: boolean;
}

/** The boxes of the days, tinted by practice, their marks along the foot; today framed in ink, the chosen day in red. */
export function paintDays(width: number, height: number, days: readonly DayBox[]): Bitmap {
  const out = createBitmap(width, height);
  const fill = (x: number, y: number, w: number, h: number, ink: number) => {
    for (let dy = Math.max(0, y); dy < Math.min(height, y + h); dy++) out.pixels.fill(ink, dy * width + Math.max(0, x), dy * width + Math.min(width, x + w));
  };
  const frame = ({ x, y, w, h }: Rect, thick: number, ink: number) => {
    fill(x, y, w + 1, thick, ink);
    fill(x, y + h + 1 - thick, w + 1, thick, ink);
    fill(x, y, thick, h + 1, ink);
    fill(x + w + 1 - thick, y, thick, h + 1, ink);
  };
  for (const { box, tint } of days) {
    if (tint > 0) fill(box.x, box.y, box.w, box.h, 1 + tint);
    frame(box, 1, RULE);
  }
  for (const { box, marks, today, chosen } of days) {
    marks.forEach((mark, i) => {
      const picture = dayMark(mark);
      const left = box.x + 4 + i * (MARK_SIZE + 2), top = box.y + box.h - MARK_SIZE - 3;
      picture.pixels.forEach((ink, n) => { if (ink) out.pixels[(top + Math.floor(n / MARK_SIZE)) * width + left + (n % MARK_SIZE)] = ink; });
    });
    if (today) frame(box, 2, INK);
    if (chosen) frame(box, 3, RED);
  }
  return out;
}

/** Small tinted boxes for the key: days with a little practice, more, and much. */
export function practiceBox(): Bitmap {
  const side = MARK_SIZE + 3;
  return paintDays(3 * side + 1, side + 1, ([1, 2, 3] as const).map((tint, i) => ({ box: { x: i * side, y: 0, w: side, h: side }, tint, marks: [], today: false, chosen: false })));
}
