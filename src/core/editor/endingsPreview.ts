/**
 * First and second endings shown over the bars as they are laid out now, before they are written or taken away (d286,
 * core_09.AC117). Pure: it reads the layout the view draws.
 */
import type { StaffLayout } from '../layout/staff';
import type { EndingsEdit } from './repeats';
import { repeatGhostBoxes } from './repeatHandle';
import { barBoxes } from './staff';

type Box = { x1: number; x2: number; y1: number; y2: number; page: number };

/** One bracket on one line of music: its number and left hook where the ending starts, its right hook where it ends. */
export interface EndingBracket {
  number: 1 | 2;
  x1: number;
  x2: number;
  y: number;
  first: boolean;
  last: boolean;
}

/**
 * The bars of both endings on `page`, and their brackets, a piece per line; on the bracket itself where it is drawn already.
 * Bars the piece has yet to grow go on after its last one.
 */
export function endingsPreview(layout: StaffLayout, endings: EndingsEdit['endings'], page: number): { boxes: Box[]; brackets: EndingBracket[] } {
  const lastBar = layout.bars.length - 1, lastPage = barBoxes(layout, { from: lastBar, to: lastBar })[0]?.page ?? 0;
  const boxesOf = ({ startBar, endBar }: { startBar: number; endBar: number }): Box[] => [
    ...barBoxes(layout, { from: startBar, to: Math.min(endBar, lastBar) }),
    ...(endBar > lastBar ? repeatGhostBoxes(layout, { from: lastBar, to: lastBar }, endBar - lastBar, lastPage).slice(Math.max(0, startBar - lastBar - 1)) : []),
  ];
  const ends = ([[1, endings.first], [2, endings.second]] as const).map(([number, span]) => ({ number, boxes: boxesOf(span) }));
  const brackets = ends.flatMap(({ number, boxes }) => {
    const lines = [...new Set(boxes.map((b) => `${b.page}|${b.y1}`))].map((line) => boxes.filter((b) => `${b.page}|${b.y1}` === line));
    return lines.map((line, i) => {
      const { x1, y1 } = line[0]!, drawn = layout.endings?.find((e) => e.number === number && e.x1 === x1 && layout.systems[e.system]!.topLineY - layout.staffSpace === y1);
      return { page: line[0]!.page, bracket: { number, x1, x2: line.at(-1)!.x2, y: drawn?.y ?? y1, first: i === 0, last: i === lines.length - 1 } };
    });
  });
  return { boxes: ends.flatMap((e) => e.boxes).filter((b) => b.page === page), brackets: brackets.filter((b) => b.page === page).map((b) => b.bracket) };
}
