import { describe, expect, it } from 'vitest';
import { autoPlayPanel, AUTO_PANEL_ROWS } from './autoPlayPanel';
import { frameCorners } from './frame';
import { rectRight, type Rect } from './rect';

const inside = (inner: Rect, outer: Rect) =>
  inner.x >= outer.x && inner.y >= outer.y && rectRight(inner) <= rectRight(outer) && inner.y + inner.h <= outer.y + outer.h;
const apart = (a: Rect, b: Rect) => rectRight(a) <= b.x || rectRight(b) <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y;

describe('the auto-player panel (ft_1_57 rule 5)', () => {
  for (const width of [320, 480]) {
    const settings = frameCorners(width).settings;
    const corner = { ...settings, x: Math.round(width / 2 - settings.w / 2) };
    const panel = autoPlayPanel(width, corner);
    const all = [...panel.grades, panel.dice, ...panel.rows.flatMap((r) => [r.label, r.minus, r.value, r.plus]), panel.seed, panel.reset, panel.play];

    it(`hangs centred under the top bar, on the screen, at width ${width}`, () => {
      expect(Math.abs(panel.box.x + panel.box.w / 2 - width / 2)).toBeLessThanOrEqual(1);
      expect(panel.box.y).toBeGreaterThanOrEqual(corner.y + corner.h);
      expect(panel.box.x).toBeGreaterThanOrEqual(0);
      expect(rectRight(panel.box)).toBeLessThanOrEqual(width);
    });

    it(`hangs under a hand off the centre, never past the screen's sides, at width ${width}`, () => {
      const beside = autoPlayPanel(width, { ...corner, x: corner.x + 25 }).box;
      expect(Math.abs(beside.x - panel.box.x - 25)).toBeLessThanOrEqual(1);
      expect(autoPlayPanel(width, { ...corner, x: 27 }).box.x).toBeGreaterThanOrEqual(0);
      expect(rectRight(autoPlayPanel(width, settings).box)).toBeLessThanOrEqual(width);
    });

    it(`keeps every control inside it and none on another, at width ${width}`, () => {
      for (const r of all) expect(inside(r, panel.box), JSON.stringify(r)).toBe(true);
      for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) expect(apart(all[i]!, all[j]!), `${i} ${j}`).toBe(true);
    });

    it(`has five grades and the dice the corners' size, a row for each tunable, and the play key the biggest target, at width ${width}`, () => {
      expect(panel.grades).toHaveLength(5);
      expect(panel.rows).toHaveLength(AUTO_PANEL_ROWS.length);
      for (const chip of [...panel.grades, panel.dice]) expect([chip.w, chip.h]).toEqual([corner.w, corner.h]);
      const area = (r: Rect) => r.w * r.h;
      for (const r of all) if (r !== panel.play) expect(area(panel.play)).toBeGreaterThan(area(r));
    });
  }
});
