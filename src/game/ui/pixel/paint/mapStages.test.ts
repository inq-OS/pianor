// Covers ft_1_62.AC5, ft_1_62.AC7, ft_1_62.AC12, ft_1_35.AC6, ft_1_68.AC1.
import { describe, expect, it } from 'vitest';
import { ART_DETAIL } from '../../../../core/layout/frame';
import { questPlace, ROOM_MAP, roomMapLayout, roomMapPaper } from '../../../../core/layout/pieceMap';
import { BEACON, CLEF, hillTop, inkStages, STAGE_INK, totemFoot, type StagePlace } from './mapStages';

const GOLD = { light: 4, mid: 5, dark: 6 } as const, SILVER = { light: 7, mid: 8, dark: 9 } as const, BRONZE = { light: 10, mid: 11, dark: 12 } as const;
const INKS = { sepia: 1, light: 2, red: 3, medal: { gold: GOLD, silver: SILVER, bronze: BRONZE } } as const;

/** Ink `stages` on a blank sheet and return what was inked where. */
function inked(stages: readonly StagePlace[]): Map<string, number> {
  const out = new Map<string, number>();
  inkStages({ ink: (x, y, place) => out.set(`${Math.round(x)},${Math.round(y)}`, place), darken: () => {} }, INKS, stages);
  return out;
}
const within = (marks: Map<string, number>, x0: number, x1: number, y0: number, y1: number, place?: number) =>
  [...marks.entries()].filter(([k, p]) => { const [x, y] = k.split(',').map(Number); return x! >= x0 && x! <= x1 && y! >= y0 && y! <= y1 && (place === undefined || p === place); }).length;
const stage = (x: number, look: StagePlace['look'], more: Partial<StagePlace> = {}): StagePlace => ({ x, y: 60, look, prize: 'clef', totem: false, ...more });
const top = 60 + STAGE_INK.foot - STAGE_INK.rise;

