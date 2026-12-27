import { describe, expect, it } from 'vitest';
import { ART_DETAIL } from '../../../core/layout/frame';
import { MAIN_MENU } from '../../../core/layout/mainMenu';
import { GAME_TITLE_PALETTE, gameTitlePieces, paintGameTitle } from './title';

describe("the game's name, drawn (d321)", () => {
  it('fits the box the main menu keeps for it in the sky, and fills it (ft_1_07)', () => {
    const { w, h, capital } = MAIN_MENU.title, { picture, shadow } = paintGameTitle(capital);
    expect([shadow.width, shadow.height]).toEqual([picture.width, picture.height]);
    for (const [size, room] of [[picture.width, w * ART_DETAIL], [picture.height, h * ART_DETAIL]] as const) {
      expect(size).toBeLessThanOrEqual(room);
      expect(size).toBeGreaterThan(room * 0.95);
    }
  });

  it('is painted in a few flat bands of gold, with a red stone in its flourish', () => {
    const { picture } = paintGameTitle(MAIN_MENU.title.capital), used = new Set(picture.pixels);
    expect(Math.max(...used)).toBe(GAME_TITLE_PALETTE.length - 1);
    expect(used.size).toBeLessThanOrEqual(GAME_TITLE_PALETTE.length);
  });

  it('keeps the flourish clear of every letter', () => {
    const { letters, flourish } = gameTitlePieces();
    const spots = (pieces: typeof letters) => pieces.flatMap((p) => [...(p.plates ?? []).flat().map(([x, y]) => [x, y, 0] as const), ...(p.strokes ?? []).flat()]);
    const above = spots(letters);
    let gap = Infinity;
    for (const [x, y, r] of spots(flourish)) for (const [ax, ay, ar] of above) gap = Math.min(gap, Math.hypot(x - ax, y - ay) - r - ar);
    // room for the plate's thickness, the two dark lines and the sky between
    expect(gap * (MAIN_MENU.title.capital / 10)).toBeGreaterThan(5);
  });
});
