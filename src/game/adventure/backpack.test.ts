// Covers ft_1_88.AC9 (half a tune and the tunes made whole),
// ft_1_20 rule "The backpack" (each thing lies in the open bag as its picture, named in its tooltip) and ft_1_37.AC9 (keepsakes stack).
import { describe, expect, it } from 'vitest';
import type { WorldState } from '../../core/island/worldState';
import { backpackOf, toolsCarried, tunePages } from './backpack';
import { bagPicture, bundlePicture, glowing, prizePicture } from '../ui/pixel/prizeArt';

const world = (items: string[]) => ({ items }) as unknown as WorldState;
const same = (a: { pixels: Uint8Array }, b: { pixels: Uint8Array }) => Buffer.from(a.pixels).equals(Buffer.from(b.pixels));

describe('the things in the backpack', () => {
  it('gives every kept thing a picture and names it in its tooltip', () => {
    const kept = backpackOf(world(['oak-leaf', 'copper-coin', 'glass-bead']));
    expect(kept.length).toBe(3);
    for (const item of kept) {
      expect(item.icon, item.label).toBeDefined();
      expect(item.tooltip).toContain(item.label.split(' x')[0]);
    }
  });

  it('piles coins by how many are kept: two copper coins are a different picture from one', () => {
    const one = backpackOf(world(['copper-coin']))[0]!.icon!;
    const two = backpackOf(world(['copper-coin', 'copper-coin']))[0]!.icon!;
    expect(same(one, two)).toBe(false);
    expect(same(two, prizePicture('copper-coin', 2)!)).toBe(true);
    expect(same(prizePicture('silver-coin', 9)!, prizePicture('silver-coin')!)).toBe(false);
  });

  it('ft_1_52.AC4 a prize won with no token lost lies in its own light and says so; the thing itself is the same', () => {
    const kept = (glowing?: string[]) => backpackOf({ ...world(['oak-leaf', 'glass-bead']), ...(glowing ? { glowing } : {}) });
    const [plain, bead] = kept(), [lit, other] = kept(['oak-leaf']);
    expect(lit!.tooltip).toBe(`${plain!.tooltip}: every token yours`);
    expect(other!.tooltip).toBe(bead!.tooltip);
    expect(same(other!.icon!, bead!.icon!)).toBe(true);
    const was = plain!.icon!.pixels, now = lit!.icon!.pixels;
    expect(was.every((ink, i) => ink === 0 || ink === now[i])).toBe(true);
    expect(now.filter(Boolean).length).toBeGreaterThan(was.filter(Boolean).length);
  });

  it('ft_1_52.AC4 a thing that lies on a backing lies bare once it shines, so the light goes round the thing and not round a box', () => {
    const [plain] = backpackOf(world(['singing-branch'])), [lit] = backpackOf({ ...world(['singing-branch']), glowing: ['singing-branch'] });
    expect(same(plain!.icon!, bagPicture('singing-branch')!)).toBe(true);
    expect(same(lit!.icon!, glowing(prizePicture('singing-branch')!))).toBe(true);
  });

  it('shows a thing with no picture of its own as the tied bundle', () => {
    expect(prizePicture('no-such-picture')).toBeNull();
    expect(bundlePicture().width).toBeGreaterThan(0);
  });

  it('ft_1_88.AC9 half a tune lies there until it is made whole, and says who knows the rest; the whole ones are one page with how many', () => {
    const asked = '2:2 3:2 4:2 3:2 2:2 1:2 2:4|4:2 5:2 4:2 2:2 1:4 0:4|2:2 3:2 4:2 3:2 2:2 1:2 2:4|4:2 2:2 3:2 1:2 0:2 2:2 0:4';
    const round = (kind: string, by: string, counted = true) => ({ kind, step: 'half-bars', of: 8, right: 8, wrong: 0, counted, by, asked, at: '2000-01-01T10:00:00.000Z' });
    const half = round('first-half', 'fiddler'), whole = round('two-halves', 'puuvaim'), said = (...rounds: ReturnType<typeof round>[]) => tunePages(rounds).map((item) => item.tooltip);
    expect(tunePages()).toEqual([]);
    expect(said(round('first-half', 'fiddler', false))).toEqual([]);
    expect(said(half)).toEqual(['Half a tune. Who knows the rest: Oak spirit']);
    expect(said(half, round('two-halves', 'puuvaim', false))).toEqual(said(half));
    expect(said(half, whole)).toEqual(['A tune made whole']);
    expect(said(half, whole, half, whole, { ...half, by: 'puuvaim' })).toEqual(['Half a tune. Who knows the rest: Fisherman', 'A tune made whole x2']);
    // a giver nobody knows, and a log that cannot be read
    expect(said({ ...half, by: 'nobody' })).toEqual(['Half a tune']);
    expect(said({ ...half, asked: 'x' })).toEqual([]);
    const [torn, put] = tunePages([half, whole, half]);
    expect(same(torn!.icon!, put!.icon!)).toBe(false);
  });

  it('ft_1_84.AC15 the tools lie there as far as their skills have grown them: the picture and the tooltip say how far', () => {
    const levels = (level: number) => ({ reading: { level }, rhythm: { level: 1 }, technique: { level: 1 }, ear: { level: 9 }, theory: { level: 1 }, repertoire: { level: 1 } });
    const now = toolsCarried(levels(1)), later = toolsCarried(levels(4));
    expect(now.map((tool) => tool.tooltip)).toEqual(['Lamp (0/3)', 'Mallet (0/3)', 'Shell (3/3)', 'Rope (0/3)', 'Signal flags (0/3)', 'Tune book (0/3)']);
    expect(later[0]!.tooltip).toBe('Lamp (2/3)');
    expect(same(now[0]!.icon!, later[0]!.icon!)).toBe(false);
    expect(same(now[1]!.icon!, later[1]!.icon!)).toBe(true);
  });
});