describe('the stages inked on the room\'s one map (ft_1_62, look A)', () => {
  it('joins the stages with a dashed trail', () => {
    const marks = inked([stage(60, 'outline'), stage(200, 'outline')]);
    const between = [...Array(60).keys()].map((i) => [...marks.keys()].some((k) => k.startsWith(`${100 + i},`)));
    expect(between.filter(Boolean).length).toBeGreaterThan(20);
    expect(between.some((b) => !b)).toBe(true);
  });

  it('ft_1_62.AC12 a prize on a high stage ends under the title\'s line', () => {
    const { gates, title } = roomMapLayout(roomMapPaper({ w: 320, h: 180 }), 4);
    const tall = (Math.max(BEACON.length, CLEF.length) * STAGE_INK.cell.y) / ART_DETAIL;
    expect(hillTop(gates[1]!.gate).y - tall).toBeGreaterThanOrEqual(title.y + ROOM_MAP.title.baseline);
  });

  it.each([false, true])('ft_1_68.AC1 keeps a side quest\'s count clear of the prize on a low stage, the totem beside it: %s', (totem) => {
    const { gates } = roomMapLayout(roomMapPaper({ w: 320, h: 180 }), 4);
    // Tempo, the low stage that has a side quest and the widest prize, the metronome mark
    const { gate } = gates[2]!, { count } = questPlace(gates[2]!, true, 0);
    const at = { x: Math.round((gate.x + gate.w / 2) * ART_DETAIL), y: Math.round((gate.y + gate.h / 2) * ART_DETAIL) };
    for (const look of ['outline', 'won'] as const) {
      const marks = inked([stage(at.x, look, { y: at.y, prize: 'mark', totem, ...(look === 'won' ? { medal: 'gold' as const } : {}) })]);
      expect(within(marks, at.x - 60, at.x + 60, count.y * ART_DETAIL - 20, at.y)).toBeGreaterThan(60);
      expect(within(marks, count.x * ART_DETAIL, (count.x + count.w) * ART_DETAIL, count.y * ART_DETAIL, (count.y + count.h) * ART_DETAIL)).toBe(0);
    }
  });

  it('draws a stage not reached as an empty circle: no hill, nothing standing over it', () => {
    const marks = inked([stage(60, 'circle')]);
    const r = STAGE_INK.circle, cy = 60 + STAGE_INK.foot - r + 2;
    expect(within(marks, 60 - r - 1, 60 + r + 2, cy - r - 1, cy + r + 2)).toBeGreaterThan(60);
    // its middle is clear paper
    expect(within(marks, 60 - r / 2, 60 + r / 2, cy - r / 2, cy + r / 2)).toBe(0);
    expect(within(marks, 0, 200, 0, cy - r - 3)).toBe(0);
  });

  it('ft_1_62.AC5 fills a won stage\'s circle on the tucked map with its medal\'s paint, lit from the upper left', () => {
    const marks = inked([stage(60, 'circle', { medal: 'silver' })]);
    const r = STAGE_INK.circle, cy = 60 + STAGE_INK.foot - r + 2;
    expect(within(marks, 60 - r / 2, 60 + r / 2, cy - r / 2, cy + r / 2, SILVER.mid)).toBeGreaterThan(50);
    expect(within(marks, 60 - r, 60, cy - r, cy, SILVER.light)).toBeGreaterThan(within(marks, 60, 60 + r, cy, cy + r, SILVER.light));
  });

  it('draws the stage worked on as its prize\'s outline in ink on a hill, no medal paint', () => {
    for (const prize of ['clef', 'beacon', 'mark', 'barline'] as const) {
      const marks = inked([stage(60, 'outline', { prize })]);
      expect(within(marks, 40, 80, top - 70, top - 2, INKS.sepia)).toBeGreaterThan(60);
      expect([...marks.values()].some((p) => p >= 4)).toBe(false);
    }
  });

  it('paints a won stage\'s prize in its medal: gold, silver and bronze each their own paints', () => {
    for (const [medal, paint] of [['gold', GOLD], ['silver', SILVER], ['bronze', BRONZE]] as const) {
      const marks = inked([stage(60, 'won', { prize: 'beacon', medal })]);
      expect(within(marks, 40, 80, top - 70, top - 2, paint.mid)).toBeGreaterThan(40);
      expect(within(marks, 40, 80, top - 70, top - 2, paint.light)).toBeGreaterThan(5);
    }
  });

  it('ft_1_35.AC6 paints Tempo\'s won stage, its metronome mark, in its medal', () => {
    const marks = inked([stage(60, 'won', { prize: 'mark', medal: 'gold' })]);
    expect(within(marks, 40, 80, top - 70, top - 2, GOLD.mid)).toBeGreaterThan(20);
    expect(within(marks, 40, 80, top - 70, top - 2, GOLD.light)).toBeGreaterThan(5);
  });

  it('ft_1_67 rule 8 paints Performance\'s won stage, the final double barline, in its medal', () => {
    const marks = inked([stage(60, 'won', { prize: 'barline', medal: 'silver' })]);
    expect(within(marks, 40, 80, top - 70, top - 2, SILVER.mid)).toBeGreaterThan(20);
    expect(within(marks, 40, 80, top - 70, top - 2, SILVER.light)).toBeGreaterThan(5);
  });

  it('moves the prize right of the hill top where the totem stands beside it', () => {
    const alone = inked([stage(60, 'outline')]), beside = inked([stage(60, 'outline', { totem: true })]);
    const middle = (marks: Map<string, number>) => {
      const xs = [...marks.entries()].filter(([k, p]) => p === INKS.sepia && Number(k.split(',')[1]) < top - 4).map(([k]) => Number(k.split(',')[0]));
      return xs.reduce((a, b) => a + b, 0) / xs.length;
    };
    expect(middle(beside) - middle(alone)).toBeCloseTo(STAGE_INK.beside.prize, 0);
  });

  it('stands the totem on the hill\'s left shoulder, left of and a little under its top', () => {
    const box = { x: 10, y: 20, w: 24, h: 24 };
    const at = hillTop(box), foot = totemFoot(box);
    expect(at.x).toBe(22);
    expect(foot.x).toBeLessThan(at.x - 4);
    expect(foot.y).toBeGreaterThan(at.y);
  });
});
