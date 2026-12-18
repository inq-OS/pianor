// Covers ft_1_62.AC7.
import { describe, expect, it } from 'vitest';
import { MEDAL_FILL, stageSeal } from './pieceMapShapes';

const box = { x: 0, y: 0, w: 24, h: 24 }, foot = { x: 12, y: 13 };
const gate = { n: 2, state: 'ahead', medal: null, next: false } as const;

describe('a stage\'s seal on the pulled-out map (ft_1_62, look A)', () => {
  it('writes its number in a seal beside the prize', () => {
    const parts = stageSeal(gate, box, foot);
    expect(parts.some((p) => p.kind === 'text' && p.text === '2')).toBe(true);
    expect(parts.every((p) => p.kind !== 'ellipse' || p.cx > box.w / 2)).toBe(true);
  });

  it('keeps the seal plain once won: the medal is the prize\'s own paint on the map', () => {
    const parts = stageSeal({ ...gate, state: 'won', medal: 'silver' }, box, foot);
    expect(parts.some((p) => p.kind === 'ellipse' && p.fill === MEDAL_FILL.silver)).toBe(false);
    expect(parts.some((p) => p.kind === 'text' && p.text === '2')).toBe(true);
  });

  it('rings the next stage\'s totem round its foot and keeps its number small beside the ring', () => {
    const parts = stageSeal({ ...gate, next: true }, box, foot);
    const rings = parts.filter((p) => p.kind === 'ellipse' && p.stroke !== undefined);
    expect(rings.length).toBe(2);
    expect(rings.every((p) => p.kind === 'ellipse' && p.cx === foot.x && p.cy === foot.y)).toBe(true);
    expect(parts.some((p) => p.kind === 'text' && p.text === '2' && p.x > foot.x)).toBe(true);
  });
});
