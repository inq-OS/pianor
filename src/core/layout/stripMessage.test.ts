// Covers ft_1_02d.AC54: where the piece maker's message stands, in the strip at the foot and never over the staff.
import { describe, expect, it } from 'vitest';
import { MESSAGE_OVER_BUTTONS_MS, stripMessageBox } from './stripMessage';

const free = { left: 187, right: 320, top: 163, rows: 17 };
const box = (textWidth: number, lineHeight = 11) => stripMessageBox({ textWidth, lineHeight, linesAt: (w) => Math.ceil(textWidth / w), free, width: 320 });

describe('the message in the strip (ft_1_02d.AC54)', () => {
  it('ft_1_02d.AC54 a short message stands in the empty right side of the strip, inside it, on one line', () => {
    const b = box(80);
    expect(b.x).toBeGreaterThanOrEqual(free.left);
    expect(b.x + b.w).toBeLessThanOrEqual(free.right);
    expect(b.y).toBeGreaterThanOrEqual(free.top);
    expect(b.y + b.h).toBeLessThanOrEqual(free.top + free.rows);
    expect(b.textWidth).toBeGreaterThanOrEqual(80);
  });

  it('ft_1_02d.AC54 a longer one grows to the left along the strip, still one line inside it, never above it', () => {
    const b = box(250);
    expect(b.x).toBeLessThan(free.left);
    expect(b.x).toBeGreaterThanOrEqual(0);
    expect(b.x + b.w).toBeLessThanOrEqual(free.right);
    expect(b.y).toBeGreaterThanOrEqual(free.top);
    expect(b.y + b.h).toBeLessThanOrEqual(free.top + free.rows);
  });

  it('ft_1_02d.AC54 one too long for the strip wraps at its width and rises from the strip only as far as it must', () => {
    const b = box(500);
    expect(b.x).toBeGreaterThanOrEqual(0);
    expect(b.x + b.w).toBeLessThanOrEqual(320);
    expect(b.y + b.h).toBeLessThanOrEqual(free.top + free.rows);
    expect(b.textWidth).toBeLessThan(500);
  });

  it('ft_1_02d.AC54 a message that covers a strip button says so, and is shown only for a moment; one on the free side does not', () => {
    expect(box(80).covers).toBe(false);
    expect(box(250).covers).toBe(true);
    expect(box(500).covers).toBe(true);
    expect(MESSAGE_OVER_BUTTONS_MS).toBeGreaterThanOrEqual(3000);
    expect(MESSAGE_OVER_BUTTONS_MS).toBeLessThanOrEqual(5000);
  });

  it('ft_1_02d.AC54 ft_1_20.AC30 a message may stand over the settings bar at the right end, and then says it covers a button', () => {
    const free = { left: 120, right: 320, top: 163, rows: 17 };
    const clear = stripMessageBox({ textWidth: 60, lineHeight: 8, linesAt: () => 1, free: { ...free, bar: 262 }, width: 320 });
    expect(clear.covers).toBe(true);
    // it stays one line in the strip, as wide as it was without the bar
    expect(clear.y).toBeGreaterThanOrEqual(free.top);
    const none = stripMessageBox({ textWidth: 60, lineHeight: 8, linesAt: () => 1, free, width: 320 });
    expect(none.covers).toBe(false);
  });
});
